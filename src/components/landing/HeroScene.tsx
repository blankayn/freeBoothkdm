import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import { animate, createTimeline, stagger, utils } from 'animejs';
/*
 * Droid Serif Bold (Apache 2.0, from three's example fonts), cut down to the
 * glyphs in the headline. The full face is ~480 KB of JSON; this is ~6 KB.
 * Changing the headline means regenerating it with every new glyph included.
 */
import heroFontData from '../../assets/fonts/heroSerif.typeface.json';
import { buildCameraModel, MODEL_BOTTOM, SHUTTER_REST_Y, SHUTTER_TRAVEL } from './cameraModel';

/**
 * The landing hero as one three.js scene: a camera resting on a pale ledge in a
 * dark room of drifting dust, with the headline cast in chrome behind it.
 *
 * Composition after "Impact full heading" by misterhs.002 on the Spline
 * community (CC BY 4.0); rebuilt here in three.js with our own model and copy,
 * credited in the hero's markup.
 *
 * Motion split:
 * - anime.js owns everything inside the scene: the entrance, per-letter rises
 *   and hover hops, the shutter, and the light that sweeps the chrome.
 * - The page (GSAP, see useHeroMotion) drives the DOM copy, pointer parallax and
 *   scroll, and reaches in only through the small API below.
 */
export interface HeroSceneApi {
  /** Fire the shutter: flash, lens punch, button press. */
  flash: () => void;
  /** Pointer parallax in normalised -1..1 viewport space. */
  look: (x: number, y: number) => void;
  /** 0 while the hero fills the viewport, 1 once it has scrolled away. */
  scroll: (progress: number) => void;
}

interface HeroSceneProps {
  onReady?: (api: HeroSceneApi) => void;
  /** WebGL could not start; the page should show its plain-text headline. */
  onUnavailable?: () => void;
}

const HEADLINE: { text: string; accent: boolean }[] = [
  { text: 'Make a', accent: false },
  { text: 'moment', accent: true },
];

const BG = 0x050407;
const LEDGE_TOP = -1.1;
const FOV = 34;
/** Rough height of the camera model at scale 1, base plate to hot shoe. */
const MODEL_HEIGHT = 1.9;

/** How tall the view is at `distance` from the camera, in scene units. */
function viewHeight(distance: number): number {
  return 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * distance;
}

/** Where things sit for a given aspect ratio. Animations add offsets on top of this. */
interface Layout {
  camPos: THREE.Vector3;
  target: THREE.Vector3;
  textPos: THREE.Vector3;
  textRotY: number;
  textScale: number;
  modelPos: THREE.Vector3;
  modelRotY: number;
  modelScale: number;
}

/**
 * Lay the scene out for a viewport. Everything is measured against what the
 * camera actually sees at each object's depth, so the headline can't run off
 * the side or under the nav at any aspect ratio. `textW`/`textH` are the
 * headline's unscaled extents, baseline of its last line at y = 0.
 *
 * The camera sits barely above the ledge, so its top reads as a thin pale band
 * low in the frame, as in the Spline original, rather than a floor.
 */
function layoutFor(aspect: number, textW: number, textH: number): Layout {
  const camPos = new THREE.Vector3(0, 0.15, 10);
  const target = new THREE.Vector3(0, 0.45, 0);
  const clamp = THREE.MathUtils.clamp;

  if (aspect < 1.1) {
    // Portrait: headline across the top, camera centred on the ledge below it.
    const tz = -0.6;
    const vh = viewHeight(camPos.z - tz);
    const vw = vh * aspect;
    const s = Math.min((vw * 0.84) / textW, (vh * 0.28) / textH);
    // 0.24 from the top: on phones the nav wraps to two rows.
    const top = target.y + vh / 2 - vh * 0.24;
    const mz = 1.6;
    const mvh = viewHeight(camPos.z - mz);
    return {
      camPos,
      target,
      textPos: new THREE.Vector3((-textW * s) / 2, top - textH * s, tz),
      textRotY: 0,
      textScale: s,
      modelPos: new THREE.Vector3(-0.3, LEDGE_TOP, mz),
      modelRotY: 0.5,
      modelScale: clamp(Math.min((mvh * 0.3) / MODEL_HEIGHT, (mvh * aspect * 0.42) / 2.4), 0.45, 1),
    };
  }

  // Landscape: the Spline composition. Camera low on the left, headline receding right.
  const tz = -1.0;
  const vh = viewHeight(camPos.z - tz);
  const vw = vh * aspect;
  // 0.42, not 0.5: the turn brings the far end of the line toward the lens, so it projects wider.
  const s = Math.min((vw * 0.42) / textW, (vh * 0.4) / textH);
  const top = target.y + vh / 2 - vh * 0.15;
  const mz = 1.2;
  const mvh = viewHeight(camPos.z - mz);
  const mvw = mvh * aspect;
  return {
    camPos,
    target,
    textPos: new THREE.Vector3(-vw * 0.06, top - textH * s, tz),
    textRotY: -0.2,
    textScale: s,
    modelPos: new THREE.Vector3(-mvw * 0.27, LEDGE_TOP, mz),
    // Turned toward the headline, so the grip and the lens both face the viewer.
    modelRotY: 0.62,
    modelScale: clamp((mvh * 0.36) / MODEL_HEIGHT, 0.55, 1.1),
  };
}

/** A soft round sprite so points read as out-of-focus dust, not squares. */
function dustTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.75)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface DustLayer {
  points: THREE.Points;
  speed: Float32Array;
  phase: Float32Array;
}

function makeDust(
  count: number,
  size: number,
  opacity: number,
  zRange: [number, number],
  tex: THREE.Texture,
): DustLayer {
  const pos = new Float32Array(count * 3);
  const speed = new Float32Array(count);
  const phase = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = THREE.MathUtils.randFloat(-14, 14);
    pos[i * 3 + 1] = THREE.MathUtils.randFloat(-3, 9);
    pos[i * 3 + 2] = THREE.MathUtils.randFloat(zRange[0], zRange[1]);
    speed[i] = THREE.MathUtils.randFloat(0.05, 0.22);
    phase[i] = Math.random() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    size,
    map: tex,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
    // Fog would fade the far dust to nothing; the depth already comes from size.
    fog: false,
  });
  return { points: new THREE.Points(geo, mat), speed, phase };
}

export function HeroScene({ onReady, onUnavailable }: HeroSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onReadyRef = useRef(onReady);
  const onUnavailableRef = useRef(onUnavailable);
  onReadyRef.current = onReady;
  onUnavailableRef.current = onUnavailable;

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarse = window.matchMedia('(pointer: coarse)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      onUnavailableRef.current?.();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, coarse ? 1.5 : 2));
    renderer.setClearColor(BG, 1);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(BG, 10, 26);

    // A neutral studio for the chrome to reflect. The renderer argument matters in r160.
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment(renderer);
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);

    // --- lights ------------------------------------------------------------------
    const key = new THREE.DirectionalLight(0xfff2ea, 1.6);
    key.position.set(-3, 7, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 24;
    key.shadow.camera.left = -7;
    key.shadow.camera.right = 7;
    key.shadow.camera.top = 6;
    key.shadow.camera.bottom = -6;
    key.shadow.bias = -0.0006;
    scene.add(key);

    // Cool white, not brand pink: the camera stays neutral and the colour stays in the headline.
    const rim = new THREE.PointLight(0xdfe6ff, 10, 12);
    rim.position.set(3.5, 2.6, -3.2);
    scene.add(rim);

    // The sweep: a small hot light that passes in front of the letters on a loop.
    const glint = new THREE.PointLight(0xffffff, 0, 5, 1.6);
    glint.position.set(-4, 1.2, 1.2);
    scene.add(glint);

    // --- ledge ---------------------------------------------------------------------
    const ledgeMat = new THREE.MeshStandardMaterial({
      color: 0xa9a5b0,
      roughness: 0.75,
      metalness: 0,
      envMapIntensity: 0.45,
    });
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(18, 0.8, 5), ledgeMat);
    ledge.position.set(0, LEDGE_TOP - 0.4, 0.6);
    ledge.rotation.y = -0.28;
    ledge.receiveShadow = true;
    scene.add(ledge);

    // --- camera model ----------------------------------------------------------
    const model = buildCameraModel();
    const modelRig = new THREE.Group();
    modelRig.add(model.group);
    scene.add(modelRig);

    // --- headline ------------------------------------------------------------------
    const font = new FontLoader().parse(heroFontData);
    const SIZE = 1.15;
    const DEPTH = 0.3;
    const scale = SIZE / (heroFontData.resolution || 1000);
    const glyphs = heroFontData.glyphs as Record<string, { ha: number }>;

    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xf1eff4,
      metalness: 1,
      roughness: 0.12,
      envMapIntensity: 1.6,
    });
    const accentChromeMat = new THREE.MeshStandardMaterial({
      color: 0xff8aa6,
      metalness: 1,
      roughness: 0.16,
      envMapIntensity: 1.5,
    });

    const textGroup = new THREE.Group();
    scene.add(textGroup);

    /** Per-letter animation state; the tick composes these onto each mesh. */
    interface Letter {
      mesh: THREE.Mesh;
      baseY: number;
      rise: number;
      hop: number;
      busy: boolean;
    }
    const letters: Letter[] = [];
    HEADLINE.forEach((line, li) => {
      const y = (HEADLINE.length - 1 - li) * SIZE * 1.12;
      let x = li === 1 ? SIZE * 0.55 : 0; // a small indent on the second line, set by eye
      for (const ch of line.text) {
        const advance = (glyphs[ch]?.ha ?? 500) * scale;
        if (ch !== ' ') {
          const geo = new TextGeometry(ch, {
            font,
            size: SIZE,
            height: DEPTH,
            curveSegments: 8,
            bevelEnabled: true,
            bevelThickness: 0.03,
            bevelSize: 0.018,
            bevelSegments: 3,
          });
          // Pivot at the glyph's bottom centre so rises and hops turn about the baseline.
          geo.translate(-advance / 2, 0, -DEPTH / 2);
          const mesh = new THREE.Mesh(geo, line.accent ? accentChromeMat : chromeMat);
          mesh.position.set(x + advance / 2, y, 0);
          mesh.castShadow = true;
          textGroup.add(mesh);
          letters.push({ mesh, baseY: y, rise: prefersReduced ? 1 : 0, hop: 0, busy: false });
        }
        x += advance;
      }
    });

    // Measure the set headline once, so the layout can fit it to any viewport.
    const textBox = new THREE.Box3();
    for (const l of letters) {
      l.mesh.geometry.computeBoundingBox();
      textBox.union(l.mesh.geometry.boundingBox!.clone().translate(l.mesh.position));
    }
    const textW = textBox.max.x - Math.min(0, textBox.min.x);
    const textH = textBox.max.y;

    // --- dust ----------------------------------------------------------------------
    const dustTex = dustTexture();
    const dust = new THREE.Group();
    scene.add(dust);
    const layers: DustLayer[] = [
      makeDust(coarse ? 600 : 1200, 0.12, 0.75, [-16, 2], dustTex),
      // A few large, dim motes close to the lens read as bokeh.
      makeDust(coarse ? 40 : 90, 0.45, 0.22, [2, 6], dustTex),
    ];
    for (const l of layers) dust.add(l.points);

    // --- composed state --------------------------------------------------------------
    let layout = layoutFor(1.6, textW, textH);
    const motion = {
      dolly: prefersReduced ? 0 : 5, // extra camera distance during the entrance
      drop: prefersReduced ? 0 : 2.4, // model height above the ledge during the entrance
      punch: 1,
      scroll: 0,
      lookX: 0,
      lookY: 0,
    };
    let lookTargetX = 0;
    let lookTargetY = 0;

    function resize() {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      layout = layoutFor(camera.aspect, textW, textH);
      textGroup.position.copy(layout.textPos);
      textGroup.rotation.y = layout.textRotY;
      textGroup.scale.setScalar(layout.textScale);
    }

    // --- interaction: drag spins the model, a click (not a drag) fires the shutter ---
    let dragging = false;
    let dragMoved = 0;
    let dragStartX = 0;
    let spinTarget = 0;
    let spin = 0;
    let spinStart = 0;
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    function onPointerDown(e: PointerEvent) {
      dragging = true;
      dragMoved = 0;
      dragStartX = e.clientX;
      spinStart = spinTarget;
      canvas!.setPointerCapture(e.pointerId);
    }
    function onPointerMove(e: PointerEvent) {
      if (dragging) {
        const dx = e.clientX - dragStartX;
        dragMoved = Math.max(dragMoved, Math.abs(dx));
        spinTarget = spinStart + dx * 0.009;
        return;
      }
      if (prefersReduced || coarse) return;
      // Hover: any letter under the pointer hops once.
      const rect = canvas!.getBoundingClientRect();
      ndc.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.intersectObjects(textGroup.children, false)[0];
      if (!hit) return;
      const letter = letters.find((l) => l.mesh === hit.object);
      if (!letter || letter.busy || letter.rise < 1) return;
      letter.busy = true;
      animate(letter, {
        hop: [
          { to: 0.32, duration: 170, ease: 'outQuad' },
          { to: 0, duration: 760, ease: 'outElastic(1, 0.4)' },
        ],
        onComplete: () => {
          letter.busy = false;
        },
      });
    }
    function onPointerUp(e: PointerEvent) {
      if (!dragging) return;
      dragging = false;
      try {
        canvas!.releasePointerCapture(e.pointerId);
      } catch {
        /* already released */
      }
      if (dragMoved < 5) fireShutter();
    }

    canvas.style.cursor = 'grab';
    canvas.style.touchAction = 'pan-y';
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    const ro = new ResizeObserver(resize);
    ro.observe(container);
    resize();

    // --- timelines (anime.js v4: milliseconds; numeric positions are absolute) ------
    const shutterTl = createTimeline({ autoplay: false })
      .add(model.flashMat, { opacity: [0.9, 0], duration: 420, ease: 'outExpo' }, 0)
      .add(key, { intensity: [4, 1.6], duration: 500, ease: 'outExpo' }, 0)
      .add(motion, { punch: [1, 1.04], duration: 90, ease: 'outQuad' }, 0)
      .add(motion, { punch: [1.04, 1], duration: 550, ease: 'outElastic(1, 0.45)' }, 90)
      .add(
        model.shutterBtn.position,
        {
          y: [SHUTTER_REST_Y - SHUTTER_TRAVEL, SHUTTER_REST_Y],
          duration: 400,
          ease: 'outElastic(1, 0.5)',
        },
        60,
      );

    function fireShutter() {
      shutterTl.restart();
    }

    const introTl = createTimeline({ autoplay: false });
    /** 0 -> 1 across one pass of the glint light; the tick turns it into position and brightness. */
    const sweep = { p: 0 };
    let glintLoop: { pause: () => void } | null = null;
    if (!prefersReduced) {
      introTl
        .add(motion, { dolly: [5, 0], duration: 2000, ease: 'outCubic' }, 0)
        .add(
          letters,
          { rise: [0, 1], duration: 1100, delay: stagger(70), ease: 'outBack(1.5)' },
          250,
        )
        .add(motion, { drop: [2.4, 0], duration: 1100, ease: 'outBounce' }, 650)
        .call(fireShutter, 1900);

      glintLoop = animate(sweep, {
        p: [0, 1],
        duration: 1800,
        delay: 2600,
        loopDelay: 5200,
        loop: true,
        ease: 'inOutSine',
      });
    }

    // --- render loop -------------------------------------------------------------
    let raf = 0;
    let last = performance.now();
    const target = new THREE.Vector3();

    function tick(now: number) {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;

      motion.lookX = THREE.MathUtils.damp(motion.lookX, lookTargetX, 3.5, dt);
      motion.lookY = THREE.MathUtils.damp(motion.lookY, lookTargetY, 3.5, dt);
      spin = THREE.MathUtils.damp(spin, spinTarget, dragging ? 18 : 4, dt);

      // Camera: layout + entrance dolly + scroll push-in + pointer parallax.
      camera.position.set(
        layout.camPos.x + motion.lookX * 0.55,
        layout.camPos.y - motion.lookY * 0.3 + motion.scroll * 0.6,
        layout.camPos.z + motion.dolly - motion.scroll * 2.2,
      );
      target.copy(layout.target);
      target.y += motion.scroll * 0.9;
      camera.lookAt(target);

      // Model: seated on the ledge, dropped in during the entrance, breathing a little.
      const s = layout.modelScale * motion.punch;
      modelRig.position.set(
        layout.modelPos.x,
        layout.modelPos.y - MODEL_BOTTOM * s + motion.drop,
        layout.modelPos.z,
      );
      modelRig.rotation.y = layout.modelRotY + spin;
      model.group.scale.setScalar(s);
      model.group.rotation.z = prefersReduced ? 0 : Math.sin(t * 1.3) * 0.006;

      // Letters: rise from below the baseline, tipped back, then hop on hover.
      for (const l of letters) {
        const r = l.rise;
        l.mesh.position.y = l.baseY - (1 - r) * 1.5 + l.hop;
        l.mesh.rotation.x = (1 - r) * -1.2;
        l.mesh.rotation.z = l.hop * -0.25;
        l.mesh.scale.setScalar(Math.max(0.001, Math.min(1.08, r)));
      }
      textGroup.position.y = layout.textPos.y + motion.scroll * 1.4;

      glint.position.x = -4 + sweep.p * 11;
      glint.intensity = Math.sin(sweep.p * Math.PI) * 18;

      // Dust drifts up and sways; scrolling lifts the whole field a touch faster.
      if (!prefersReduced) {
        for (const layer of layers) {
          const attr = layer.points.geometry.getAttribute('position') as THREE.BufferAttribute;
          const arr = attr.array as Float32Array;
          for (let i = 0; i < layer.speed.length; i++) {
            const iy = i * 3 + 1;
            arr[iy] += layer.speed[i] * dt;
            arr[i * 3] += Math.sin(t * 0.4 + layer.phase[i]) * 0.0015;
            if (arr[iy] > 9) arr[iy] = -3;
          }
          attr.needsUpdate = true;
        }
      }
      dust.position.y = motion.scroll * 2;
      dust.position.x = motion.lookX * -0.4;

      renderer.render(scene, camera);
    }

    function start() {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
    function stop() {
      if (!raf) return;
      cancelAnimationFrame(raf);
      raf = 0;
    }

    const io = new IntersectionObserver(
      (entries) => ((entries[0]?.isIntersecting ?? true) ? start() : stop()),
      { threshold: 0.01 },
    );
    io.observe(container);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVis);

    start();
    // The scene starts its own entrance so it can never be left half-built by a caller.
    introTl.play();

    onReadyRef.current?.({
      flash: fireShutter,
      look: (x, y) => {
        if (prefersReduced) return;
        lookTargetX = x;
        lookTargetY = y;
      },
      scroll: (p) => {
        if (prefersReduced) return;
        motion.scroll = p;
      },
    });

    return () => {
      stop();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      /*
       * cancel(), never revert(): revert rewinds to time 0 and writes the start
       * values back, which would leave StrictMode's second mount with letters
       * stuck below the baseline.
       */
      introTl.cancel();
      shutterTl.cancel();
      glintLoop?.pause();
      utils.remove([motion, sweep, key, model.flashMat, model.shutterBtn.position, ...letters]);
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const m = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
        else m?.dispose();
      });
      model.disposeTextures();
      dustTex.dispose();
      scene.environment = null;
      envRT.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="hero3d__scene"
      role="img"
      aria-label="A camera on a pale ledge in a dark room of drifting dust, with the words Make a moment cast in chrome behind it. Drag to turn the camera, click to fire the flash."
    >
      <canvas ref={canvasRef} className="hero3d__canvas" aria-hidden />
    </div>
  );
}
