import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, '..');
const scultaBin = join(rootDir, '..', 'sculta', 'sculta', 'bin', 'sculta.mjs');
const outDir = join(rootDir, 'public', 'models');
const previewDir = join(__dirname, 'sculta-previews');

mkdirSync(outDir, { recursive: true });
mkdirSync(previewDir, { recursive: true });

function runSculta(name, code, { scene = false, preview = true } = {}) {
  const scriptPath = join(previewDir, `${name}.sculta`);
  const glbPath = join(outDir, `${name}.glb`);
  const pngPath = join(previewDir, `${name}.png`);
  writeFileSync(scriptPath, code, 'utf8');

  const args = [
    scultaBin,
    'eval',
    '--strict',
    ...(scene ? ['--scene'] : []),
    '--out',
    glbPath,
    ...(preview ? ['--render', pngPath] : []),
    scriptPath,
  ];
  const output = execFileSync(process.execPath, args, { encoding: 'utf8' });
  console.log(`\n[sculta] ${name}.glb\n${output.trim()}`);
  if (!existsSync(glbPath)) {
    throw new Error(`Expected ${glbPath} to be created`);
  }
}

// ---------------------------------------------------------------------------
// 1. Sculpted Editorial Wrapping Paper Cone (wrap_outer.glb)
//    Layered pleated florist wrap with dramatic petal-like side wings,
//    snug cinched waist at z=0, and flared scalloped lower skirt.
// ---------------------------------------------------------------------------
const wrapOuterScript = `
# Florist outer wrapping cone — Z-up (auto-exported to Y-up GLB)
# Waist cinched at z = 0, upper floral collar rises to z = +1.55,
# flared skirt descends to z = -0.34.

# Outer sculptural wrap using smooth loft (crisp thin paper wall + tall asymmetric collar)
def pleated_ring(z_val, rx, ry, amp_r, freq, phase, y_shift, n) = [
  (
    (rx + amp_r * sin(freq * 2 * pi * i / n + phase) + amp_r * 0.36 * cos(2 * 2 * pi * i / n - 0.5)) * cos(2 * pi * i / n),
    (ry + amp_r * 0.78 * sin(freq * 2 * pi * i / n + phase)) * sin(2 * pi * i / n) + y_shift
  )
  for i in range(n)
]

_outer_solid = loft([
  (-0.28, pleated_ring(-0.28, 0.24, 0.20, 0.028, 6, 0.2, 0.00, 56)),
  (-0.12, pleated_ring(-0.12, 0.155, 0.135, 0.012, 6, 0.25, 0.00, 56)),
  ( 0.00, pleated_ring( 0.00, 0.128, 0.112, 0.007, 6, 0.30, 0.00, 56)),
  ( 0.24, pleated_ring( 0.24, 0.30, 0.23, 0.022, 5, 0.40, 0.03, 56)),
  ( 0.58, pleated_ring( 0.58, 0.59, 0.43, 0.056, 5, 0.55, 0.06, 56)),
  ( 0.96, pleated_ring( 0.96, 0.90, 0.64, 0.098, 5, 0.65, 0.11, 56)),
  ( 1.28, pleated_ring( 1.28, 1.10, 0.74, 0.128, 5, 0.75, 0.15, 56))
], segs=56)

# Hollow it with thin crisp florist paper thickness
_inner_cut = loft([
  (-0.34, pleated_ring(-0.34, 0.222, 0.184, 0.026, 6, 0.2, 0.00, 56)),
  (-0.12, pleated_ring(-0.12, 0.138, 0.120, 0.010, 6, 0.25, 0.00, 56)),
  ( 0.00, pleated_ring( 0.00, 0.112, 0.096, 0.006, 6, 0.30, 0.00, 56)),
  ( 0.24, pleated_ring( 0.24, 0.282, 0.212, 0.020, 5, 0.40, 0.03, 56)),
  ( 0.58, pleated_ring( 0.58, 0.572, 0.412, 0.052, 5, 0.55, 0.06, 56)),
  ( 0.96, pleated_ring( 0.96, 0.880, 0.620, 0.092, 5, 0.65, 0.11, 56)),
  ( 1.42, pleated_ring( 1.42, 1.115, 0.755, 0.120, 5, 0.75, 0.15, 56))
], segs=56)

wrap_outer = _outer_solid
  | cut(_inner_cut)
  | smooth(angle=55, weighted=true)
  | mat("linen_wrap", color=(0.94, 0.90, 0.84), metallic=0.0, roughness=0.88, double_sided=true)
`;

// ---------------------------------------------------------------------------
// 2. Inner Crisp Folded Tissue Collar (wrap_inner.glb)
// ---------------------------------------------------------------------------
const wrapInnerScript = `
def tissue_ring(rx, ry, amp_r, freq, phase, y_shift, n) = [
  (
    (rx + amp_r * sin(freq * 2 * pi * i / n + phase) + amp_r * 0.42 * sin(3 * 2 * pi * i / n + 1.1)) * cos(2 * pi * i / n),
    (ry + amp_r * 0.85 * sin(freq * 2 * pi * i / n + phase)) * sin(2 * pi * i / n) + y_shift
  )
  for i in range(n)
]

_t_out = loft([
  (0.08, tissue_ring(0.18, 0.15, 0.012, 8, 0.1, 0.00, 56)),
  (0.40, tissue_ring(0.42, 0.32, 0.032, 8, 0.2, 0.03, 56)),
  (0.78, tissue_ring(0.72, 0.52, 0.068, 7, 0.35, 0.06, 56)),
  (1.12, tissue_ring(0.94, 0.64, 0.095, 7, 0.50, 0.09, 56))
], segs=56)

_t_in = loft([
  (0.02, tissue_ring(0.15, 0.125, 0.008, 8, 0.1, 0.00, 56)),
  (0.40, tissue_ring(0.39, 0.295, 0.028, 8, 0.2, 0.03, 56)),
  (0.78, tissue_ring(0.69, 0.495, 0.062, 7, 0.35, 0.06, 56)),
  (1.26, tissue_ring(0.97, 0.67,  0.090, 7, 0.50, 0.09, 56))
], segs=56)

wrap_inner = _t_out
  | cut(_t_in)
  | smooth(angle=52, weighted=true)
  | mat("tissue_liner", color=(0.98, 0.96, 0.93), metallic=0.0, roughness=0.92, alpha=0.92, double_sided=true)
`;

// ---------------------------------------------------------------------------
// 3. Sculpted Satin Ribbon Bow + Knot + Flowing Tails (ribbon_bow.glb)
//    Note: Front of bouquet faces -Y in Sculta Z-up -> +Z in Three.js Y-up.
// ---------------------------------------------------------------------------
const ribbonBowScript = `
# Sculpted satin bow knot + wrap band + puffed loops + flowing tails
# Cross-section oriented thin in the bend plane so loops curve smoothly without miter pinch
_loop_prof = rect2d(0.028, 0.22, r=0.011, segs=6)
_tail_prof = rect2d(0.18, 0.022, r=0.009, segs=5)

# Wrap band cinching the waist around (0,0,0)
_band = pipe(0.155, 0.120, 0.19, segs=40)
  | scale(1.06, 0.92, 1.0)
  | align_z0(-0.095)

# Central gathered satin knot sitting on front (-Y in Sculta Z-up -> +Z in Three.js Y-up)
_knot = box(0.20, 0.12, 0.17, at=(0, -0.16, 0.0))
  | bevel(all, 0.05, segs=3)
  | subsurf(1, crease=true)

# Left puffed satin bow loop (smooth broad arched ellipse loop)
_loop_l = pipe(0.24, 0.214, 0.22, segs=36, axis=y)
  | scale(1.36, 1.0, 0.84)
  | rot(8, -10, 14)
  | move(-0.30, -0.185, 0.03)

# Right puffed satin bow loop
_loop_r = pipe(0.24, 0.214, 0.22, segs=36, axis=y)
  | scale(1.36, 1.0, 0.84)
  | rot(8, 10, -14)
  | move(0.30, -0.185, 0.03)

# Soft secondary inner loops for luxurious double-bow volume
_inner_l = pipe(0.185, 0.162, 0.16, segs=30, axis=y)
  | scale(1.28, 1.0, 0.76)
  | rot(12, -20, 26)
  | move(-0.24, -0.215, -0.04)

_inner_r = pipe(0.185, 0.162, 0.16, segs=30, axis=y)
  | scale(1.28, 1.0, 0.76)
  | rot(12, 20, -26)
  | move(0.24, -0.215, -0.04)

# Left flowing hanging tail
_tail_l_path = bezier([
  (-0.04, -0.17, -0.02),
  (-0.18, -0.24, -0.34),
  (-0.34, -0.18, -0.78),
  (-0.42, -0.22, -1.24)
], segs=16)
_tail_l = sweep(_tail_prof, _tail_l_path, scale_end=1.18, twist=26)

# Right flowing hanging tail
_tail_r_path = bezier([
  (0.04, -0.17, -0.02),
  (0.20, -0.23, -0.36),
  (0.31, -0.19, -0.82),
  (0.45, -0.17, -1.20)
], segs=16)
_tail_r = sweep(_tail_prof, _tail_r_path, scale_end=1.15, twist=-24)

ribbon_bow = _band
  | add(_knot)
  | add(_loop_l)
  | add(_loop_r)
  | add(_inner_l)
  | add(_inner_r)
  | add(_tail_l)
  | add(_tail_r)
  | smooth(angle=55, weighted=true)
  | mat("satin_ribbon", color=(0.74, 0.24, 0.24), metallic=0.08, roughness=0.34, double_sided=true)
`;

// ---------------------------------------------------------------------------
// 4. Hand-tied Organic Bouquet Stems Bundle (stems_bundle.glb)
// ---------------------------------------------------------------------------
const stemsScript = `
# 17 gracefully fanning cut stems tied tightly at waist z=0
def stem_path(i, n) = bezier([
  (0.032 * cos(2 * pi * i / n) * (0.45 + 0.55 * rand(i, 3)), 0.028 * sin(2 * pi * i / n) * (0.45 + 0.55 * rand(i, 4)), 0.36),
  (0.052 * cos(2 * pi * i / n) * (0.45 + 0.55 * rand(i, 5)), 0.042 * sin(2 * pi * i / n) * (0.45 + 0.55 * rand(i, 6)), 0.0),
  (0.105 * cos(2 * pi * i / n + 0.14) * (0.55 + 0.45 * rand(i, 7)), 0.082 * sin(2 * pi * i / n + 0.14) * (0.55 + 0.45 * rand(i, 8)), -0.45),
  (0.165 * cos(2 * pi * i / n + 0.25) * (0.55 + 0.55 * rand(i, 9)), 0.125 * sin(2 * pi * i / n + 0.25) * (0.55 + 0.55 * rand(i, 10)), -0.82 - 0.16 * rand(i, 11))
], segs=12)

_stems = [tube(stem_path(i, 17), r=0.019 + 0.006 * rand(i, 12)) for i in range(17)]
stems_bundle = union(_stems)
  | smooth(angle=50, weighted=true)
  | mat("fresh_stem", color=(0.35, 0.45, 0.22), metallic=0.0, roughness=0.78)
`;

runSculta('wrap_outer', wrapOuterScript);
runSculta('wrap_inner', wrapInnerScript);
runSculta('ribbon_bow', ribbonBowScript);
runSculta('stems_bundle', stemsScript);

// 5. Embossed botanical wax seal medallion (wax_seal.glb)
const waxSealScript = `
def seal_rim(r0, amp, freq, n) = [
  ((r0 + amp * sin(freq * 2 * pi * i / n)) * cos(2 * pi * i / n),
   (r0 + amp * sin(freq * 2 * pi * i / n)) * sin(2 * pi * i / n))
  for i in range(n)
]
_disk = extrude2d(seal_rim(0.125, 0.008, 11, 48), z0=-0.015, z1=0.015)
_rim = torus(0.095, 0.012, segs=36, rings=12) | move(0, 0, 0.014)
wax_seal = _disk
  | add(_rim)
  | rot(90, 0, 0)
  | smooth(angle=45, weighted=true)
  | mat("wax_seal", color=(0.56, 0.14, 0.16), metallic=0.12, roughness=0.42)
`;
runSculta('wax_seal', waxSealScript, { preview: false });

console.log('\n[sculta] All 5 hero bouquet GLB components built successfully!');
