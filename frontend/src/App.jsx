import React, { useEffect, useState, useRef } from 'react';
import DownloaderForm from './components/DownloaderForm';
import Loading from './Loading.jsx';

import facebookIcon from './assets/facebook.svg';
import instagramIcon from './assets/instagram.svg';
import youtubeIcon from './assets/youtube.svg';
import telegramIcon from './assets/telegram.svg';
import DownloadLoader from "./components/DownloadLoader";
import {
  DownloadHistory,
  MobileAppHeader,
  MobileAppNavigation,
  MobileAppSettings,
} from './components/MobileAppNavigation';
import {
  deleteOfflineMedia,
  getOfflineMedia,
  saveOfflineMedia,
} from './storage/offlineMedia';

const CONFIGURED_API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '');
const API_BASE_URL = CONFIGURED_API_BASE_URL || (import.meta.env.DEV ? '/api' : '');
const DOWNLOAD_HISTORY_KEY = 'ownmedia-download-history';
const MAX_DOWNLOAD_HISTORY = 100;

const getInitialAppearance = () => {
  const savedAppearance = window.localStorage.getItem('ownmedia-appearance');
  if (['system', 'light', 'dark'].includes(savedAppearance)) return savedAppearance;

  const savedTheme = window.localStorage.getItem('ownmedia-theme');
  return ['light', 'dark'].includes(savedTheme) ? savedTheme : 'system';
};

const getThemeForAppearance = (appearance) => {
  if (appearance !== 'system') return appearance;
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
};

const getInitialDownloadHistory = () => {
  const savedHistory = window.localStorage.getItem(DOWNLOAD_HISTORY_KEY);
  if (!savedHistory) return [];

  try {
    const parsedHistory = JSON.parse(savedHistory);
    if (!Array.isArray(parsedHistory)) return [];
    return parsedHistory.filter((item) =>
      item &&
      typeof item.id === 'string' &&
      typeof item.title === 'string' &&
      typeof item.filename === 'string' &&
      (item.type === 'video' || item.type === 'audio') &&
      typeof item.format === 'string' &&
      typeof item.sizeLabel === 'string' &&
      typeof item.downloadedAt === 'string'
    ).slice(0, MAX_DOWNLOAD_HISTORY).map((item) => ({
      id: item.id,
      title: item.title,
      filename: item.filename,
      type: item.type,
      format: item.format,
      sizeLabel: item.sizeLabel,
      downloadedAt: item.downloadedAt,
      offlineAvailable: item.offlineAvailable === true,
    }));
  } catch (error) {
    console.error('Unable to read saved download history.', error);
    return [];
  }
};

const toUserFacingError = (status, detail) => {
  if (status === 403) {
    return 'This media is restricted by the source platform. Try another link or try again later.';
  }

  if (status === 502) {
    return 'The source platform denied this request. Please try another link.';
  }

  if (status >= 500) {
    return 'The server could not process your request right now. Please try again in a moment.';
  }

  return detail || 'Download failed.';
};

const filenameFromHeaders = (response, fallback = 'download') => {
  const header = response.headers.get('content-disposition');
  if (!header) return fallback;
  const match = header.match(/filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i);
  const raw = match?.[1] || match?.[2];
  if (!raw) return fallback;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
};

const mimeTypeForDownload = (responseType, mediaType, format, filename) => {
  const headerType = responseType?.split(';')[0].trim().toLowerCase();
  if (headerType && headerType !== 'application/octet-stream') return headerType;

  const extension = format === 'best'
    ? filename.split('.').pop()?.toLowerCase()
    : format;
  const types = {
    mp4: 'video/mp4',
    webm: mediaType === 'audio' ? 'audio/webm' : 'video/webm',
    mkv: 'video/x-matroska',
    m4a: 'audio/mp4',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    flac: 'audio/flac',
  };
  return types[extension] || '';
};

/* ── Download status phases ── */
const STATUS = {
  IDLE: 'idle',
  CONNECTING: 'connecting',
  DOWNLOADING: 'downloading',
  PROCESSING: 'processing',
  DONE: 'done',
  ERROR: 'error',
};

const PLATFORMS = [
  { src: youtubeIcon, alt: 'YouTube', glow: 'hover:border-red-500/40 hover:shadow-red-500/15' },
  { src: instagramIcon, alt: 'Instagram', glow: 'hover:border-pink-500/40 hover:shadow-pink-500/15' },
  { src: facebookIcon, alt: 'Facebook', glow: 'hover:border-blue-500/40 hover:shadow-blue-500/15' },
  { src: telegramIcon, alt: 'Telegram', glow: 'hover:border-sky-400/40 hover:shadow-sky-400/15' },
];

function App() {
  const [themePreference, setThemePreference] = useState(getInitialAppearance);
  const [theme, setTheme] = useState(() => getThemeForAppearance(themePreference));
  const [isMobileApp] = useState(() => document.documentElement.dataset.appMode === 'mobile');
  const [mobileTab, setMobileTab] = useState('home');
  const [downloadHistory, setDownloadHistory] = useState(getInitialDownloadHistory);
  const [isOnline, setIsOnline] = useState(() => window.navigator.onLine);
  const [historyError, setHistoryError] = useState('');
  const [activePlayback, setActivePlayback] = useState(null);
  const [playbackError, setPlaybackError] = useState('');
  const [url, setUrl] = useState('');
  const [mediaType, setMediaType] = useState('video');
  const [formatChoice, setFormatChoice] = useState('mp4');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Live telemetry state
  const [downloadStatus, setDownloadStatus] = useState(STATUS.IDLE);
  const [progress, setProgress] = useState(0);
  const [downloadedBytes, setDownloadedBytes] = useState(0);
  const [totalBytes, setTotalBytes] = useState(0);
  const [speed, setSpeed] = useState(0);
  const [eta, setEta] = useState(null);
  const [streamInfo, setStreamInfo] = useState({ index: 1, total: 1 });
  const [mediaTitle, setMediaTitle] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [downloadFilename, setDownloadFilename] = useState('');

  const abortRef = useRef(null);
  const eventSourceRef = useRef(null);
  const activeJobIdRef = useRef(null);
  const cancelledByUserRef = useRef(false);
  const downloadHistoryRef = useRef(downloadHistory);

  const updateDownloadHistory = (update) => {
    const nextHistory = typeof update === 'function'
      ? update(downloadHistoryRef.current)
      : update;
    downloadHistoryRef.current = nextHistory;
    setDownloadHistory(nextHistory);
  };

  useEffect(() => {
    const colorScheme = window.matchMedia('(prefers-color-scheme: light)');
    const applyAppearance = () => {
      setTheme(themePreference === 'system'
        ? (colorScheme.matches ? 'light' : 'dark')
        : themePreference);
    };

    applyAppearance();
    window.localStorage.setItem('ownmedia-appearance', themePreference);
    if (themePreference !== 'system') return undefined;

    if (colorScheme.addEventListener) {
      colorScheme.addEventListener('change', applyAppearance);
      return () => colorScheme.removeEventListener('change', applyAppearance);
    }

    colorScheme.addListener(applyAppearance);
    return () => colorScheme.removeListener(applyAppearance);
  }, [themePreference]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem('ownmedia-theme', theme);
  }, [theme]);

  useEffect(() => {
    window.localStorage.setItem(DOWNLOAD_HISTORY_KEY, JSON.stringify(downloadHistory));
  }, [downloadHistory]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (mobileTab !== 'downloads') {
      setActivePlayback(null);
      setPlaybackError('');
    }
  }, [mobileTab]);

  useEffect(() => {
    if (!activePlayback?.url) return undefined;
    return () => window.URL.revokeObjectURL(activePlayback.url);
  }, [activePlayback?.url]);

  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, []);

  const formatBytes = (bytes) => {
    if (!bytes || bytes <= 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  const formatSpeed = (bytesPerSec) => {
    if (!bytesPerSec || bytesPerSec <= 0) return '';
    return `${formatBytes(bytesPerSec)}/s`;
  };

  const formatEta = (seconds) => {
    if (seconds === null || seconds === undefined || seconds < 0) return '';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    if (mins >= 60) {
      const hrs = Math.floor(mins / 60);
      return `${hrs}h ${mins % 60}m`;
    }
    if (mins > 0) {
      return `${mins}m ${String(secs).padStart(2, '0')}s`;
    }
    return `${secs}s left`;
  };

  const formatPercent = (value) => {
    const clamped = Math.min(Math.max(Number(value) || 0, 0), 100);
    if (clamped === 0 || clamped >= 100) return `${Math.round(clamped)}%`;
    return `${clamped.toFixed(1)}%`;
  };

  const resetProgressState = () => {
    setProgress(0);
    setDownloadedBytes(0);
    setTotalBytes(0);
    setSpeed(0);
    setEta(null);
    setStreamInfo({ index: 1, total: 1 });
    setMediaTitle('');
    setStatusMessage('');
    setDownloadFilename('');
  };

  const applySnapshot = (snapshot) => {
    if (typeof snapshot.progress === 'number') {
      setProgress(snapshot.status === 'ready' ? Math.min(snapshot.progress, 95) : snapshot.progress);
    }
    if (typeof snapshot.downloadedBytes === 'number') {
      setDownloadedBytes(snapshot.downloadedBytes);
    }
    if (typeof snapshot.totalBytes === 'number') {
      setTotalBytes(snapshot.totalBytes);
    }
    if (typeof snapshot.speed === 'number') {
      setSpeed(snapshot.speed);
    }
    setEta(snapshot.eta ?? null);
    if (snapshot.streamIndex || snapshot.totalStreams) {
      setStreamInfo({
        index: snapshot.streamIndex || 1,
        total: snapshot.totalStreams || 1,
      });
    }
    if (snapshot.title) {
      setMediaTitle(snapshot.title);
    }
    if (snapshot.message) {
      setStatusMessage(snapshot.message);
    }
    if (snapshot.filename) {
      setDownloadFilename(snapshot.filename);
    }

    if (snapshot.status === 'connecting') {
      setDownloadStatus(STATUS.CONNECTING);
    } else if (snapshot.status === 'downloading') {
      setDownloadStatus(STATUS.DOWNLOADING);
    } else if (snapshot.status === 'processing' || snapshot.status === 'ready') {
      setDownloadStatus(STATUS.PROCESSING);
    }
  };

  const trackServerProgress = (jobId) =>
    new Promise((resolve, reject) => {
      const source = new EventSource(`${API_BASE_URL}/download/progress/${jobId}`);
      eventSourceRef.current = source;
      let settled = false;

      const finish = (fn, arg) => {
        if (settled) return;
        settled = true;
        source.close();
        if (eventSourceRef.current === source) {
          eventSourceRef.current = null;
        }
        fn(arg);
      };

      source.onmessage = (event) => {
        try {
          const snapshot = JSON.parse(event.data);
          applySnapshot(snapshot);

          if (snapshot.status === 'ready') {
            finish(resolve, snapshot);
          } else if (snapshot.status === 'cancelled') {
            const abortErr = new Error('Download cancelled.');
            abortErr.name = 'AbortError';
            finish(reject, abortErr);
          } else if (snapshot.status === 'error') {
            const msg = snapshot?.error?.message || snapshot?.message || 'Download failed.';
            finish(reject, new Error(msg));
          }
        } catch {
          // Ignore malformed keep-alive chunk
        }
      };

      source.onerror = async () => {
        if (settled) return;
        if (cancelledByUserRef.current) {
          const abortErr = new Error('Download cancelled.');
          abortErr.name = 'AbortError';
          finish(reject, abortErr);
          return;
        }

        // Check final status once before treating SSE disconnect as failure
        try {
          const res = await fetch(`${API_BASE_URL}/download/status/${jobId}`);
          if (res.ok) {
            const snapshot = await res.json();
            applySnapshot(snapshot);
            if (snapshot.status === 'ready') {
              finish(resolve, snapshot);
              return;
            }
            if (snapshot.status === 'error') {
              const msg = snapshot?.error?.message || snapshot?.message || 'Download failed.';
              finish(reject, new Error(msg));
              return;
            }
            if (snapshot.status === 'cancelled') {
              const abortErr = new Error('Download cancelled.');
              abortErr.name = 'AbortError';
              finish(reject, abortErr);
              return;
            }
          }
        } catch {
          // Fall through to connection error
        }

        finish(reject, new Error('Lost live progress connection to the backend.'));
      };
    });

  const handleFetchMedia = async (e) => {
    e.preventDefault();
    if (!isOnline || !window.navigator.onLine) {
      setError('You are offline. Saved files in your Downloads library are still available to play.');
      return;
    }

    if (!url.trim()) {
      setError('Add a valid URL before downloading.');
      return;
    }

    if (!API_BASE_URL) {
      setError('Set VITE_API_BASE_URL to your Render backend URL before deploying to Vercel.');
      return;
    }

    setLoading(true);
    setError('');
    resetProgressState();
    setDownloadStatus(STATUS.CONNECTING);
    setStatusMessage('Initializing download engine...');
    cancelledByUserRef.current = false;

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const startResponse = await fetch(`${API_BASE_URL}/download/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: url.trim(),
          type: mediaType,
          format: formatChoice,
        }),
        signal: controller.signal,
      });

      if (!startResponse.ok) {
        let detail = 'Failed to start download.';
        try {
          const errPayload = await startResponse.json();
          detail = errPayload?.detail || errPayload?.error?.message || detail;
        } catch {
          // keep fallback
        }
        throw new Error(toUserFacingError(startResponse.status, detail));
      }

      const startPayload = await startResponse.json();
      const jobId = startPayload?.jobId;
      if (!jobId) {
        throw new Error('Server did not return a download job ID.');
      }
      activeJobIdRef.current = jobId;

      // Stream real-time yt-dlp download & ffmpeg processing progress
      const readySnapshot = await trackServerProgress(jobId);

      // Download completed file from backend to browser
      setDownloadStatus(STATUS.PROCESSING);
      setStatusMessage('Transferring file to your device...');
      setSpeed(0);
      setEta(null);

      const fileResponse = await fetch(`${API_BASE_URL}/download/file/${jobId}`, {
        method: 'GET',
        signal: controller.signal,
      });

      if (!fileResponse.ok) {
        let detail = 'Unable to retrieve the processed file.';
        try {
          detail = await fileResponse.text();
        } catch {
          // keep default
        }
        throw new Error(toUserFacingError(fileResponse.status, detail));
      }

      const contentLength = fileResponse.headers.get('content-length');
      const transferTotal = contentLength ? parseInt(contentLength, 10) : 0;

      const reader = fileResponse.body.getReader();
      const chunks = [];
      let received = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.length;
        if (transferTotal > 0) {
          const transferPct = 95 + (received / transferTotal) * 5;
          setProgress((prev) => Math.max(prev, Math.min(transferPct, 99.9)));
        }
      }

      setProgress(100);
      const filename = filenameFromHeaders(fileResponse, readySnapshot?.filename || 'download');
      const contentType = mimeTypeForDownload(
        fileResponse.headers.get('content-type'),
        mediaType,
        formatChoice,
        filename,
      );
      const blob = new Blob(chunks, contentType ? { type: contentType } : undefined);
      const historyId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      let offlineAvailable = false;
      if (isMobileApp) {
        setStatusMessage('Saving a copy for offline playback...');
        try {
          await saveOfflineMedia(historyId, blob);
          offlineAvailable = true;
        } catch (storageError) {
          console.error('Unable to save the download for offline playback.', storageError);
          setError('The file was downloaded, but OwnMedia could not save an offline copy. Check device storage and try again.');
        }
      }

      const downloadUrl = window.URL.createObjectURL(blob);
      setDownloadFilename(filename);
      setTotalBytes(blob.size);
      setDownloadedBytes(blob.size);
      setStatusMessage(filename);

      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);

      const completedAt = new Date().toISOString();
      const historyItem = {
        id: historyId,
        title: mediaTitle.trim() || filename,
        filename,
        type: mediaType,
        format: formatChoice,
        sizeLabel: formatBytes(blob.size),
        downloadedAt: completedAt,
        offlineAvailable,
      };
      const nextHistory = [historyItem, ...downloadHistoryRef.current];
      const removedItems = nextHistory.slice(MAX_DOWNLOAD_HISTORY);

      for (const item of removedItems) {
        if (!item.offlineAvailable) continue;
        try {
          await deleteOfflineMedia(item.id);
        } catch (storageError) {
          console.error('Unable to remove an old offline library file.', storageError);
          setHistoryError('Some old offline copies could not be removed from this device.');
        }
      }

      updateDownloadHistory(nextHistory.slice(0, MAX_DOWNLOAD_HISTORY));

      setDownloadStatus(STATUS.DONE);
    } catch (requestError) {
      if (requestError.name === 'AbortError' || cancelledByUserRef.current) {
        setDownloadStatus(STATUS.IDLE);
        resetProgressState();
      } else {
        setError(requestError.message || 'Unable to reach the backend.');
        setDownloadStatus(STATUS.ERROR);
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
      activeJobIdRef.current = null;
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
    }
  };

  const handleCancel = () => {
    cancelledByUserRef.current = true;
    const jobId = activeJobIdRef.current;

    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    if (abortRef.current) {
      abortRef.current.abort();
    }
    if (jobId && API_BASE_URL) {
      fetch(`${API_BASE_URL}/download/cancel/${jobId}`, {
        method: 'POST',
        keepalive: true,
      }).catch(() => {});
    }
  };

  const handleReset = () => {
    setUrl('');
    setError('');
    setDownloadStatus(STATUS.IDLE);
    resetProgressState();
  };

  const handlePlayHistoryItem = async (item) => {
    setPlaybackError('');

    try {
      const blob = await getOfflineMedia(item.id);
      if (!blob) {
        updateDownloadHistory((items) => items.map((historyItem) =>
          historyItem.id === item.id
            ? { ...historyItem, offlineAvailable: false }
            : historyItem
        ));
        setPlaybackError('This offline copy is no longer available. Download the file again while online.');
        return;
      }

      setActivePlayback({
        id: item.id,
        title: item.title,
        type: item.type,
        url: window.URL.createObjectURL(blob),
      });
    } catch (storageError) {
      console.error('Unable to open the saved offline media.', storageError);
      setPlaybackError('OwnMedia could not open this offline file. Try again or download it again while online.');
    }
  };

  const handleRemoveHistoryItem = async (item) => {
    setHistoryError('');

    if (item.offlineAvailable) {
      try {
        await deleteOfflineMedia(item.id);
      } catch (storageError) {
        console.error('Unable to remove the offline media file.', storageError);
        setHistoryError('OwnMedia could not remove this offline copy. Please try again.');
        return;
      }
    }

    updateDownloadHistory((items) => items.filter((historyItem) => historyItem.id !== item.id));
    if (activePlayback?.id === item.id) {
      setActivePlayback(null);
      setPlaybackError('');
    }
  };

  const handlePlaybackError = () => {
    setPlaybackError('This file format could not be played by your browser. Try a different format when downloading.');
  };

  /* ── Status card content helper ── */
  const getStatusDisplay = () => {
    switch (downloadStatus) {
      case STATUS.CONNECTING:
        return {
          icon: '🔗',
          label: 'Connecting',
          text: statusMessage || 'Reaching the server...',
          color: 'text-amber-400',
          badgeBg: 'bg-amber-400/10 border-amber-400/25 text-amber-300',
        };
      case STATUS.DOWNLOADING:
        return {
          icon: '⬇️',
          label: 'Downloading',
          text: statusMessage || 'Fetching media stream...',
          color: 'text-accent-cyan',
          badgeBg: 'bg-accent-cyan/10 border-accent-cyan/25 text-accent-cyan',
        };
      case STATUS.PROCESSING:
        return {
          icon: '⚙️',
          label: 'Processing',
          text: statusMessage || 'Preparing your file...',
          color: 'text-accent-fuchsia',
          badgeBg: 'bg-accent-fuchsia/10 border-accent-fuchsia/25 text-accent-fuchsia',
        };
      case STATUS.DONE:
        return {
          icon: '✅',
          label: 'Complete',
          text: downloadFilename || 'File saved successfully!',
          color: 'text-accent-emerald',
          badgeBg: 'bg-accent-emerald/10 border-accent-emerald/25 text-accent-emerald',
        };
      case STATUS.ERROR:
        return {
          icon: '❌',
          label: 'Failed',
          text: 'Download could not be completed.',
          color: 'text-red-400',
          badgeBg: 'bg-red-500/10 border-red-500/25 text-red-400',
        };
      default:
        return {
          icon: '💡',
          label: 'Ready',
          text: 'Paste a link and hit download.',
          color: 'text-slate-400',
          badgeBg: 'bg-glass-white-8 border-glass-white-12 text-slate-300',
        };
    }
  };

  const status = getStatusDisplay();
  const formattedSpeed = formatSpeed(speed);
  const formattedEta = formatEta(eta);

  return (
    <>
    <Loading />
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden px-3 py-8 sm:px-6 sm:py-12 lg:px-8">
      <div className="pointer-events-none fixed inset-0 -z-10 bg-grid-mesh" />
      <div className="ambient-orbs pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -top-44 -left-44 h-[420px] w-[420px] sm:h-[620px] sm:w-[620px] rounded-full bg-accent-violet/20 blur-[110px] sm:blur-[150px] animate-glow-pulse" />
        <div className="absolute -bottom-36 -right-36 h-[360px] w-[360px] sm:h-[540px] sm:w-[540px] rounded-full bg-accent-fuchsia/20 blur-[100px] sm:blur-[130px] animate-glow-pulse [animation-delay:2s]" />
        <div className="absolute top-1/2 left-1/2 h-[320px] w-[320px] sm:h-[440px] sm:w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent-cyan/10 blur-[90px] sm:blur-[110px] animate-glow-pulse [animation-delay:3.5s]" />
      </div>

      <div className="main-card relative w-full max-w-[860px] rounded-2xl sm:rounded-3xl border border-glass-white-12 bg-glass-white-5 p-5 sm:p-8 md:p-11 shadow-[0_24px_90px_-20px_rgba(124,58,237,0.3)] backdrop-blur-2xl">
        <div className="main-top-line absolute inset-x-0 -top-px mx-auto h-px w-3/4 bg-gradient-to-r from-transparent via-accent-fuchsia/70 to-transparent" />

        {/* ── Top utility bar ── */}
        <div className="flex items-center justify-between gap-3 mb-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-glass-white-12 bg-dark-800/60 px-3 py-1.5 backdrop-blur-md">
            <span className="inline-flex h-2 w-2 rounded-full bg-accent-emerald" />
            <span className="text-[11px] font-semibold tracking-wide text-slate-300">
              OwnMedia Studio
            </span>
          </div>

          <button
            type="button"
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            onClick={() => setThemePreference(theme === 'dark' ? 'light' : 'dark')}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-glass-white-12 bg-dark-800/60 text-slate-400 transition-all duration-200 hover:-translate-y-0.5 hover:border-accent-violet/40 hover:text-accent-violet focus:outline-none focus:ring-2 focus:ring-accent-violet/30 cursor-pointer"
          >
            {theme === 'dark' ? (
              <svg aria-hidden="true" className="h-4.5 w-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="4" /><path strokeLinecap="round" d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" /></svg>
            ) : (
              <svg aria-hidden="true" className="h-4.5 w-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" /></svg>
            )}
          </button>
        </div>

        {isMobileApp && <MobileAppHeader isOnline={isOnline} />}

        {(!isMobileApp || mobileTab === 'home') && (
          <>
        {/* ── Header ── */}
        <header className="relative text-center mb-7 sm:mb-9 px-1">
          <h1 className={`theme-title text-[clamp(1.85rem,8.5vw,3.65rem)] font-extrabold tracking-tight leading-[1.08] mb-2.5 sm:mb-3 drop-shadow-lg break-words [overflow-wrap:anywhere] ${
            theme === 'dark'
              ? 'text-slate-100'
              : 'bg-gradient-to-r from-accent-violet via-accent-fuchsia to-accent-pink bg-clip-text text-transparent'
          }`}>
            {theme === 'dark' ? <><span>Media</span> Downloader</> : 'Media Downloader'}
          </h1>
          <p className="text-sm sm:text-base md:text-lg text-slate-400 font-light max-w-lg mx-auto leading-relaxed">
            Grab crisp video &amp; studio-grade audio from your favourite platforms with live progress tracking.
          </p>
        </header>

        {/* ── Supported platforms ── */}
        <div className="mobile-platform-list flex flex-wrap items-center justify-center gap-2.5 sm:gap-3.5 mb-8 pb-6 border-b border-dashed border-glass-white-12">
          {PLATFORMS.map(({ src, alt, glow }) => (
            <div
              key={alt}
              className={`flex items-center gap-2 rounded-full border border-glass-white-12 bg-dark-800/50 px-3 py-1.5 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg ${
                theme === 'dark'
                  ? 'hover:border-accent-violet/40 hover:shadow-accent-violet/10'
                  : glow
              }`}
            >
              <img src={src} alt={alt} className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="text-xs font-medium text-slate-300">{alt}</span>
            </div>
          ))}
          <span className="text-xs text-slate-500 font-medium px-1.5">&amp; 1,000+ more</span>
        </div>

        {isMobileApp && (
          <div className="mobile-home-intro">
            <p className="mobile-eyebrow">QUICK DOWNLOAD</p>
            <h1>What would you like to save?</h1>
            <p>Choose a format, paste a link, and your finished files will be saved in Downloads.</p>
          </div>
        )}

        {/* ── Form ── */}
        <main className="space-y-6">
          <DownloaderForm
            url={url}
            setUrl={setUrl}
            mediaType={mediaType}
            setMediaType={setMediaType}
            formatChoice={formatChoice}
            setFormatChoice={setFormatChoice}
            handleFetchMedia={handleFetchMedia}
            loading={loading}
            offline={!isOnline}
            error={error}
          />

          {/* ── Real-Time Download Progress Card ── */}
          {downloadStatus !== STATUS.IDLE && (
            <div className="progress-card rounded-2xl border border-glass-white-12 bg-dark-800/70 backdrop-blur-xl overflow-hidden shadow-xl shadow-black/20 animate-fade-in">
              {/* Top progress bar */}
              <div
                className="h-2 w-full bg-dark-900/80 overflow-hidden"
                role="progressbar"
                aria-label="Download progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={downloadStatus === STATUS.CONNECTING ? undefined : Math.round(Math.min(Math.max(progress, 0), 100))}
                aria-valuetext={downloadStatus === STATUS.CONNECTING ? 'Connecting to the download server' : `${formatPercent(progress)} complete`}
              >
                <div
                  className={`progress-fill h-full transition-all duration-300 ease-out rounded-r-full ${
                    downloadStatus === STATUS.ERROR
                      ? 'progress-error bg-red-500'
                      : downloadStatus === STATUS.CONNECTING
                      ? 'bg-gradient-to-r from-accent-violet via-accent-fuchsia to-accent-cyan bg-[length:200%_100%] animate-shimmer'
                      : downloadStatus === STATUS.DONE
                      ? 'bg-gradient-to-r from-accent-emerald to-teal-400'
                      : 'progress-sheen bg-gradient-to-r from-accent-violet via-accent-fuchsia to-accent-cyan shadow-[0_0_16px_rgba(217,70,239,0.65)]'
                  }`}
                  style={{
                    width:
                      downloadStatus === STATUS.CONNECTING
                        ? '100%'
                        : `${Math.max(progress, downloadStatus === STATUS.DOWNLOADING ? 2 : 0)}%`,
                  }}
                />
              </div>

              <div className="p-4 sm:p-6 space-y-4">
                {loading && (
                  <div className="flex justify-center py-4">
                    <DownloadLoader size={90} label={status.label} />
                  </div>
                )}

                {/* Status + Live Percentage Header */}
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${status.badgeBg} text-lg`}>
                      {status.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className={`text-sm sm:text-base font-bold ${status.color}`}>{status.label}</p>
                        {streamInfo.total > 1 && downloadStatus === STATUS.DOWNLOADING && (
                          <span className="rounded-md border border-glass-white-12 bg-glass-white-5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                            Stream {streamInfo.index}/{streamInfo.total}
                          </span>
                        )}
                        <span className="rounded-md border border-glass-white-12 bg-glass-white-5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          {mediaType} · {formatChoice.toUpperCase()}
                        </span>
                      </div>
                      {mediaTitle && (
                        <p className="text-xs sm:text-sm font-medium text-slate-200 truncate mt-0.5" title={mediaTitle}>
                          {mediaTitle}
                        </p>
                      )}
                      <p className="text-xs text-slate-400 truncate mt-0.5">{status.text}</p>
                    </div>
                  </div>

                  {/* Right controls: Big real-time % + Cancel / New */}
                  <div className="flex items-center gap-3 shrink-0">
                    {downloadStatus !== STATUS.ERROR && (
                      <div className="text-right">
                        <span
                          data-testid="live-progress-percent"
                          className={`progress-percent text-xl sm:text-2xl font-extrabold tabular-nums tracking-tight ${
                            downloadStatus === STATUS.ERROR
                              ? 'text-red-400'
                              : downloadStatus === STATUS.DONE
                              ? 'text-accent-emerald'
                              : 'bg-gradient-to-r from-accent-cyan via-accent-fuchsia to-accent-pink bg-clip-text text-transparent'
                          }`}
                        >
                          {formatPercent(progress)}
                        </span>
                      </div>
                    )}

                    {loading && (
                      <button
                        type="button"
                        onClick={handleCancel}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-red-400 bg-red-500/10 border border-red-500/25 hover:bg-red-500/20 transition-colors cursor-pointer"
                      >
                        <svg className="w-3.5 h-3.5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                        Cancel
                      </button>
                    )}

                    {!loading && downloadStatus === STATUS.DONE && (
                      <button
                        type="button"
                        onClick={handleReset}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-300 bg-glass-white-8 border border-glass-white-12 hover:bg-glass-white-12 transition-colors cursor-pointer"
                      >
                        New
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Telemetry Chips */}
                {(totalBytes > 0 || downloadedBytes > 0 || formattedSpeed || formattedEta) && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {(downloadedBytes > 0 || totalBytes > 0) && (
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-glass-white-8 bg-glass-white-5 px-2.5 py-1 text-xs font-medium text-slate-300 tabular-nums">
                        <span className="text-slate-500">Size:</span>
                        {totalBytes > 0
                          ? `${formatBytes(downloadedBytes)} / ${formatBytes(totalBytes)}`
                          : formatBytes(downloadedBytes)}
                      </span>
                    )}
                    {formattedSpeed && downloadStatus === STATUS.DOWNLOADING && (
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-accent-cyan/20 bg-accent-cyan/8 px-2.5 py-1 text-xs font-medium text-accent-cyan tabular-nums">
                        <span>⚡ {formattedSpeed}</span>
                      </span>
                    )}
                    {formattedEta && downloadStatus === STATUS.DOWNLOADING && (
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-glass-white-8 bg-glass-white-5 px-2.5 py-1 text-xs font-medium text-slate-300 tabular-nums">
                        <span>⏱ {formattedEta}</span>
                      </span>
                    )}
                  </div>
                )}

                {/* Step indicators */}
                <div className="flex items-center gap-1.5 sm:gap-2 pt-1">
                  {[
                    { key: STATUS.CONNECTING, label: 'Connect' },
                    { key: STATUS.DOWNLOADING, label: 'Download' },
                    { key: STATUS.PROCESSING, label: 'Process' },
                    { key: STATUS.DONE, label: 'Done' },
                  ].map((step, idx) => {
                    const steps = [STATUS.CONNECTING, STATUS.DOWNLOADING, STATUS.PROCESSING, STATUS.DONE];
                    const currentIdx = steps.indexOf(downloadStatus);
                    const stepIdx = steps.indexOf(step.key);
                    const isActive = stepIdx === currentIdx;
                    const isComplete = stepIdx < currentIdx || downloadStatus === STATUS.DONE;
                    const isError = downloadStatus === STATUS.ERROR;

                    return (
                      <React.Fragment key={step.key}>
                        {idx > 0 && (
                          <div
                            className={`flex-1 h-0.5 rounded-full transition-colors duration-300 ${
                              isComplete
                                ? 'bg-accent-emerald/60'
                                : isError
                                ? 'bg-red-500/30'
                                : 'bg-glass-white-12'
                            }`}
                          />
                        )}
                        <div className="flex flex-col items-center gap-1">
                          <div
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold transition-all duration-300 ${
                              isComplete
                                ? 'bg-accent-emerald/20 text-accent-emerald border border-accent-emerald/40'
                                : isActive && !isError
                                ? 'bg-accent-fuchsia/20 text-accent-fuchsia border border-accent-fuchsia/50 animate-pulse shadow-[0_0_12px_rgba(217,70,239,0.45)]'
                                : isError && isActive
                                ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                                : 'bg-dark-900/60 text-slate-500 border border-glass-white-8'
                            }`}
                          >
                            {isComplete ? '✓' : idx + 1}
                          </div>
                          <span
                            className={`text-[10px] font-medium hidden sm:block ${
                              isComplete
                                ? 'text-accent-emerald/85'
                                : isActive
                                ? status.color
                                : 'text-slate-500'
                            }`}
                          >
                            {step.label}
                          </span>
                        </div>
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ── Idle Target Summary Card ── */}
          {downloadStatus === STATUS.IDLE && (
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-glass-white-8 bg-dark-800/50 backdrop-blur-xl p-4 sm:p-5 animate-fade-in">
              <div className="space-y-1">
                <h2 className="text-sm sm:text-base font-semibold text-slate-200 flex items-center gap-2">
                  <span className="inline-block w-2 h-2 rounded-full bg-accent-emerald animate-pulse" />
                  Ready for Download
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  Paste any supported link above to see live speed, ETA, and real-time progress.
                </p>
              </div>

              <div className="flex items-center gap-3 rounded-xl border border-glass-white-12 bg-dark-900/70 px-4 py-2.5 min-w-[140px] self-stretch sm:self-auto justify-between sm:justify-start">
                <div className="flex flex-col items-start gap-0.5">
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                    {mediaType === 'audio' ? 'Audio Output' : 'Video Output'}
                  </span>
                  <strong className="text-xs sm:text-sm font-bold text-slate-200 tracking-wide">
                    {formatChoice.toUpperCase()}
                  </strong>
                </div>
                <div className={`ml-auto w-8 h-8 rounded-lg flex items-center justify-center ${mediaType === 'audio' ? 'bg-accent-cyan/15 text-accent-cyan' : 'bg-accent-violet/15 text-accent-violet'}`}>
                  {mediaType === 'audio' ? (
                    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2z" /></svg>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /><path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>
          </>
        )}

        {isMobileApp && mobileTab === 'downloads' && (
          <DownloadHistory
            downloads={downloadHistory}
            onRemove={handleRemoveHistoryItem}
            onPlay={handlePlayHistoryItem}
            playback={activePlayback}
            playbackError={playbackError}
            historyError={historyError}
            onPlaybackError={handlePlaybackError}
            onClosePlayback={() => setActivePlayback(null)}
          />
        )}

        {isMobileApp && mobileTab === 'settings' && (
          <MobileAppSettings
            appearance={themePreference}
            onAppearanceChange={setThemePreference}
          />
        )}

        {isMobileApp && (
          <MobileAppNavigation
            activeTab={mobileTab}
            onTabChange={setMobileTab}
            downloadCount={downloadHistory.length}
          />
        )}

        <div className="main-bottom-line absolute inset-x-0 -bottom-px mx-auto h-px w-1/2 bg-gradient-to-r from-transparent via-accent-fuchsia/45 to-transparent" />

        {/* ── Footer ── */}
        <footer className="mt-7 sm:mt-9 text-center">
          <p className="text-[11px] text-slate-500 font-normal">&copy; 2026 OwnMedia. All Rights Reserved.</p>
        </footer>
      </div>
    </div>
    </>
  );
}

export default App;
