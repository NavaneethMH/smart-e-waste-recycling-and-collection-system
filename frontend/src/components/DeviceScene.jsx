import { useEffect, useRef } from "react";
import {
  AmbientLight, BoxGeometry, CanvasTexture, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry,
  DirectionalLight, ExtrudeGeometry, Group, InstancedMesh, MathUtils, Mesh, MeshBasicMaterial,
  MeshPhysicalMaterial, MeshStandardMaterial, Object3D, Path, PerspectiveCamera, PMREMGenerator,
  Scene, Shape, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector3, WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

/* The phone on the landing page bench. It is built in code from the parts a
   recycler separates: glass, aluminium frame, circuit board, battery, camera and
   back cover. `stageRef.current` (0 to 6) says how far the story has got. */

const COPPER = 0xb8734a;
const COPPER_LIGHT = 0xe0a27c;
const ALUMINIUM = 0xb9c0c1;
const GREEN = 0x1d6b4c;

// One pose per stage: overview, photos, scan, estimate, offers, inspection, materials
const TURN = Math.PI * 2;
const POSES = [
  { rx: 0.32, ry: -0.72, scale: 0.98, y: 0, open: 0.6, sort: 0, scan: 0, offers: 0, loop: 0 },
  { rx: 0.12, ry: 2.55, scale: 1.08, y: 0, open: 0, sort: 0, scan: 0, offers: 0, loop: 0 },
  { rx: 0.04, ry: TURN - 0.16, scale: 1.12, y: 0, open: 0, sort: 0, scan: 1, offers: 0, loop: 0 },
  { rx: 0.2, ry: TURN + 0.5, scale: 1.04, y: 0, open: 0.1, sort: 0, scan: 0, offers: 0, loop: 0 },
  { rx: 0.1, ry: TURN - 0.3, scale: 0.68, y: 0.95, open: 0, sort: 0, scan: 0, offers: 1, loop: 0 },
  { rx: 0.34, ry: TURN - 0.86, scale: 0.94, y: 0, open: 1, sort: 0, scan: 0, offers: 0, loop: 0 },
  { rx: 0, ry: TURN, scale: 1, y: 0, open: 0, sort: 1, scan: 0, offers: 0, loop: 1 },
];

function poseAt(stage) {
  const clamped = MathUtils.clamp(stage, 0, POSES.length - 1);
  const i = Math.min(Math.floor(clamped), POSES.length - 2);
  const t = clamped - i;
  const a = POSES[i];
  const b = POSES[i + 1];
  return Object.fromEntries(Object.keys(a).map((key) => [key, MathUtils.lerp(a[key], b[key], t)]));
}

function roundedRect(target, w, h, r) {
  const x = -w / 2;
  const y = -h / 2;
  target.moveTo(x + r, y);
  target.lineTo(x + w - r, y);
  target.quadraticCurveTo(x + w, y, x + w, y + r);
  target.lineTo(x + w, y + h - r);
  target.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  target.lineTo(x + r, y + h);
  target.quadraticCurveTo(x, y + h, x, y + h - r);
  target.lineTo(x, y + r);
  target.quadraticCurveTo(x, y, x + r, y);
  return target;
}

function slab(w, h, r, depth, bevel = 0.012, hole = null) {
  const shape = roundedRect(new Shape(), w, h, r);
  if (hole) shape.holes.push(roundedRect(new Path(), hole.w, hole.h, hole.r));
  const geometry = new ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 8,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

/* Extruded faces use their x/y position as texture coordinates, so the texture is
   scaled to the part's size and centred on it. */
function drawnTexture(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = Math.round((512 * h) / w);
  draw(canvas.getContext("2d"), canvas.width, canvas.height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.repeat.set(1 / w, 1 / h);
  texture.offset.set(0.5, 0.5);
  texture.anisotropy = 4;
  return texture;
}

function drawBoard(ctx, w, h) {
  ctx.fillStyle = "#1D6B4C";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#C98A5E";
  ctx.fillStyle = "#E0A27C";
  ctx.lineWidth = 3;
  for (let i = 0; i < 13; i += 1) {
    const y = 24 + (i * (h - 48)) / 12;
    const bend = 90 + ((i * 67) % 250);
    const rise = i % 2 ? 22 : -22;
    const end = w - 24 - ((i * 41) % 130);
    ctx.beginPath();
    ctx.moveTo(18, y);
    ctx.lineTo(bend, y);
    ctx.lineTo(bend + 22, y + rise);
    ctx.lineTo(end, y + rise);
    ctx.stroke();
    [[18, y], [end, y + rise]].forEach(([px, py]) => {
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, TURN);
      ctx.fill();
    });
  }
}

function drawBattery(ctx, w, h) {
  ctx.fillStyle = "#4C5557";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#B9C0C1";
  ctx.fillRect(0, h - 64, w, 10);
  ctx.font = "600 64px 'IBM Plex Sans', sans-serif";
  ctx.fillText("Li-ion", 44, 110);
  ctx.font = "400 30px 'IBM Plex Sans', sans-serif";
  ctx.fillText("Remove before recycling", 44, 160);
}

function buildPhone(scene) {
  const phone = new Group();
  scene.add(phone);

  const metal = new MeshStandardMaterial({ color: ALUMINIUM, metalness: 0.95, roughness: 0.32 });
  const copper = new MeshStandardMaterial({ color: COPPER, metalness: 0.9, roughness: 0.38 });
  const chip = new MeshStandardMaterial({ color: 0x1c2123, metalness: 0.1, roughness: 0.55 });
  const glass = new MeshPhysicalMaterial({ color: 0x1a2124, metalness: 0.2, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.06 });
  const board = new MeshStandardMaterial({ map: drawnTexture(1.34, 1.3, drawBoard), metalness: 0.15, roughness: 0.5 });
  const smallBoard = new MeshStandardMaterial({ color: GREEN, metalness: 0.15, roughness: 0.5 });
  const cell = new MeshStandardMaterial({ map: drawnTexture(1.2, 1.06, drawBattery), metalness: 0.25, roughness: 0.5 });

  const parts = [];
  // home = assembled, open = offset when taken apart, sort = resting place as sorted material
  const add = (object, home, open, sort) => {
    phone.add(object);
    parts.push({ object, home: new Vector3(...home), open: new Vector3(...open), sort: new Vector3(...sort) });
  };

  const screen = new Group();
  screen.add(new Mesh(slab(1.44, 2.94, 0.2, 0.02), glass));
  const speaker = new Mesh(slab(0.3, 0.03, 0.014, 0.004, 0), chip);
  speaker.position.set(0, 1.38, 0.026);
  screen.add(speaker);
  add(screen, [0, 0, 0.085], [0, 0, 1.25], [-1.12, 0.72, 0]);

  const frame = new Group();
  frame.add(new Mesh(slab(1.54, 3.04, 0.24, 0.13, 0.014, { w: 1.42, h: 2.92, r: 0.18 }), metal));
  const key = new Mesh(new BoxGeometry(0.03, 0.34, 0.05), metal);
  key.position.set(0.79, 0.5, 0);
  frame.add(key);
  add(frame, [0, 0, 0], [0, 0, 0.55], [1.12, 0.72, 0]);

  const pcb = new Group();
  const main = new Mesh(slab(1.34, 1.3, 0.06, 0.03, 0.004), board);
  main.position.y = 0.75;
  const lower = new Mesh(slab(1.34, 0.3, 0.05, 0.03, 0.004), smallBoard);
  lower.position.y = -1.24;
  const ribbon = new Mesh(slab(0.12, 1.2, 0.02, 0.008, 0), copper);
  ribbon.position.set(0.6, -0.5, 0);
  pcb.add(main, lower, ribbon);
  [
    [-0.3, 1.02, 0.4, 0.34, chip], [0.26, 0.98, 0.34, 0.42, metal], [-0.28, 0.45, 0.46, 0.3, metal],
    [0.3, 0.42, 0.26, 0.26, chip], [0, -1.24, 0.34, 0.12, copper],
  ].forEach(([x, y, w, h, material]) => {
    const part = new Mesh(slab(w, h, 0.02, 0.034, 0.006), material);
    part.position.set(x, y, 0.036);
    pcb.add(part);
  });
  const resistors = new InstancedMesh(
    new BoxGeometry(0.06, 0.03, 0.026),
    new MeshStandardMaterial({ color: COPPER_LIGHT, metalness: 0.4, roughness: 0.5 }),
    26
  );
  const dummy = new Object3D();
  for (let i = 0; i < 26; i += 1) {
    dummy.position.set(-0.58 + (i % 13) * 0.096, i < 13 ? 0.7 : 0.19, 0.028);
    dummy.rotation.z = i % 3 ? 0 : Math.PI / 2;
    dummy.updateMatrix();
    resistors.setMatrixAt(i, dummy.matrix);
  }
  pcb.add(resistors);
  add(pcb, [0, 0, 0.02], [0, 0, 0], [-0.72, -0.86, 0]);

  const battery = new Mesh(slab(1.2, 1.06, 0.06, 0.06, 0.01), cell);
  add(battery, [-0.05, -0.52, 0], [-0.05, 0, -0.5], [0.74, -0.96, 0]);

  const camera = new Group();
  [0.21, -0.21].forEach((y) => {
    const ring = new Mesh(new CylinderGeometry(0.16, 0.16, 0.09, 28), metal);
    const lens = new Mesh(new CylinderGeometry(0.1, 0.1, 0.1, 28), glass);
    ring.rotation.x = Math.PI / 2;
    lens.rotation.x = Math.PI / 2;
    ring.position.y = y;
    lens.position.set(0, y, -0.004);
    camera.add(ring, lens);
  });
  add(camera, [0.44, 1.06, -0.12], [0, 0, -0.85], [0.74, -0.42, 0]);

  const cover = new Mesh(slab(1.44, 2.94, 0.2, 0.02), copper);
  add(cover, [0, 0, -0.08], [0, 0, -1.2], [0, 0.72, 0]);

  const scan = new Mesh(
    new BoxGeometry(1.74, 0.018, 0.3),
    new MeshBasicMaterial({ color: COPPER_LIGHT, transparent: true, opacity: 0 })
  );
  phone.add(scan);

  return { phone, parts, scan };
}

// Three organisations receive the same item; the chosen one stays lit
function buildOffers(scene) {
  const group = new Group();
  scene.add(group);
  const routes = [-1.35, 0, 1.35].map((x, i) => {
    const chosen = i === 1;
    const color = chosen ? COPPER_LIGHT : ALUMINIUM;
    const node = new Group();
    node.position.set(x, -1.62, 0);
    node.rotation.x = -0.3;
    const base = new Mesh(
      slab(0.74, 0.5, 0.06, 0.06, 0.01),
      new MeshStandardMaterial({ color: chosen ? GREEN : 0x566163, metalness: 0.3, roughness: 0.5 })
    );
    const pad = new Mesh(slab(0.3, 0.2, 0.03, 0.05, 0.006), new MeshStandardMaterial({ color, metalness: 0.85, roughness: 0.35 }));
    pad.position.z = 0.06;
    node.add(base, pad);

    const start = x * 0.17;
    const curve = new CatmullRomCurve3(
      [new Vector3(start, -0.1, 0), new Vector3(start, -0.5, 0), new Vector3(x, -0.95, 0), new Vector3(x, -1.4, 0)],
      false, "catmullrom", 0.08
    );
    const trace = new Mesh(new TubeGeometry(curve, 48, chosen ? 0.026 : 0.014, 6), new MeshBasicMaterial({ color }));
    group.add(node, trace);
    return { node, trace, count: trace.geometry.index.count };
  });
  return { group, routes };
}

// Recovered metal travelling round a loop, back into use
const LOOP_RADIUS = 2.12;
const GRAINS = 21;

function buildLoop(scene) {
  const group = new Group();
  scene.add(group);
  const ringMaterial = new MeshBasicMaterial({ color: 0x5c8f78, transparent: true, opacity: 0 });
  group.add(new Mesh(new TorusGeometry(LOOP_RADIUS, 0.012, 6, 120), ringMaterial));
  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * TURN + 0.4;
    const arrow = new Mesh(new ConeGeometry(0.075, 0.2, 12), ringMaterial);
    arrow.position.set(Math.cos(angle) * LOOP_RADIUS, Math.sin(angle) * LOOP_RADIUS, 0);
    arrow.rotation.z = angle;
    group.add(arrow);
  }
  const grains = new InstancedMesh(
    new BoxGeometry(0.07, 0.07, 0.07),
    new MeshStandardMaterial({ metalness: 0.9, roughness: 0.35 }),
    GRAINS
  );
  for (let i = 0; i < GRAINS; i += 1) grains.setColorAt(i, new Color(i % 3 ? COPPER_LIGHT : ALUMINIUM));
  group.add(grains);
  return { group, ringMaterial, grains };
}

function disposeScene(scene) {
  scene.traverse((node) => {
    node.geometry?.dispose();
    if (node.isInstancedMesh) node.dispose();
    if (!node.material) return;
    node.material.map?.dispose();
    node.material.dispose();
  });
}

export default function DeviceScene({ stageRef, onFail }) {
  const hostRef = useRef(null);
  const failRef = useRef(onFail);

  useEffect(() => { failRef.current = onFail; });

  useEffect(() => {
    const host = hostRef.current;
    let renderer;
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    } catch {
      failRef.current?.();
      return undefined;
    }
    const canvas = renderer.domElement;
    host.appendChild(canvas);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));

    const scene = new Scene();
    const camera = new PerspectiveCamera(28, 1, 0.1, 40);
    const pmrem = new PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const environment = pmrem.fromScene(room, 0.04);
    scene.environment = environment.texture;
    scene.environmentIntensity = 0.75;
    room.dispose();
    pmrem.dispose();

    const keyLight = new DirectionalLight(0xfff1e6, 1.6);
    keyLight.position.set(2.5, 4, 5);
    scene.add(keyLight, new AmbientLight(0xffffff, 0.35));

    const { phone, parts, scan } = buildPhone(scene);
    const offers = buildOffers(scene);
    const loop = buildLoop(scene);
    const dummy = new Object3D();

    let stage = stageRef.current;
    let dragX = 0;
    let dragY = 0;
    let dragging = null;
    let last = 0;
    let clock = 0;

    const draw = (dt) => {
      clock += dt;
      stage = MathUtils.damp(stage, stageRef.current, 7, dt);
      const pose = poseAt(stage);
      if (!dragging) {
        dragX = MathUtils.damp(dragX, 0, 1.6, dt);
        dragY = MathUtils.damp(dragY, 0, 1.6, dt);
      }
      const sway = 1 - pose.sort * 0.7;
      phone.rotation.set(
        pose.rx + dragY + Math.sin(clock * 0.5) * 0.03 * sway,
        pose.ry + dragX + Math.sin(clock * 0.35) * 0.09 * sway,
        0
      );
      phone.scale.setScalar(pose.scale);
      phone.position.y = pose.y;

      parts.forEach(({ object, home, open, sort }, i) => {
        object.position.copy(home).addScaledVector(open, pose.open).lerp(sort, pose.sort);
        object.scale.setScalar(MathUtils.lerp(1, 0.44, pose.sort));
        object.rotation.y = Math.sin(clock * 0.5 + i) * 0.28 * pose.sort;
      });

      scan.visible = pose.scan > 0.02;
      scan.material.opacity = pose.scan * 0.9;
      scan.position.y = Math.sin(clock * 1.5) * 1.5;

      offers.group.visible = pose.offers > 0.02;
      offers.routes.forEach(({ node, trace, count }, i) => {
        const grow = MathUtils.clamp(pose.offers * 1.5 - i * 0.2, 0, 1);
        trace.geometry.setDrawRange(0, Math.floor((count * grow) / 3) * 3);
        node.scale.setScalar(Math.max(0.001, MathUtils.smoothstep(grow, 0.5, 1)));
      });

      loop.group.visible = pose.loop > 0.02;
      loop.ringMaterial.opacity = pose.loop;
      if (loop.group.visible) {
        for (let i = 0; i < GRAINS; i += 1) {
          const angle = (i / GRAINS) * TURN + clock * 0.16;
          const radius = LOOP_RADIUS + Math.sin(i * 5.3) * 0.05;
          dummy.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, Math.sin(i * 3.1) * 0.1);
          dummy.rotation.set(i, clock * 0.5 + i, 0);
          dummy.scale.setScalar(pose.loop * (0.7 + (i % 4) * 0.14));
          dummy.updateMatrix();
          loop.grains.setMatrixAt(i, dummy.matrix);
        }
        loop.grains.instanceMatrix.needsUpdate = true;
      }
      renderer.render(scene, camera);
    };

    const tick = (now) => {
      const dt = last ? Math.min((now - last) / 1000, 0.25) : 0.016;
      last = now;
      draw(dt);
    };

    // Draw only while the canvas is on screen and the tab is in front
    let onScreen = false;
    const updateLoop = () => {
      last = 0;
      renderer.setAnimationLoop(onScreen && !document.hidden ? tick : null);
    };
    const seen = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      updateLoop();
    });
    seen.observe(host);
    document.addEventListener("visibilitychange", updateLoop);

    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      // Keep the whole loop (radius about 2.3) inside the narrower side
      const half = Math.tan(MathUtils.degToRad(camera.fov / 2));
      camera.position.z = 2.45 / (half * Math.min(1, camera.aspect));
      camera.updateProjectionMatrix();
      draw(0);
    };
    const sizes = new ResizeObserver(resize);
    sizes.observe(host);

    const down = (e) => {
      dragging = { x: e.clientX, y: e.clientY, startX: dragX, startY: dragY };
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e) => {
      if (!dragging) return;
      dragX = dragging.startX + (e.clientX - dragging.x) * 0.009;
      dragY = MathUtils.clamp(dragging.startY + (e.clientY - dragging.y) * 0.005, -0.7, 0.7);
    };
    const up = () => { dragging = null; };
    const lost = (e) => {
      e.preventDefault();
      failRef.current?.();
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("webglcontextlost", lost);

    return () => {
      canvas.removeEventListener("webglcontextlost", lost);
      document.removeEventListener("visibilitychange", updateLoop);
      seen.disconnect();
      sizes.disconnect();
      renderer.setAnimationLoop(null);
      disposeScene(scene);
      environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [stageRef]);

  return <div ref={hostRef} className="device-canvas" aria-hidden="true" />;
}
