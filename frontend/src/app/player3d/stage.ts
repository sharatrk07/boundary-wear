// Lights, camera and the turn-around entrance for one player on a canvas.
import * as THREE from 'three';
import { Kit, PlayerMeta, createPlayer } from './player3d';

const HOLD = 600, TURN = 2100, FOLD = 900, TALLEST = 19;

export function createStage(canvas: HTMLCanvasElement, meta: PlayerMeta, data: ArrayBuffer, kit: Kit) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  // drawn characters keep their exact colours
  renderer.toneMapping = kit.anime ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(22, 1, 1, 200);
  const dim = kit.anime ? .62 : 1;
  const light = (colour: string, strength: number, x: number, y: number, z: number) => {
    const l = new THREE.DirectionalLight(colour, strength * dim);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  };
  scene.add(new THREE.HemisphereLight('#fff4ea', '#2a2140', 1.15 * (kit.anime ? .85 : 1)));
  const key = light('#fff1e2', 2.3, -12, 24, 22);
  light('#cfd8ff', .7, 18, 14, 12);
  light(kit.accent, 2.2, 14, 20, -20); // rim light in the team colour
  light('#fff6ee', .55, 3, 16, 30); // soft fill, to keep the face clear
  light('#ffffff', .9, -16, 16, -16);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -12, right: 12, top: 22, bottom: -4 });
  // a lit podium for the player to stand on
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.75, .34, 64),
    new THREE.MeshStandardMaterial({ color: '#171437', roughness: .35, metalness: .4 }));
  disc.position.y = -.19;
  disc.receiveShadow = true;
  scene.add(disc);
  for (const [radius, thick, colour, y] of [[3.52, .045, kit.accent, -.015], [2.75, .022, kit.second, .0], [3.77, .035, kit.second, -.34]] as const) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, thick, 8, 96), new THREE.MeshBasicMaterial({ color: colour }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    scene.add(ring);
  }

  const player = createPlayer(meta, data, kit);
  scene.add(player.object);

  let started = performance.now(), frame = 0, last = 0, face = false;
  let manual = false, yaw = Math.PI, goal = Math.PI, spin = 0, fold = 0, zoom = 0;
  let drag: { x: number; t: number } | null = null;
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const aimCamera = () => {
    // Keep the whole player and podium in view on narrow screens as well.
    const full = kit.anime ? Math.max(11.5, 8 / camera.aspect) : Math.max(TALLEST * 1.11, 9.5 / camera.aspect);
    const tall = THREE.MathUtils.lerp(full, 4.3, zoom);
    const distance = tall / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const middle = THREE.MathUtils.lerp(kit.anime ? meta.height - 4.6 : TALLEST / 2 - .35, meta.height - 1.15, zoom);
    camera.position.set(0, middle + 1.4 * (1 - zoom), distance);
    camera.lookAt(0, middle, 0);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  // ease with no jolt at either end
  const glide = (u: number) => {
    const t = Math.max(0, Math.min(1, u));
    return t * t * t * (t * (t * 6 - 15) + 10);
  };
  const bell = (time: number, every: number, from: number, long: number) => {
    const t = ((time % every) - from) / long;
    return t > 0 && t < 1 ? Math.sin(t * Math.PI) ** 2 : 0;
  };

  function render(elapsed: number, dt: number) {
    const u = (elapsed - HOLD) / TURN;
    const walking = !manual && u > 0 && u < 1;
    const fade = walking ? Math.sin(Math.PI * u) ** .6 : 0;
    const step = Math.sin(u * 2 * Math.PI) * fade;
    const step1 = Math.max(0, step), step2 = Math.max(0, -step);
    if (manual) {
      if (!drag) {
        goal += spin * dt;
        spin *= Math.exp(-4 * dt);
      }
      const follow = 1 - Math.exp(-10 * dt);
      yaw += (goal - yaw) * follow;
      // arms fold when he faces you and relax when he turns away
      fold += ((Math.cos(yaw) > .6 && !drag ? 1 : 0) - fold) * (1 - Math.exp(-6 * dt));
    } else {
      yaw = Math.PI * (1 - glide((u - .04) / .92));
      fold = glide((elapsed - HOLD - TURN * .82) / FOLD);
    }
    player.object.rotation.y = yaw;
    player.object.position.z = manual ? 0 : -1.6 * (1 - glide(u));
    player.object.position.y = .07 * (step1 + step2);
    const clock = elapsed / 1000;
    const settled = manual ? 1 : glide((elapsed - HOLD - TURN - FOLD) / 500);
    player.pose({
      // the shop characters keep their arms down, so the jersey is in full view
      fold: kit.anime ? 0 : fold,
      step1,
      step2,
      breath: Math.sin(clock * 2.1),
      shrug: settled * bell(clock, 7, 3.4, 1.1) + .35 * bell(elapsed - HOLD - TURN, 1e9, 250, 800),
      roll: settled * bell(clock, 7, 5.3, 1.3),
      blink: Math.max(bell(clock, 3.7, 1.2, .19), bell(clock, 9.1, 6.0, .19)),
      look: settled * .09 * Math.sin(clock * .55) * Math.sin(clock * .23),
    });
    aimCamera();
    renderer.render(scene, camera);
  }
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const loop = (now: number) => {
    const dt = last ? Math.min(.05, (now - last) / 1000) : 0;
    last = now;
    zoom += ((face ? 1 : 0) - zoom) * (1 - Math.exp(-7 * dt));
    if (calm) manual = true;
    render(now - started, dt);
    frame = requestAnimationFrame(loop);
  };
  if (calm) { manual = true; yaw = goal = 0; fold = 1; }
  frame = requestAnimationFrame(loop);

  const takeOver = () => {
    if (!manual) goal = yaw;
    manual = true;
  };
  /** Turn smoothly to an angle, the short way round. */
  const turnTo = (angle: number) => {
    takeOver();
    spin = 0;
    goal = angle + Math.round((yaw - angle) / (Math.PI * 2)) * Math.PI * 2;
  };
  canvas.style.touchAction = 'pan-y';
  canvas.onpointerdown = e => {
    takeOver();
    spin = 0;
    goal = yaw;
    drag = { x: e.clientX, t: e.timeStamp };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = e => {
    if (!drag) return;
    const turned = (e.clientX - drag.x) / 100, dt = Math.max(8, e.timeStamp - drag.t) / 1000;
    goal += turned;
    spin = THREE.MathUtils.clamp(turned / dt, -8, 8);
    drag = { x: e.clientX, t: e.timeStamp };
  };
  canvas.onpointerup = canvas.onpointercancel = e => {
    if (drag && e.timeStamp - drag.t > 80) spin = 0;
    drag = null;
  };

  return {
    print: player.print,
    showBack: () => turnTo(Math.PI),
    showFront: () => turnTo(0),
    turnBy(angle: number) {
      takeOver();
      spin = 0;
      goal += angle;
    },
    replay() {
      manual = false;
      spin = 0;
      started = performance.now();
    },
    closeUp(on: boolean) {
      face = on;
    },
    /** Draw one fixed moment, for screenshots. */
    still(elapsed: number, turn: number | null = null) {
      cancelAnimationFrame(frame);
      manual = turn !== null;
      if (turn !== null) { yaw = goal = turn; fold = Math.cos(turn) > .6 ? 1 : 0; }
      zoom = face ? 1 : 0;
      resize();
      render(elapsed, 0);
    },
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      player.dispose();
      scene.traverse(o => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        (m.material as THREE.Material | undefined)?.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss(); // browsers allow only a few live 3D canvases
    },
  };
}
