// One 3D player: a skinned body with its kit painted by a shader, plus hair and eyes.
import * as THREE from 'three';

export interface PlayerMeta {
  bones: { name: string; parent: number; pos: number[] }[];
  eyes: number[][]; eyeR: number; mouth: number[]; waist: number; ankle: number;
  neck: number[]; height: number; count: number; tris: number;
  feet: { x: number; z0: number; z1: number; w: number }[];
  chestFront: number;
  hands: Record<'L' | 'R', { along: number[]; palm: number[] }>;
  style: { hair: Hair; beard: number; tache: number; goatee: number; brow: number };
  teethUp: Part; teethLow: Part; lashes: Part;
  face: { z: number; y0: number; y1: number; map: string };
}
interface Part { pos: number[]; blink: number[]; index: number[] }
export interface Kit {
  primary: string; second: string; dark: string; trim: string; sleeve: string;
  collar: string; ink: string; accent: string; skin: string; hair: string; eye: string;
  shortName: string; crestPath: string;
  /** Set for the anime store: cel shading, ink outline, a tidy cut and the product's own jersey art. */
  anime?: { hair: Hair; front: HTMLImageElement; back: HTMLImageElement };
}

const PARS = /* glsl */ `
varying vec3 vRest; varying vec3 vInfo; varying float vFacing;
uniform vec3 cPrimary, cSecond, cDark, cTrim, cSleeve, cCollar, cAccent, cSkin, cHair;
uniform sampler2D uBack, uFront;
uniform vec3 uMouth; uniform float uEyeY, uEyeX, uWaist, uAnkle, uNeckY, uNeckZ, uWide, uFoot, uBeard, uTache, uGoatee, uBrow, uFaceZ, uFaceY0, uFaceY1, uPhoto;
uniform sampler2D uFace;
float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float band(float v, float a, float b, float soft) { return smoothstep(a - soft, a + soft, v) - smoothstep(b - soft, b + soft, v); }
`;

const PAINT = /* glsl */ `
{
  vec3 p = vRest; float ax = abs(p.x), arm = vInfo.x;
  float collarY = uNeckY + .08 + clamp((uNeckZ + .25 - p.z) * .45, 0., .45);
  // skin, with a little unevenness so it does not look like plastic
  vec3 col = cSkin * mix(1., .97 + .06 * noise(p * 6.), uPhoto);
  float rough = .55;
  if (vInfo.z > .5) {
    if (arm < .66) { col = cSleeve; rough = .8; if (arm > .57) col = cTrim; }
  } else if (p.y < uWaist) {
    col = cDark; rough = .85;
    float axis = mix(uFoot, uFoot * .55, clamp((p.y - uAnkle) / (uWaist - 1.2 - uAnkle), 0., 1.));
    if (ax - axis > .3 && abs(p.z - .05) < .17) col = cAccent;
    if (p.y > uWaist - .28) col = cDark * .7;
  } else if (p.y < collarY) {
    float t = clamp((p.y - uWaist) / (uNeckY - uWaist), 0., 1.);
    col = mix(cSecond, cPrimary, smoothstep(.15, .75, t)); rough = .8;
    float side = ax / uWide - (1.02 + .16 * (p.y - uWaist));
    if (side > 0. && p.y < uNeckY - 1.67) col = cTrim;
    col *= mix(1., .97 + .06 * noise(p * 22.), uPhoto);
    vec2 uv = vec2(.5 + p.x * (vFacing < 0. ? -1. : 1.) / (3.2 * uWide), (p.y - uNeckY + 4.07) / 3.6);
    if (abs(vFacing) > .25 && uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) {
      vec4 print = vFacing < 0. ? texture2D(uBack, uv) : texture2D(uFront, uv);
      col = mix(col, print.rgb, print.a);
    }
    if (p.y > collarY - .14) col = cCollar;
  } else {
    // face: brows, lips, moustache and a short beard
    // photographed skin, unwrapped round the head and tinted to this player's tone
    vec2 faceUv = vec2(atan(p.x, p.z - uFaceZ) / 6.2831853 + .5, (p.y - uFaceY0) / (uFaceY1 - uFaceY0));
    vec3 photo = pow(texture2D(uFace, faceUv).rgb * 2., vec3(2.));
    col = mix(col, cSkin * photo, uPhoto * smoothstep(uNeckY + .05, uNeckY + .55, p.y));
    float hairline = uEyeY + .7 - .22 * ax * ax;
    float root = smoothstep(hairline - .14, hairline + .05, p.y + .05 * (noise(p * 18.) - .5)) * smoothstep(.3, .8, p.z);
    col = mix(col, cHair, root * .75);
    // brows: thick at the nose, arched, thinning to a tail, drawn as fine slanting hairs
    float bt = (ax - (uEyeX - .25)) / .6;
    float arch = uEyeY + .26 + .055 * sin(clamp(bt, 0., 1.) * 2.4);
    float half_ = mix(.062, .016, smoothstep(.2, 1., bt)) * uBrow;
    float browMask = (1. - smoothstep(.45, 1.35, abs(p.y - arch) / half_)) * smoothstep(-.06, .14, bt) * (1. - smoothstep(.86, 1.05, bt)) * step(.9, p.z);
    float strand = noise(vec3((ax - (p.y - arch) * 1.6) * 60., (p.y + ax * .4) * 16., 0.));
    col = mix(col, cHair * .65, browMask * mix(1., .55 + .45 * smoothstep(.25, .65, strand), uPhoto));
    // lids: a soft crease above each eye and a fine line along the lashes
    float ex = (ax - uEyeX) / .24;
    float crease = band(p.y, uEyeY + .13 - .06 * ex * ex, uEyeY + .16 - .06 * ex * ex, .02);
    float lash = band(p.y, uEyeY + .065 - .07 * ex * ex, uEyeY + .1 - .07 * ex * ex, .012);
    float nearEye = (1. - smoothstep(.75, 1.15, abs(ex))) * step(.9, p.z);
    col = mix(col, col * vec3(.66, .5, .46), crease * nearEye * .3 * uPhoto);
    col = mix(col, mix(vec3(.01), cHair * .5, uPhoto), lash * nearEye * mix(1., .7, uPhoto));
    float lip = smoothstep(.42, .7, vInfo.y) * step(1.2, p.z) * band(p.y, uMouth.y - .17, uMouth.y + .13, .03);
    col = mix(col, col * vec3(.92, .72, .74), lip * mix(.35, .5, uPhoto));
    float below = 1. - smoothstep(uMouth.y - .16, uMouth.y - .02, p.y);
    float cheek = smoothstep(.34, .62, ax) * (1. - smoothstep(uMouth.y, uMouth.y + .28, p.y));
    float beard = max(below, cheek) * smoothstep(.35, .8, p.z) * smoothstep(uNeckY - .05, uNeckY + .35, p.y);
    float droop = .5 * ax * ax;
    float tache = band(p.y + droop, uMouth.y + .09, uMouth.y + .19, .035) * (1. - smoothstep(.24, .4, ax)) * step(1.3, p.z);
    col = mix(col, cHair, clamp(max(max(beard * uBeard, tache * uTache * 1.05),
      (1. - smoothstep(.2, .34, ax)) * band(p.y, uMouth.y - .62, uMouth.y - .2, .1) * step(.95, p.z) * uGoatee), 0., .93) * (1. - lip) * (.75 + .25 * noise(p * 55.)));
    // the inside of the mouth, seen between the lips
    float inside = (1. - smoothstep(uMouth.z - .3, uMouth.z - .16, p.z)) * band(p.y, uMouth.y - .25, uMouth.y + .18, .03)
      * (1. - smoothstep(.3, .42, ax)) * step(.7, p.z);
    col = mix(col, vec3(.09, .025, .025), inside);
  }
  diffuseColor.rgb = col;
  roughnessFactorOverride = rough;
}
`;

function faceTexture(url: string) {
  const texture = new THREE.TextureLoader().load(url);
  // plain numbers, not colours; no mipmaps, so the seam at the back stays clean
  texture.colorSpace = THREE.NoColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

function printTexture(draw: (g: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const paint = () => {
    const g = canvas.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, 512, 512);
    g.textAlign = 'center';
    g.lineJoin = 'round';
    draw(g);
    texture.needsUpdate = true;
  };
  paint();
  return { texture, paint };
}

export function createPlayer(meta: PlayerMeta, data: ArrayBuffer, kit: Kit) {
  const n = meta.count;
  let offset = 0;
  const bytes = (length: number) => {
    const out = data.slice(offset, offset + length);
    offset += length;
    return out;
  };
  const millis = (values: number) => Float32Array.from(new Int16Array(bytes(values * 2)), v => v / 1000);
  const position = millis(n * 3), info = millis(n * 3);
  const weights = Float32Array.from(new Uint8Array(bytes(n * 4)), v => v / 255);
  const joints = new Uint8Array(bytes(n * 4));
  const blink = millis(n * 3);
  const index = new Uint16Array(bytes(meta.tris * 6));
  // Anime eyes: open up the face around each eye, lids, lashes and blink together.
  const grow = kit.anime ? .42 : 0;
  const widen = (pos: ArrayLike<number> & { [i: number]: number }, move: ArrayLike<number> & { [i: number]: number }) => {
    if (!grow) return;
    for (let i = 0; i < pos.length; i += 3) for (const [ex, ey, ez] of meta.eyes) {
      const dx = pos[i] - ex, dy = pos[i + 1] - ey;
      if (pos[i + 2] < ez - .1) continue;
      const w = 1 - THREE.MathUtils.smoothstep(Math.hypot(dx * .8, dy), meta.eyeR * 1.3, meta.eyeR * 3.6);
      if (!w) continue;
      pos[i] += dx * grow * w * .6;
      pos[i + 1] += dy * grow * w;
      move[i] *= 1 + grow * w * .6;
      move[i + 1] *= 1 + grow * w;
    }
  };
  widen(position, blink);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('aInfo', new THREE.BufferAttribute(info, 3));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(joints, 4));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.computeVertexNormals();
  geometry.morphAttributes['position'] = [new THREE.BufferAttribute(blink, 3)];
  geometry.morphTargetsRelative = true;

  const anime = kit.anime;
  const style = anime ? { hair: anime.hair, beard: 0, tache: 0, goatee: 0, brow: 1.15 } : meta.style;
  // a soft two-tone ramp: flat, clean light like a drawn character, with no hard patches
  const ramp = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 196, 196, 196, 255, 244, 244, 244, 255, 255, 255, 255, 255]), 4, 1);
  ramp.magFilter = ramp.minFilter = THREE.LinearFilter;
  ramp.needsUpdate = true;
  /** Puts the torso part of a product picture (400 x 400) onto the print area. */
  const artwork = (g: CanvasRenderingContext2D, image: HTMLImageElement) => {
    const kx = 512 / 168, ky = 512 / 236;
    g.drawImage(image, -116 * kx, -98 * ky, 400 * kx, 400 * ky);
  };

  const name = { text: '', num: '' };
  const lettering = (g: CanvasRenderingContext2D, text: string, y: number, size: number) => {
    g.font = `700 ${size}px Impact, 'Arial Narrow', 'Arial Black', sans-serif`;
    g.lineWidth = size / 11;
    g.strokeStyle = kit.ink.toLowerCase() === '#ffffff' ? '#000a' : '#fffd';
    g.strokeText(text, 256, y, 400);
    g.fillStyle = kit.ink;
    g.fillText(text, 256, y, 400);
  };
  const back = printTexture(g => {
    if (anime) return artwork(g, anime.back);
    lettering(g, name.text, 130, name.text.length > 7 ? 60 : 76);
    lettering(g, name.num, 335, 210);
  });
  const front = printTexture(g => {
    if (anime) return artwork(g, anime.front);
    lettering(g, kit.shortName, 198, 64);
    g.save();
    g.translate(-106, 0);
    lettering(g, name.num, 112, 80);
    g.restore();
    g.translate(360, 95);
    g.scale(1.05, 1.05);
    const crest = new Path2D(kit.crestPath);
    g.lineWidth = 7;
    g.strokeStyle = kit.dark;
    g.stroke(crest);
    g.fillStyle = kit.trim;
    g.fill(crest);
  });

  const colour = (hex: string) => ({ value: new THREE.Color(hex) });
  const eyeY = meta.eyes[0][1];
  const uniforms = {
    cPrimary: colour(kit.primary), cSecond: colour(kit.second), cDark: colour(kit.dark), cTrim: colour(kit.trim),
    cSleeve: colour(kit.sleeve), cCollar: colour(kit.collar), cAccent: colour(kit.accent), cSkin: colour(kit.skin),
    cHair: colour(kit.hair), uBack: { value: back.texture }, uFront: { value: front.texture },
    uMouth: { value: new THREE.Vector3(...meta.mouth) }, uEyeY: { value: eyeY }, uEyeX: { value: meta.eyes[0][0] },
    uWide: { value: Math.abs(meta.bones.find(b => b.name === 'uarmL')!.pos[0]) / 2.09 },
    uFoot: { value: Math.abs(meta.feet[0].x) }, uBeard: { value: style.beard }, uTache: { value: style.tache },
    uGoatee: { value: style.goatee }, uBrow: { value: style.brow }, uPhoto: { value: anime ? 0 : 1 }, uFace: { value: faceTexture(meta.face.map) },
    uFaceZ: { value: meta.face.z }, uFaceY0: { value: meta.face.y0 }, uFaceY1: { value: meta.face.y1 }, uWaist: { value: meta.waist }, uAnkle: { value: meta.ankle }, uNeckY: { value: meta.neck[1] }, uNeckZ: { value: meta.neck[2] },
  };
  const skin = anime ? new THREE.MeshToonMaterial({ gradientMap: ramp }) : new THREE.MeshStandardMaterial({ roughness: .6 });
  skin.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aInfo; varying vec3 vRest; varying vec3 vInfo; varying float vFacing;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vInfo = aInfo; vFacing = normal.z;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat roughnessFactorOverride;\n${PAINT}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughnessFactorOverride;');
  };

  const bones = meta.bones.map(() => new THREE.Bone());
  meta.bones.forEach((b, i) => {
    bones[i].name = b.name;
    const parent = b.parent < 0 ? [0, 0, 0] : meta.bones[b.parent].pos;
    bones[i].position.set(b.pos[0] - parent[0], b.pos[1] - parent[1], b.pos[2] - parent[2]);
    if (b.parent >= 0) bones[b.parent].add(bones[i]);
  });
  const object = new THREE.Group();
  const mesh = new THREE.SkinnedMesh(geometry, skin);
  mesh.normalizeSkinWeights(); // the stored weights are rounded to bytes
  mesh.add(bones[0]);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  object.add(mesh);
  if (anime) {
    // ink outline: the same body again, slightly swollen and seen from the inside
    const ink = new THREE.MeshBasicMaterial({ color: '#140f24', side: THREE.BackSide });
    ink.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>\nbool face = position.y > ${meta.neck[1].toFixed(2)} + .5;\ntransformed += normal * (face ? 0. : .019);`);
    };
    const outline = new THREE.SkinnedMesh(geometry, ink);
    outline.bind(mesh.skeleton, mesh.bindMatrix);
    outline.frustumCulled = false;
    outline.morphTargetInfluences = mesh.morphTargetInfluences;
    object.add(outline);
  }

  const bone = (id: string) => bones[meta.bones.findIndex(b => b.name === id)];
  const rest = (id: string) => new THREE.Vector3(...(meta.bones.find(b => b.name === id)!.pos as [number, number, number]));
  const head = bone('head'), headAt = rest('head');

  // Hair is a second skin over the scalp, thickest on top with a swept-up front.
  const normal = geometry.getAttribute('normal');
  const smooth = (a: number, b: number, v: number) => THREE.MathUtils.smoothstep(v, a, b);
  const scalp = (i: number) => {
    const x = Math.abs(position[i * 3]), y = position[i * 3 + 1], z = position[i * 3 + 2];
    const front = smooth(.45, 1.05, z);
    const sideLine = eyeY + .2 - .75 * (1 - smooth(-.2, .45, z));
    let line = THREE.MathUtils.lerp(sideLine, eyeY + .72 - .22 * x * x, front);
    if (x > .62 && z > .55) line = Math.max(line, eyeY + .5); // the temples
    const ear = x > .68 && z > -.15 && z < .7 && y < eyeY + .28;
    return ear || info[i * 3 + 2] > .5 || y < meta.neck[1] + .6 ? -1 : y - line;
  };
  const hairPos: number[] = [], lift: number[] = [];
  for (let i = 0; i < n; i++) {
    const depth = scalp(i), x = position[i * 3], y = position[i * 3 + 1], z = position[i * 3 + 2];
    const top = smooth(eyeY + .5, meta.height, y), quiff = top * smooth(.1, 1.1, z);
    const sides = .016 + .024 * smooth(eyeY, eyeY + .6, y);
    lift[i] = depth < 0 ? -.03 : sides * smooth(0, .15, depth) + (top * .09 + quiff * .05) * smooth(0, .5, depth);
    if (depth > 0) lift[i] *= CUTS[style.hair].cap;
    hairPos.push(x + normal.getX(i) * lift[i], y + normal.getY(i) * lift[i] + quiff * .04 * smooth(0, .3, depth),
      z + normal.getZ(i) * lift[i]);
  }
  const hairIndex: number[] = [];
  for (let t = 0; t < index.length; t += 3) {
    const tri = [index[t], index[t + 1], index[t + 2]];
    if (tri.every(i => head && position[i * 3 + 1] > meta.neck[1] + .6) && tri.some(i => lift[i] > 0)) hairIndex.push(...tri);
  }
  const hairGeometry = new THREE.BufferGeometry();
  hairGeometry.setAttribute('position', new THREE.Float32BufferAttribute(hairPos, 3));
  hairGeometry.setIndex(hairIndex);
  hairGeometry.computeVertexNormals();
  const hairMaterial = anime ? new THREE.MeshToonMaterial({ color: kit.hair, gradientMap: ramp })
    : new THREE.MeshStandardMaterial({ color: kit.hair, roughness: .65 });
  hairMaterial.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float strand = fract(sin(floor((vRest.x + .35 * sin(vRest.z * 3.)) * 34.) * 91.7) * 4375.5);
        diffuseColor.rgb *= ${anime ? '1.' : '.7 + .9 * strand * strand'};`);
  };
  const hair = new THREE.Mesh(hairGeometry, hairMaterial);
  hair.position.copy(headAt).negate();
  head.add(hair);
  const locks = new THREE.Mesh(
    makeLocks(hairPos, hairIndex, i => scalp(i), meta.height, eyeY, anime ? groomed(CUTS[style.hair]) : CUTS[style.hair], anime ? kit.hair : undefined),
    anime ? new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, side: THREE.DoubleSide })
      : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .68, side: THREE.DoubleSide }));
  locks.position.copy(hair.position);
  locks.castShadow = true;
  head.add(locks);

  if (style.hair === 'bun') {
    const knot = new THREE.Mesh(new THREE.SphereGeometry(.44, 24, 16), hairMaterial);
    knot.scale.set(1.1, .85, 1);
    knot.position.set(0, meta.height + .3, -.1).sub(headAt);
    knot.castShadow = true;
    head.add(knot);
  }

  // Face details that come with the base model: teeth and eyelashes.
  const part = (source: Part, material: THREE.Material) => {
    const p = { pos: [...source.pos], blink: [...source.blink], index: source.index };
    widen(p.pos, p.blink);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3));
    g.morphAttributes['position'] = [new THREE.Float32BufferAttribute(p.blink, 3)];
    g.morphTargetsRelative = true;
    g.setIndex(p.index);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    m.position.copy(headAt).negate();
    head.add(m);
    return m;
  };
  const enamel = new THREE.MeshStandardMaterial({ color: '#f2ede4', roughness: .3, side: THREE.DoubleSide });
  if (!anime) {
    part(meta.teethUp, enamel).position.add(new THREE.Vector3(0, -.02, .055));
    part(meta.teethLow, enamel).position.add(new THREE.Vector3(0, 0, .035));
  }
  const upperOnly: number[] = [];
  for (let t = 0; t < meta.lashes.index.length; t += 3) {
    const tri = meta.lashes.index.slice(t, t + 3);
    if (tri.reduce((sum, i) => sum + meta.lashes.pos[i * 3 + 1], 0) / 3 > eyeY + .02) upperOnly.push(...tri);
  }
  const lashes = part({ ...meta.lashes, index: upperOnly }, new THREE.MeshStandardMaterial(
    { color: '#1c100c', roughness: .8, side: THREE.DoubleSide, transparent: true, opacity: .55, depthWrite: false }));

  const shoes = meta.feet.map((foot, i) => {
    const id = i === 0 ? 'footL' : 'footR';
    const shoe = makeShoe(foot, i === 0 ? 1 : -1, kit);
    shoe.position.copy(rest(id)).negate();
    bone(id).add(shoe);
    return shoe;
  });

  const ball = new THREE.SphereGeometry(meta.eyeR * 1.02, 32, 20);
  const white = new THREE.MeshStandardMaterial({ color: '#f6f1ec', roughness: .2 });
  const iris = new THREE.MeshStandardMaterial({ color: kit.eye, roughness: .12 });
  const pupil = new THREE.MeshStandardMaterial({ color: '#0a0604', roughness: .08 });
  const glint = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  for (const at of meta.eyes) {
    const eye = new THREE.Mesh(ball, white);
    eye.position.set(at[0], at[1], at[2]).sub(headAt);
    if (grow) eye.scale.set(1.18, 1.28, 1.05);
    for (const [size, material, lift] of [[anime ? .72 : .62, iris, .002], [anime ? .36 : .3, pupil, .005]] as const) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(meta.eyeR * 1.02 + lift, 24, 8, 0, Math.PI * 2, 0, size), material);
      cap.rotation.x = Math.PI / 2;
      eye.add(cap);
    }
    const dot = new THREE.Mesh(new THREE.SphereGeometry(meta.eyeR * (anime ? .13 : .1), 10, 8), glint);
    dot.position.set(meta.eyeR * .2, meta.eyeR * .16, meta.eyeR * .97);
    eye.add(dot);
    head.add(eye);
  }

  // Posing: point each limb bone in a direction, given in the body's own space.
  const aim = (id: string, child: THREE.Vector3, target: THREE.Vector3) => {
    const b = bone(id), from = child.clone().sub(rest(id)).normalize();
    const world = new THREE.Quaternion().setFromUnitVectors(from, target.clone().normalize());
    const parent = new THREE.Quaternion();
    for (let p = b.parent; p && (p as THREE.Bone).isBone; p = p.parent) parent.premultiply(p.quaternion);
    b.quaternion.copy(parent.invert().multiply(world));
  };
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  // The folded arms are worked out from this body's own shoulders, arm length and chest.
  // Right forearm on top, its hand resting on the left upper arm; left hand tucked under the right arm.
  const chest = meta.chestFront, shoulderAt = rest('uarmL'), reach = shoulderAt.x, level = shoulderAt.y;
  const upperArm = rest('farmL').distanceTo(shoulderAt), foreArm = rest('handL').distanceTo(rest('farmL'));
  const arm = (side: number, wristAim: THREE.Vector3, fingers: THREE.Vector3, palm: THREE.Vector3) => {
    const shoulder = v(side * reach, level, shoulderAt.z);
    const elbow = v(side * .13, -.95, .3).normalize().multiplyScalar(upperArm).add(shoulder);
    const wrist = wristAim.clone().sub(elbow).normalize().multiplyScalar(foreArm).add(elbow);
    return { elbow, wrist, fingers: fingers.normalize(), palm: palm.normalize() };
  };
  const folded = {
    L: arm(1, v(-reach * .5, level - 2.45, chest + .5), v(-1, .12, -.6), v(-.1, .25, -1)),
    R: arm(-1, v(reach * .36, level - 1.85, chest + .95), v(1, .22, -.5), v(.25, -.15, -1)),
  };
  /** The rotation that takes the hand's own finger and palm directions to the ones given. */
  const basis = (along: THREE.Vector3, palm: THREE.Vector3) => {
    const x = along.clone().normalize(), z = x.clone().cross(palm).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z));
  };
  const turnHand = (s: 'L' | 'R', fingers: THREE.Vector3, palm: THREE.Vector3) => {
    const hand = bone('hand' + s), forearm = bone('farm' + s);
    const own = meta.hands[s];
    const world = basis(fingers, palm).multiply(
      basis(new THREE.Vector3().fromArray(own.along), new THREE.Vector3().fromArray(own.palm)).invert());
    const above = new THREE.Quaternion();
    for (let p = forearm.parent; p && (p as THREE.Bone).isBone; p = p.parent) above.premultiply(p.quaternion);
    // Let the forearm take half of the twist, so the wrist does not pinch.
    const local = above.multiply(forearm.quaternion).invert().multiply(world);
    const axis = rest('hand' + s).sub(rest('farm' + s)).normalize();
    const along = axis.clone().multiplyScalar(axis.dot(new THREE.Vector3(local.x, local.y, local.z)));
    const twist = new THREE.Quaternion(along.x, along.y, along.z, local.w).normalize();
    if (twist.w < 0) twist.set(-twist.x, -twist.y, -twist.z, -twist.w);
    const half = new THREE.Quaternion().slerp(twist, .5);
    forearm.quaternion.multiply(half);
    hand.quaternion.copy(half.invert().multiply(local));
  };

  function pose(o: { fold: number; step1?: number; step2?: number; breath?: number;
      shrug?: number; roll?: number; blink?: number; look?: number }) {
    const step1 = o.step1 ?? 0, step2 = o.step2 ?? 0, breath = o.breath ?? 0;
    const shrug = o.shrug ?? 0, roll = o.roll ?? 0;
    mesh.morphTargetInfluences![0] = lashes.morphTargetInfluences![0] = o.blink ?? 0;
    bone('chest').rotation.x = -.014 * breath;
    head.rotation.set(.04 - .02 * shrug, o.look ?? 0, .015 * (o.look ?? 0));
    for (const [s, side] of [['L', 1], ['R', -1]] as const)
      bone('clav' + s).rotation.set(0, side * .16 * roll, side * (.2 * shrug + .016 * breath));
    for (const [s, side] of [['L', 1], ['R', -1]] as const) {
      const shoulder = rest('uarm' + s), elbow = rest('farm' + s), wrist = rest('hand' + s);
      const to = folded[s];
      const start = v(side * reach, level, shoulderAt.z);
      const upper = v(side * .27, -1, 0).normalize().lerp(to.elbow.clone().sub(start).normalize(), o.fold);
      aim('uarm' + s, elbow, upper);
      const lower = v(side * .09, -1, .16).normalize().lerp(to.wrist.clone().sub(to.elbow).normalize(), o.fold);
      // swing the forearms out in front on the way, so they do not pass through the chest
      lower.z += .7 * Math.sin(Math.PI * o.fold);
      aim('farm' + s, wrist, lower);
      const fingers = v(side * .05, -1, .1).normalize().lerp(to.fingers, o.fold);
      const palm = v(-side, 0, .1).normalize().lerp(to.palm, o.fold);
      turnHand(s, fingers, palm);
    }
    for (const [s, lift] of [['L', step1], ['R', step2]] as const) {
      bone('thigh' + s).rotation.x = -.34 * lift;
      bone('shin' + s).rotation.x = .62 * lift;
      bone('foot' + s).rotation.x = -.22 * lift;
    }
  }

  return {
    object,
    pose,
    shoes,
    print(text: string, num: string) {
      name.text = text;
      name.num = num;
      back.paint();
      front.paint();
    },
    dispose() {
      object.traverse(o => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        (m.material as THREE.Material | undefined)?.dispose();
      });
      ramp.dispose();
      back.texture.dispose();
      front.texture.dispose();
    },
  };
}

type Hair = 'crop' | 'flow' | 'pompadour' | 'fauxhawk' | 'undercut' | 'spikes' | 'quiff' | 'lowquiff' | 'crew' | 'partright' | 'sidepart' | 'buzz' | 'curly' | 'slick' | 'long' | 'mohawk' | 'fringe' | 'bun' | 'spiky';

// Each style says how long a lock is, how far it stands off the head, which way it is combed,
// how quickly it bends back, how much it curls, and how thick the skin-tight layer under it is.
interface Cut {
  count: number; cap: number;
  lock(top: number, front: number, root: THREE.Vector3, random: () => number):
    { length: number; rise: number; flow: [number, number, number]; bend?: number; curl?: number; width?: number; hug?: number } | null;
}
const faded = (p: THREE.Vector3, t: number) => Math.abs(p.x) > .52 && t < .75;
const FADE = { length: .055, rise: .08, flow: [0, -1, -.3] as [number, number, number], width: .03 };

const CUTS: Record<Hair, Cut> = {
  crop: { count: 3600, cap: 1.2, lock: (t, f, p, r) => faded(p, t) ? FADE :
    ({ length: .12 + t * .22, rise: .12 + .1 * r(), flow: [(r() - .5) * .5, -.25, 1], width: .055, hug: .05 + t * .09 }) },
  flow: { count: 3800, cap: 1.4, lock: (t, f, p) => {
    const side = p.x < -.1 ? -1 : 1;
    return { length: .2 + t * .6, rise: .03 + t * .1 + f * .2, flow: [side * (.25 + f * .4), -.55 * (1 - t), -1], width: .065, hug: .05 + t * .1 + f * .08 };
  } },
  pompadour: { count: 3600, cap: 1, lock: (t, f, p) => faded(p, t) ? FADE :
    ({ length: .16 + t * .6 + f * .3, rise: .02 + t * .16 + f * .55, flow: [-p.x * .1, -.3 * (1 - t), -1], bend: .34 }) },
  fauxhawk: { count: 3600, cap: .9, lock: (t, f, p, r) => faded(p, t) ? FADE :
    ({ length: .12 + t * .3 * Math.max(.45, 1 - Math.abs(p.x)) + f * .08, rise: .08 + t * .45 * Math.max(.2, 1 - Math.abs(p.x) * 1.1) + f * .15,
      flow: [-p.x * .7, -.35 * (1 - t), -.8 + (r() - .5) * .2], bend: .22, width: .07 }) },
  undercut: { count: 3800, cap: .8, lock: (t, f, p) => faded(p, t) ? FADE :
    ({ length: .15 + t * .7, rise: .02 + t * .14 + f * .2, flow: [t * 1.5, -.4 * (1 - t), -.8], width: .065, hug: .07 + t * .16 }) },
  spikes: { count: 3000, cap: 1.2, lock: (t, f, p, r) => faded(p, t) ? FADE :
    ({ length: .12 + t * .22 + .1 * r(), rise: .5 + t * .5, flow: [(r() - .5) * .7, -.2, .5 - f * .5 + (r() - .5) * .4], bend: .06, width: .075 }) },
  quiff: { count: 3000, cap: 1, lock: (t, f, _, r) =>
    ({ length: .1 + t * .46 + f * .22, rise: .01 + t * .14 + f * .36, flow: [-.45 * t + (r() - .5) * .3, -.65 * (1 - t), -1] }) },
  lowquiff: { count: 3200, cap: 1, lock: (t, f) =>
    ({ length: .1 + t * .42 + f * .14, rise: .01 + t * .08 + f * .2, flow: [.25 * t, -.65 * (1 - t), -1], hug: .05 + t * .1 + f * .12 }) },
  crew: { count: 3400, cap: 1.3, lock: (t, f) =>
    ({ length: .08 + t * .2 + f * .08, rise: .08 + f * .2, flow: [0, -.8 * (1 - t), -.6 + f * 1.2], width: .045, hug: .03 + t * .07 }) },
  partright: { count: 3200, cap: 1, lock: (t, f, p) => {
    const parted = p.x < -.34;
    return { length: .12 + t * (parted ? .25 : .7), rise: .01 + t * .08 + f * .07,
      flow: [t * (parted ? -1.4 : 1.5), -.7 * (1 - t), -.45], width: .06, hug: .05 + t * .12 };
  } },
  sidepart: { count: 3200, cap: 1, lock: (t, f, p) => {
    const parted = p.x > .34;
    return { length: .12 + t * (parted ? .25 : .75), rise: .01 + t * .09 + f * .08,
      flow: [t * (parted ? 1.4 : -1.5), -.7 * (1 - t), -.45], width: .06, hug: .06 + t * .14 };
  } },
  buzz: { count: 2600, cap: 1.5, lock: (_t, _f, _p, r) =>
    ({ length: .06 + .03 * r(), rise: .35, flow: [r() - .5, -.6, -.6], width: .035 }) },
  curly: { count: 3200, cap: 5, lock: (t, _f, _p, r) => t < .25 ? { length: .12, rise: .2, flow: [r() - .5, -1, 0] }
    : { length: .24 + .1 * r(), rise: .9, flow: [r() - .5, r() - .5, r() - .5], bend: .1, curl: .06, width: .085 } },
  slick: { count: 3600, cap: 1.3, lock: t =>
    ({ length: .2 + t * .75, rise: .02 + t * .1, flow: [0, -.55 * (1 - t), -1], width: .075, hug: .03 + t * .1 }) },
  // middle parting, falling past the ears to the neck
  long: { count: 4200, cap: 2, lock: (t, _f, p, r) => {
    const side = p.x < 0 ? -1 : 1;
    return { length: .7 + t * .7 + .2 * r(), rise: .08 + t * .1, flow: [side * (.3 + t), -.8, p.z > .7 ? -1 : -.35],
      bend: .1, width: .08, hug: .08 + t * .1 };
  } },
  mohawk: { count: 3600, cap: .5, lock: (t, _f, p, r) => Math.abs(p.x) > .34
    ? { length: .05, rise: .1, flow: [0, -1, -.2], width: .03 }
    : { length: .25 + t * .42 * (1 - Math.abs(p.x)) + .08 * r(), rise: 1.3, flow: [-p.x, 0, -.5], bend: .1 } },
  fringe: { count: 3400, cap: 1.6, lock: (t, _f, p, r) =>
    ({ length: .14 + t * .55, rise: .06 + t * .06, flow: [(r() - .5) * .5 + .35, -.55, t > .4 && p.z > -.2 ? 1 : -.5], width: .065 }) },
  bun: { count: 2200, cap: 1.2, lock: (t, _f, p) => Math.abs(p.x) > .5 && t < .7 ? { length: .06, rise: .1, flow: [0, -1, 0], width: .03 }
    : { length: .25 + t * .55, rise: .04, flow: [-p.x * .5, .1, -1], width: .07, hug: .05 } },
  spiky: { count: 2600, cap: 1.2, lock: (t, _f, _p, r) => t < .2 ? { length: .1, rise: .15, flow: [0, -1, -.3] }
    : { length: .2 + t * .34 + .14 * r(), rise: 1.5, flow: [(r() - .5) * 1.6, 0, (r() - .5) * 1.6], bend: .02, width: .1 } },
};

/** The same cut, combed neatly: broader locks that lie close to each other. */
const groomed = (cut: Cut): Cut => ({ ...cut, count: Math.round(cut.count * 1.25), lock: (...at) => {
  const lock = cut.lock(...at);
  return lock && { ...lock, rise: lock.rise * .22, length: lock.length * .8, width: .115, hug: Math.min(lock.hug ?? .1, .16) };
} });

// Thousands of thin tapered locks, combed over the head according to the hairstyle.
function makeLocks(skull: number[], triangles: number[], depth: (i: number) => number, height: number, eyeY: number, cut: Cut, tint?: string) {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const at = (i: number) => new THREE.Vector3(skull[i * 3], skull[i * 3 + 1], skull[i * 3 + 2]);
  const areas: number[] = [];
  let total = 0;
  for (let t = 0; t < triangles.length; t += 3) {
    const a = at(triangles[t]);
    total += at(triangles[t + 1]).sub(a).cross(at(triangles[t + 2]).sub(a)).length();
    areas.push(total);
  }
  const centre = new THREE.Vector3(0, eyeY + .15, .25);
  const position: number[] = [], normal: number[] = [], colour: number[] = [], index: number[] = [];
  const tone = new THREE.Color();
  const dark = tint ? new THREE.Color(tint).multiplyScalar(.92) : new THREE.Color('#070403');
  const light = tint ? new THREE.Color(tint).multiplyScalar(1.18) : new THREE.Color('#30201a');
  const smooth = (a: number, b: number, v: number) => THREE.MathUtils.smoothstep(v, a, b);
  for (let k = 0; k < cut.count; k++) {
    const pick = random() * total;
    let t = 0;
    while (areas[t] < pick) t++;
    const i = [triangles[t * 3], triangles[t * 3 + 1], triangles[t * 3 + 2]];
    let u = random(), w = random();
    if (u + w > 1) { u = 1 - u; w = 1 - w; }
    const root = at(i[0]).multiplyScalar(1 - u - w).addScaledVector(at(i[1]), u).addScaledVector(at(i[2]), w);
    const inside = depth(i[0]) * (1 - u - w) + depth(i[1]) * u + depth(i[2]) * w;
    if (inside < .02) continue;
    const top = smooth(eyeY + .55, height - .12, root.y), front = top * smooth(.35, 1.05, root.z);
    const lock = cut.lock(top, front, root, random);
    if (!lock) continue;
    const { length, rise, bend = .3, curl = 0, hug } = lock;
    const radius = root.distanceTo(centre);
    const out = root.clone().sub(centre).normalize();
    const flow = new THREE.Vector3(...lock.flow).normalize();
    const along = flow.clone().addScaledVector(out, -flow.dot(out)).normalize();
    const direction = along.clone().addScaledVector(out, rise).normalize();
    const point = root.clone().addScaledVector(out, .012);
    const width = lock.width ?? .05 + .05 * top * random();
    tone.copy(dark).lerp(light, random() ** 3);
    const start = position.length / 3, parts = curl ? 12 : 6, phase = random() * 6.28;
    const u1 = along.clone().cross(out).normalize(), u2 = direction.clone().cross(u1).normalize();
    for (let s = 0; s <= parts; s++) {
      const f = s / parts, angle = phase + f * 12;
      const shown = point.clone().addScaledVector(u1, curl * Math.cos(angle)).addScaledVector(u2, curl * Math.sin(angle));
      const around = shown.clone().sub(centre).normalize();
      const side = direction.clone().cross(around).normalize().multiplyScalar(width * (1 - f * f) * .5);
      for (const sign of [-1, 1]) {
        position.push(shown.x + side.x * sign, shown.y + side.y * sign, shown.z + side.z * sign);
        normal.push(around.x, around.y, around.z);
        const shine = tint ? .92 + .16 * f : .7 + .6 * f;
        colour.push(tone.r * shine, tone.g * shine, tone.b * shine);
      }
      point.addScaledVector(direction, length / parts);
      if (hug !== undefined) {
        const radial = point.clone().sub(centre);
        const most = radius + hug * Math.min(1, f * 2);
        if (radial.length() > most) point.copy(radial.setLength(most).add(centre));
        if (bend <= .1) direction.y -= .12; // long hair hangs
      }
      // each lock bends over and follows the head
      direction.addScaledVector(along, bend).addScaledVector(around, -rise * bend * 1.4).normalize();
    }
    for (let s = 0; s < parts; s++) {
      const a = start + s * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  g.setIndex(index);
  return g;
}

// A chunky sports shoe: rounded sole, white upper, team stripe and laces.
function makeShoe(foot: { x: number; z0: number; z1: number; w: number }, side: number, kit: Kit) {
  const group = new THREE.Group();
  const z0 = foot.z0 - .14, length = foot.z1 + .2 - z0, half = foot.w * .62;
  const curve = (points: number[][], t: number) => {
    let i = 1;
    while (i < points.length - 1 && points[i][0] < t) i++;
    const [a, va] = points[i - 1], [b, vb] = points[i];
    const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
    return va + (vb - va) * u * u * (3 - 2 * u);
  };
  const wide = (t: number) => half * curve([[0, .5], [.04, .78], [.18, .98], [.4, .88], [.68, 1.08], [.88, .95], [.96, .74], [1, .35]], t);
  const tall = (t: number) => curve([[0, .95], [.06, 1.28], [.24, 1.36], [.46, 1.16], [.66, .82], [.86, .66], [1, .48]], t);
  const loft = (ring: (t: number, a: number) => number[], material: THREE.Material) => {
    const rows = 40, cols = 32, pos: number[] = [], idx: number[] = [];
    for (let r = 0; r <= rows; r++)
      for (let c = 0; c <= cols; c++) pos.push(...ring(r / rows, (c / cols) * Math.PI * 2));
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const a = r * (cols + 1) + c, b = a + cols + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    for (const [r, flip] of [[0, false], [rows, true]] as const) {
      const centre = pos.length / 3, sum = [0, 0, 0];
      for (let c = 0; c < cols; c++) for (let k = 0; k < 3; k++) sum[k] += pos[(r * (cols + 1) + c) * 3 + k] / cols;
      pos.push(...sum);
      for (let c = 0; c < cols; c++) {
        const a = r * (cols + 1) + c;
        idx.push(centre, flip ? a : a + 1, flip ? a + 1 : a);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    m.castShadow = true;
    group.add(m);
  };
  const power = (v: number, p: number) => Math.sign(v) * Math.abs(v) ** p;
  const material = (colour: string, roughness: number) =>
    new THREE.MeshStandardMaterial({ color: colour, roughness, side: THREE.DoubleSide });
  const slab = (y0: number, y1: number, grow: number, m: THREE.Material) =>
    loft((t, a) => [foot.x + power(Math.cos(a), .55) * wide(t) * grow,
      (y0 + y1) / 2 + power(Math.sin(a), .4) * (y1 - y0) / 2 + .14 * Math.max(0, t - .72) / .28,
      z0 + t * length], m);
  slab(0, .16, 1.1, material('#15131c', .9));
  slab(.13, .4, 1.14, material('#f4f4f6', .5));
  slab(.37, .46, 1.11, material(kit.accent, .4));
  const upper = (t: number, a: number, grow = 1) => {
    const base = .42 + .14 * Math.max(0, t - .72) / .28, up = Math.max(0, Math.sin(a));
    return [foot.x + power(Math.cos(a), .72) * wide(t) * grow,
      base + (tall(t) - base) * up ** .75 * grow - (Math.sin(a) < 0 ? .06 : 0), z0 + t * length];
  };
  loft((t, a) => upper(t, a), material('#eef0f4', .42));
  const tube = (points: number[][], radius: number, m: THREE.Material) => {
    const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2])));
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(path, 24, radius, 8), m);
    group.add(mesh);
  };
  const stripe = material(kit.primary, .35), lace = material('#c9ccd6', .7);
  for (const a of [.42, Math.PI - .42])
    tube([0, 1, 2, 3, 4, 5].map(k => upper(.14 + k * .13, a > 1.5 ? a + k * .06 : a - k * .06, 1.015)), .055, stripe);
  for (const t of [.46, .53, .6, .67])
    tube([1.05, 1.32, Math.PI / 2, 1.82, 2.09].map(a => upper(t, a, 1.035)), .032, lace);
  // padded collar round the ankle opening
  const collar = new THREE.Mesh(new THREE.TorusGeometry(half * .72, .11, 10, 28), material(kit.primary, .6));
  collar.rotation.x = Math.PI / 2;
  collar.position.set(foot.x - side * .01, tall(.2) - .09, z0 + .26 * length);
  collar.scale.y = 1.15;
  group.add(collar);
  return group;
}
