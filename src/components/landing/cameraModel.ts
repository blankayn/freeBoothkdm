import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * The booth's camera, as a self-contained three.js group: a DSLR-style body
 * with a rubber grip, a pentaprism hump and a zoom lens. The hero scene owns
 * the renderer, lights and environment; this only builds the object and the
 * pieces of it that animations reach into.
 *
 * Neutral on purpose: black, graphite and satin silver only, so the brand
 * colour lives in the page and the headline rather than on the product.
 *
 * Model space: the body is centred on x = 0, the lens points down +Z, the grip
 * is on -X (the photographer's right hand), and the underside sits at
 * y = MODEL_BOTTOM. Overall height, base to hot shoe, is ~1.9.
 */
export interface CameraModel {
  group: THREE.Group;
  /** The shutter release. It rests at y = SHUTTER_REST_Y; a press dips it by SHUTTER_TRAVEL. */
  shutterBtn: THREE.Mesh;
  /** Opacity 0 at rest; the flash tween drives it. */
  flashMat: THREE.MeshBasicMaterial;
  /** Frees the textures the meshes reference. Geometry and materials are freed by the scene traverse. */
  disposeTextures: () => void;
}

export const MODEL_BOTTOM = -0.725;
export const SHUTTER_REST_Y = 0.625;
export const SHUTTER_TRAVEL = 0.03;

const BODY_FRONT = 0.475;
/** The lens sits a little off centre, away from the grip, as it does on a real body. */
const LENS_X = 0.1;
const LENS_Y = -0.06;
const GRIP_X = -0.88;

/**
 * Zoom lens profile, revolved about the optical axis: [radius, distance forward
 * from the mount]. Points are DUPLICATED at every diameter step. LatheGeometry
 * averages each interior normal across its two segments, so a single point at
 * a shoulder renders as a melted gradient instead of a machined crease.
 */
const BARREL_PROFILE: [number, number][] = [
  [0.58, -0.08],
  [0.58, 0.06],
  [0.58, 0.06],
  [0.63, 0.1],
  [0.63, 0.1],
  [0.63, 0.36],
  [0.63, 0.36],
  [0.6, 0.38],
  [0.6, 0.38],
  [0.6, 0.84], // zoom ring (ribs sit on this)
  [0.6, 0.84],
  [0.62, 0.88],
  [0.62, 0.88],
  [0.62, 0.98],
  [0.62, 0.98],
  [0.6, 1.0],
  [0.6, 1.0],
  [0.6, 1.14], // focus ring (finer ribs)
  [0.6, 1.14],
  [0.66, 1.2],
  [0.66, 1.2],
  [0.66, 1.3],
  [0.66, 1.3],
  [0.6, 1.34],
  [0.6, 1.34],
  [0.54, 1.36],
];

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
 * A horizontal slab with bevelled edges, underside at y = 0. ExtrudeGeometry's
 * bevel is ADDITIVE on every axis, so the caller passes finished outside
 * dimensions and the bevel is subtracted back off here.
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
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevel, 0);
  return geo;
}

/** The pentaprism hump: a trapezoid seen from the front, softened at the shoulders. */
function prismGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0);
  s.lineTo(0.5, 0);
  s.lineTo(0.31, 0.38);
  s.quadraticCurveTo(0.28, 0.44, 0.21, 0.44);
  s.lineTo(-0.21, 0.44);
  s.quadraticCurveTo(-0.28, 0.44, -0.31, 0.38);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.7,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 3,
    curveSegments: 8,
  });
  // Extrusion runs +Z from 0; this puts the front face at z ~0.31, behind the body's front.
  geo.translate(0, 0, -0.42);
  return geo;
}

/** A ring of ribs around local +Y, as one InstancedMesh draw call. */
function ribRing(
  count: number,
  radius: number,
  y: number,
  rib: [number, number, number],
  mat: THREE.Material,
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(...rib), mat, count);
  const m = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < count; i++) {
    const t = (i / count) * Math.PI * 2;
    pos.set(Math.cos(t) * radius, y, Math.sin(t) * radius);
    // A Y turn by a maps +Z to (sin a, 0, cos a); outward at t is (cos t, 0, sin t), so a = PI/2 - t.
    euler.set(0, Math.PI / 2 - t, 0);
    quat.setFromEuler(euler);
    m.compose(pos, quat, one);
    mesh.setMatrixAt(i, m);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  // Ribs are a few thousandths of a shadow texel; they could only add acne.
  mesh.castShadow = false;
  return mesh;
}

/** Mid-grey noise for a bump map: pebbled leatherette or rubber, depending on density. */
function grainTexture(dots: number, alpha: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < dots; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * 128, Math.random() * 128, 0.8 + Math.random() * 1.6, 0, Math.PI * 2);
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 5);
  return tex;
}

export function buildCameraModel(): CameraModel {
  const group = new THREE.Group();

  // --- materials -------------------------------------------------------------------
  const leatherTex = grainTexture(1100, 0.3);
  const rubberTex = grainTexture(1600, 0.4);

  /** Pebbled leatherette on the body's front and sides. */
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a1a1c,
    roughness: 0.8,
    clearcoat: 0.12,
    clearcoatRoughness: 0.7,
    bumpMap: leatherTex,
    bumpScale: 0.012,
  });
  /** Satin moulded polycarbonate: top deck and prism. Smooth, so it catches long highlights. */
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x222225,
    roughness: 0.38,
    metalness: 0.15,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x111113,
    roughness: 0.95,
    bumpMap: rubberTex,
    bumpScale: 0.02,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xbdbdc1,
    metalness: 1,
    roughness: 0.28,
    envMapIntensity: 1.3,
  });
  const graphiteMat = new THREE.MeshStandardMaterial({
    color: 0x2f2f33,
    metalness: 0.6,
    roughness: 0.38,
  });
  const barrelMat = new THREE.MeshStandardMaterial({
    color: 0x141416,
    metalness: 0.4,
    roughness: 0.36,
  });
  const ribMat = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.85 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.6 });
  /** Coated glass, kept neutral: thin-film iridescence would tint it magenta. */
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x05070a,
    roughness: 0.04,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.6,
  });
  const screenMat = new THREE.MeshPhysicalMaterial({
    color: 0x060608,
    roughness: 0.1,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });

  // --- body: spans y MODEL_BOTTOM..0.575 ---------------------------------------------
  const body = new THREE.Mesh(new RoundedBoxGeometry(2.3, 1.3, 0.95, 6, 0.1), bodyMat);
  body.position.y = MODEL_BOTTOM + 0.65;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Top deck, y 0.545..0.685.
  const deckGeo = bevelledSlab(2.24, 0.92, 0.14, 0.08, 0.02);
  deckGeo.translate(0, 0.545, 0);
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.castShadow = true;
  group.add(deck);

  // Prism hump, y 0.63..1.13.
  const prism = new THREE.Mesh(prismGeometry(), deckMat);
  prism.position.y = 0.66;
  prism.castShadow = true;
  group.add(prism);

  const shoe = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.05, 0.42, 2, 0.015), graphiteMat);
  shoe.position.set(0, 1.155, -0.07);
  group.add(shoe);

  // --- grip: a rubber block that bulges forward of the body -------------------------
  // x -1.17..-0.59: clear of the lens mount, whose outer edge is at x ~-0.565.
  const grip = new THREE.Mesh(new RoundedBoxGeometry(0.58, 1.32, 1.28, 6, 0.24), rubberMat);
  grip.position.set(GRIP_X, MODEL_BOTTOM + 0.66, 0.17);
  grip.castShadow = true;
  group.add(grip);

  // Shutter release on the forward top of the grip, in a graphite collar.
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.04, 40), graphiteMat);
  collar.position.set(GRIP_X, 0.605, 0.56);
  group.add(collar);

  const shutterProfile = [
    [0.12, 0.0],
    [0.12, 0.03],
    [0.11, 0.05],
    [0.075, 0.062],
    [0.0, 0.066],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const shutterBtn = new THREE.Mesh(new THREE.LatheGeometry(shutterProfile, 40), silverMat);
  shutterBtn.position.set(GRIP_X, SHUTTER_REST_Y, 0.56);
  shutterBtn.castShadow = true;
  group.add(shutterBtn);

  // Front command dial, just behind the shutter, half sunk into the deck.
  const cmdDial = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.07, 32), graphiteMat);
  cmdDial.rotation.z = Math.PI / 2;
  cmdDial.position.set(GRIP_X, 0.6, 0.24);
  group.add(cmdDial);

  // AF-assist lamp on the grip's face (front at z 0.81).
  const afLamp = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.08, 0.04, 2, 0.015), glassMat);
  afLamp.position.set(GRIP_X, 0.25, 0.8);
  group.add(afLamp);

  // --- top deck controls -----------------------------------------------------------
  // Mode dial on the left shoulder, knurled round its edge.
  const modeDial = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.15, 48), graphiteMat);
  modeDial.position.set(0.8, 0.76, -0.08);
  modeDial.castShadow = true;
  group.add(modeDial);
  const modeRibs = ribRing(44, 0.245, 0, [0.02, 0.13, 0.02], ribMat);
  modeRibs.position.copy(modeDial.position);
  group.add(modeRibs);
  const modeMark = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.005, 0.12),
    new THREE.MeshBasicMaterial({ color: 0xe8e8ea }),
  );
  modeMark.position.set(0.8, 0.838, 0.06);
  group.add(modeMark);

  // Top status LCD on the right shoulder, between prism and shutter.
  const topLcd = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.28), screenMat);
  topLcd.rotation.x = -Math.PI / 2;
  topLcd.position.set(-0.8, 0.687, -0.16);
  group.add(topLcd);

  // --- front -----------------------------------------------------------------------
  // Brand on the prism face, where a maker's name goes.
  const brandCanvas = document.createElement('canvas');
  brandCanvas.width = 512;
  brandCanvas.height = 80;
  const bctx = brandCanvas.getContext('2d')!;
  bctx.fillStyle = '#E9E8EC';
  bctx.font = '700 40px "Bricolage Grotesque", Inter, sans-serif';
  bctx.textAlign = 'center';
  bctx.textBaseline = 'middle';
  bctx.letterSpacing = '6px';
  bctx.fillText('MAKE A MOMENT', 256, 42);
  const brandTex = new THREE.CanvasTexture(brandCanvas);
  brandTex.colorSpace = THREE.SRGBColorSpace;
  brandTex.anisotropy = 4;
  const brand = new THREE.Mesh(
    new THREE.PlaneGeometry(0.6, 0.094),
    new THREE.MeshBasicMaterial({ map: brandTex, transparent: true, depthWrite: false }),
  );
  brand.position.set(0, 0.84, 0.315);
  group.add(brand);

  // Lens mount: a satin ring proud of the body face.
  const mount = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.025, 12, 80), silverMat);
  mount.position.set(LENS_X, LENS_Y, BODY_FRONT + 0.005);
  group.add(mount);

  const release = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 24), silverMat);
  release.rotation.x = Math.PI / 2;
  release.position.set(0.92, -0.2, BODY_FRONT + 0.02);
  group.add(release);

  // --- lens ------------------------------------------------------------------------
  // Local +Y of this group is the optical axis (rotation.x = PI/2 maps it onto +Z).
  const lensGroup = new THREE.Group();
  lensGroup.position.set(LENS_X, LENS_Y, BODY_FRONT);
  lensGroup.rotation.x = Math.PI / 2;
  group.add(lensGroup);

  const barrel = new THREE.Mesh(
    new THREE.LatheGeometry(
      BARREL_PROFILE.map(([r, y]) => new THREE.Vector2(r, y)),
      72,
    ),
    barrelMat,
  );
  barrel.castShadow = true;
  lensGroup.add(barrel);

  lensGroup.add(ribRing(56, 0.612, 0.61, [0.03, 0.42, 0.03], ribMat)); // zoom ring
  lensGroup.add(ribRing(72, 0.606, 1.07, [0.016, 0.12, 0.018], ribMat)); // focus ring

  // One thin silver line, where a pro lens wears its colour ring.
  const lensLine = new THREE.Mesh(new THREE.TorusGeometry(0.632, 0.007, 8, 96), silverMat);
  lensLine.rotation.x = Math.PI / 2;
  lensLine.position.y = 0.33;
  lensGroup.add(lensLine);

  const baffle = new THREE.Mesh(new THREE.CircleGeometry(0.56, 48), blackMat);
  baffle.rotation.x = -Math.PI / 2;
  baffle.position.y = 1.22;
  lensGroup.add(baffle);

  // Shallow convex front element, seated inside the lip (rim at 1.3, apex ~1.39).
  const LENS_R = 1.6;
  const RIM = 0.54;
  const LENS_PHI = Math.asin(RIM / LENS_R);
  const capGeo = new THREE.SphereGeometry(LENS_R, 48, 24, 0, Math.PI * 2, 0, LENS_PHI);
  capGeo.translate(0, 1.3 - LENS_R * Math.cos(LENS_PHI), 0);
  lensGroup.add(new THREE.Mesh(capGeo, glassMat));

  // --- sides and back ----------------------------------------------------------------
  const lugGeo = new THREE.TorusGeometry(0.07, 0.022, 10, 24);
  for (const x of [-1.19, 1.17]) {
    const lug = new THREE.Mesh(lugGeo, graphiteMat);
    lug.rotation.y = Math.PI / 2;
    lug.position.set(x, 0.44, -0.05);
    group.add(lug);
  }

  const backScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.84), screenMat);
  backScreen.rotation.y = Math.PI;
  backScreen.position.set(0.18, -0.12, -0.478);
  group.add(backScreen);

  const eyecup = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.32, 0.12, 3, 0.05), rubberMat);
  eyecup.position.set(0, 0.88, -0.47);
  group.add(eyecup);

  // Flash burst: a soft round bloom, not a sheet. z 2.05 clears the front element (apex ~1.87).
  const flashCanvas = document.createElement('canvas');
  flashCanvas.width = 128;
  flashCanvas.height = 128;
  const fctx = flashCanvas.getContext('2d')!;
  const glow = fctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  fctx.fillStyle = glow;
  fctx.fillRect(0, 0, 128, 128);
  const flashTex = new THREE.CanvasTexture(flashCanvas);
  const flashMat = new THREE.MeshBasicMaterial({
    map: flashTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    // Invisible at rest but still a quad: without this it writes depth and hides whatever is behind it.
    depthWrite: false,
  });
  const flashPlane = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), flashMat);
  flashPlane.position.set(LENS_X, LENS_Y + 0.1, 2.05);
  group.add(flashPlane);

  return {
    group,
    shutterBtn,
    flashMat,
    disposeTextures: () => {
      leatherTex.dispose();
      rubberTex.dispose();
      brandTex.dispose();
      flashTex.dispose();
    },
  };
}
