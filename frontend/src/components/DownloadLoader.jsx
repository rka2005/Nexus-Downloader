import "./DownloadLoader.css";

const PARTICLES = [
  { x: -46, delay: 0.0, size: 5 },
  { x: -28, delay: 0.5, size: 4 },
  { x: -10, delay: 1.1, size: 6 },
  { x: 12, delay: 0.3, size: 4 },
  { x: 30, delay: 0.9, size: 5 },
  { x: 48, delay: 1.4, size: 4 },
];

/**
 * <DownloadLoader />
 *
 * Props:
 *  - progress   number 0-100 (optional). Leave undefined for an indeterminate loader.
 *  - label      text under the icon (default "Downloading")
 *  - size       icon size in px (default 120)
 *  - fullscreen true = centered dark overlay covering the page
 */
export default function DownloadLoader({
  progress,
  label = "Downloading",
  size = 120,
  fullscreen = false,
}) {
  const hasProgress = typeof progress === "number";
  const pct = hasProgress ? Math.min(100, Math.max(0, Math.round(progress))) : null;

  const loader = (
    <div className="dl-wrap" style={{ "--dl-size": `${size}px` }} role="status" aria-live="polite">
      <div className="dl-stage">
        {/* soft pulsing glow */}
        <div className="dl-glow" />

        {/* spinning gradient ring */}
        <div className="dl-ring" />

        {/* ripple rings fired when arrow lands */}
        <span className="dl-ripple" />
        <span className="dl-ripple dl-ripple--2" />

        {/* particles */}
        {PARTICLES.map((p, i) => (
          <span
            key={i}
            className="dl-particle"
            style={{
              "--x": `${p.x}%`,
              "--delay": `${p.delay}s`,
              "--s": `${p.size}px`,
            }}
          />
        ))}

        {/* the icon tile */}
        <div className="dl-tile">
          <svg viewBox="0 0 120 120" className="dl-svg" aria-hidden="true">
            <defs>
              <clipPath id="dl-clip">
                <rect x="0" y="22" width="120" height="62" />
              </clipPath>
            </defs>

            <g clipPath="url(#dl-clip)">
              <g className="dl-arrow">
                <line x1="60" y1="30" x2="60" y2="68" />
                <polyline points="44,54 60,70 76,54" />
              </g>
            </g>

            <line className="dl-tray" x1="38" y1="88" x2="82" y2="88" />
          </svg>

          {/* shine sweep */}
          <div className="dl-shine" />
        </div>
      </div>

      <div className="dl-text">
        <span className="dl-label">{label}</span>
        <span className="dl-dots">
          <i /><i /><i />
        </span>
        {hasProgress && <span className="dl-pct">{pct}%</span>}
      </div>

      {hasProgress && (
        <div className="dl-bar">
          <div className="dl-bar-fill" style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );

  return fullscreen ? <div className="dl-overlay">{loader}</div> : loader;
}