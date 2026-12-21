import { useEffect, useMemo, useRef, useState } from 'react';

const TITLE = 'OWNMEDIA';
const isMobileApp = document.documentElement.dataset.appMode === 'mobile';

/* tiny seeded random so the layout is identical on every load */
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * <Loading />  - cinematic startup intro
 * Props:
 *   onFinish  optional callback fired once the exit animation is done
 */
function Loading({ onFinish }) {
  const [phase, setPhase] = useState('opening');
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;

  const stars = useMemo(() => {
    const r = seeded(7);
    return Array.from({ length: isMobileApp ? 18 : 70 }, () => ({
      x: r() * 100,
      y: r() * 100,
      s: 1 + r() * 2,
      d: r() * 3,
      t: 2 + r() * 3,
    }));
  }, []);

  const streaks = useMemo(() => {
    const r = seeded(21);
    const count = isMobileApp ? 10 : 32;
    return Array.from({ length: count }, (_, i) => ({
      a: (360 / count) * i + r() * 8,
      d: 38 + r() * 30,
      delay: 0.35 + r() * 0.7,
      len: 16 + r() * 28,
    }));
  }, []);

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const closeAt = reducedMotion ? 700 : isMobileApp ? 2750 : 4400;
    const endAt = reducedMotion ? 1050 : isMobileApp ? 3200 : 4850;

    const closingTimer = window.setTimeout(() => setPhase('closing'), closeAt);
    const closedTimer = window.setTimeout(() => {
      setPhase('closed');
      finishRef.current?.();
    }, endAt);

    return () => {
      window.clearTimeout(closingTimer);
      window.clearTimeout(closedTimer);
    };
  }, []);

  if (phase === 'closed') return null;

  return (
    <div
      className={`startup-splash${phase === 'closing' ? ' is-leaving' : ''}`}
      role="status"
      aria-live="polite"
      aria-label="Loading OwnMedia"
    >
      {/* ---------- background ---------- */}
      <div className="startup-bg" aria-hidden="true">
        <div className="startup-aurora startup-aurora--a" />
        <div className="startup-aurora startup-aurora--b" />
        {stars.map((st, i) => (
          <span
            key={i}
            className="startup-star"
            style={{
              left: `${st.x}%`,
              top: `${st.y}%`,
              width: st.s,
              height: st.s,
              animationDuration: `${st.t}s`,
              animationDelay: `${st.d}s`,
            }}
          />
        ))}
        <div className="startup-vignette" />
      </div>

      {/* ---------- logo stage ---------- */}
      <div className="startup-stage" aria-hidden="true">
        <div className="startup-rays" />
        <div className="startup-halo" />
        <div className="startup-flare" />

        {streaks.map((s, i) => (
          <span
            key={i}
            className="startup-streak"
            style={{
              '--a': `${s.a}deg`,
              '--d': `${s.d}vmax`,
              '--len': `${s.len}px`,
              animationDelay: `${s.delay}s`,
            }}
          />
        ))}

        <div className="startup-flash" />
        <span className="startup-shock" />
        <span className="startup-shock startup-shock--2" />

        <svg className="startup-logo" viewBox="0 0 120 120">
          <defs>
            <linearGradient id="ow-g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#8a3cff" />
              <stop offset="0.55" stopColor="#b83df2" />
              <stop offset="1" stopColor="#e040f0" />
            </linearGradient>
            <linearGradient id="ow-shine" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#fff" stopOpacity="0" />
              <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            <clipPath id="ow-arrow-clip">
              <rect x="0" y="22" width="120" height="62" />
            </clipPath>
            <clipPath id="ow-tile-clip">
              <rect width="120" height="120" rx="31" />
            </clipPath>
          </defs>

          <rect width="120" height="120" rx="31" fill="url(#ow-g)" />

          <g clipPath="url(#ow-arrow-clip)">
            <g className="startup-arrow">
              <line x1="60" y1="30" x2="60" y2="68" />
              <polyline points="44,54 60,70 76,54" />
            </g>
          </g>
          <line className="startup-tray" x1="38" y1="88" x2="82" y2="88" />

          <g clipPath="url(#ow-tile-clip)">
            <rect className="startup-shine" x="-60" y="-10" width="50" height="140" fill="url(#ow-shine)" />
          </g>
        </svg>
      </div>

      {/* ---------- title ---------- */}
      <div className="startup-copy">
        <span className="startup-title" aria-hidden="true">
          {[...TITLE].map((ch, i) => (
            <span key={i} className="startup-letter" style={{ '--i': i }}>
              {ch}
            </span>
          ))}
        </span>
        <span className="startup-line" aria-hidden="true" />
        <span className="startup-caption">YOUR PERSONAL MEDIA STUDIO</span>
      </div>

      <div className="startup-progress" aria-hidden="true">
        <span />
      </div>
    </div>
  );
}

export default Loading;