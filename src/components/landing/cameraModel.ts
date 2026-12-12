import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * The booth's camera, as a self-contained three.js group. The hero scene owns
 * the renderer, lights and environment; this only builds the object and the
 * pieces of it that animations reach into.
 *
 * Model space: the body is centred on the origin, the lens points down +Z, and
 * the underside of the base plate sits at y = MODEL_BOTTOM.
 */
export interface CameraModel {
  group: THREE.Group;
  /** Rests at y 0.82; the shutter press travels it down to 0.78 and back. */
  shutterBtn: THREE.Mesh;
  /** Opacity 0 at rest; the flash tween drives it. */
  flashMat: THREE.MeshBasicMaterial;
  /** Frees the textures the meshes reference. Geometry and materials are freed by the scene traverse. */
  disposeTextures: () => void;
}

export const MODEL_BOTTOM = -0.725;

/**
 * Lens barrel profile, revolved about the optical axis. `x` is radius, `y` is
 * distance forward from the body's front face. Points are DUPLICATED at every
 * diameter step: LatheGeometry averages each interior normal across its two
 * segments, so a single point at a shoulder renders as a melted gradient
 * instead of a machined crease.
 */
const BARREL_PROFILE: [number, number][] = [
  [0.62, -0.08],
  [0.62, 0.0],
  [0.66, 0.05],
  [0.66, 0.12],
  [0.66, 0.12],
  [0.575, 0.17],
  [0.575, 0.17],
  [0.575, 0.38],
  [0.575, 0.38],
  [0.615, 0.42],
  [0.615, 0.42],
  [0.615, 0.63],
  [0.615, 0.63],
  [0.565, 0.67],
  [0.565, 0.67],
  [0.565, 0.88],
  [0.565, 0.88],
  [0.6, 0.93],
  [0.6, 1.06],
  [0.6, 1.06],
  [0.555, 1.11],
  [0.495, 1.15],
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

export function buildCameraModel(): CameraModel {
  const group = new THREE.Group();

  // Pebbled leatherette grain as a bump map, so the shell doesn't read as moulded plastic.
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = 128;
  grainCanvas.height = 128;
  const grctx = grainCanvas.getContext('2d')!;
  grctx.fillStyle = '#808080';
  grctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1100; i++) {
    grctx.beginPath();
    grctx.arc(Math.random() * 128, Math.random() * 128, 0.8 + Math.random() * 1.7, 0, Math.PI * 2);
    grctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.32)' : 'rgba(0,0,0,0.32)';
    grctx.fill();
  }
  const grainTex = new THREE.CanvasTexture(grainCanvas);
  grainTex.wrapS = THREE.RepeatWrapping;
  grainTex.wrapT = THREE.RepeatWrapping;
  grainTex.repeat.set(7, 5);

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
  });
  const knurlMat = new THREE.MeshStandardMaterial({
    color: 0x17151d,
    metalness: 0.65,
    roughness: 0.45,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xff3b6b,
    roughness: 0.35,
    metalness: 0.15,
  });
  const blackMat = new THREE.MeshStandardMaterial({
    color: 0x0d0c11,
    roughness: 0.6,
    metalness: 0.2,
  });
  // Thin-film iridescence gives the multi-coated magenta/cyan bloom of real glass.
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x05060b,
    roughness: 0.05,
    metalness: 0.0,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    iridescence: 0.45,
    iridescenceIOR: 1.35,
    iridescenceThicknessRange: [200, 500],
    envMapIntensity: 1.5,
  });

  // --- body ------------------------------------------------------------------
  const shell = new THREE.Mesh(new RoundedBoxGeometry(2.2, 1.45, 1.0, 6, 0.11), shellMat);
  shell.castShadow = true;
  shell.receiveShadow = true;
  group.add(shell);

  const topPlateGeo = bevelledSlab(2.16, 0.98, 0.18, 0.09, 0.016);
  topPlateGeo.translate(0, 0.64, 0);
  const topPlate = new THREE.Mesh(topPlateGeo, chromeMat);
  topPlate.castShadow = true;
  group.add(topPlate);

  const baseGeo = bevelledSlab(2.14, 0.96, 0.11, 0.08, 0.014);
  baseGeo.translate(0, MODEL_BOTTOM, 0);
  const basePlate = new THREE.Mesh(baseGeo, blackMat);
  basePlate.castShadow = true;
  group.add(basePlate);

  const humpGeo = bevelledSlab(0.9, 0.85, 0.22, 0.07, 0.014);
  humpGeo.translate(0, 0.82, -0.05);
  const hump = new THREE.Mesh(humpGeo, shellMat);
  hump.castShadow = true;
  group.add(hump);

  const humpCap = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.045, 0.87, 2, 0.016), chromeMat);
  humpCap.position.set(0, 1.062, -0.05);
  humpCap.castShadow = true;
  group.add(humpCap);

  const shoe = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.08, 0.42, 2, 0.02), blackMat);
  shoe.position.set(0, 1.125, -0.05);
  group.add(shoe);

  // --- top controls ------------------------------------------------------------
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
  group.add(shutterBtn);

  const shutterCollar = new THREE.Mesh(new THREE.RingGeometry(0.168, 0.21, 48), chromeMat);
  shutterCollar.rotation.x = -Math.PI / 2;
  shutterCollar.position.set(0.75, 0.822, -0.15);
  group.add(shutterCollar);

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
  group.add(dial);

  // --- lens ----------------------------------------------------------------------
  // Local +Y of this group is the optical axis (rotation.x = PI/2 maps it onto +Z).
  const lensGroup = new THREE.Group();
  lensGroup.position.set(0, -0.05, 0.5);
  lensGroup.rotation.x = Math.PI / 2;
  group.add(lensGroup);

  const barrel = new THREE.Mesh(
    new THREE.LatheGeometry(
      BARREL_PROFILE.map(([r, y]) => new THREE.Vector2(r, y)),
      64,
    ),
    barrelMat,
  );
  barrel.castShadow = true;
  lensGroup.add(barrel);

  // Knurled grip: one InstancedMesh draw call. Rib +Z must face outward, so a = PI/2 - t.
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
  lensGroup.add(knurl);

  const baffle = new THREE.Mesh(new THREE.CircleGeometry(0.52, 48), blackMat);
  baffle.rotation.x = -Math.PI / 2;
  baffle.position.y = 0.95;
  lensGroup.add(baffle);

  // Shallow convex cap: the bulge is what sweeps a reflection across the glass.
  const LENS_R = 1.5;
  const LENS_PHI = Math.asin(0.495 / LENS_R);
  const capGeo = new THREE.SphereGeometry(LENS_R, 48, 24, 0, Math.PI * 2, 0, LENS_PHI);
  capGeo.translate(0, 1.15 - LENS_R * Math.cos(LENS_PHI), 0);
  lensGroup.add(new THREE.Mesh(capGeo, glassMat));

  const frontRing = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.556, 64), accentMat);
  frontRing.rotation.x = -Math.PI / 2;
  frontRing.position.y = 1.152;
  lensGroup.add(frontRing);

  // --- details -------------------------------------------------------------------
  const lugGeo = new RoundedBoxGeometry(0.18, 0.14, 0.22, 3, 0.04);
  const lugL = new THREE.Mesh(lugGeo, blackMat);
  lugL.position.set(-1.08, 0.35, 0);
  group.add(lugL);
  const lugR = new THREE.Mesh(lugGeo, blackMat);
  lugR.position.set(1.08, 0.35, 0);
  group.add(lugR);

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
  const brandPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 0.275),
    new THREE.MeshBasicMaterial({ map: brandTex, transparent: true }),
  );
  brandPlane.position.set(0, -0.45, 0.515);
  group.add(brandPlane);

  const dot = new THREE.Mesh(
    new THREE.CircleGeometry(0.045, 16),
    new THREE.MeshBasicMaterial({ color: 0xff3b6b }),
  );
  dot.position.set(-0.82, 0.42, 0.515);
  group.add(dot);

  const afWin = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.1, 0.04, 2, 0.015), blackMat);
  afWin.position.set(0.82, 0.42, 0.505);
  group.add(afWin);

  // Flash burst. z 2.05 clears the glass apex (1.73) so the flash never slices the lens.
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    // Invisible at rest but still a quad: without this it writes depth and hides whatever is behind it.
    depthWrite: false,
  });
  const flashPlane = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), flashMat);
  flashPlane.position.set(0, 0.3, 2.05);
  group.add(flashPlane);

  return {
    group,
    shutterBtn,
    flashMat,
    disposeTextures: () => {
      grainTex.dispose();
      brandTex.dispose();
    },
  };
}
