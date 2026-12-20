const TABS = [
  { id: 'home', label: 'Home' },
  { id: 'downloads', label: 'Downloads' },
  { id: 'settings', label: 'Settings' },
];

function TabIcon({ name }) {
  const paths = {
    home: 'm3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
    downloads: 'M12 3v12m-5-5 5 5 5-5M4 19h16',
    settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-5v2m0 14v2m9-9h-2M5 12H3m15.36-6.36-1.42 1.42M7.06 16.94l-1.42 1.42m12.72 0-1.42-1.42M7.06 7.06 5.64 5.64',
    audio: 'M9 18V5l12-2v13M9 18c0 1.1-1.3 2-3 2s-3-.9-3-2 1.3-2 3-2 3 .9 3 2Zm12-2c0 1.1-1.3 2-3 2s-3-.9-3-2 1.3-2 3-2 3 .9 3 2Z',
    video: 'M15 10l5-3v10l-5-3M4 7h11v10H4z',
  };

  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}

export function MobileAppHeader({ isOnline }) {
  return (
    <header className="mobile-app-header">
      <div className="mobile-app-identity">
        <img src="/favicon.svg" alt="" width="42" height="42" />
        <div>
          <p className="mobile-app-brand">OwnMedia</p>
          <p className="mobile-app-tagline">Your personal media studio</p>
        </div>
      </div>
      <p className={`mobile-connectivity ${isOnline ? 'is-online' : 'is-offline'}`} role="status">
        <span aria-hidden="true" />
        {isOnline ? 'Online mode' : 'Offline mode'}
      </p>
    </header>
  );
}

export function MobileAppNavigation({ activeTab, onTabChange, downloadCount }) {
  return (
    <nav className="mobile-tabbar" aria-label="Main navigation">
      {TABS.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          className="mobile-tab"
          aria-current={activeTab === id ? 'page' : undefined}
          onClick={() => onTabChange(id)}
        >
          <span className="mobile-tab-icon">
            <TabIcon name={id} />
            {id === 'downloads' && downloadCount > 0 && (
              <span className="mobile-tab-badge" aria-hidden="true">{downloadCount}</span>
            )}
          </span>
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}

export function DownloadHistory({
  downloads,
  onRemove,
  onPlay,
  playback,
  playbackError,
  historyError,
  onPlaybackError,
  onClosePlayback,
}) {
  return (
    <section className="mobile-page" aria-labelledby="downloads-heading">
      <div className="mobile-page-heading">
        <p className="mobile-eyebrow">YOUR LIBRARY</p>
        <h1 id="downloads-heading">Downloads</h1>
        <p>Play your saved video and audio files offline. Source links are never added to your library.</p>
      </div>

      {historyError && <p className="mobile-storage-error" role="alert">{historyError}</p>}
      {playbackError && <p className="mobile-storage-error" role="alert">{playbackError}</p>}

      {playback && (
        <div className="mobile-media-player" aria-labelledby="media-player-heading">
          <div className="mobile-player-heading">
            <div>
              <p className="mobile-eyebrow">PLAYING FROM YOUR DEVICE</p>
              <h2 id="media-player-heading">{playback.title}</h2>
            </div>
            <button type="button" className="mobile-close-player" onClick={onClosePlayback}>
              Close player
            </button>
          </div>
          {playback.type === 'audio' ? (
            <audio
              aria-label={`Audio player for ${playback.title}`}
              controls
              autoPlay
              preload="metadata"
              src={playback.url}
              onError={onPlaybackError}
            />
          ) : (
            <video
              aria-label={`Video player for ${playback.title}`}
              controls
              autoPlay
              playsInline
              preload="metadata"
              src={playback.url}
              onError={onPlaybackError}
            />
          )}
        </div>
      )}

      {downloads.length === 0 ? (
        <div className="mobile-empty-state">
          <span className="mobile-empty-icon"><TabIcon name="downloads" /></span>
          <h2>No downloads yet</h2>
          <p>Files you download with OwnMedia are saved here for offline playback.</p>
        </div>
      ) : (
        <ul className="mobile-download-list" aria-label="Completed downloads">
          {downloads.map((download) => {
            const title = download.title || download.filename;
            const downloadedDate = new Date(download.downloadedAt);
            const dateLabel = Number.isNaN(downloadedDate.getTime())
              ? 'Date unavailable'
              : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(downloadedDate);

            return (
              <li className="mobile-download-item" key={download.id}>
                <span className={`mobile-media-icon mobile-media-icon--${download.type}`}>
                  <TabIcon name={download.type === 'audio' ? 'audio' : 'video'} />
                </span>
                <div className="mobile-download-info">
                  <h2 title={title}>{title}</h2>
                  <p title={download.filename}>{download.filename}</p>
                  <span>{download.type === 'audio' ? 'Audio' : 'Video'} · {download.format.toUpperCase()} · {download.sizeLabel}</span>
                  <time dateTime={download.downloadedAt}>{dateLabel}</time>
                  <span className={download.offlineAvailable ? 'mobile-offline-ready' : 'mobile-offline-missing'}>
                    {download.offlineAvailable ? 'Available offline' : 'Offline copy unavailable'}
                  </span>
                </div>
                <div className="mobile-download-actions">
                  <button
                    type="button"
                    className="mobile-play-download"
                    disabled={!download.offlineAvailable}
                    aria-label={`Play ${title} offline`}
                    onClick={() => onPlay(download)}
                  >
                    Play
                  </button>
                  <button
                    type="button"
                    className="mobile-remove-download"
                    aria-label={`Remove ${title} and its offline copy from the OwnMedia library`}
                    onClick={() => onRemove(download)}
                  >
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3" />
                    </svg>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function MobileAppSettings({ appearance, onAppearanceChange }) {
  return (
    <section className="mobile-page" aria-labelledby="settings-heading">
      <div className="mobile-page-heading">
        <p className="mobile-eyebrow">MAKE IT YOURS</p>
        <h1 id="settings-heading">Settings</h1>
        <p>Choose how OwnMedia looks on this device.</p>
      </div>

      <fieldset className="mobile-settings-group">
        <legend>Appearance</legend>
        <p className="mobile-settings-description">Your choice is saved for your next visit.</p>
        {[
          { value: 'system', label: 'Use device setting', description: 'Match your phone appearance' },
          { value: 'light', label: 'Light', description: 'Bright and clear' },
          { value: 'dark', label: 'Dark', description: 'Easy on the eyes' },
        ].map((option) => (
          <label className="mobile-appearance-option" key={option.value}>
            <span className="mobile-radio-copy">
              <span>{option.label}</span>
              <span>{option.description}</span>
            </span>
            <input
              type="radio"
              name="appearance"
              value={option.value}
              checked={appearance === option.value}
              onChange={() => onAppearanceChange(option.value)}
            />
          </label>
        ))}
      </fieldset>

      <p className="mobile-settings-note">
        Offline copies are kept in OwnMedia on this device. Removing an item here does not delete the original file from your device’s Downloads folder.
      </p>
    </section>
  );
}
