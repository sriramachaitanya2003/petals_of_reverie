import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Minus, Plus, Trash2, Volume2, VolumeX, X, Check } from 'lucide-react';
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

type DrawerKind = null | 'letters' | 'atelier' | 'composer' | 'delivery' | 'bag';

interface BagItem {
  uid: string;
  bouquetId: BouquetId;
  title: string;
  wrapColor: string;
  ribbonColor: string;
  size: 'Standard' | 'Generous' | 'Grand';
  to: string;
  note: string;
  unitPrice: number;
  qty: number;
}

const SIZE_MULTIPLIERS: Record<BagItem['size'], number> = {
  Standard: 0,
  Generous: 24,
  Grand: 52,
};

export default function App() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<EnvoiScene | null>(null);

  const [loadPct, setLoadPct] = useState(0);
  const [introBursting, setIntroBursting] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0); // 0..5 = bouquets, 6 = SIX LETTERS, 7 = WHAT WILL YOU SAY?
  const [drawer, setDrawer] = useState<DrawerKind>(null);
  const [soundOn, setSoundOn] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [orderPlaced, setOrderPlaced] = useState(false);

  // Composer state
  const [compIdx, setCompIdx] = useState(0);
  const [compWrap, setCompWrap] = useState(BOUQUETS[0].wrapColor);
  const [compRibbon, setCompRibbon] = useState(BOUQUETS[0].ribbonColor);
  const [compSize, setCompSize] = useState<BagItem['size']>('Standard');
  const [compTo, setCompTo] = useState('');
  const [compNote, setCompNote] = useState(BOUQUETS[0].cardReads.replace(/[“”]/g, ''));

  // Shopping bag state
  const [bag, setBag] = useState<BagItem[]>([]);

  const wheelLockRef = useRef(0);
  const touchStartYRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  }, []);

  // Boot Three.js + Sculta WebGL stage once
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

  // Keep 3D stage synced with slideIndex
  const goToSlide = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(7, next));
      setSlideIndex((prev) => {
        if (prev === clamped) return prev;
        soundEngine.play('petal_whoosh', { rateJitter: 0.08 });
        sceneRef.current?.setSlide(clamped);
        return clamped;
      });
    },
    [],
  );

  // Live atelier tint preview on the 3D bouquet
  useEffect(() => {
    sceneRef.current?.tintBouquet(compIdx, compWrap, compRibbon);
  }, [compIdx, compWrap, compRibbon]);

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

  // Smooth wheel scroll pagination
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (!introDone || drawer) return;
      const now = performance.now();
      if (now - wheelLockRef.current < 620) return;
      if (Math.abs(e.deltaY) < 24 && Math.abs(e.deltaX) < 24) return;
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (delta > 0) {
        goToSlide(slideIndex + 1);
      } else {
        goToSlide(slideIndex - 1);
      }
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
    setOrderPlaced(false);
    setDrawer(kind);
    if (kind === 'letters') soundEngine.play('page_turn');
    else if (kind) soundEngine.play('paper_rustle');
  };

  const openComposerFor = (idx: number) => {
    const b = BOUQUETS[idx];
    setCompIdx(idx);
    setCompWrap(b.wrapColor);
    setCompRibbon(b.ribbonColor);
    setCompSize('Standard');
    setCompNote(b.cardReads.replace(/[“”]/g, ''));
    goToSlide(idx);
    openDrawer('composer');
  };

  const handleToggleSound = async () => {
    const on = await soundEngine.toggle();
    setSoundOn(on);
    showToast(on ? 'Atelier sound on' : 'Sound muted');
  };

  const addCurrentToBag = () => {
    const spec = BOUQUETS[compIdx];
    const unitPrice = spec.price + SIZE_MULTIPLIERS[compSize];
    const uid = `${spec.id}-${compSize}-${compWrap}-${compRibbon}-${compNote}`;
    setBag((prev) => {
      const existing = prev.find((it) => it.uid === uid);
      if (existing) {
        return prev.map((it) => (it.uid === uid ? { ...it, qty: it.qty + 1 } : it));
      }
      return [
        ...prev,
        {
          uid,
          bouquetId: spec.id,
          title: spec.label
            .toLowerCase()
            .replace(/\b\w/g, (c) => c.toUpperCase()),
          wrapColor: compWrap,
          ribbonColor: compRibbon,
          size: compSize,
          to: compTo.trim() || 'You',
          note: compNote.trim() || spec.cardReads.replace(/[“”]/g, ''),
          unitPrice,
          qty: 1,
        },
      ];
    });
    soundEngine.play('ribbon_snip');
    window.setTimeout(() => soundEngine.play('letter_seal'), 160);
    sceneRef.current?.triggerCelebrationBurst();
    setDrawer('bag');
    showToast(`Added ${spec.watermark} to bag`);
  };

  const activeBouquet = BOUQUETS[Math.min(slideIndex, BOUQUETS.length - 1)];
  const isFinale = slideIndex >= 6;
  const bagCount = useMemo(() => bag.reduce((s, i) => s + i.qty, 0), [bag]);
  const bagTotal = useMemo(() => bag.reduce((s, i) => s + i.qty * i.unitPrice, 0), [bag]);

  // Dynamic CSS custom properties for silky color morphing across all 8 chapters
  // (transitions straight into deep emerald N° 01 the instant the intro Ranunculus bursts!)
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
      {/* Sunburst rays on N° 04 The Goodnight */}
      <div className={`rays-overlay ${introDone && slideIndex === 3 ? 'is-active' : ''}`} />
      <div className="paper-grain" />

      {/* Ghost botanical watermark behind 3D bouquet */}
      {introDone && !isFinale && (
        <div className="watermark" aria-hidden="true">
          {activeBouquet.watermark}
        </div>
      )}

      {/* Fullscreen Three.js + Sculta WebGL Stage */}
      <div ref={hostRef} className={`webgl-host ${isFinale ? 'is-finale' : ''}`} />

      {/* Preloader overlay */}
      <div
        className={`preloader ${introDone || introBursting ? 'is-done' : ''}`}
        onClick={() => sceneRef.current?.skipIntro()}
        role="status"
        aria-live="polite"
      >
        <div className="preloader-wordmark">
          envoi<span className="brand-dot">.</span>
        </div>
        <div className="preloader-caption">
          LETTERS, WRITTEN IN FLOWERS &nbsp;{String(loadPct).padStart(3, '0')}
        </div>
        <button
          type="button"
          className="preloader-skip"
          onClick={(e) => {
            e.stopPropagation();
            sceneRef.current?.skipIntro();
          }}
        >
          Enter atelier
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
            envoi<span className="brand-dot">.</span>
          </button>

          <nav className="nav hud-interactive" aria-label="Primary">
            <button
              type="button"
              className="nav-link nav-hide-mobile"
              onClick={() => openDrawer('letters')}
              onMouseEnter={() => soundEngine.play('hover_soft')}
            >
              Letters
            </button>
            <button
              type="button"
              className="nav-link nav-hide-mobile"
              onClick={() => openDrawer('atelier')}
              onMouseEnter={() => soundEngine.play('hover_soft')}
            >
              Atelier
            </button>
            <button
              type="button"
              className="nav-link"
              onClick={() => openComposerFor(Math.min(slideIndex, 5))}
              onMouseEnter={() => soundEngine.play('hover_soft')}
            >
              Write a bouquet
            </button>
            <button
              type="button"
              className="nav-link nav-hide-mobile"
              onClick={() => openDrawer('delivery')}
              onMouseEnter={() => soundEngine.play('hover_soft')}
            >
              Delivery
            </button>
            <button
              type="button"
              className="nav-link bag-btn"
              onClick={() => openDrawer('bag')}
              onMouseEnter={() => soundEngine.play('hover_soft')}
            >
              <span>Bag</span>
              <span className="bag-count">{bagCount}</span>
            </button>
            <button
              type="button"
              className={`sound-btn ${soundOn ? 'is-on' : ''}`}
              onClick={handleToggleSound}
              aria-label={soundOn ? 'Mute sound effects' : 'Enable sound effects'}
              title={soundOn ? 'Mute Earshot audio' : 'Enable subtle Earshot audio'}
            >
              {soundOn ? <Volume2 size={13} strokeWidth={1.6} /> : <VolumeX size={13} strokeWidth={1.6} />}
            </button>
          </nav>
        </header>

        {/* Active Bouquet Slide (01..06) */}
        <main className={`letter-content ${!introDone || isFinale ? 'is-hidden' : ''}`}>
          <div className="letter-left hud-interactive">
            <div className="eyebrow">
              <span>N° {activeBouquet.number}</span>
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
              onClick={() => openComposerFor(Math.min(slideIndex, 5))}
              onMouseEnter={() => soundEngine.play('hover_soft')}
            >
              <span>SEND THIS LETTER</span>
              <span className="send-price">€{activeBouquet.price}</span>
              <span className="send-arrow" aria-hidden="true">
                <span className="send-arrow-line" />
                <ArrowRight size={13} strokeWidth={1.4} />
              </span>
            </button>
          </div>

          {/* Center column stays intentionally clear for the live 3D bouquet */}
          <div aria-hidden="true" />

          <aside className="letter-right hud-interactive" aria-label="Bouquet details">
            <div className="meta-block">
              <span className="meta-label">In the letter</span>
              <span className="meta-value">{activeBouquet.inTheLetter}</span>
            </div>
            <div className="meta-block">
              <span className="meta-label">Sent for</span>
              <span className="meta-value">{activeBouquet.sentFor}</span>
            </div>
            <div className="meta-block">
              <span className="meta-label">The card reads</span>
              <span className="meta-quote">{activeBouquet.cardReads}</span>
            </div>
          </aside>
        </main>

        {/* Finale Stage 07: SIX LETTERS. Every feeling. */}
        <section className={`finale-content ${introDone && slideIndex === 6 ? 'is-active' : ''}`} aria-hidden={slideIndex !== 6}>
          <h2 className="finale-headline">
            SIX LETTERS.
            <span className="finale-italic">Every feeling.</span>
          </h2>
        </section>

        {/* Finale Stage 08: WHAT WILL you say? */}
        <section className={`finale-content ${introDone && slideIndex === 7 ? 'is-active' : ''}`} aria-hidden={slideIndex !== 7}>
          <h2 className="finale-headline">
            WHAT WILL
            <span className="finale-italic">you say?</span>
          </h2>
          <p className="finale-sub">
            Hand-tied in our atelier and delivered the same day, with your words on the card.
          </p>
          <button
            type="button"
            className="finale-pill"
            onClick={() => openComposerFor(0)}
            onMouseEnter={() => soundEngine.play('hover_soft')}
          >
            <span>WRITE YOUR LETTER</span>
            <ArrowRight size={14} strokeWidth={1.4} />
          </button>
        </section>

        {introDone && !isFinale && (
          <div className="drag-hint">Drag to turn · Scroll to read</div>
        )}

        {/* Bottom bar */}
        <footer className={`bottombar ${introDone ? 'is-visible' : ''}`}>
          <div className="counter hud-interactive" aria-live="polite">
            <span className="counter-no">N°</span>
            <span className="counter-cur">
              {isFinale ? '06' : activeBouquet.number}
            </span>
            <span className="counter-tot">/ 06</span>
          </div>

          <div className="progress-nav hud-interactive" role="navigation" aria-label="Letter navigation">
            <button
              type="button"
              className="progress-arrow"
              disabled={slideIndex === 0}
              onClick={() => goToSlide(slideIndex - 1)}
              aria-label="Previous letter"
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
                  aria-label={`Go to letter ${b.number}: ${b.label}`}
                />
              ))}
            </div>
            <button
              type="button"
              className="progress-arrow is-primary"
              onClick={() => goToSlide(slideIndex < 7 ? slideIndex + 1 : 0)}
              aria-label={slideIndex < 7 ? 'Next letter' : 'Return to first letter'}
            >
              <ArrowRight size={14} strokeWidth={1.4} />
            </button>
          </div>

          <Stamp
            onClick={() => goToSlide(slideIndex < 7 ? slideIndex + 1 : 0)}
            label={slideIndex < 7 ? 'Next chapter' : 'Back to start'}
          />
        </footer>
      </div>

      {/* Letters Index Modal */}
      {drawer === 'letters' && (
        <div className="drawer-backdrop is-center" onClick={() => setDrawer(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Six botanical letters">
            <div className="drawer-head">
              <h2 className="drawer-title">Six Letters</h2>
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
                  <span className="letter-card-num">N° {b.number} · {b.label}</span>
                  <span className="letter-card-title" style={{ color: b.accent }}>
                    {b.italicLine}
                  </span>
                  <span className="letter-card-stems">{b.inTheLetter}</span>
                  <span className="letter-card-price">€{b.price}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Atelier Modal */}
      {drawer === 'atelier' && (
        <div className="drawer-backdrop is-center" onClick={() => setDrawer(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="About the Atelier">
            <div className="drawer-head">
              <h2 className="drawer-title">The Atelier</h2>
              <button type="button" className="close-btn" onClick={() => setDrawer(null)} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1.5rem', fontStyle: 'italic', lineHeight: 1.4, marginTop: 0 }}>
              Every bouquet is tied to order from seasonal growers, wrapped in crisp cotton-linen paper, and sealed in poured wax alongside your handwritten card.
            </p>
            <div className="letters-grid" style={{ marginTop: '1.5rem' }}>
              <div className="letter-card">
                <span className="letter-card-num">01 · Geometry</span>
                <span className="letter-card-title">Sculpted Craft</span>
                <span className="letter-card-stems">
                  Wrapping cones, pleated tissue collars, double-loop satin bows, stem bundles, and wax seals sculpted parametrically with Sculta into watertight 3D models.
                </span>
              </div>
              <div className="letter-card">
                <span className="letter-card-num">02 · Soundscape</span>
                <span className="letter-card-title">Tactile Audio</span>
                <span className="letter-card-stems">
                  Optional subtle foley—paper slides, silk whooshes, ribbon snips, and a soft felt piano seal—generated offline with Earshot.
                </span>
              </div>
              <div className="letter-card">
                <span className="letter-card-num">03 · Delivery</span>
                <span className="letter-card-title">Same-Day Care</span>
                <span className="letter-card-stems">
                  Stems travel wrapped in chilled hydration pads so blooms open slowly across 7–10 days on your recipient’s table.
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delivery Modal */}
      {drawer === 'delivery' && (
        <div className="drawer-backdrop is-center" onClick={() => setDrawer(null)}>
          <div className="modal-panel" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Delivery details">
            <div className="drawer-head">
              <h2 className="drawer-title">Delivery & Care</h2>
              <button type="button" className="close-btn" onClick={() => setDrawer(null)} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <p className="field-label" style={{ marginTop: 0 }}>Same-day bicycle courier</p>
            <p style={{ fontSize: '0.9rem', lineHeight: 1.6, marginTop: 0 }}>
              Order before <strong>14:00</strong> for same-day hand delivery across Paris, London, Amsterdam, and Berlin. Morning (09–12), afternoon (12–16), and evening (16–20) windows available.
            </p>
            <p className="field-label" style={{ marginTop: '1.25rem' }}>Care ritual</p>
            <p style={{ fontSize: '0.9rem', lineHeight: 1.6, marginTop: 0 }}>
              Trim stems 2 cm at an angle, place in cool fresh water away from direct radiators, and refresh every two days to keep ranunculus, dahlias, and anemones luminous.
            </p>
            <button type="button" className="primary-btn" style={{ marginTop: '1rem' }} onClick={() => openComposerFor(Math.min(slideIndex, 5))}>
              Write a bouquet now
            </button>
          </div>
        </div>
      )}

      {/* Write a Bouquet Composer Drawer */}
      {drawer === 'composer' && (
        <div className="drawer-backdrop" onClick={() => setDrawer(null)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Write a bouquet">
            <div className="drawer-head">
              <h2 className="drawer-title">Write a Bouquet</h2>
              <button type="button" className="close-btn" onClick={() => setDrawer(null)} aria-label="Close">
                <X size={16} />
              </button>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="comp-bouquet">Choose your letter</label>
              <select
                id="comp-bouquet"
                className="field-select"
                value={compIdx}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setCompIdx(next);
                  setCompWrap(BOUQUETS[next].wrapColor);
                  setCompRibbon(BOUQUETS[next].ribbonColor);
                  setCompNote(BOUQUETS[next].cardReads.replace(/[“”]/g, ''));
                  goToSlide(next);
                  soundEngine.play('paper_rustle');
                }}
              >
                {BOUQUETS.map((b, i) => (
                  <option key={b.id} value={i}>
                    N° {b.number} — {b.label} ({b.watermark}) · €{b.price}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <span className="field-label">Bouquet fullness</span>
              <div className="swatch-row">
                {(['Standard', 'Generous', 'Grand'] as BagItem['size'][]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    className="letter-card"
                    style={{
                      padding: '0.5rem 0.9rem',
                      background: compSize === sz ? '#241e1c' : 'transparent',
                      color: compSize === sz ? '#f4efe7' : '#241e1c',
                      fontSize: '0.74rem',
                    }}
                    onClick={() => {
                      setCompSize(sz);
                      soundEngine.play('hover_soft');
                    }}
                  >
                    {sz} {SIZE_MULTIPLIERS[sz] > 0 ? `+€${SIZE_MULTIPLIERS[sz]}` : ''}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <span className="field-label">Wrapping paper</span>
              <div className="swatch-row">
                {WRAP_SWATCHES.map((s) => (
                  <button
                    key={s.color}
                    type="button"
                    className={`swatch ${compWrap === s.color ? 'is-selected' : ''}`}
                    style={{ background: s.color }}
                    title={s.name}
                    aria-label={s.name}
                    onClick={() => {
                      setCompWrap(s.color);
                      soundEngine.play('paper_rustle');
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="field">
              <span className="field-label">Silk ribbon & wax seal (updates live in 3D)</span>
              <div className="swatch-row">
                {RIBBON_SWATCHES.map((s) => (
                  <button
                    key={s.color}
                    type="button"
                    className={`swatch ${compRibbon === s.color ? 'is-selected' : ''}`}
                    style={{ background: s.color }}
                    title={s.name}
                    aria-label={s.name}
                    onClick={() => {
                      setCompRibbon(s.color);
                      soundEngine.play('hover_soft');
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="comp-to">Recipient</label>
              <input
                id="comp-to"
                className="field-input"
                type="text"
                placeholder="For Clara"
                value={compTo}
                onChange={(e) => setCompTo(e.target.value)}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="comp-note">Your words on the card</label>
              <textarea
                id="comp-note"
                className="field-textarea"
                rows={3}
                maxLength={140}
                value={compNote}
                onChange={(e) => setCompNote(e.target.value)}
              />
            </div>

            <div className="notecard-preview">
              <div className="notecard-to">FOR {compTo.trim() || 'YOU'}</div>
              <p className="notecard-body">“{compNote || 'Written in flowers.'}”</p>
              <span className="notecard-seal" style={{ background: compRibbon }} />
            </div>

            <button type="button" className="primary-btn" onClick={addCurrentToBag}>
              Seal & Add to Bag — €{BOUQUETS[compIdx].price + SIZE_MULTIPLIERS[compSize]}
            </button>
          </div>
        </div>
      )}

      {/* Bag Slide-Over Drawer */}
      {drawer === 'bag' && (
        <div className="drawer-backdrop" onClick={() => setDrawer(null)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Your bag">
            <div className="drawer-head">
              <h2 className="drawer-title">Your Bag ({bagCount})</h2>
              <button type="button" className="close-btn" onClick={() => setDrawer(null)} aria-label="Close">
                <X size={16} />
              </button>
            </div>

            {orderPlaced ? (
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
                <h3 className="drawer-title" style={{ marginBottom: '0.5rem' }}>Sealed & scheduled.</h3>
                <p style={{ fontSize: '0.88rem', lineHeight: 1.55, color: 'rgba(36,30,28,0.68)' }}>
                  Your botanical letter is being hand-tied in our atelier now. (Demo checkout — no payment was charged.)
                </p>
                <button type="button" className="primary-btn" style={{ marginTop: '1.5rem' }} onClick={() => setDrawer(null)}>
                  Continue browsing
                </button>
              </div>
            ) : bag.length === 0 ? (
              <div style={{ margin: 'auto 0', textAlign: 'center' }}>
                <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1.5rem', fontStyle: 'italic' }}>
                  No letters waiting yet.
                </p>
                <button type="button" className="primary-btn" onClick={() => openComposerFor(Math.min(slideIndex, 5))}>
                  Write your first bouquet
                </button>
              </div>
            ) : (
              <>
                <div style={{ flex: 1 }}>
                  {bag.map((item) => (
                    <div key={item.uid} className="bag-item">
                      <div style={{ display: 'flex', gap: '0.9rem', alignItems: 'center' }}>
                        <img
                          src={BOUQUET_IMAGES[item.bouquetId]}
                          alt={item.title}
                          style={{
                            width: 58,
                            height: 76,
                            objectFit: 'contain',
                            flexShrink: 0,
                          }}
                        />
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          <div className="bag-item-top">
                            <span className="bag-item-name">{item.title}</span>
                            <span>€{item.unitPrice * item.qty}</span>
                          </div>
                          <span className="bag-item-meta">
                            {item.size} · For {item.to}
                          </span>
                          <span className="bag-item-note">“{item.note}”</span>
                        </div>
                      </div>
                      <div className="qty-row">
                        <div className="qty-controls">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() =>
                              setBag((prev) =>
                                prev
                                  .map((p) => (p.uid === item.uid ? { ...p, qty: p.qty - 1 } : p))
                                  .filter((p) => p.qty > 0),
                              )
                            }
                          >
                            <Minus size={12} />
                          </button>
                          <span>{item.qty}</span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            onClick={() =>
                              setBag((prev) =>
                                prev.map((p) => (p.uid === item.uid ? { ...p, qty: p.qty + 1 } : p)),
                              )
                            }
                          >
                            <Plus size={12} />
                          </button>
                        </div>
                        <button
                          type="button"
                          aria-label="Remove item"
                          style={{ opacity: 0.55 }}
                          onClick={() => setBag((prev) => prev.filter((p) => p.uid !== item.uid))}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="bag-footer">
                  <div className="subtotal-row">
                    <span>Subtotal</span>
                    <span className="subtotal-price">€{bagTotal}</span>
                  </div>
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={() => {
                      soundEngine.play('letter_seal');
                      sceneRef.current?.triggerCelebrationBurst();
                      setOrderPlaced(true);
                      setBag([]);
                    }}
                  >
                    Send these letters · €{bagTotal}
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
