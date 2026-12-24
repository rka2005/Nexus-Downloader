import { useEffect, useMemo, useState } from 'react';
import './FestiveTheme.css';

/* ============================================================================
   TEMPORARY FESTIVE CONFIGURATION
   Change `mode` to:
   - 'christmas' : Force Dec 25 Merry Christmas theme
   - 'newyear'   : Force Jan 1 Happy New Year theme
   - 'auto'      : Auto-enable Dec 20–26 (Christmas) & Dec 31–Jan 3 (New Year)
   - 'off'       : Disable all festive UI & animations instantly
   ============================================================================ */
export const FESTIVE_CONFIG = {
  mode: 'christmas', // 'auto' | 'christmas' | 'newyear' | 'off'
  enableSnow: true, // Default snowfall
  enableSnowToggle: true, // Show/hide the temporary freeze snow leaf button
  enableIntroSleigh: true,
  enableSantaGuide: true,
  enableStickers: true,
  showIntroOncePerSession: true, // Set to false while testing to replay on every refresh
};

export function getActiveFestiveTheme(config = FESTIVE_CONFIG) {
  if (config.mode === 'off') return null;
  if (config.mode === 'christmas' || config.mode === 'newyear') return config.mode;

  const now = new Date();
  const month = now.getMonth(); // 0 = Jan, 11 = Dec
  const day = now.getDate();

  if (month === 11 && day >= 20 && day <= 26) return 'christmas';
  if ((month === 11 && day >= 31) || (month === 0 && day <= 3)) return 'newyear';
  return null;
}

const FESTIVE_COPY = {
  christmas: {
    badge: 'DEC 25 SPECIAL',
    title: 'Merry Christmas!',
    subtitle: 'Wishing you cozy offline listening and joyful moments with OwnMedia.',
    cta: 'Start Exploring',
    guideCta: "Take Santa's Tour",
    greeting: 'Ho Ho Ho! Merry Christmas!',
  },
  newyear: {
    badge: 'JAN 1 CELEBRATION',
    title: 'Happy New Year!',
    subtitle: 'Cheers to a fresh year of your personal media studio—anywhere, anytime.',
    cta: 'Let’s Celebrate',
    guideCta: 'See What’s Inside',
    greeting: 'Ho Ho Ho! Happy New Year!',
  },
};

const SANTA_GUIDE_STEPS = [
  {
    tab: 'home',
    title: 'Welcome to OwnMedia!',
    message:
      'Ho Ho Ho! Start on Home to save your favorite audio and video right to your personal studio.',
  },
  {
    tab: 'downloads',
    title: 'Offline Library',
    message:
      'Every saved file lives in Downloads so you can watch and listen offline—even from the North Pole!',
  },
  {
    tab: 'settings',
    title: 'Make It Yours',
    message:
      'Pop into Settings anytime to switch between Light, Dark, or Device appearance.',
  },
];

const TABS = [
  { id: 'home', label: 'Home' },
  { id: 'downloads', label: 'Downloads' },
  { id: 'settings', label: 'Settings' },
];

function TabIcon({ name }) {
  const paths = {
    home: 'm3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
    downloads: 'M12 3v12m-5-5 5 5 5-5M4 19h16',
    settings:
      'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-5v2m0 14v2m9-9h-2M5 12H3m15.36-6.36-1.42 1.42M7.06 16.94l-1.42 1.42m12.72 0-1.42-1.42M7.06 7.06 5.64 5.64',
    audio:
      'M9 18V5l12-2v13M9 18c0 1.1-1.3 2-3 2s-3-.9-3-2 1.3-2 3-2 3 .9 3 2Zm12-2c0 1.1-1.3 2-3 2s-3-.9-3-2 1.3-2 3-2 3 .9 3 2Z',
    video: 'M15 10l5-3v10l-5-3M4 7h11v10H4z',
  };

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

/* ============================================================================
   FESTIVE SVG STICKERS & ILLUSTRATIONS
   ============================================================================ */

function SantaHatSticker({ className = '' }) {
  return (
    <svg
      className={`festive-sticker-hat ${className}`}
      aria-hidden="true"
      viewBox="0 0 64 64"
      fill="none"
    >
      <path
        d="M12 40C16 20 30 10 46 14C52 15.5 56 20 55 26C48 22 40 24 38 30C44 33 48 37 50 41H12Z"
        fill="#D92D20"
      />
      <rect x="8" y="38" width="44" height="10" rx="5" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="1.5" />
      <circle cx="54" cy="25" r="5.5" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="1.5" />
    </svg>
  );
}

function ChristmasTreeSticker({ className = '' }) {
  return (
    <svg
      className={`festive-sticker-tree ${className}`}
      aria-hidden="true"
      viewBox="0 0 64 64"
      fill="none"
    >
      <path d="M32 6L34.5 11.5L40.5 12L36 16L37.5 22L32 19L26.5 22L28 16L23.5 12L29.5 11.5L32 6Z" fill="#FACC15" />
      <path d="M32 17L47 35H17L32 17Z" fill="#15803D" />
      <path d="M32 27L51 47H13L32 27Z" fill="#16A34A" />
      <path d="M32 36L54 55H10L32 36Z" fill="#15803D" />
      <rect x="27" y="54" width="10" height="7" rx="1.5" fill="#92400E" />
      <circle cx="27" cy="34" r="2.2" fill="#EF4444" />
      <circle cx="37" cy="40" r="2.2" fill="#FACC15" />
      <circle cx="24" cy="48" r="2.2" fill="#38BDF8" />
      <circle cx="40" cy="50" r="2.2" fill="#EF4444" />
    </svg>
  );
}

function NewYearSparkleSticker({ className = '' }) {
  return (
    <svg
      className={`festive-sticker-sparkle ${className}`}
      aria-hidden="true"
      viewBox="0 0 64 64"
      fill="none"
    >
      <path d="M32 6L36 24L54 28L36 32L32 50L28 32L10 28L28 24L32 6Z" fill="#FACC15" />
      <path d="M50 8L52 14L58 16L52 18L50 24L48 18L42 16L48 14L50 8Z" fill="#38BDF8" />
      <circle cx="16" cy="48" r="3.5" fill="#F43F5E" />
    </svg>
  );
}

function SantaSleighSvg() {
  return (
    <svg className="festive-sleigh-svg" viewBox="0 0 280 110" fill="none" aria-hidden="true">
      {/* Reins */}
      <path d="M122 52 Q165 65 210 48" stroke="#FDE047" strokeWidth="2" strokeDasharray="4 3" />
      {/* Reindeer */}
      <g className="festive-reindeer">
        <ellipse cx="222" cy="56" rx="18" ry="10" fill="#92400E" />
        <circle cx="242" cy="44" r="8" fill="#92400E" />
        <circle cx="251" cy="43" r="3" fill="#EF4444" /> {/* Rudolph nose */}
        <path d="M238 37L234 25M236 31L230 29M242 36L245 24M244 30L250 28" stroke="#D97706" strokeWidth="2" strokeLinecap="round" />
        <path d="M210 64L204 82M218 65L218 83M230 64L236 82" stroke="#78350F" strokeWidth="3" strokeLinecap="round" />
        <path d="M204 54L198 48" stroke="#FDE68A" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      {/* Sleigh Runner */}
      <path d="M26 84 H126 C138 84 146 76 144 68" stroke="#FACC15" strokeWidth="4" strokeLinecap="round" />
      <path d="M48 72 V84 M104 72 V84" stroke="#FACC15" strokeWidth="3.5" />
      {/* Gift Sack */}
      <circle cx="52" cy="50" r="16" fill="#15803D" />
      <path d="M44 36L52 40L60 36" stroke="#FACC15" strokeWidth="2.5" strokeLinecap="round" />
      {/* Sleigh Body */}
      <path d="M24 52 C24 72 40 76 62 76 H116 C128 76 134 66 130 54 H104 C98 62 84 62 74 52 H24Z" fill="#DC2626" />
      <path d="M26 56 H128" stroke="#FACC15" strokeWidth="3" strokeLinecap="round" />
      {/* Santa inside sleigh */}
      <circle cx="92" cy="42" r="11" fill="#FDBA74" />
      <path d="M82 44 C82 54 102 54 102 44 Z" fill="#FFFFFF" /> {/* Beard */}
      <circle cx="88" cy="40" r="1.4" fill="#1F2937" />
      <circle cx="96" cy="40" r="1.4" fill="#1F2937" />
      <path d="M81 36 C84 22 98 20 107 28 L101 36 Z" fill="#DC2626" />
      <rect x="79" y="34" width="25" height="4.5" rx="2.2" fill="#FFFFFF" />
      <circle cx="108" cy="29" r="3.5" fill="#FFFFFF" />
      {/* Magic stardust trail */}
      <circle cx="16" cy="60" r="3" fill="#FDE047" opacity="0.9" />
      <circle cx="6" cy="68" r="2" fill="#FFFFFF" opacity="0.8" />
      <circle cx="22" cy="44" r="2" fill="#38BDF8" opacity="0.85" />
    </svg>
  );
}

function SantaAvatarSvg() {
  return (
    <svg className="festive-santa-avatar" viewBox="0 0 80 80" fill="none" aria-hidden="true">
      {/* Body */}
      <rect x="20" y="48" width="40" height="26" rx="14" fill="#DC2626" />
      <rect x="20" y="60" width="40" height="6" fill="#1F2937" />
      <rect x="35" y="59" width="10" height="8" rx="1.5" fill="#FACC15" />
      {/* Waving Arm */}
      <g className="festive-santa-arm">
        <path d="M56 54 L69 40" stroke="#DC2626" strokeWidth="9" strokeLinecap="round" />
        <circle cx="71" cy="38" r="5" fill="#FFFFFF" />
      </g>
      {/* Head */}
      <circle cx="40" cy="35" r="15" fill="#FED7AA" />
      {/* Rosy cheeks & eyes */}
      <circle cx="34" cy="33" r="1.8" fill="#1F2937" />
      <circle cx="46" cy="33" r="1.8" fill="#1F2937" />
      <circle cx="30" cy="37" r="2.5" fill="#FCA5A5" opacity="0.8" />
      <circle cx="50" cy="37" r="2.5" fill="#FCA5A5" opacity="0.8" />
      {/* Beard & Mustache */}
      <path d="M25 37 C25 53 55 53 55 37 C50 42 30 42 25 37 Z" fill="#FFFFFF" />
      <path d="M32 39 Q40 43 48 39" stroke="#E5E7EB" strokeWidth="2" strokeLinecap="round" />
      <circle cx="40" cy="36" r="2.4" fill="#F87171" />
      {/* Hat */}
      <path d="M24 26 C27 10 47 8 59 18 C54 22 52 24 54 26 Z" fill="#DC2626" />
      <rect x="22" y="23" width="36" height="6.5" rx="3.2" fill="#FFFFFF" />
      <circle cx="60" cy="19" r="4.5" fill="#FFFFFF" />
    </svg>
  );
}

function FreezeSnowLeafSvg({ active }) {
  return (
    <svg
      className={`festive-frost-leaf-svg ${active ? 'is-frozen' : ''}`}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="frost-leaf-fill" x1="12" y1="52" x2="52" y2="10" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={active ? '#0284c7' : '#475569'} />
          <stop offset="55%" stopColor={active ? '#38bdf8' : '#64748b'} />
          <stop offset="100%" stopColor={active ? '#e0f2fe' : '#94a3b8'} />
        </linearGradient>
      </defs>

      {/* Frosted leaf silhouette */}
      <path
        d="M15 49C13 31 25 14 51 11C49 36 35 51 15 49Z"
        fill="url(#frost-leaf-fill)"
        stroke={active ? '#e0f2fe' : '#cbd5e1'}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />

      {/* Stem & icy central vein */}
      <path
        d="M11 53L44 19"
        stroke={active ? '#ffffff' : '#e2e8f0'}
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Crystalline frost veins (snowflake chevron branches) */}
      <path
        d="M22 42V32M22 42H32M30 34V25M30 34H39M38 26V19M38 26H45"
        stroke={active ? '#e0f2fe' : '#cbd5e1'}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Floating ice crystal sparkles when active */}
      {active && (
        <g className="festive-frost-crystals">
          <path d="M16 14V22M12 18H20" stroke="#bae6fd" strokeWidth="2" strokeLinecap="round" />
          <circle cx="51" cy="43" r="2.6" fill="#e0f2fe" />
          <circle cx="44" cy="51" r="1.8" fill="#7dd3fc" />
        </g>
      )}
    </svg>
  );
}

export function SnowToggleButton({ theme, enabled, onToggle }) {
  if (!theme || !FESTIVE_CONFIG.enableSnowToggle) return null;

  return (
    <button
      type="button"
      className={`festive-snow-toggle ${enabled ? 'is-active' : 'is-off'}`}
      aria-pressed={enabled}
      aria-label={enabled ? 'Turn off snowfall effect' : 'Turn on snowfall effect'}
      title={enabled ? 'Freeze Snow: ON' : 'Freeze Snow: OFF'}
      onClick={onToggle}
    >
      <span className="festive-snow-toggle-frost" aria-hidden="true" />
      <FreezeSnowLeafSvg active={enabled} />
      <span className="festive-snow-toggle-badge">{enabled ? 'Snow' : 'Off'}</span>
    </button>
  );
}

/* ============================================================================
   CONTINUOUS SNOWFALL OVERLAY
   ============================================================================ */

const SNOW_PREF_KEY = 'ownmedia_festive_snow_enabled';

export function FestiveSnowfall({ theme, enabled = true }) {
  const flakes = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        left: `${(i * 37) % 100}%`,
        size: 4 + (i % 5) * 2.2,
        duration: 7 + (i % 7) * 1.4,
        delay: -((i * 1.3) % 10),
        drift: i % 2 === 0 ? 18 : -18,
        opacity: 0.45 + (i % 4) * 0.14,
        isSparkle: theme === 'newyear' && i % 4 === 0,
      })),
    [theme]
  );

  if (!theme) return null;

  return (
    <div
      className={`festive-snow-layer ${enabled ? 'is-snowing' : 'is-paused'}`}
      aria-hidden="true"
    >
      {flakes.map((flake) => (
        <span
          key={flake.id}
          className={`festive-snowflake ${flake.isSparkle ? 'festive-snowflake--gold' : ''}`}
          style={{
            left: flake.left,
            width: `${flake.size}px`,
            height: `${flake.size}px`,
            opacity: flake.opacity,
            animationDuration: `${flake.duration}s`,
            animationDelay: `${flake.delay}s`,
            '--snow-drift': `${flake.drift}px`,
          }}
        />
      ))}
    </div>
  );
}

/* ============================================================================
   HOME INTRO: FLYING SANTA SLEIGH -> FALLING GIFT -> UNWRAP -> CELEBRATION
   ============================================================================ */

export function FestiveHomeIntro({ theme, activeTab, onStartGuide }) {
  const sessionKey = `ownmedia_festive_intro_seen_${theme}`;
  const [phase, setPhase] = useState('idle'); // 'idle' | 'sleigh' | 'unwrapping' | 'welcome' | 'exiting' | 'done'

  useEffect(() => {
    if (!theme || !FESTIVE_CONFIG.enableIntroSleigh || activeTab !== 'home') return;
    if (phase !== 'idle') return;

    if (FESTIVE_CONFIG.showIntroOncePerSession && typeof window !== 'undefined') {
      if (window.sessionStorage.getItem(sessionKey) === '1') {
        setPhase('done');
        return;
      }
      window.sessionStorage.setItem(sessionKey, '1');
    }

    setPhase('sleigh');
  }, [theme, activeTab, phase, sessionKey]);

  useEffect(() => {
    if (phase === 'sleigh') {
      const timer = window.setTimeout(() => setPhase('unwrapping'), 2600);
      return () => window.clearTimeout(timer);
    }
    if (phase === 'unwrapping') {
      const timer = window.setTimeout(() => setPhase('welcome'), 1250);
      return () => window.clearTimeout(timer);
    }
    if (phase === 'exiting') {
      const timer = window.setTimeout(() => setPhase('done'), 460);
      return () => window.clearTimeout(timer);
    }
  }, [phase]);

  if (!theme || phase === 'idle' || phase === 'done') return null;

  const copy = FESTIVE_COPY[theme];

  const handleClose = (openGuide = false) => {
    if (phase === 'exiting') return;
    setPhase('exiting');
    if (openGuide && onStartGuide) {
      window.setTimeout(() => onStartGuide(), 420);
    }
  };

  return (
    <div
      className={`festive-intro-backdrop festive-intro--${phase} festive-theme--${theme}`}
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
    >
      {/* Skip button during sleigh & unwrap */}
      {(phase === 'sleigh' || phase === 'unwrapping') && (
        <button
          type="button"
          className="festive-skip-btn"
          onClick={() => handleClose(false)}
        >
          Skip
        </button>
      )}

      {/* Phase 1: Flying Santa Sleigh + Dropping Gift */}
      {phase === 'sleigh' && (
        <div className="festive-sleigh-stage" aria-hidden="true">
          <div className="festive-sleigh-runner">
            <SantaSleighSvg />
          </div>
          <div className="festive-dropping-gift">
            <div className="festive-gift-box">
              <div className="festive-gift-lid">
                <span className="festive-gift-bow" />
              </div>
              <div className="festive-gift-body" />
            </div>
          </div>
        </div>
      )}

      {/* Phase 2: Gift Unwraps with Confetti Burst */}
      {phase === 'unwrapping' && (
        <div className="festive-unwrap-stage" aria-hidden="true">
          <div className="festive-confetti-burst">
            {Array.from({ length: 14 }, (_, idx) => (
              <span
                key={idx}
                className="festive-confetti-piece"
                style={{ '--angle': `${idx * (360 / 14)}deg`, '--delay': `${(idx % 3) * 0.05}s` }}
              />
            ))}
          </div>
          <div className="festive-gift-box festive-gift-box--open">
            <div className="festive-gift-lid festive-gift-lid--open">
              <span className="festive-gift-bow" />
            </div>
            <div className="festive-gift-body" />
            <div className="festive-gift-glow" />
          </div>
        </div>
      )}

      {/* Phase 3 & 4: Celebration Welcome Card + Exit Animation */}
      {(phase === 'welcome' || phase === 'exiting') && (
        <div className={`festive-welcome-card ${phase === 'exiting' ? 'is-exiting' : ''}`}>
          <div className="festive-welcome-stickers" aria-hidden="true">
            {theme === 'christmas' ? <ChristmasTreeSticker /> : <NewYearSparkleSticker />}
            <SantaHatSticker />
          </div>
          <p className="festive-welcome-badge">{copy.badge}</p>
          <h2 className="festive-welcome-title">{copy.title}</h2>
          <p className="festive-welcome-subtitle">{copy.subtitle}</p>
          <div className="festive-welcome-actions">
            {FESTIVE_CONFIG.enableSantaGuide && (
              <button
                type="button"
                className="festive-btn-primary"
                onClick={() => handleClose(true)}
              >
                {copy.guideCta}
              </button>
            )}
            <button
              type="button"
              className="festive-btn-secondary"
              onClick={() => handleClose(false)}
            >
              {copy.cta}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   ANIMATED SANTA FEATURE GUIDE MASCOT
   ============================================================================ */

export function SantaFeatureGuide({ theme, activeTab, onTabChange, forceOpenSignal }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (forceOpenSignal > 0) {
      setStepIndex(0);
      setIsExiting(false);
      setIsOpen(true);
    }
  }, [forceOpenSignal]);

  if (!theme || !FESTIVE_CONFIG.enableSantaGuide) return null;

  const step = SANTA_GUIDE_STEPS[stepIndex];
  const copy = FESTIVE_COPY[theme];

  const closeBubble = () => {
    setIsExiting(true);
    window.setTimeout(() => {
      setIsOpen(false);
      setIsExiting(false);
    }, 280);
  };

  const handleNext = () => {
    if (stepIndex < SANTA_GUIDE_STEPS.length - 1) {
      const next = stepIndex + 1;
      setStepIndex(next);
      if (onTabChange) onTabChange(SANTA_GUIDE_STEPS[next].tab);
    } else {
      closeBubble();
    }
  };

  const handlePrev = () => {
    if (stepIndex > 0) {
      const prev = stepIndex - 1;
      setStepIndex(prev);
      if (onTabChange) onTabChange(SANTA_GUIDE_STEPS[prev].tab);
    }
  };

  return (
    <aside className={`festive-santa-guide festive-theme--${theme}`} aria-label="Santa feature guide">
      {isOpen && (
        <div
          className={`festive-santa-bubble ${isExiting ? 'is-exiting' : ''}`}
          role="dialog"
          aria-label="OwnMedia festive feature tour"
        >
          <div className="festive-santa-bubble-head">
            <span className="festive-santa-step-pill">
              Tip {stepIndex + 1} / {SANTA_GUIDE_STEPS.length}
            </span>
            <button
              type="button"
              className="festive-santa-close"
              aria-label="Close Santa guide"
              onClick={closeBubble}
            >
              ×
            </button>
          </div>
          <p className="festive-santa-greeting">{copy.greeting}</p>
          <h3>{step.title}</h3>
          <p>{step.message}</p>
          <div className="festive-santa-bubble-actions">
            {stepIndex > 0 && (
              <button type="button" className="festive-link-btn" onClick={handlePrev}>
                Back
              </button>
            )}
            {activeTab !== step.tab && onTabChange && (
              <button
                type="button"
                className="festive-link-btn"
                onClick={() => onTabChange(step.tab)}
              >
                Show tab
              </button>
            )}
            <button type="button" className="festive-next-btn" onClick={handleNext}>
              {stepIndex === SANTA_GUIDE_STEPS.length - 1 ? 'Done!' : 'Next →'}
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        className={`festive-santa-launcher ${isOpen ? 'is-active' : ''}`}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Hide Santa feature guide' : 'Ask Santa to explain OwnMedia features'}
        onClick={() => (isOpen ? closeBubble() : setIsOpen(true))}
      >
        <SantaAvatarSvg />
        {!isOpen && <span className="festive-santa-tag">Guide</span>}
      </button>
    </aside>
  );
}

/* ============================================================================
   EXISTING OWNMEDIA COMPONENTS (ENHANCED WITH TEMPORARY FESTIVE STICKERS)
   ============================================================================ */

export function MobileAppHeader({ isOnline }) {
  const theme = getActiveFestiveTheme();
  const showStickers = Boolean(theme && FESTIVE_CONFIG.enableStickers);

  return (
    <header className={`mobile-app-header ${theme ? `mobile-app-header--${theme}` : ''}`}>
      <div className="mobile-app-identity">
        <div className="festive-logo-wrap">
          <img src="/favicon.svg" alt="" width="42" height="42" />
          {showStickers && <SantaHatSticker className="festive-logo-hat" />}
        </div>
        <div>
          <p className="mobile-app-brand">
            OwnMedia
            {showStickers && (
              <span className="festive-header-pill">
                {theme === 'christmas' ? 'Merry Christmas' : 'Happy New Year'}
              </span>
            )}
          </p>
          <p className="mobile-app-tagline">Your personal media studio</p>
        </div>
      </div>

      <div className="festive-header-right">
        {showStickers &&
          (theme === 'christmas' ? (
            <ChristmasTreeSticker className="festive-header-tree" />
          ) : (
            <NewYearSparkleSticker className="festive-header-tree" />
          ))}
        <p className={`mobile-connectivity ${isOnline ? 'is-online' : 'is-offline'}`} role="status">
          <span aria-hidden="true" />
          {isOnline ? 'Online mode' : 'Offline mode'}
        </p>
      </div>
    </header>
  );
}

export function MobileAppNavigation({ activeTab, onTabChange, downloadCount }) {
  const theme = getActiveFestiveTheme();
  const [guideOpenSignal, setGuideOpenSignal] = useState(0);
  const [snowEnabled, setSnowEnabled] = useState(() => {
    if (typeof window === 'undefined') return FESTIVE_CONFIG.enableSnow;
    const saved = window.localStorage.getItem(SNOW_PREF_KEY);
    return saved === null ? FESTIVE_CONFIG.enableSnow : saved === '1';
  });

  const handleToggleSnow = () => {
    setSnowEnabled((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(SNOW_PREF_KEY, next ? '1' : '0');
      }
      return next;
    });
  };

  return (
    <>
      <FestiveSnowfall theme={theme} enabled={snowEnabled} />

      <FestiveHomeIntro
        theme={theme}
        activeTab={activeTab}
        onStartGuide={() => setGuideOpenSignal((n) => n + 1)}
      />

      <SnowToggleButton
        theme={theme}
        enabled={snowEnabled}
        onToggle={handleToggleSnow}
      />

      <SantaFeatureGuide
        theme={theme}
        activeTab={activeTab}
        onTabChange={onTabChange}
        forceOpenSignal={guideOpenSignal}
      />

      <nav
        className={`mobile-tabbar ${theme ? `mobile-tabbar--${theme}` : ''}`}
        aria-label="Main navigation"
      >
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
                <span className="mobile-tab-badge" aria-hidden="true">
                  {downloadCount}
                </span>
              )}
              {theme && FESTIVE_CONFIG.enableStickers && activeTab === id && (
                <span className="festive-tab-spark" aria-hidden="true" />
              )}
            </span>
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </>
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
  const theme = getActiveFestiveTheme();
  const showStickers = Boolean(theme && FESTIVE_CONFIG.enableStickers);

  return (
    <section className="mobile-page" aria-labelledby="downloads-heading">
      <div className="mobile-page-heading">
        <p className="mobile-eyebrow">YOUR LIBRARY</p>
        <h1 id="downloads-heading" className="festive-heading-inline">
          Downloads
          {showStickers &&
            (theme === 'christmas' ? (
              <ChristmasTreeSticker className="festive-inline-sticker" />
            ) : (
              <NewYearSparkleSticker className="festive-inline-sticker" />
            ))}
        </h1>
        <p>Play your saved video and audio files offline. Source links are never added to your library.</p>
      </div>

      {historyError && (
        <p className="mobile-storage-error" role="alert">
          {historyError}
        </p>
      )}
      {playbackError && (
        <p className="mobile-storage-error" role="alert">
          {playbackError}
        </p>
      )}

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
          <span className="mobile-empty-icon festive-empty-icon-wrap">
            <TabIcon name="downloads" />
            {showStickers && <SantaHatSticker className="festive-empty-hat" />}
          </span>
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
                  <span>
                    {download.type === 'audio' ? 'Audio' : 'Video'} · {download.format.toUpperCase()} ·{' '}
                    {download.sizeLabel}
                  </span>
                  <time dateTime={download.downloadedAt}>{dateLabel}</time>
                  <span
                    className={
                      download.offlineAvailable ? 'mobile-offline-ready' : 'mobile-offline-missing'
                    }
                  >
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
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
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
  const theme = getActiveFestiveTheme();
  const showStickers = Boolean(theme && FESTIVE_CONFIG.enableStickers);

  return (
    <section className="mobile-page" aria-labelledby="settings-heading">
      <div className="mobile-page-heading">
        <p className="mobile-eyebrow">MAKE IT YOURS</p>
        <h1 id="settings-heading" className="festive-heading-inline">
          Settings
          {showStickers && <SantaHatSticker className="festive-inline-sticker" />}
        </h1>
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
        Offline copies are kept in OwnMedia on this device. Removing an item here does not delete the
        original file from your device’s Downloads folder.
      </p>
    </section>
  );
}