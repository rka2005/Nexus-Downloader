import React from 'react';

const LinkIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
  </svg>
);

const DownloadArrowIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 sm:w-5 sm:h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5m0 0l5-5m-5 5V3" />
  </svg>
);

const MEDIA_FORMATS = {
  video: [
    { value: 'mp4', label: 'MP4', hint: 'Universal' },
    { value: 'webm', label: 'WEBM', hint: 'Web / VP9' },
    { value: 'mkv', label: 'MKV', hint: 'Lossless' },
    { value: 'best', label: 'Best', hint: 'Max Quality' },
  ],
  audio: [
    { value: 'm4a', label: 'M4A', hint: 'AAC' },
    { value: 'mp3', label: 'MP3', hint: 'Universal' },
    { value: 'wav', label: 'WAV', hint: 'Studio' },
    { value: 'flac', label: 'FLAC', hint: 'Lossless' },
    { value: 'webm', label: 'WEBM', hint: 'Opus' },
    { value: 'best', label: 'Best', hint: 'Original' },
  ],
};

const DownloaderForm = ({
  url,
  setUrl,
  mediaType,
  setMediaType,
  formatChoice,
  setFormatChoice,
  handleFetchMedia,
  loading,
  offline = false,
  error,
}) => {
  const handlePaste = async () => {
    if (loading || !navigator.clipboard?.readText) return;
    try {
      const text = await navigator.clipboard.readText();
      if (text?.trim()) {
        setUrl(text.trim());
      }
    } catch {
      // Clipboard read permission denied; user can paste manually
    }
  };

  const handleMediaTypeChange = (nextType) => {
    if (loading || nextType === mediaType) return;
    setMediaType(nextType);
    setFormatChoice(nextType === 'audio' ? 'm4a' : 'mp4');
  };

  return (
    <form onSubmit={handleFetchMedia} className="space-y-5">
      {/* ── Media Type Segmented Control ── */}
      <div className="flex flex-col items-center gap-2">
        <div
          role="radiogroup"
          aria-label="Media type"
          className="inline-grid grid-cols-2 p-1 rounded-2xl border border-glass-white-12 bg-dark-800/80 backdrop-blur-md shadow-inner"
        >
          {[
            {
              value: 'video',
              label: 'Video',
              icon: (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              ),
            },
            {
              value: 'audio',
              label: 'Audio',
              icon: (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2z" />
                </svg>
              ),
            },
          ].map((option) => {
            const active = mediaType === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={loading}
                onClick={() => handleMediaTypeChange(option.value)}
                className={`media-type-option flex items-center justify-center gap-2 px-5 sm:px-7 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-250 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  active
                    ? 'btn-primary-gradient bg-gradient-to-r from-accent-violet to-accent-fuchsia text-white shadow-lg shadow-accent-violet/25'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {option.icon}
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Format Pills ── */}
      <div className="max-w-xl mx-auto">
        <div className="flex items-center justify-between mb-2 px-1">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
            Output Format
          </span>
          <span className="text-[11px] font-medium text-slate-500">
            {mediaType === 'video' ? 'High quality stream merge' : 'FFmpeg studio extraction'}
          </span>
        </div>
        <div
          role="radiogroup"
          aria-label="Output format"
          className={`grid gap-2 ${
            mediaType === 'video' ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3 sm:grid-cols-6'
          }`}
        >
          {MEDIA_FORMATS[mediaType].map((option) => {
            const active = formatChoice === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={loading}
                onClick={() => setFormatChoice(option.value)}
                className={`format-option group/pill relative flex flex-col items-center justify-center rounded-xl border px-2.5 py-2 transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  active
                    ? 'border-accent-fuchsia/60 bg-accent-violet/15 shadow-[0_0_20px_-6px_rgba(217,70,239,0.5)]'
                    : 'border-glass-white-12 bg-dark-800/60 hover:border-glass-white-20 hover:bg-dark-800/90'
                }`}
              >
                <span
                  className={`text-xs sm:text-sm font-bold tracking-wide ${
                    active ? 'text-accent-fuchsia' : 'text-slate-200'
                  }`}
                >
                  {option.label}
                </span>
                <span className="text-[10px] text-slate-500 leading-tight mt-0.5">
                  {option.hint}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="group relative max-w-xl mx-auto">
        <div className="url-glow absolute -inset-0.5 rounded-2xl bg-gradient-to-r from-accent-violet via-accent-fuchsia to-accent-pink opacity-0 blur-md transition-opacity duration-500 group-hover:opacity-35 group-focus-within:opacity-65" />

        <div className="relative flex items-center rounded-2xl border border-glass-white-12 bg-dark-900/90 backdrop-blur-md overflow-hidden transition-all duration-300 group-focus-within:border-accent-violet/50 shadow-lg shadow-black/20">
          <div className="flex items-center justify-center pl-4 pr-1 shrink-0">
            <LinkIcon />
          </div>

          <input
            id="url-input"
            type="text"
            name="url"
            placeholder="Paste YouTube, Instagram, Facebook or video URL..."
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={loading}
            className="flex-1 min-w-0 h-14 bg-transparent text-slate-200 placeholder-slate-500 text-sm sm:text-base font-normal outline-none px-2.5 disabled:opacity-50 disabled:cursor-not-allowed"
          />

          {/* Quick Paste / Clear action */}
          {!loading && (
            url ? (
              <button
                type="button"
                onClick={() => setUrl('')}
                title="Clear link"
                aria-label="Clear link"
                className="mr-1 px-2 py-1 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-200 hover:bg-glass-white-8 transition-colors cursor-pointer shrink-0"
              >
                Clear
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePaste}
                title="Paste from clipboard"
                aria-label="Paste from clipboard"
                className="mr-1 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-200 bg-glass-white-5 hover:bg-glass-white-12 border border-glass-white-8 transition-colors cursor-pointer shrink-0"
              >
                Paste
              </button>
            )
          )}

          {/* Submit button */}
          <button
            id="submit-button"
            type="submit"
            disabled={loading || offline}
            aria-describedby={offline ? 'offline-download-help' : undefined}
            className="download-submit btn-primary-gradient relative m-1.5 flex items-center justify-center gap-2 h-11 px-3.5 sm:px-5 rounded-xl bg-gradient-to-r from-accent-violet via-accent-fuchsia to-accent-pink text-white text-sm font-semibold shadow-lg shadow-accent-violet/25 transition-all duration-300 hover:brightness-110 hover:scale-[1.02] active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 cursor-pointer shrink-0"
          >
            {loading ? (
              <div className="w-5 h-5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
            ) : (
              <>
                <DownloadArrowIcon />
                <span className={offline ? '' : 'hidden sm:inline'}>{offline ? 'Offline' : 'Download'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {offline && (
        <p id="offline-download-help" className="max-w-xl mx-auto text-xs text-slate-400" role="status">
          You’re offline. Your saved library is still available to play.
        </p>
      )}

      {/* ── Error message ── */}
      {error && (
        <div
          id="form-error"
          role="alert"
          className="flex items-start gap-3 max-w-xl mx-auto rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-3 animate-fade-in"
        >
          <svg className="w-5 h-5 text-red-400 mt-0.5 shrink-0" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-.833-2.694-.833-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
          <p className="text-sm text-red-300/95 leading-relaxed">{error}</p>
        </div>
      )}
    </form>
  );
};

export default DownloaderForm;
