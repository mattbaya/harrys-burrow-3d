// Makes the small model files the game loads (models/*.glb) from the full-size originals.
// Only needed to remake them:  node tools/slim-models.mjs [wombat] [harry] [tree]
// Needs Node 20 or later, and cwebp (brew install webp) for the textures.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { readSTL, readGLTF, weld, pick, concat, compact, smoothNormals, mergeNormals, findPieces, bounds, simplify, GLB, boxAround, unpackNode } from './mesh.mjs';

const models = path.join(import.meta.dirname, '..', 'models');

function toWebP(bytes, { size, quality, extra = [] }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'slim-'));
  try {
    fs.writeFileSync(path.join(dir, 'in'), bytes);
    execFileSync('cwebp', ['-quiet', '-m', '6', '-sharp_yuv', '-q', String(quality), ...extra, '-resize', String(size), String(size), path.join(dir, 'in'), '-o', path.join(dir, 'out')]);
    return fs.readFileSync(path.join(dir, 'out'));
  } finally { fs.rmSync(dir, { recursive: true }); }
}
function cutOutLeaves(bytes) {
  // The leaf texture is a JPEG on black with no alpha channel, so make one
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'slim-')), file = name => path.join(dir, name);
  try {
    fs.writeFileSync(file('in'), bytes);
    execFileSync('cwebp', ['-quiet', '-lossless', '-z', '1', file('in'), '-o', file('webp')]);
    execFileSync('dwebp', ['-quiet', '-pam', file('webp'), '-o', file('pam')]); // plain RGBA after a short text header
    const pam = fs.readFileSync(file('pam')), start = pam.indexOf('ENDHDR\n') + 7;
    for (let i = start; i < pam.length; i += 4) {
      if (Math.max(pam[i], pam[i + 1], pam[i + 2]) < 30) pam.set([84, 108, 44, 0], i); // green, so edges don't blur to black
    }
    return pam;
  } finally { fs.rmSync(dir, { recursive: true }); }
}
function report(name, from, to, triangles) {
  const mb = n => (n / 1e6).toFixed(n < 1e6 ? 2 : 1) + ' MB';
  console.log(`${name}: ${mb(from)} -> ${mb(to)}, ${triangles.toLocaleString('en')} triangles`);
}
const sizeOf = (...files) => files.reduce((n, f) => n + fs.statSync(path.join(models, f)).size, 0);
const smoothstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function addFigure(glb, name, { position, normal, uv }, index, material, joints, pulls) {
  // A mesh with joints, so the game can make it walk. pulls says, for each point, how strongly
  // every joint after the first one takes it along; the first joint holds on to what is left.
  const joint = new Uint8Array(position.length / 3 * 4), weight = new Uint8Array(joint.length);
  pulls.forEach((others, v) => {
    const pull = [Math.max(0, 1 - others.reduce((a, b) => a + b)), ...others];
    const top = pull.map((w, i) => [w, i]).sort((a, b) => b[0] - a[0]).slice(0, 4), sum = top.reduce((n, [w]) => n + w, 0);
    let rest = 255; // the four shares have to add up to exactly this
    top.forEach(([w, i], k) => {
      const share = k ? Math.min(rest, Math.round(w / sum * 255)) : 0;
      joint[v * 4 + k] = share || !k ? i : 0; weight[v * 4 + k] = share; rest -= share;
    });
    weight[v * 4] = rest;
  });
  const { min, max } = bounds(position);
  const attributes = { POSITION: glb.accessor(position, 'VEC3', { min, max }), NORMAL: glb.normals(normal), ...(uv && { TEXCOORD_0: glb.uvs(uv) }), JOINTS_0: glb.accessor(joint, 'VEC4'), WEIGHTS_0: glb.accessor(weight, 'VEC4', { normalized: true }) };
  const mesh = glb.add('meshes', { name, primitives: [{ attributes, indices: glb.indices(index), material }] });
  const nodes = joints.map(({ name, at, on }) => glb.add('nodes', { name, translation: on === undefined ? at : at.map((v, k) => v - joints[on].at[k]) }));
  joints.forEach(({ on }, i) => { if (on !== undefined) (glb.json.nodes[nodes[on]].children ||= []).push(nodes[i]); });
  const undo = Float32Array.from(joints.flatMap(({ at: [x, y, z] }) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1]));
  const skin = glb.add('skins', { joints: nodes, inverseBindMatrices: glb.accessor(undo, 'MAT4', {}, 0) });
  const loose = nodes.filter((_, i) => joints[i].on === undefined); // the file format wants all joints under one node
  const top = loose.length > 1 ? glb.add('nodes', { name: 'joints', children: loose }) : loose[0];
  glb.json.scenes[0].nodes.push(glb.add('nodes', { name, mesh, skin }), top);
}

function slimWombat() {
  const stl = readSTL(path.join(models, 'wombat/wombat.stl'));
  const { remap, source } = weld([stl.position, 3]);
  const raw = pick(stl.position, 3, source), full = stl.index.map(i => remap[i]);
  // Stand it on y = 0, nose toward +Z, 2.2 long (the file is Z-up)
  const { min, max } = bounds(raw), k = 2.2 / (max[1] - min[1]);
  const all = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i += 3) {
    all[i] = (raw[i] - (min[0] + max[0]) / 2) * k;
    all[i + 1] = (raw[i + 2] - min[2]) * k;
    all[i + 2] = -(raw[i + 1] - (min[1] + max[1]) / 2) * k;
  }
  const normals = smoothNormals(all, full);
  const { index, source: kept } = compact(simplify({ position: all, index: full }, 12000).index, all.length / 3);
  const position = pick(all, 3, kept), normal = pick(normals, 3, kept);

  // Joints, so the game can make it walk. Heights and widths are where the legs meet the body.
  const joints = [
    { name: 'body', at: [0, 0.55, 0] },
    { name: 'head', at: [0, 0.6, 0.4] },
    { name: 'legFL', at: [0.23, 0.4, 0.3], reach: [0.17, 0.27] },
    { name: 'legFR', at: [-0.23, 0.4, 0.3], reach: [0.17, 0.27] },
    { name: 'legBL', at: [0.23, 0.4, -0.58], reach: [0.17, 0.36] },
    { name: 'legBR', at: [-0.23, 0.4, -0.58], reach: [0.17, 0.36] },
  ];
  const pulls = Array.from({ length: position.length / 3 }, (_, v) => {
    const [x, y, z] = position.subarray(v * 3, v * 3 + 3);
    return joints.slice(1).map(({ at, reach }) => {
      if (!reach) return smoothstep(0.3, 0.75, z) * smoothstep(0.2, 0.45, y); // the head
      const away = Math.hypot((x - at[0]) / reach[0], (z - at[2]) / reach[1]);
      return (1 - smoothstep(0.8, 1.3, away)) * (1 - smoothstep(0.12, 0.46, y));
    });
  });

  const glb = new GLB();
  const material = glb.add('materials', { name: 'fur', pbrMetallicRoughness: { baseColorFactor: [0.65, 0.51, 0.35, 1], metallicFactor: 0, roughnessFactor: 0.9 } });
  addFigure(glb, 'wombat', { position, normal }, index, material, joints, pulls);
  report('wombat', sizeOf('wombat/wombat.stl'), glb.save(path.join(models, 'wombat.glb')), index.length / 3);
}

function slimHarry() {
  const src = readGLTF(path.join(models, 'harry/old_man_cartoon.glb')), { json } = src;
  // One mesh instead of seven, with the scale and rotation of the original's nested nodes applied
  const position = [], normal = [], uv = [], index = [];
  let base = 0;
  for (const mesh of json.meshes) {
    const p = mesh.primitives[0], pos = src.accessor(p.attributes.POSITION);
    position.push(pos); normal.push(src.accessor(p.attributes.NORMAL)); uv.push(src.accessor(p.attributes.TEXCOORD_0));
    index.push(src.accessor(p.indices).map(i => i + base));
    base += pos.length / 3;
  }
  const P = concat(position), U = concat(uv), N = mergeNormals(P, U, concat(normal), 25);
  const { remap, source } = weld([P, 3], [U, 2], [N, 3]);
  const all = { position: pick(P, 3, source), normal: pick(N, 3, source), uv: pick(U, 2, source), index: concat(index).map(i => remap[i]) };
  const { index: small, source: kept } = compact(simplify(all, 25000, { uvWeight: 1 }).index, source.length);
  const slim = { position: pick(all.position, 3, kept).map(v => v * 0.01), normal: pick(all.normal, 3, kept), uv: pick(all.uv, 2, kept) };

  // Joints, so the game can make him walk and dance. He stands 15.6 high here, facing +Z, with his left at +X.
  const joints = [{ name: 'body', at: [0, 5.2, -0.4] }, { name: 'head', at: [0, 11.8, -0.4], on: 0 }];
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const n = joints.length;
    joints.push(
      { name: 'leg' + side, at: [s * 1.1, 5, -0.43], on: 0 }, { name: 'shin' + side, at: [s * 1.35, 2.5, -0.5], on: n }, { name: 'foot' + side, at: [s * 1.45, 0.85, -0.55], on: n + 1 },
      { name: 'arm' + side, at: [s * 1.95, 10.5, -0.45], on: 0 }, { name: 'fore' + side, at: [s * 3, 9.15, -0.25], on: n + 3 });
  }
  const pulls = Array.from({ length: slim.position.length / 3 }, (_, v) => {
    const [x, y, z] = slim.position.subarray(v * 3, v * 3 + 3), pull = [smoothstep(11.6, 12.2, y)];
    const leg = 1 - smoothstep(4, 6, y), shin = 1 - smoothstep(2, 3, y), foot = 1 - smoothstep(0.7, 1.05, y);
    const between = 0.15 + 0.45 * smoothstep(3.6, 4.6, y); // the legs are one at the crotch and two below it
    for (const s of [1, -1]) {
      const near = leg * smoothstep(-between, between, s * x);
      // The arms hang clear of the body below the armpits (y 9.4), and blend into it at the shoulders
      const out = s * x - 1.75 - Math.max(0, 9.2 - y) * 0.35, soft = 0.02 + 0.45 * smoothstep(8.9, 10.2, y);
      const arm = smoothstep(-soft, soft, out) * (1 - pull[0]), fore = 1 - smoothstep(-0.5, 0.5, y - 9.1 + 0.4 * (3 - s * x));
      pull.push(near * (1 - shin), near * shin * (1 - foot), near * shin * foot, arm * (1 - fore), arm * fore);
    }
    return pull;
  });
  // The game's size: 3.2 high, feet on y = 0, in the middle
  const { min, max } = bounds(slim.position), k = 3.2 / (max[1] - min[1]), middle = [(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2];
  slim.position = slim.position.map((v, i) => (v - middle[i % 3]) * k);
  for (const j of joints) j.at = j.at.map((v, i) => (v - middle[i]) * k);

  const glb = new GLB({ extras: { ...json.asset.extras, changes: 'Simplified, and given joints, for Harry\'s Burrow 3D' } });
  const map = glb.webp(toWebP(src.image(0), { size: 1024, quality: 85 }));
  const material = glb.add('materials', { name: 'harry', doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: map }, metallicFactor: 0, roughnessFactor: 0.87 } });
  addFigure(glb, 'harry', slim, small, material, joints, pulls);
  report('harry', sizeOf('harry/old_man_cartoon.glb'), glb.save(path.join(models, 'harry.glb')), small.length / 3);
}

function thinLeaves({ position, uv, index }, keepEvery, grow) {
  // The model has ~30,000 leaves of 24 triangles. Keep some of them, larger, as flat cards.
  const piece = findPieces(index, position.length / 3), leaves = new Map();
  for (let i = 0; i < piece.length; i++) {
    const sum = uv[i * 2] + uv[i * 2 + 1], diff = uv[i * 2] - uv[i * 2 + 1];
    let f = leaves.get(piece[i]);
    if (!f) leaves.set(piece[i], f = { lo: Infinity, hi: -Infinity, dl: Infinity, dh: -Infinity, a: 0, b: 0, c: 0, d: 0 });
    // The four card corners are the extremes of u+v and u-v
    if (sum < f.lo) { f.lo = sum; f.a = i; }
    if (diff > f.dh) { f.dh = diff; f.b = i; }
    if (sum > f.hi) { f.hi = sum; f.c = i; }
    if (diff < f.dl) { f.dl = diff; f.d = i; }
  }
  const { min, max } = bounds(position), mid = min.map((v, k) => (v + max[k]) / 2);
  const P = [], N = [], U = [], I = [];
  let count = 0;
  for (const f of leaves.values()) {
    if (count++ % keepEvery) continue;
    const corners = [f.a, f.b, f.c, f.d], base = P.length / 3;
    const centre = [0, 1, 2].map(k => corners.reduce((t, v) => t + position[v * 3 + k], 0) / 4);
    // Light the canopy as one rounded shape instead of thousands of random glints
    const n = [centre[0] - mid[0], centre[1] - mid[1] + 0.8, centre[2] - mid[2]], l = Math.hypot(...n);
    for (const v of corners) {
      for (let k = 0; k < 3; k++) { P.push(centre[k] + (position[v * 3 + k] - centre[k]) * grow); N.push(n[k] / l); }
      U.push(uv[v * 2], uv[v * 2 + 1]);
    }
    I.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return { position: Float32Array.from(P), normal: Float32Array.from(N), uv: Float32Array.from(U), index: Uint32Array.from(I) };
}
function keepLargestPieces({ position, index }, count) {
  // Drop the smallest twigs; the leaves hide where they were
  const piece = findPieces(index, position.length / 3), boxes = new Map();
  for (let i = 0; i < piece.length; i++) {
    let b = boxes.get(piece[i]);
    if (!b) boxes.set(piece[i], b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
    for (let k = 0; k < 3; k++) {
      b[k] = Math.min(b[k], position[i * 3 + k]);
      b[k + 3] = Math.max(b[k + 3], position[i * 3 + k]);
    }
  }
  const size = b => Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]);
  const keep = new Set([...boxes].sort((a, b) => size(b[1]) - size(a[1])).slice(0, count).map(e => e[0]));
  const out = [];
  for (let i = 0; i < index.length; i += 3) if (keep.has(piece[index[i]])) out.push(index[i], index[i + 1], index[i + 2]);
  return Uint32Array.from(out);
}

function slimTree() {
  const src = readGLTF(path.join(models, 'tree/tree.gltf')), { json } = src;
  const read = p => ({ position: src.accessor(p.attributes.POSITION), normal: src.accessor(p.attributes.NORMAL), uv: src.accessor(p.attributes.TEXCOORD_0), index: Uint32Array.from(src.accessor(p.indices)) });
  const [trunk, leaves, branches] = json.meshes[0].primitives.map(read);
  const reduce = (m, index, triangles, options) => {
    const small = compact(simplify({ ...m, index }, triangles, options).index, m.position.length / 3);
    return { position: pick(m.position, 3, small.source), normal: pick(m.normal, 3, small.source), uv: pick(m.uv, 2, small.source), index: small.index };
  };
  const parts = {
    trunk: reduce(trunk, trunk.index, 12000, { uvWeight: 1 }),
    branches: reduce(branches, keepLargestPieces(branches, 900), 45000, { uvWeight: 0.1 }),
    leaves: thinLeaves(leaves, 3, 2.2),
  };

  const glb = new GLB({ extras: { title: 'Island Tree 02', author: 'Rob Tuytel, Rico Cilliers', source: 'https://polyhaven.com/a/island_tree_02', license: 'CC0-1.0', changes: 'Simplified for Harry\'s Burrow 3D' } });
  const picture = (i, size, quality) => glb.webp(toWebP(src.image(i), { size, quality }));
  const leafPicture = glb.webp(toWebP(cutOutLeaves(src.image(4)), { size: 1024, quality: 85, extra: ['-exact'] }));
  const original = json.materials[2].pbrMetallicRoughness.baseColorTexture.extensions;
  glb.use('KHR_texture_transform');
  const materials = {
    trunk: glb.add('materials', { name: 'trunk', doubleSided: true, normalTexture: { index: picture(0, 1024, 75) }, pbrMetallicRoughness: { baseColorTexture: { index: picture(1, 1024, 80) }, metallicFactor: 0, roughnessFactor: 0.72 } }),
    branches: glb.add('materials', { name: 'branches', doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: picture(7, 512, 80), extensions: original }, metallicFactor: 0, roughnessFactor: 0.87 } }),
    leaves: glb.add('materials', { name: 'leaves', doubleSided: true, alphaMode: 'MASK', alphaCutoff: 0.2, pbrMetallicRoughness: { baseColorTexture: { index: leafPicture }, metallicFactor: 0 } }),
  };
  const box = boxAround(concat(Object.values(parts).map(p => p.position)));
  const primitives = Object.entries(parts).map(([name, p]) => ({ attributes: { POSITION: glb.positions(p.position, box), NORMAL: glb.normals(p.normal), TEXCOORD_0: glb.uvs(p.uv) }, indices: glb.indices(p.index), material: materials[name] }));
  const mesh = glb.add('meshes', { name: 'tree', primitives });
  glb.json.scenes[0].nodes.push(glb.add('nodes', { name: 'tree', mesh, ...unpackNode(box) }));
  report('tree', sizeOf('tree/tree.gltf', 'tree/island_tree_02.bin', ...json.images.map(i => 'tree/' + i.uri)), glb.save(path.join(models, 'tree.glb')), Object.values(parts).reduce((n, p) => n + p.index.length / 3, 0));
}

const jobs = { wombat: slimWombat, harry: slimHarry, tree: slimTree };
const chosen = process.argv.slice(2);
for (const name of chosen.length ? chosen : Object.keys(jobs)) jobs[name]();
