import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createTimeline, utils } from 'animejs';

/** Imperative handle so the page's hero timeline can punctuate the 3D model. */
export interface Camera3DApi {
  /** Fire the shutter: flash plane + lens punch + button press. */
  flash: () => void;
  /** Pointer parallax, in normalised -1..1 screen space. */
  look: (x: number, y: number) => void;
}

interface Camera3DProps {
  onReady?: (api: Camera3DApi) => void;
}

/** The model's resting scale. Every transient tween multiplies this, never replaces it. */
const BASE_SCALE = 0.74;

/**
 * Lens barrel profile, revolved about the optical axis. `x` is radius, `y` is
 * distance forward from the body's front face, both in scene units. The steps
 * are what catch the light as distinct rings -- a plain cylinder has nothing to
 * catch. No point sits at radius 0, so both ends stay open: the back is buried
 * in the shell and the front is capped by the glass, and a cap at either end
 * would only be wasted triangles.
 *
 * Points are DUPLICATED at every diameter step. LatheGeometry averages each
 * interior vertex normal across its two adjoining segments, weighted by segment
 * length, so a single point at a shoulder renders as a soft one-vertex gradient
 * -- every machined edge comes out looking melted, which would have made this
 * lathe read worse than the stacked cylinders it replaces. A duplicated point
 * gives each side its own normal and a crisp crease. (A zero-length segment
 * yields a zero vector, and Vector3.normalize divides by `length() || 1`, so
 * the duplicates are safe rather than NaN.)
 */
const BARREL_PROFILE: [number, number][] = [
  [0.62, -0.08], // buried in the shell, so you never see into the open rear
  [0.62, 0.0], // mount flange base
  [0.66, 0.05], // flange lip
  [0.66, 0.12], // flange face
  [0.66, 0.12],
  [0.575, 0.17], // step in
  [0.575, 0.17],
  [0.575, 0.38], // aperture ring
  [0.575, 0.38],
  [0.615, 0.42], // knurl ring start
  [0.615, 0.42],
  [0.615, 0.63], // knurl ring end
  [0.615, 0.63],
  [0.565, 0.67], // step
  [0.565, 0.67],
  [0.565, 0.88], // focus ring
  [0.565, 0.88],
  [0.6, 0.93], // front flare
  [0.6, 1.06], // filter shoulder
  [0.6, 1.06],
  [0.555, 1.11], // rim chamfer
  [0.495, 1.15], // front rim
];

/** A rounded rectangle in the XY plane, for extruding plates with a real bevel. */
function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/**
 * A horizontal slab with bevelled edges, returned with its underside at y = 0 so
 * the caller can seat it with a single translate.
 *
 * ExtrudeGeometry's bevel is ADDITIVE on every axis -- a shape extruded by
 * `depth` with `bevelThickness` b measures `depth + 2b` through the extrusion
 * and `w + 2b` across it (measured against r160: a 2.0 shape at depth 0.2 and
 * bevel 0.018 came back 2.036 wide and 0.236 thick). So the caller passes the
 * finished outside dimensions and this subtracts the bevel back off, which is
 * the only way a plate lands where the elevation says it does.
 */
function bevelledSlab(w: number, d: number, thickness: number, radius: number, bevel: number) {
  const shape = roundedRectShape(w - bevel * 2, d - bevel * 2, Math.max(0.001, radius - bevel));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 10,
  });
  // Extrusion runs along +Z and spans [-bevel, thickness - bevel]; rotate it onto
  // +Y, then lift by the bevel so the underside lands exactly on y = 0.
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevel, 0);
  return geo;
}

export function Camera3D({ onReady }: Camera3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Renderer
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    // Scene
    const scene = new THREE.Scene();

    /*
     * Image-based lighting. Without this there is nothing for a metal or a
     * clearcoat to reflect, so every polished surface renders as flat grey no
     * matter how good the geometry is -- it was the single biggest reason this
     * model read as plastic. RoomEnvironment is a neutral studio box; PMREM
     * prefilters it into the roughness mip chain.
     *
     * The renderer argument is NOT optional in r160: the constructor uses it to
     * pick its emissive intensity, and omitting it drops from 900 to 5, which
     * leaves the map almost black.
     */
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment(renderer);
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // Camera — zoomed out for breathing room (was too tight at 5.15)
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0.9, 6.35);

    /*
     * Lights, rebalanced for IBL. The old rig had no environment, so it leaned on
     * a bright hemisphere plus a 2.2 key to fake ambient bounce; with a real env
     * map that double-counts and washes the model out.
     *
     * Note scene.environmentIntensity does not exist until r163, so the strength
     * of the env contribution is set per material via envMapIntensity.
     */
    const dir = new THREE.DirectionalLight(0xfff0e6, 1.4);
    dir.position.set(3.5, 5, 3);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.near = 0.5;
    dir.shadow.camera.far = 20;
    dir.shadow.camera.left = -4;
    dir.shadow.camera.right = 4;
    dir.shadow.camera.top = 4;
    dir.shadow.camera.bottom = -4;
    dir.shadow.bias = -0.0005;
    scene.add(dir);

    const rim = new THREE.PointLight(0xff3b6b, 6, 8);
    rim.position.set(-2.5, 2, -1.5);
    scene.add(rim);

    const fill = new THREE.DirectionalLight(0xc8d8ff, 0.35);
    fill.position.set(-3, 2.5, 2);
    scene.add(fill);

    // Ground catcher (soft contact shadow)
    const groundGeo = new THREE.CircleGeometry(2.2, 64);
    const groundMat = new THREE.ShadowMaterial({ opacity: 0.22 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.85;
    ground.receiveShadow = true;
    scene.add(ground);

    // Subtle ground gradient disk
    const gradCanvas = document.createElement('canvas');
    gradCanvas.width = 256;
    gradCanvas.height = 256;
    const gctx = gradCanvas.getContext('2d')!;
    const grad = gctx.createRadialGradient(128, 128, 20, 128, 128, 128);
    grad.addColorStop(0, 'rgba(255,59,107,0.18)');
    grad.addColorStop(0.45, 'rgba(139,92,246,0.12)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 256, 256);
    const gradTex = new THREE.CanvasTexture(gradCanvas);
    gradTex.colorSpace = THREE.SRGBColorSpace;
    const gradMat = new THREE.MeshBasicMaterial({
      map: gradTex,
      transparent: true,
      depthWrite: false,
    });
    const gradMesh = new THREE.Mesh(new THREE.CircleGeometry(2.6, 64), gradMat);
    gradMesh.rotation.x = -Math.PI / 2;
    gradMesh.position.y = -0.84;
    scene.add(gradMesh);

    // Camera rig
    const rig = new THREE.Group();
    scene.add(rig);

    // Tilt rig slightly for photogenic angle
    rig.rotation.x = 0.08;

    const cameraGroup = new THREE.Group();
    // Smaller so it breathes inside the paper - was 0.88 still tight
    cameraGroup.scale.setScalar(BASE_SCALE);
    rig.add(cameraGroup);

    /*
     * Pebbled leatherette grain, as a bump map. A real camera covering is the
     * one surface here that should NOT be smooth, and a fine bump is what stops
     * the shell reading as a moulded plastic slab under the new env map.
     */
    const grainCanvas = document.createElement('canvas');
    grainCanvas.width = 128;
    grainCanvas.height = 128;
    const grctx = grainCanvas.getContext('2d')!;
    grctx.fillStyle = '#808080';
    grctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 1100; i++) {
      const gx = Math.random() * 128;
      const gy = Math.random() * 128;
      const gr = 0.8 + Math.random() * 1.7;
      grctx.beginPath();
      grctx.arc(gx, gy, gr, 0, Math.PI * 2);
      grctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.32)' : 'rgba(0,0,0,0.32)';
      grctx.fill();
    }
    const grainTex = new THREE.CanvasTexture(grainCanvas);
    grainTex.wrapS = THREE.RepeatWrapping;
    grainTex.wrapT = THREE.RepeatWrapping;
    grainTex.repeat.set(7, 5);

    // Materials
    const shellMat = new THREE.MeshPhysicalMaterial({
      color: 0x1b1922,
      roughness: 0.85,
      metalness: 0.0,
      clearcoat: 0.25,
      clearcoatRoughness: 0.6,
      bumpMap: grainTex,
      bumpScale: 0.015,
      envMapIntensity: 1.0,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xd8d3dd,
      metalness: 1.0,
      roughness: 0.18,
      envMapIntensity: 1.4,
    });
    const barrelMat = new THREE.MeshStandardMaterial({
      color: 0x15131a,
      metalness: 0.65,
      roughness: 0.3,
      envMapIntensity: 1.0,
    });
    const knurlMat = new THREE.MeshStandardMaterial({
      color: 0x17151d,
      metalness: 0.65,
      roughness: 0.45,
      envMapIntensity: 1.0,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xff3b6b,
      roughness: 0.35,
      metalness: 0.15,
      envMapIntensity: 1.0,
    });
    const blackMat = new THREE.MeshStandardMaterial({
      color: 0x0d0c11,
      roughness: 0.6,
      metalness: 0.2,
    });
    /*
     * The coated front element. `iridescence` is the thin-film term -- it is what
     * produces the magenta/cyan bloom a real multi-coated lens throws, and it is
     * doing the job the old fake white CircleGeometry highlight used to fake.
     */
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x05060b,
      roughness: 0.05,
      metalness: 0.0,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      // Dialled well back from a first pass at 1.0 / IOR 1.9, which turned the
      // element into a glowing pink marble and swallowed the barrel rings behind
      // it. Coating should be a hint of colour at grazing angles, not the subject.
      iridescence: 0.45,
      iridescenceIOR: 1.35,
      iridescenceThicknessRange: [200, 500],
      // Kept high: the element is dark and nearly flat, so essentially all of
      // its read comes from the env reflection. Dropping this to 0.9 alongside
      // the flatter cap turned it into a black hole with no specular at all.
      envMapIntensity: 1.5,
    });

    // --- Body ---------------------------------------------------------------
    // One filleted shell replaces body + front plate + top plate. The fillet is
    // the whole point: a 90-degree edge has no curved highlight to catch.
    const shell = new THREE.Mesh(new RoundedBoxGeometry(2.2, 1.45, 1.0, 6, 0.11), shellMat);
    shell.castShadow = true;
    shell.receiveShadow = true;
    cameraGroup.add(shell);

    // Chrome top plate, 2.16 x 0.98 x 0.18, underside at y 0.64 (top face 0.82,
    // which is what the shutter button's press travel is measured against).
    const topPlateGeo = bevelledSlab(2.16, 0.98, 0.18, 0.09, 0.016);
    topPlateGeo.translate(0, 0.64, 0);
    const topPlate = new THREE.Mesh(topPlateGeo, chromeMat);
    topPlate.castShadow = true;
    cameraGroup.add(topPlate);

    // Base plate
    const baseGeo = bevelledSlab(2.14, 0.96, 0.11, 0.08, 0.014);
    baseGeo.translate(0, -0.725, 0);
    const basePlate = new THREE.Mesh(baseGeo, blackMat);
    basePlate.castShadow = true;
    cameraGroup.add(basePlate);

    // Viewfinder hump + chrome cap
    const humpGeo = bevelledSlab(0.9, 0.85, 0.22, 0.07, 0.014);
    humpGeo.translate(0, 0.82, -0.05);
    const hump = new THREE.Mesh(humpGeo, shellMat);
    hump.castShadow = true;
    cameraGroup.add(hump);

    const humpCap = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.045, 0.87, 2, 0.016), chromeMat);
    humpCap.position.set(0, 1.062, -0.05);
    humpCap.castShadow = true;
    cameraGroup.add(humpCap);

    // Hot shoe
    const shoe = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.08, 0.42, 2, 0.02), blackMat);
    shoe.position.set(0, 1.125, -0.05);
    cameraGroup.add(shoe);

    // --- Top controls -------------------------------------------------------
    // Domed shutter button. The press travel (y 0.78 -> 0.82) is a contract the
    // shutter timeline depends on, so the mesh keeps its name and its rest pose.
    const shutterProfile = [
      [0.165, 0.0],
      [0.165, 0.045],
      [0.155, 0.068],
      [0.112, 0.085],
      [0.058, 0.093],
      [0.0, 0.096],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const shutterBtn = new THREE.Mesh(new THREE.LatheGeometry(shutterProfile, 48), accentMat);
    shutterBtn.position.set(0.75, 0.82, -0.15);
    shutterBtn.castShadow = true;
    cameraGroup.add(shutterBtn);

    const shutterCollar = new THREE.Mesh(new THREE.RingGeometry(0.168, 0.21, 48), chromeMat);
    shutterCollar.rotation.x = -Math.PI / 2;
    shutterCollar.position.set(0.75, 0.822, -0.15);
    cameraGroup.add(shutterCollar);

    // Mode dial
    const dialProfile = [
      [0.2, 0.0],
      [0.2, 0.07],
      [0.185, 0.088],
      [0.12, 0.098],
      [0.0, 0.102],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const dial = new THREE.Mesh(new THREE.LatheGeometry(dialProfile, 48), chromeMat);
    dial.position.set(-0.75, 0.82, -0.15);
    dial.castShadow = true;
    cameraGroup.add(dial);

    // --- Lens ---------------------------------------------------------------
    /*
     * Everything lens-shaped lives in a group whose local +Y IS the optical axis
     * (rotation.x = +PI/2 maps local +Y onto world +Z, verified against r160).
     * That means the lathe, the knurl ring and the front element are all authored
     * in one space where the axis is simply "up", instead of each mesh carrying
     * its own rotateX.
     */
    const lensGroup = new THREE.Group();
    lensGroup.position.set(0, -0.05, 0.5);
    lensGroup.rotation.x = Math.PI / 2;
    cameraGroup.add(lensGroup);

    // 64 segments, not 96: the duplicated crease points above each emit a ring of
    // zero-area triangles, and at the barrel's on-screen size (~110px across)
    // 64 is already under 2px per facet, so the saving is free.
    const barrelGeo = new THREE.LatheGeometry(
      BARREL_PROFILE.map(([r, y]) => new THREE.Vector2(r, y)),
      64,
    );
    const barrel = new THREE.Mesh(barrelGeo, barrelMat);
    barrel.castShadow = true;
    lensGroup.add(barrel);

    /*
     * Knurled grip ring: ribs as a single InstancedMesh, so it is one draw call.
     * A smooth cylinder never reads as grip at hero scale.
     *
     * Each rib is a box whose local +Z (its depth) must point radially outward.
     * A Y rotation by a maps +Z to (sin a, 0, cos a); the outward direction at
     * angle t is (cos t, 0, sin t); so a = PI/2 - t.
     *
     * 48 ribs rather than 72: the barrel is ~110px across in the hero, so 72
     * puts each visible rib near 3px and they shimmer against the constant
     * auto-spin. Fewer, slightly deeper ribs read as knurling instead of noise.
     */
    const RIB_COUNT = 48;
    const knurl = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.02, 0.2, 0.04),
      knurlMat,
      RIB_COUNT,
    );
    const ribMatrix = new THREE.Matrix4();
    const ribPos = new THREE.Vector3();
    const ribQuat = new THREE.Quaternion();
    const ribEuler = new THREE.Euler();
    const ribScale = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < RIB_COUNT; i++) {
      const t = (i / RIB_COUNT) * Math.PI * 2;
      ribPos.set(Math.cos(t) * 0.622, 0.525, Math.sin(t) * 0.622);
      ribEuler.set(0, Math.PI / 2 - t, 0);
      ribQuat.setFromEuler(ribEuler);
      ribMatrix.compose(ribPos, ribQuat, ribScale);
      knurl.setMatrixAt(i, ribMatrix);
    }
    knurl.instanceMatrix.needsUpdate = true;
    knurl.computeBoundingSphere();
    /*
     * No shadows from the ribs. The shadow camera spans 8 world units into a
     * 1024 map, so a 0.02-unit rib is a few thousandths of a texel -- it can
     * only ever produce acne and shimmer, never a readable shadow.
     */
    knurl.castShadow = false;
    knurl.receiveShadow = false;
    lensGroup.add(knurl);

    // Dark baffle so you cannot see straight through the open-ended lathe.
    const baffle = new THREE.Mesh(new THREE.CircleGeometry(0.52, 48), blackMat);
    baffle.rotation.x = -Math.PI / 2;
    baffle.position.y = 0.95;
    lensGroup.add(baffle);

    /*
     * Front element: a shallow convex spherical cap, not a flat disc. The bulge
     * is what bends the reflection across the glass as the model turns.
     *
     * Rim radius 0.495 matches the barrel's front rim. For sphere radius R the
     * cap's polar angle is asin(rim / R); the raw geometry's rim sits at
     * R * cos(phi), so it is translated up to meet the barrel at y = 1.15.
     *
     * R is large on purpose: a bigger sphere gives a FLATTER cap. At R = 1.1 the
     * sagitta was 0.118 and the element bulged like a marble; 1.9 flattened it
     * so far it stopped catching any highlight. 1.5 gives a 0.084 sagitta --
     * enough curve to sweep a reflection across the glass as the model turns.
     */
    const LENS_R = 1.5;
    const LENS_PHI = Math.asin(0.495 / LENS_R);
    const capGeo = new THREE.SphereGeometry(LENS_R, 48, 24, 0, Math.PI * 2, 0, LENS_PHI);
    capGeo.translate(0, 1.15 - LENS_R * Math.cos(LENS_PHI), 0);
    const frontElement = new THREE.Mesh(capGeo, glassMat);
    lensGroup.add(frontElement);

    // Front accent ring — the brand note, on the rim where a filter thread goes.
    const frontRing = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.556, 64), accentMat);
    frontRing.rotation.x = -Math.PI / 2;
    frontRing.position.y = 1.152;
    lensGroup.add(frontRing);

    // --- Details ------------------------------------------------------------
    const lugGeo = new RoundedBoxGeometry(0.18, 0.14, 0.22, 3, 0.04);
    const lugL = new THREE.Mesh(lugGeo, blackMat);
    lugL.position.set(-1.08, 0.35, 0);
    cameraGroup.add(lugL);
    const lugR = new THREE.Mesh(lugGeo, blackMat);
    lugR.position.set(1.08, 0.35, 0);
    cameraGroup.add(lugR);

    // Branding text plate (canvas texture)
    const brandCanvas = document.createElement('canvas');
    brandCanvas.width = 512;
    brandCanvas.height = 128;
    const bctx = brandCanvas.getContext('2d')!;
    bctx.fillStyle = '#16151A';
    bctx.fillRect(0, 0, 512, 128);
    bctx.fillStyle = '#F5F3EF';
    bctx.font = '700 34px "Bricolage Grotesque", sans-serif';
    bctx.textAlign = 'center';
    bctx.textBaseline = 'middle';
    bctx.fillText('MAKE A MOMENT', 256, 50);
    bctx.fillStyle = 'rgba(245,243,239,0.62)';
    bctx.font = '600 18px Inter, sans-serif';
    bctx.letterSpacing = '6px';
    bctx.fillText('PHOTOBOOTH  •  35MM', 256, 85);
    const brandTex = new THREE.CanvasTexture(brandCanvas);
    brandTex.colorSpace = THREE.SRGBColorSpace;
    brandTex.anisotropy = 4;
    const brandMat = new THREE.MeshBasicMaterial({ map: brandTex, transparent: true });
    const brandPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.275), brandMat);
    brandPlane.position.set(0, -0.45, 0.515);
    cameraGroup.add(brandPlane);

    // Tiny red dot + AF window on the front
    const dotGeo = new THREE.CircleGeometry(0.045, 16);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xff3b6b });
    const dot = new THREE.Mesh(dotGeo, dotMat);
    dot.position.set(-0.82, 0.42, 0.515);
    cameraGroup.add(dot);

    const afWin = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.1, 0.04, 2, 0.015), blackMat);
    afWin.position.set(0.82, 0.42, 0.505);
    cameraGroup.add(afWin);

    // Flash burst plane (hidden, flashes on click)
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
    });
    const flashPlane = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), flashMat);
    /*
     * z 2.05, not the old 1.6. The lathed barrel reaches z 1.65 at its rim and
     * 1.73 at the glass apex, so at 1.6 the flash plane cut straight through the
     * lens and sliced it in half for the duration of every shutter fire.
     */
    flashPlane.position.set(0, 0.3, 2.05);
    cameraGroup.add(flashPlane);

    // Sizing
    function resize() {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }

    /*
     * Every transient animation writes here, and the tick composes them onto the
     * model. Nothing tweens cameraGroup.scale or rig.rotation directly, so a
     * shutter punch can never clobber the resting scale the way setting
     * scale.set(1, 1, 1) once did -- it rode straight over BASE_SCALE and stuck.
     */
    const motion = {
      /** 0 -> 1 entrance. Reduced motion starts fully arrived. */
      intro: prefersReduced ? 1 : 0,
      /** Shutter punch multiplier around the resting scale. */
      punch: 1,
      /** Entrance rotation offset, folded into the spin. */
      rotOffset: prefersReduced ? 0 : -1.15,
      lift: 0,
      lookX: 0,
      lookY: 0,
    };

    // Interaction state
    let autoSpin = !prefersReduced;
    let isDragging = false;
    let startX = 0;
    let startRotY = 0;
    let targetRotY = 0;
    let currentRotY = 0;
    let velocity = 0;
    let lastX = 0;
    let lastTime = 0;
    let idleTimeout: number | null = null;
    /*
     * Pointer parallax targets. look() used to spin up a fresh tween on EVERY
     * pointermove; these are just numbers the tick damps toward, so the hottest
     * event on the page now allocates nothing.
     */
    let lookTargetX = 0;
    let lookTargetY = 0;

    const damp = (a: number, b: number, lambda: number, dt: number) =>
      THREE.MathUtils.damp(a, b, lambda, dt);

    function setAutoSpin(v: boolean) {
      autoSpin = v && !prefersReduced;
    }

    function onPointerDown(e: PointerEvent) {
      isDragging = true;
      setAutoSpin(false);
      startX = e.clientX;
      lastX = e.clientX;
      lastTime = performance.now();
      startRotY = targetRotY;
      (e.target as Element).setPointerCapture(e.pointerId);
      canvas!.style.cursor = 'grabbing';
      if (idleTimeout) window.clearTimeout(idleTimeout);
    }

    function onPointerMove(e: PointerEvent) {
      if (!isDragging) return;
      const dx = e.clientX - startX;
      targetRotY = startRotY + dx * 0.008;

      // velocity for inertia
      const now = performance.now();
      const dt = Math.max(0.001, (now - lastTime) / 1000);
      velocity = (e.clientX - lastX) / dt / 1000; // px per sec normalized
      lastX = e.clientX;
      lastTime = now;
    }

    function onPointerUp(e: PointerEvent) {
      if (!isDragging) return;
      isDragging = false;
      canvas!.style.cursor = 'grab';
      // inertia
      targetRotY += velocity * 0.35;
      velocity = 0;
      try {
        (e.target as Element).releasePointerCapture(e.pointerId);
      } catch {}
      if (idleTimeout) window.clearTimeout(idleTimeout);
      idleTimeout = window.setTimeout(() => setAutoSpin(true), 1200);
    }

    /*
     * One interruptible anime.js timeline instead of four racing setTimeouts.
     * Mashing the model restarts a single tween rather than stacking timers that
     * each reset a property to a hardcoded value.
     *
     * anime.js v4 durations are MILLISECONDS (globals default timeScale 1), and
     * a plain-number position is an ABSOLUTE offset, so these layer at 0ms, 0ms,
     * 90ms and 60ms exactly as the old GSAP seconds did. Every pair is written
     * [from, to] rather than relying on the start being read at play time.
     */
    const shutterTl = createTimeline({ autoplay: false });
    shutterTl
      .add(flashMat, { opacity: [0.9, 0], duration: 420, ease: 'outExpo' }, 0)
      .add(motion, { punch: [1, 1.035], duration: 90, ease: 'outQuad' }, 0)
      .add(motion, { punch: [1.035, 1], duration: 550, ease: 'outElastic(1, 0.45)' }, 90)
      .add(shutterBtn.position, { y: [0.78, 0.82], duration: 400, ease: 'outElastic(1, 0.5)' }, 60);

    function fireShutter() {
      // restart() on a non-autoplay timeline does play it, and is safe to mash.
      shutterTl.restart();
    }

    function onClick() {
      if (isDragging) return;
      fireShutter();
    }

    function onEnter() {
      setAutoSpin(false);
    }
    function onLeave() {
      if (!isDragging) setAutoSpin(true);
    }

    canvas.style.cursor = 'grab';
    canvas.style.touchAction = 'pan-y';
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('click', onClick);
    container.addEventListener('mouseenter', onEnter);
    container.addEventListener('mouseleave', onLeave);

    // Observe resize
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    resize();

    /*
     * The entrance. It drives `motion`, never the objects, so the spin loop and
     * the shutter punch keep working mid-flight instead of fighting it.
     */
    const introTl = createTimeline({ autoplay: false });
    if (!prefersReduced) {
      introTl
        .add(motion, { intro: [0, 1], duration: 1050, ease: 'outBack(1.4)' }, 0)
        .add(motion, { rotOffset: [-1.15, 0], duration: 1500, ease: 'outCubic' }, 0)
        .add(camera.position, { z: [9.4, 6.35], duration: 1400, ease: 'outCubic' }, 0);
    }

    let raf = 0;
    let last = performance.now();

    function tick(now: number) {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!isDragging) {
        if (autoSpin) targetRotY += dt * 0.45; // ~26 deg/sec
        // normalize angles to avoid float creep
        if (targetRotY > Math.PI * 4) {
          targetRotY -= Math.PI * 4;
          currentRotY -= Math.PI * 4;
        }
      }

      // smooth follow
      const lambda = isDragging ? 24 : 3.5;
      currentRotY = damp(currentRotY, targetRotY, lambda, dt);

      // Pointer parallax, damped here rather than tweened per event.
      motion.lookX = damp(motion.lookX, lookTargetX, 4.5, dt);
      motion.lookY = damp(motion.lookY, lookTargetY, 4.5, dt);

      // Compose: resting pose + entrance + shutter punch + pointer parallax.
      cameraGroup.scale.setScalar(BASE_SCALE * motion.punch * motion.intro);
      rig.rotation.y = currentRotY + motion.rotOffset;

      // subtle breathing
      const breathe = Math.sin(now * 0.0011) * 0.018;
      cameraGroup.position.y = breathe + motion.lift;
      // slight tilt wobble when spinning fast
      rig.rotation.z = Math.sin(now * 0.0006) * 0.015 + motion.lookX * 0.06;
      rig.rotation.x = 0.08 + motion.lookY * 0.05;

      renderer.render(scene, camera);
    }

    // Respect reduced motion: still render one frame
    if (prefersReduced) {
      renderer.render(scene, camera);
      // allow drag even without auto spin
      raf = requestAnimationFrame(tick);
    } else {
      raf = requestAnimationFrame(tick);
    }

    // Pause when offscreen
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries[0]?.isIntersecting ?? true;
        if (!vis && raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        } else if (vis && !raf) {
          last = performance.now();
          raf = requestAnimationFrame(tick);
        }
      },
      { threshold: 0.01 },
    );
    io.observe(container);

    // Visibility
    const onVis = () => {
      if (document.hidden && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else if (!document.hidden && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    document.addEventListener('visibilitychange', onVis);

    // The model owns its own entrance, so it can never be left invisible by a
    // caller that forgot to start it. The page syncs its copy to the same beat.
    introTl.play();

    onReadyRef.current?.({
      flash: fireShutter,
      look: (x, y) => {
        if (prefersReduced) return;
        lookTargetX = x;
        lookTargetY = y;
      },
    });

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('click', onClick);
      container.removeEventListener('mouseenter', onEnter);
      container.removeEventListener('mouseleave', onLeave);
      if (idleTimeout) window.clearTimeout(idleTimeout);
      /*
       * Stop the timelines, then detach every target from the engine. React 18
       * StrictMode double-mounts in dev, so a ticker left running here is
       * immediately observable as a second model animating over the first.
       */
      /*
       * cancel(), not pause(). pause() only flips a flag and leaves the tweens
       * registered against their targets; cancel() unlinks them. Never revert()
       * -- that re-renders the timeline at time 0 and WRITES the values back, so
       * introTl.revert() would set motion.intro = 0 and the tick would scale the
       * model to nothing.
       */
      introTl.cancel();
      shutterTl.cancel();
      utils.remove(motion);
      utils.remove(flashMat);
      utils.remove(shutterBtn.position);
      utils.remove(camera.position);
      // dispose — geometry/materials first, renderer last: disposing the
      // renderer up front tears down the plumbing these dispose events use.
      knurl.dispose(); // InstancedMesh buffers are not covered by the traverse
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        if ((obj as THREE.Mesh).material) {
          const m = (obj as THREE.Mesh).material as THREE.Material | THREE.Material[];
          if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
          else m.dispose();
        }
      });
      gradTex.dispose();
      brandTex.dispose();
      grainTex.dispose();
      groundMat.dispose();
      scene.environment = null;
      envRT.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="camera3d"
      role="img"
      aria-label="Interactive 3D vintage photobooth camera — drag to spin 360, click to flash"
      title="Drag to spin • Click to flash"
    >
      <canvas ref={canvasRef} className="camera3d__canvas" aria-hidden />
      <span className="camera3d__hint" aria-hidden>
        <span className="camera3d__hint-dot" /> Drag to spin • Click to flash
      </span>
    </div>
  );
}
