import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Bookmark, Check, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import {
  BOUQUETS,
  BOUQUET_IMAGES,
  BouquetId,
  FINALE_THEME,
  RIBBON_SWATCHES,
  WRAP_SWATCHES,
} from './data/bouquets';
import { EnvoiScene } from './scene/EnvoiScene';
import { soundEngine } from './audio/soundEngine';
import { Stamp } from './components/Stamp';

type DrawerKind = null | 'plates' | 'craft' | 'studio' | 'stack' | 'saved';

interface SavedStudy {
  uid: string;
  bouquetId: BouquetId;
  plateNumber: string;
  title: string;
  watermark: string;
  wrapColor: string;
  ribbonColor: string;
  density: 'Minimal' | 'Balanced' | 'Lush';
  label: string;
  caption: string;
}

export default function App() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<EnvoiScene | null>(null);

  const [loadPct, setLoadPct] = useState(0);
  const [introBursting, setIntroBursting] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0); // 0..5 = studies 01..06, 6 = SIX STUDIES, 7 = BUILT FOR THE BROWSER
  const [drawer, setDrawer] = useState<DrawerKind>(null);
  const [soundOn, setSoundOn] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Stage Lab / Studio controls
  const [labIdx, setLabIdx] = useState(0);
  const [labAccentBg, setLabAccentBg] = useState(BOUQUETS[0].wrapColor);
  const [labRibbon, setLabRibbon] = useState(BOUQUETS[0].ribbonColor);
  const [labDensity, setLabDensity] = useState<SavedStudy['density']>('Balanced');
  const [labLabel, setLabLabel] = useState('');
  const [labCaption, setLabCaption] = useState(BOUQUETS[0].cardReads.replace(/[“”]/g, ''));

  // Saved snapshots (replaces e-commerce bag!)
  const [saved, setSaved] = useState<SavedStudy[]>([]);
  const [snapshotCleared, setSnapshotCleared] = useState(false);

  const wheelLockRef = useRef(0);
  const touchStartYRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  }, []);

  // Boot Three.js WebGL stage once
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const engine = new EnvoiScene(host, {
      onLoadProgress: (pct) => setLoadPct(pct),
      onIntroBurstStart: () => setIntroBursting(true),
      onIntroComplete: () => setIntroDone(true),
    });
    sceneRef.current = engine;
    return () => {
      engine.dispose();
      sceneRef.current = null;
    };
  }, []);

  const goToSlide = useCallback((next: number) => {
    const clamped = Math.max(0, Math.min(7, next));
    setSlideIndex((prev) => {
      if (prev === clamped) return prev;
      soundEngine.play('petal_whoosh', { rateJitter: 0.08 });
      sceneRef.current?.setSlide(clamped);
      return clamped;
    });
  }, []);

  // Live ribbon tint preview inside the Stage Lab
  useEffect(() => {
    sceneRef.current?.tintBouquet(labIdx, labAccentBg, labRibbon);
  }, [labIdx, labAccentBg, labRibbon]);

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && drawer) {
        setDrawer(null);
        return;
      }
      if (!introDone || drawer) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        goToSlide(slideIndex + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        goToSlide(slideIndex - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [introDone, drawer, slideIndex, goToSlide]);

  // Smooth wheel pagination
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (!introDone || drawer) return;
      const now = performance.now();
      if (now - wheelLockRef.current < 620) return;
      if (Math.abs(e.deltaY) < 24 && Math.abs(e.deltaX) < 24) return;
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      goToSlide(delta > 0 ? slideIndex + 1 : slideIndex - 1);
      wheelLockRef.current = now;
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => window.removeEventListener('wheel', onWheel);
  }, [introDone, drawer, slideIndex, goToSlide]);

  const onTouchStart = (e: React.TouchEvent) => {
    if (!introDone || drawer) return;
    touchStartYRef.current = e.touches[0].clientY;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (!introDone || drawer || touchStartYRef.current === null) return;
    const dy = touchStartYRef.current - e.changedTouches[0].clientY;
    touchStartYRef.current = null;
    if (Math.abs(dy) > 45) {
      goToSlide(dy > 0 ? slideIndex + 1 : slideIndex - 1);
    }
  };

  const openDrawer = (kind: DrawerKind) => {
    setSnapshotCleared(false);
    setDrawer(kind);
    if (kind === 'plates') soundEngine.play('page_turn');
    else if (kind) soundEngine.play('paper_rustle');
  };

  const openStudioFor = (idx: number) => {
    const b = BOUQUETS[idx];
    setLabIdx(idx);
    setLabAccentBg(b.wrapColor);
    setLabRibbon(b.ribbonColor);
    setLabDensity('Balanced');
    setLabCaption(b.cardReads.replace(/[“”]/g, ''));
    goToSlide(idx);
    openDrawer('studio');
  };

  const handleToggleSound = async () => {
    const on = await soundEngine.toggle();
    setSoundOn(on);
    showToast(on ? 'Audio cues enabled' : 'Audio muted');
  };

  const saveCurrentStudy = () => {
    const spec = BOUQUETS[labIdx];
    const uid = `${spec.id}-${labRibbon}-${labDensity}-${labLabel}-${labCaption}`;
    setSaved((prev) => {
      if (prev.some((it) => it.uid === uid)) return prev;
      return [
        {
          uid,
          bouquetId: spec.id,
          plateNumber: spec.number,
          title: spec.label
            .toLowerCase()
            .replace(/\b\w/g, (c) => c.toUpperCase()),
          watermark: spec.watermark,
          wrapColor: labAccentBg,
          ribbonColor: labRibbon,
          density: labDensity,
          label: labLabel.trim() || `Study ${spec.number}`,
          caption: labCaption.trim() || spec.cardReads.replace(/[“”]/g, ''),
        },
        ...prev,
      ];
    });
    soundEngine.play('ribbon_snip');
    window.setTimeout(() => soundEngine.play('letter_seal'), 160);
    sceneRef.current?.triggerCelebrationBurst();
    setDrawer('saved');
    showToast(`Saved ${spec.watermark} preset`);
  };

  const activeBouquet = BOUQUETS[Math.min(slideIndex, BOUQUETS.length - 1)];
  const isFinale = slideIndex >= 6;

  const themeVars = useMemo(() => {
    if ((!introDone && !introBursting) || isFinale) {
      return {
        '--bg': FINALE_THEME.bg,
        '--bg-edge': FINALE_THEME.bgEdge,
        '--ink': FINALE_THEME.ink,
        '--muted': FINALE_THEME.muted,
        '--accent': FINALE_THEME.accent,
        '--watermark': 'rgba(36, 30, 28, 0.05)',
      } as React.CSSProperties;
    }
    return {
      '--bg': activeBouquet.bg,
      '--bg-edge': activeBouquet.bgEdge,
      '--ink': activeBouquet.ink,
      '--muted': activeBouquet.muted,
      '--accent': activeBouquet.accent,
      '--watermark': activeBouquet.watermarkColor,
    } as React.CSSProperties;
  }, [introDone, introBursting, isFinale, activeBouquet]);

  return (
    <div className="stage" style={themeVars} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      {/* Sunburst rays on Study 04 Nocturne */}
      <div className={`rays-overlay ${introDone && slideIndex === 3 ? 'is-active' : ''}`} />
      <div className="paper-grain" />

      {/* Ghost botanical watermark behind the study */}
      {introDone && !isFinale && (
        <div className="watermark" aria-hidden="true">
          {activeBouquet.watermark}
        </div>
      )}

      {/* Fullscreen Three.js WebGL Stage */}
      <div ref={hostRef} className={`webgl-host ${isFinale ? 'is-finale' : ''}`} />

      {/* Preloader overlay */}
      <div
        className={`preloader ${introDone || introBursting ? 'is-done' : ''}`}
        onClick={() => sceneRef.current?.skipIntro()}
        role="status"
        aria-live="polite"
      >
        <div className="preloader-wordmark">
          reverie<span className="brand-dot">.</span>
        </div>
        <div className="preloader-caption">
          PETALS OF REVERIE &nbsp;·&nbsp; {String(loadPct).padStart(3, '0')}
        </div>
        <button
          type="button"
          className="preloader-skip"
          onClick={(e) => {
            e.stopPropagation();
            sceneRef.current?.skipIntro();
          }}
        >
          Skip intro
        </button>
      </div>

      {/* Editorial HUD */}
      <div className="hud">
        {/* Top bar */}
        <header className={`topbar ${introDone ? 'is-visible' : ''}`}>
          <button
            type="button"
            className="brand hud-interactive"
            onClick={() => goToSlide(0)}
            onMouseEnter={() => soundEngine.play('hover_soft')}
          >
            reverie<span className="brand-dot">.</span>
          </button>

          <nav className="nav hud-interactive" aria-label="Primary">
            <button
              type="button"
              className="nav-link nav-hide-mobile"
              onClick={() => openDrawer('plates')}
              onMouseEnter={() => soundEngine.play('hover_soft')}
            >
              Plates
            </button>
            <button
              type="button"
              className="nav-link nav-hide-mobile"
              onClick={() => openDrawer('craft')}
              onMouseEnter={() => soundEngine.play('hover_soft')}
            >
              Craft
            </button>
            <button
              type="button"
              className="nav-link"
              onClick={() => openStudioFor(Math.min(slideIndex, 5))}
              onMouseEnter={() => soundEngine.play('hover_soft')}
            >
              Stage Lab
            </button>
            <button
              type="button"
              className="nav-link nav-hide-mobile"
              onClick={() => openDrawer('stack')}
              onMouseEnter={() => soundEngine.play('hover_soft')}
            >
              Stack
            </button>
            <button
              type="button"
              className="nav-link bag-btn"
              onClick={() => openDrawer('saved')}
              onMouseEnter={() => soundEngine.play('hover_soft')}
            >
              <span>Saved</span>
              <span className="bag-count">{saved.length}</span>
            </button>
            <button
              type="button"
              className={`sound-btn ${soundOn ? 'is-on' : ''}`}
              onClick={handleToggleSound}
              aria-label={soundOn ? 'Mute audio cues' : 'Enable audio cues'}
              title={soundOn ? 'Mute Earshot audio' : 'Enable subtle Earshot audio'}
            >
              {soundOn ? <Volume2 size={13} strokeWidth={1.6} /> : <VolumeX size={13} strokeWidth={1.6} />}
            </button>
          </nav>
        </header>

        {/* Active Study Slide (01..06) */}
        <main className={`letter-content ${!introDone || isFinale ? 'is-hidden' : ''}`}>
          <div className="letter-left hud-interactive">
            <div className="eyebrow">
              <span>PLATE {activeBouquet.number}</span>
              <span className="eyebrow-rule" />
              <span>{activeBouquet.label}</span>
            </div>

            <h1 className="headline">
              <span className="headline-line">{activeBouquet.titleLines[0]}</span>
              <span className="headline-line">{activeBouquet.titleLines[1]}</span>
              <span className="headline-italic">{activeBouquet.italicLine}</span>
            </h1>

            <p className="subtitle">{activeBouquet.subtitle}</p>

            <button
              type="button"
              className="send-cta"
              onClick={() => openStudioFor(Math.min(slideIndex, 5))}
              onMouseEnter={() => soundEngine.play('hover_soft')}
            >
              <span>OPEN IN STAGE LAB</span>
              <span className="send-price">{activeBouquet.number}</span>
              <span className="send-arrow" aria-hidden="true">
                <span className="send-arrow-line" />
                <ArrowRight size={13} strokeWidth={1.4} />
              </span>
            </button>
          </div>

          {/* Center stays clear for the hero botanical study */}
          <div aria-hidden="true" />

          <aside className="letter-right hud-interactive" aria-label="Study details">
            <div className="meta-block">
              <span className="meta-label">Specimens</span>
              <span className="meta-value">{activeBouquet.inTheLetter}</span>
            </div>
            <div className="meta-block">
              <span className="meta-label">Palette</span>
              <span className="meta-value">{activeBouquet.sentFor}</span>
            </div>
            <div className="meta-block">
              <span className="meta-label">Motion note</span>
              <span className="meta-quote">{activeBouquet.cardReads}</span>
            </div>
          </aside>
        </main>

        {/* Finale Stage 07 */}
        <section className={`finale-content ${introDone && slideIndex === 6 ? 'is-active' : ''}`} aria-hidden={slideIndex !== 6}>
          <h2 className="finale-headline">
            SIX STUDIES.
            <span className="finale-italic">One canvas.</span>
          </h2>
        </section>

        {/* Finale Stage 08 */}
        <section className={`finale-content ${introDone && slideIndex === 7 ? 'is-active' : ''}`} aria-hidden={slideIndex !== 7}>
          <h2 className="finale-headline">
            BUILT FOR
            <span className="finale-italic">the browser.</span>
          </h2>
          <p className="finale-sub">
            An interactive frontend & WebGL motion study crafted with Three.js, TypeScript, and procedural audio.
          </p>
          <button
            type="button"
            className="finale-pill"
            onClick={() => openStudioFor(0)}
            onMouseEnter={() => soundEngine.play('hover_soft')}
          >
            <span>OPEN STAGE LAB</span>
            <ArrowRight size={14} strokeWidth={1.4} />
          </button>
        </section>

        {introDone && !isFinale && (
          <div className="drag-hint">Drag to tilt · Scroll to explore</div>
        )}

        {/* Bottom bar */}
        <footer className={`bottombar ${introDone ? 'is-visible' : ''}`}>
          <div className="counter hud-interactive" aria-live="polite">
            <span className="counter-no">NO.</span>
            <span className="counter-cur">
              {isFinale ? '06' : activeBouquet.number}
            </span>
            <span className="counter-tot">/ 06</span>
          </div>

          <div className="progress-nav hud-interactive" role="navigation" aria-label="Study navigation">
            <button
              type="button"
              className="progress-arrow"
              disabled={slideIndex === 0}
              onClick={() => goToSlide(slideIndex - 1)}
              aria-label="Previous study"
            >
              <ArrowLeft size={14} strokeWidth={1.4} />
            </button>
            <div className="progress-dashes">
              {BOUQUETS.map((b, i) => (
                <button
                  key={b.id}
                  type="button"
                  className={`progress-dash ${Math.min(slideIndex, 5) === i && !isFinale ? 'is-active' : ''}`}
                  onClick={() => goToSlide(i)}
                  aria-label={`Go to plate ${b.number}: ${b.label}`}
                />
              ))}
            </div>
            <button
              type="button"
              className="progress-arrow is-primary"
              onClick={() => goToSlide(slideIndex < 7 ? slideIndex + 1 : 0)}
              aria-label={slideIndex < 7 ? 'Next study' : 'Return to first study'}
            >
              <ArrowRight size={14} strokeWidth={1.4} />
            </button>
          </div>

          <Stamp
            onClick={() => goToSlide(slideIndex < 7 ? slideIndex + 1 : 0)}
            label={slideIndex < 7 ? 'Next study' : 'Back to start'}
          />
        </footer>
      </div>

      {/* Plates Index Modal */}
      {drawer === 'plates' && (
        <div className="drawer-backdrop is-center" onClick={() => setDrawer(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Six botanical studies">
            <div className="drawer-head">
              <h2 className="drawer-title">Six Plates</h2>
              <button type="button" className="close-btn" onClick={() => setDrawer(null)} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <div className="letters-grid">
              {BOUQUETS.map((b, i) => (
                <button
                  key={b.id}
                  type="button"
                  className="letter-card"
                  style={{ background: b.bg, color: b.ink }}
                  onClick={() => {
                    goToSlide(i);
                    setDrawer(null);
                  }}
                >
                  <img
                    src={BOUQUET_IMAGES[b.id]}
                    alt={b.watermark}
                    style={{
                      width: '100%',
                      height: 150,
                      objectFit: 'contain',
                      marginBottom: '0.5rem',
                      filter: 'drop-shadow(0 8px 16px rgba(0,0,0,0.18))',
                    }}
                  />
                  <span className="letter-card-num">PLATE {b.number} · {b.label}</span>
                  <span className="letter-card-title" style={{ color: b.accent }}>
                    {b.italicLine}
                  </span>
                  <span className="letter-card-stems">{b.inTheLetter}</span>
                  <span className="letter-card-price">{b.watermark}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Craft Modal */}
      {drawer === 'craft' && (
        <div className="drawer-backdrop is-center" onClick={() => setDrawer(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Frontend craft breakdown">
            <div className="drawer-head">
              <h2 className="drawer-title">Interactive Craft</h2>
              <button type="button" className="close-btn" onClick={() => setDrawer(null)} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1.48rem', fontStyle: 'italic', lineHeight: 1.4, marginTop: 0 }}>
              A frontend engineering showcase pairing tactile editorial typography with real-time WebGL depth, directional particle storms, and restrained sound design.
            </p>
            <div className="letters-grid" style={{ marginTop: '1.5rem' }}>
              <div className="letter-card">
                <span className="letter-card-num">01 · Rendering</span>
                <span className="letter-card-title">Depth Stage</span>
                <span className="letter-card-stems">
                  Curved 3D portrait meshes layered between rear and foreground instanced petal pools, softly feathered DoF fly-bys, and Catmull-Rom satin ribbons.
                </span>
              </div>
              <div className="letter-card">
                <span className="letter-card-num">02 · Motion</span>
                <span className="letter-card-title">Physics & Input</span>
                <span className="letter-card-stems">
                  Wheel pagination, touch swipe, keyboard navigation, spring-back drag tilt, radial bloom intro, and reduced-motion accessibility support.
                </span>
              </div>
              <div className="letter-card">
                <span className="letter-card-num">03 · Audio</span>
                <span className="letter-card-title">Subtle Foley</span>
                <span className="letter-card-stems">
                  Opt-in Web Audio playback featuring paper slides, silk air sweeps, scissor snips, and a soft felt piano chord synthesized with Earshot.
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tech Stack Modal */}
      {drawer === 'stack' && (
        <div className="drawer-backdrop is-center" onClick={() => setDrawer(null)}>
          <div className="modal-panel" style={{ maxWidth: 580 }} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Technical stack">
            <div className="drawer-head">
              <h2 className="drawer-title">Technical Stack</h2>
              <button type="button" className="close-btn" onClick={() => setDrawer(null)} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <p className="field-label" style={{ marginTop: 0 }}>Core Frontend</p>
            <p style={{ fontSize: '0.9rem', lineHeight: 1.6, marginTop: 0 }}>
              <strong>React 18</strong>, <strong>TypeScript</strong>, and <strong>Vite</strong> with CSS custom-property theme morphing across all eight chapters, keyboard navigation, and zero external state libraries.
            </p>
            <p className="field-label" style={{ marginTop: '1.25rem' }}>WebGL & Assets</p>
            <p style={{ fontSize: '0.9rem', lineHeight: 1.6, marginTop: 0 }}>
              <strong>Three.js</strong> powers the perspective camera, three-point studio lighting, spline ribbons, and 850+ instanced curved petals textured via procedural HTML5 canvas alpha & vein maps.
            </p>
            <button type="button" className="primary-btn" style={{ marginTop: '1rem' }} onClick={() => openStudioFor(Math.min(slideIndex, 5))}>
              Try the Stage Lab
            </button>
          </div>
        </div>
      )}

      {/* Stage Lab Drawer */}
      {drawer === 'studio' && (
        <div className="drawer-backdrop" onClick={() => setDrawer(null)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Stage Lab">
            <div className="drawer-head">
              <h2 className="drawer-title">Stage Lab</h2>
              <button type="button" className="close-btn" onClick={() => setDrawer(null)} aria-label="Close">
                <X size={16} />
              </button>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="lab-plate">Active plate</label>
              <select
                id="lab-plate"
                className="field-select"
                value={labIdx}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setLabIdx(next);
                  setLabAccentBg(BOUQUETS[next].wrapColor);
                  setLabRibbon(BOUQUETS[next].ribbonColor);
                  setLabCaption(BOUQUETS[next].cardReads.replace(/[“”]/g, ''));
                  goToSlide(next);
                  soundEngine.play('paper_rustle');
                }}
              >
                {BOUQUETS.map((b, i) => (
                  <option key={b.id} value={i}>
                    PLATE {b.number} — {b.label} ({b.watermark})
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <span className="field-label">Atmosphere preset</span>
              <div className="swatch-row">
                {(['Minimal', 'Balanced', 'Lush'] as SavedStudy['density'][]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className="letter-card"
                    style={{
                      padding: '0.5rem 0.9rem',
                      background: labDensity === mode ? '#241e1c' : 'transparent',
                      color: labDensity === mode ? '#f4efe7' : '#241e1c',
                      fontSize: '0.74rem',
                    }}
                    onClick={() => {
                      setLabDensity(mode);
                      sceneRef.current?.triggerCelebrationBurst();
                      soundEngine.play('hover_soft');
                    }}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <span className="field-label">Swatch reference</span>
              <div className="swatch-row">
                {WRAP_SWATCHES.map((s) => (
                  <button
                    key={s.color}
                    type="button"
                    className={`swatch ${labAccentBg === s.color ? 'is-selected' : ''}`}
                    style={{ background: s.color }}
                    title={s.name}
                    aria-label={s.name}
                    onClick={() => {
                      setLabAccentBg(s.color);
                      soundEngine.play('paper_rustle');
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="field">
              <span className="field-label">3D silk ribbon tint (live)</span>
              <div className="swatch-row">
                {RIBBON_SWATCHES.map((s) => (
                  <button
                    key={s.color}
                    type="button"
                    className={`swatch ${labRibbon === s.color ? 'is-selected' : ''}`}
                    style={{ background: s.color }}
                    title={s.name}
                    aria-label={s.name}
                    onClick={() => {
                      setLabRibbon(s.color);
                      soundEngine.play('hover_soft');
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="lab-label">Preset title</label>
              <input
                id="lab-label"
                className="field-input"
                type="text"
                placeholder={`Study ${BOUQUETS[labIdx].number}`}
                value={labLabel}
                onChange={(e) => setLabLabel(e.target.value)}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="lab-caption">Technical annotation</label>
              <textarea
                id="lab-caption"
                className="field-textarea"
                rows={3}
                maxLength={140}
                value={labCaption}
                onChange={(e) => setLabCaption(e.target.value)}
              />
            </div>

            <div className="notecard-preview">
              <div className="notecard-to">{labLabel.trim() || `PLATE ${BOUQUETS[labIdx].number}`}</div>
              <p className="notecard-body">“{labCaption || 'Interactive botanical study.'}”</p>
              <span className="notecard-seal" style={{ background: labRibbon }} />
            </div>

            <button type="button" className="primary-btn" onClick={saveCurrentStudy}>
              Save Preset Snapshot
            </button>
          </div>
        </div>
      )}

      {/* Saved Presets Drawer */}
      {drawer === 'saved' && (
        <div className="drawer-backdrop" onClick={() => setDrawer(null)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Saved presets">
            <div className="drawer-head">
              <h2 className="drawer-title">Saved ({saved.length})</h2>
              <button type="button" className="close-btn" onClick={() => setDrawer(null)} aria-label="Close">
                <X size={16} />
              </button>
            </div>

            {snapshotCleared ? (
              <div style={{ textAlign: 'center', margin: 'auto 0', padding: '2rem 0' }}>
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: '999px',
                    background: '#241e1c',
                    color: '#f4efe7',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '1rem',
                  }}
                >
                  <Check size={22} />
                </div>
                <h3 className="drawer-title" style={{ marginBottom: '0.5rem' }}>Burst triggered.</h3>
                <p style={{ fontSize: '0.88rem', lineHeight: 1.55, color: 'rgba(36,30,28,0.68)' }}>
                  Watch the petal storm replay behind the drawer — your saved list is cleared for a fresh run.
                </p>
                <button type="button" className="primary-btn" style={{ marginTop: '1.5rem' }} onClick={() => setDrawer(null)}>
                  Back to showcase
                </button>
              </div>
            ) : saved.length === 0 ? (
              <div style={{ margin: 'auto 0', textAlign: 'center' }}>
                <Bookmark size={26} strokeWidth={1.2} style={{ opacity: 0.4, marginBottom: '0.75rem' }} />
                <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1.5rem', fontStyle: 'italic', marginTop: 0 }}>
                  No saved studies yet.
                </p>
                <button type="button" className="primary-btn" onClick={() => openStudioFor(Math.min(slideIndex, 5))}>
                  Open Stage Lab
                </button>
              </div>
            ) : (
              <>
                <div style={{ flex: 1 }}>
                  {saved.map((item) => (
                    <div key={item.uid} className="bag-item">
                      <div style={{ display: 'flex', gap: '0.9rem', alignItems: 'center' }}>
                        <img
                          src={BOUQUET_IMAGES[item.bouquetId]}
                          alt={item.watermark}
                          style={{
                            width: 58,
                            height: 76,
                            objectFit: 'contain',
                            flexShrink: 0,
                          }}
                        />
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          <div className="bag-item-top">
                            <span className="bag-item-name">{item.label}</span>
                            <span
                              style={{
                                width: 14,
                                height: 14,
                                borderRadius: '999px',
                                background: item.ribbonColor,
                                display: 'inline-block',
                              }}
                              title="Ribbon tint"
                            />
                          </div>
                          <span className="bag-item-meta">
                            Plate {item.plateNumber} · {item.watermark} · {item.density}
                          </span>
                          <span className="bag-item-note">“{item.caption}”</span>
                        </div>
                      </div>
                      <div className="qty-row">
                        <button
                          type="button"
                          className="nav-link"
                          style={{ fontSize: '0.68rem', letterSpacing: '0.14em', textTransform: 'uppercase' }}
                          onClick={() => {
                            const targetIdx = BOUQUETS.findIndex((b) => b.id === item.bouquetId);
                            if (targetIdx >= 0) {
                              goToSlide(targetIdx);
                              sceneRef.current?.tintBouquet(targetIdx, item.wrapColor, item.ribbonColor);
                              setDrawer(null);
                            }
                          }}
                        >
                          Apply preset
                        </button>
                        <button
                          type="button"
                          aria-label="Remove preset"
                          style={{ opacity: 0.55 }}
                          onClick={() => setSaved((prev) => prev.filter((p) => p.uid !== item.uid))}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="bag-footer">
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={() => {
                      soundEngine.play('letter_seal');
                      sceneRef.current?.triggerCelebrationBurst();
                      setSnapshotCleared(true);
                      setSaved([]);
                    }}
                  >
                    Trigger Petal Burst & Clear
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
