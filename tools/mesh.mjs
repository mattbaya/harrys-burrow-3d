// Small mesh toolbox for slim-models.mjs: read STL/glTF/GLB, weld, simplify, write GLB. No dependencies.
import fs from 'node:fs';
import path from 'node:path';

const ARRAYS = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

// ---------- reading ----------
export function readSTL(file) {
  // Binary STL: an 80-byte header, a count, then 50 bytes per triangle. Returns loose triangle corners.
  const b = fs.readFileSync(file);
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const n = view.getUint32(80, true);
  const position = new Float32Array(n * 9);
  for (let t = 0; t < n; t++) {
    for (let k = 0; k < 9; k++) position[t * 9 + k] = view.getFloat32(84 + t * 50 + 12 + k * 4, true);
  }
  return { position, index: Uint32Array.from({ length: n * 3 }, (_, i) => i) };
}

export function readGLTF(file) {
  // Returns the JSON plus helpers that copy out accessors and images
  let json, buffers;
  const raw = fs.readFileSync(file);
  if (raw.toString('latin1', 0, 4) === 'glTF') {
    const len = raw.readUInt32LE(12);
    json = JSON.parse(raw.toString('utf8', 20, 20 + len));
    buffers = [raw.subarray(28 + len)];
  } else {
    json = JSON.parse(raw.toString('utf8'));
    buffers = json.buffers.map(b => fs.readFileSync(path.join(path.dirname(file), b.uri)));
  }
  const accessor = i => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], T = ARRAYS[a.componentType], n = SIZES[a.type];
    const stride = v.byteStride || n * T.BYTES_PER_ELEMENT, start = (v.byteOffset || 0) + (a.byteOffset || 0);
    const src = buffers[v.buffer], out = new T(a.count * n);
    const tmp = new Uint8Array(out.buffer);
    for (let e = 0; e < a.count; e++) tmp.set(src.subarray(start + e * stride, start + e * stride + n * T.BYTES_PER_ELEMENT), e * n * T.BYTES_PER_ELEMENT);
    return out;
  };
  const image = i => {
    const im = json.images[i];
    if (im.uri) return fs.readFileSync(path.join(path.dirname(file), im.uri));
    const v = json.bufferViews[im.bufferView];
    return Buffer.from(buffers[v.buffer].subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength));
  };
  return { json, accessor, image };
}

// ---------- vertices ----------
export function weld(...arrays) {
  // Finds vertices whose values are all exactly equal. arrays: [values, itemSize] pairs.
  // Returns the new number of each vertex, and one old vertex for each new one.
  const count = arrays[0][0].length / arrays[0][1];
  const words = arrays.map(([a, n]) => [new Uint32Array(Float32Array.from(a, v => v + 0).buffer), n]); // + 0 turns -0 into 0
  let size = 1;
  while (size < count * 2) size *= 2;
  const table = new Int32Array(size).fill(-1), remap = new Uint32Array(count), source = [];
  for (let i = 0; i < count; i++) {
    let h = 2166136261;
    for (const [w, n] of words) for (let k = 0; k < n; k++) h = Math.imul(h ^ w[i * n + k], 16777619) ^ (h >>> 13);
    let slot = (h ^ (h >>> 16)) & (size - 1);
    for (; ; slot = (slot + 1) & (size - 1)) {
      const at = table[slot];
      if (at === -1) { table[slot] = source.length; remap[i] = source.length; source.push(i); break; }
      const other = source[at];
      if (words.every(([w, n]) => { for (let k = 0; k < n; k++) if (w[i * n + k] !== w[other * n + k]) return false; return true; })) { remap[i] = at; break; }
    }
  }
  return { remap, source: Uint32Array.from(source) };
}
export function pick(values, itemSize, source) {
  const out = new values.constructor(source.length * itemSize);
  for (let i = 0; i < source.length; i++) for (let k = 0; k < itemSize; k++) out[i * itemSize + k] = values[source[i] * itemSize + k];
  return out;
}
export function concat(arrays, Type = arrays[0].constructor) {
  const out = new Type(arrays.reduce((n, a) => n + a.length, 0));
  let at = 0;
  for (const a of arrays) { out.set(a, at); at += a.length; }
  return out;
}
export function smoothNormals(position, index) {
  // Average of the surrounding faces, weighted by their area
  const n = new Float64Array(position.length);
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
    const ux = position[b] - position[a], uy = position[b + 1] - position[a + 1], uz = position[b + 2] - position[a + 2];
    const vx = position[c] - position[a], vy = position[c + 1] - position[a + 1], vz = position[c + 2] - position[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const v of [a, b, c]) { n[v] += x; n[v + 1] += y; n[v + 2] += z; }
  }
  const out = new Float32Array(n.length);
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    for (let k = 0; k < 3; k++) out[i + k] = n[i + k] / l;
  }
  return out;
}
export function mergeNormals(position, uv, normal, degrees) {
  // Gives vertices that share a place and a uv one averaged normal, unless a real crease
  // (wider than this angle) runs between them. Returns new normals to weld by.
  const { remap, source } = weld([position, 3], [uv, 2]), limit = Math.cos(degrees * Math.PI / 180);
  const groups = Array.from(source, () => []), out = new Float32Array(normal.length);
  for (let i = 0; i < remap.length; i++) {
    const n = [normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]], list = groups[remap[i]];
    let group = list.find(g => g.first[0] * n[0] + g.first[1] * n[1] + g.first[2] * n[2] > limit);
    if (!group) list.push(group = { first: n, sum: [0, 0, 0], members: [] });
    for (let k = 0; k < 3; k++) group.sum[k] += n[k];
    group.members.push(i);
  }
  for (const list of groups) for (const { sum, members } of list) {
    const l = Math.hypot(...sum) || 1;
    for (const i of members) for (let k = 0; k < 3; k++) out[i * 3 + k] = sum[k] / l;
  }
  return out;
}
export function findPieces(index, vertices) {
  // Labels each vertex with the connected piece (one leaf, one twig) it belongs to
  const parent = Int32Array.from({ length: vertices }, (_, i) => i);
  const find = x => {
    while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; }
    return x;
  };
  for (let i = 0; i < index.length; i += 3) {
    const a = find(index[i]);
    parent[find(index[i + 1])] = a;
    parent[find(index[i + 2])] = a;
  }
  return parent.map((_, i) => find(i));
}
export function bounds(position) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < position.length; i++) {
    min[i % 3] = Math.min(min[i % 3], position[i]);
    max[i % 3] = Math.max(max[i % 3], position[i]);
  }
  return { min, max };
}

// ---------- simplifying ----------
// Removes one vertex at a time by sliding it onto a neighbour, always the one that changes the
// surface (and the texture mapping) least: Garland & Heckbert's quadric error metric, with
// Hoppe's extension for texture coordinates. Kept vertices are untouched, so their normals and
// texture coordinates stay exact, and texture seams can only shorten, never tear.
export function simplify({ position, index, uv }, target, { uvWeight = 1, minTurn = 0.3 } = {}) {
  const corners = Uint32Array.from(index), triangles = corners.length / 3;
  // Vertices in the same place with their own uv or normal are "wedges" of one point
  const { remap: point, source } = weld([position, 3]);
  const points = source.length, wedges = position.length / 3;
  const { min, max } = bounds(position);
  const unit = 1 / Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
  const P = new Float64Array(points * 3);
  for (let i = 0; i < points; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = (position[source[i] * 3 + k] - min[k]) * unit;

  // Which triangle corners touch each point
  const head = new Int32Array(points).fill(-1), next = new Int32Array(corners.length);
  const alive = new Uint8Array(triangles).fill(1);
  let left = triangles;
  for (let c = 0; c < corners.length; c++) { const p = point[corners[c]]; next[c] = head[p]; head[p] = c; }

  // Quadrics: 10 numbers per point for the shape, 19 per wedge for the texture
  const Q = new Float64Array(points * 10), T = uv ? new Float64Array(wedges * 19) : null;
  const addPlane = (A, o, w, x, y, z, d) => {
    A[o] += w * x * x; A[o + 1] += w * x * y; A[o + 2] += w * x * z; A[o + 3] += w * x * d; A[o + 4] += w * y * y;
    A[o + 5] += w * y * z; A[o + 6] += w * y * d; A[o + 7] += w * z * z; A[o + 8] += w * z * d; A[o + 9] += w * d * d;
  };
  const evalPlane = (A, o, x, y, z) => A[o] * x * x + A[o + 4] * y * y + A[o + 7] * z * z + A[o + 9]
    + 2 * (A[o + 1] * x * y + A[o + 2] * x * z + A[o + 5] * y * z + A[o + 3] * x + A[o + 6] * y + A[o + 8] * z);

  const openEdges = new Map(); // edges that only one triangle uses, on the points and on the wedges
  const edge = (a, b, t) => {
    const key = Math.min(a, b) * wedges + Math.max(a, b);
    if (openEdges.has(key)) openEdges.delete(key); else openEdges.set(key, t);
  };
  const N = new Float64Array(triangles * 3);
  for (let t = 0; t < triangles; t++) {
    const w = [corners[t * 3], corners[t * 3 + 1], corners[t * 3 + 2]], p = w.map(i => point[i]);
    if (p[0] === p[1] || p[1] === p[2] || p[0] === p[2]) { alive[t] = 0; left--; continue; }
    const [a, b, c] = p.map(i => i * 3);
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    const len = Math.hypot(x, y, z), area = len / 2;
    if (len) { x /= len; y /= len; z /= len; }
    N[t * 3] = x; N[t * 3 + 1] = y; N[t * 3 + 2] = z;
    const d = -(x * P[a] + y * P[a + 1] + z * P[a + 2]);
    for (const i of p) addPlane(Q, i * 10, area, x, y, z, d);
    for (let k = 0; k < 3; k++) edge(w[k], w[(k + 1) % 3], t);
    if (T && len) {
      // u and v are linear across the triangle: find their slopes
      const uu = ux * ux + uy * uy + uz * uz, uw = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, det = uu * vv - uw * uw;
      for (let k = 0; k < 2 && det > 0; k++) {
        const s0 = uv[w[0] * 2 + k] * uvWeight, s1 = uv[w[1] * 2 + k] * uvWeight - s0, s2 = uv[w[2] * 2 + k] * uvWeight - s0;
        const m = (vv * s1 - uw * s2) / det, n = (uu * s2 - uw * s1) / det;
        const gx = m * ux + n * vx, gy = m * uy + n * vy, gz = m * uz + n * vz;
        const gd = s0 - (gx * P[a] + gy * P[a + 1] + gz * P[a + 2]);
        for (const i of w) {
          addPlane(T, i * 19, area, gx, gy, gz, gd);
          const o = i * 19 + 10 + k * 4;
          T[o] += area * gx; T[o + 1] += area * gy; T[o + 2] += area * gz; T[o + 3] += area * gd;
        }
      }
      for (const i of w) T[i * 19 + 18] += area;
    }
  }
  // Hold borders and texture seams in place with a plane standing on each of those edges
  const border = new Uint8Array(points), sides = new Map();
  for (const [key, t] of openEdges) {
    const wa = Math.floor(key / wedges), wb = key % wedges, a = point[wa], b = point[wb];
    const seam = Math.min(a, b) * points + Math.max(a, b);
    sides.set(seam, (sides.get(seam) || 0) + 1);
    const ex = P[b * 3] - P[a * 3], ey = P[b * 3 + 1] - P[a * 3 + 1], ez = P[b * 3 + 2] - P[a * 3 + 2];
    let x = ey * N[t * 3 + 2] - ez * N[t * 3 + 1], y = ez * N[t * 3] - ex * N[t * 3 + 2], z = ex * N[t * 3 + 1] - ey * N[t * 3];
    const len = Math.hypot(x, y, z) || 1, weight = ex * ex + ey * ey + ez * ez;
    x /= len; y /= len; z /= len;
    const d = -(x * P[a * 3] + y * P[a * 3 + 1] + z * P[a * 3 + 2]);
    addPlane(Q, a * 10, weight, x, y, z, d); addPlane(Q, b * 10, weight, x, y, z, d);
  }
  for (const [seam, n] of sides) if (n === 1) { border[Math.floor(seam / points)] = 1; border[seam % points] = 1; }

  const textureError = (o, x, y, z, w) => {
    const u = uv[w * 2] * uvWeight, v = uv[w * 2 + 1] * uvWeight;
    return evalPlane(T, o, x, y, z) + T[o + 18] * (u * u + v * v)
      - 2 * u * (T[o + 10] * x + T[o + 11] * y + T[o + 12] * z + T[o + 13]) - 2 * v * (T[o + 14] * x + T[o + 15] * y + T[o + 16] * z + T[o + 17]);
  };

  // The cheapest move for each point, in a heap
  const best = new Int32Array(points).fill(-1), cost = new Float64Array(points).fill(Infinity);
  const heap = new Int32Array(points), place = new Int32Array(points).fill(-1);
  let size = 0;
  const swap = (i, j) => { const a = heap[i], b = heap[j]; heap[i] = b; heap[j] = a; place[b] = i; place[a] = j; };
  const settle = i => {
    while (i > 0 && cost[heap[i]] < cost[heap[(i - 1) >> 1]]) { swap(i, (i - 1) >> 1); i = (i - 1) >> 1; }
    for (; ;) {
      let m = i;
      for (const k of [2 * i + 1, 2 * i + 2]) if (k < size && cost[heap[k]] < cost[heap[m]]) m = k;
      if (m === i) return;
      swap(i, m); i = m;
    }
  };
  const drop = p => {
    const i = place[p];
    if (i < 0) return;
    swap(i, --size); place[p] = -1;
    if (i < size) settle(i);
  };

  const tri = c => Math.floor(c / 3);
  const ringOf = p => {
    // Live corners at a point; dead ones are unlinked on the way
    const ring = [];
    let prev = -1;
    for (let c = head[p]; c >= 0; c = next[c]) {
      if (alive[tri(c)]) { ring.push(c); prev = c; }
      else if (prev < 0) head[p] = next[c]; else next[prev] = next[c];
    }
    return ring;
  };
  const ahead = c => c % 3 === 2 ? c - 2 : c + 1, behind = c => c % 3 === 0 ? c + 2 : c - 1;
  const mark = new Int32Array(points);
  let stamp = 0;

  // Where each wedge of a goes when a slides onto b, or null if the texture would tear
  const wedgeMoves = (ring, b) => {
    const moves = [];
    for (const c of ring) {
      const wb = point[corners[ahead(c)]] === b ? corners[ahead(c)] : point[corners[behind(c)]] === b ? corners[behind(c)] : -1;
      if (wb < 0) continue;
      const same = moves.find(m => m[0] === corners[c]);
      if (!same) moves.push([corners[c], wb]);
      else if (same[1] !== wb) return null;
    }
    return moves;
  };
  const allowed = (a, ring, b, moves) => {
    let shared = 0;
    for (const c of ring) {
      const p1 = point[corners[ahead(c)]], p2 = point[corners[behind(c)]];
      if (p1 === b || p2 === b) { shared++; continue; }
      if (!moves.some(m => m[0] === corners[c])) return false;
      // The triangle must not flip over
      const i = a * 3, j = b * 3, k = p1 * 3, l = p2 * 3;
      const ex = P[l] - P[k], ey = P[l + 1] - P[k + 1], ez = P[l + 2] - P[k + 2];
      const ax = P[i] - P[k], ay = P[i + 1] - P[k + 1], az = P[i + 2] - P[k + 2], bx = P[j] - P[k], by = P[j + 1] - P[k + 1], bz = P[j + 2] - P[k + 2];
      const nx = ey * az - ez * ay, ny = ez * ax - ex * az, nz = ex * ay - ey * ax, mx = ey * bz - ez * by, my = ez * bx - ex * bz, mz = ex * by - ey * bx;
      if (nx * mx + ny * my + nz * mz <= minTurn * Math.hypot(nx, ny, nz) * Math.hypot(mx, my, mz)) return false;
    }
    if (border[a] && shared !== 1) return false;
    // Only the two triangles beside the edge may link a and b, or the surface would pinch
    stamp++;
    for (const c of ring) { mark[point[corners[ahead(c)]]] = stamp; mark[point[corners[behind(c)]]] = stamp; }
    let common = 0;
    for (const c of ringOf(b)) for (const q of [point[corners[ahead(c)]], point[corners[behind(c)]]]) if (mark[q] === stamp) { mark[q] = 0; common++; }
    return common === shared;
  };
  const evaluate = a => {
    const ring = ringOf(a), options = [];
    stamp++;
    const seen = stamp;
    for (const c of ring) for (const b of [point[corners[ahead(c)]], point[corners[behind(c)]]]) {
      if (mark[b] === seen) continue;
      mark[b] = seen;
      const moves = wedgeMoves(ring, b);
      if (!moves) continue;
      const x = P[b * 3], y = P[b * 3 + 1], z = P[b * 3 + 2];
      let e = evalPlane(Q, a * 10, x, y, z) + evalPlane(Q, b * 10, x, y, z);
      if (T) for (const [wa, wb] of moves) e += textureError(wa * 19, x, y, z, wb) + textureError(wb * 19, x, y, z, wb);
      options.push([Math.max(e, 0), b, moves]);
    }
    options.sort((m, n) => m[0] - n[0]);
    const good = options.find(([, b, moves]) => allowed(a, ring, b, moves));
    best[a] = good ? good[1] : -1;
    cost[a] = good ? good[0] : Infinity;
    if (!good) return drop(a);
    if (place[a] < 0) { place[a] = size; heap[size++] = a; }
    settle(place[a]);
  };

  for (let p = 0; p < points; p++) if (head[p] >= 0) evaluate(p);
  let worst = 0;
  while (left > target && size) {
    const a = heap[0], b = best[a], ring = ringOf(a), moves = wedgeMoves(ring, b);
    if (!moves || !moves.length || !allowed(a, ring, b, moves)) { evaluate(a); if (heap[0] === a && best[a] === b) drop(a); continue; }
    worst = Math.max(worst, cost[a]);
    drop(a);
    for (const c of ring) {
      if (point[corners[ahead(c)]] === b || point[corners[behind(c)]] === b) { alive[tri(c)] = 0; left--; continue; }
      corners[c] = moves.find(m => m[0] === corners[c])[1];
      next[c] = head[b]; head[b] = c;
    }
    head[a] = -1;
    for (let k = 0; k < 10; k++) Q[b * 10 + k] += Q[a * 10 + k];
    if (T) for (const [wa, wb] of moves) for (let k = 0; k < 19; k++) T[wb * 19 + k] += T[wa * 19 + k];
    if (border[a]) border[b] = 1;
    const around = new Set([b]);
    for (const c of ringOf(b)) { around.add(point[corners[ahead(c)]]); around.add(point[corners[behind(c)]]); }
    for (const p of around) evaluate(p);
  }

  const kept = [];
  for (let t = 0; t < triangles; t++) if (alive[t]) kept.push(corners[t * 3], corners[t * 3 + 1], corners[t * 3 + 2]);
  return { index: Uint32Array.from(kept), worst: Math.sqrt(worst) };
}

// ---------- writing ----------
export class GLB {
  // Collects meshes, materials and images, and writes them as one binary glTF file
  constructor(asset) {
    this.json = { asset: { version: '2.0', generator: 'harrys-burrow-3d/tools/slim-models.mjs', ...asset }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [] };
    this.parts = [];
    this.size = 0;
  }
  add(list, entry) { return (this.json[list] = this.json[list] || []).push(entry) - 1; }
  use(name) { this.json.extensionsUsed = [...new Set([...(this.json.extensionsUsed || []), name])]; }
  need(name) { this.use(name); this.json.extensionsRequired = [...new Set([...(this.json.extensionsRequired || []), name])]; }
  view(bytes, extra = {}) {
    const start = this.size, pad = (4 - bytes.length % 4) % 4;
    this.parts.push(bytes, Buffer.alloc(pad));
    this.size += bytes.length + pad;
    return this.add('bufferViews', { buffer: 0, byteOffset: start, byteLength: bytes.length, ...extra });
  }
  accessor(values, type, extra = {}, target = 34962) {
    // Vertex data has to be aligned to 4 bytes, so short rows are padded
    const n = SIZES[type], item = values.BYTES_PER_ELEMENT * n, stride = target === 34962 ? Math.ceil(item / 4) * 4 : item, count = values.length / n;
    let bytes = Buffer.from(values.buffer, values.byteOffset, values.byteLength);
    if (stride !== item) {
      const padded = Buffer.alloc(count * stride);
      for (let i = 0; i < count; i++) bytes.copy(padded, i * stride, i * item, (i + 1) * item);
      bytes = padded;
    }
    const componentType = +Object.keys(ARRAYS).find(k => ARRAYS[k] === values.constructor);
    const view = this.view(bytes, { ...(target && { target }), ...(stride !== item && { byteStride: stride }) });
    return this.add('accessors', { bufferView: view, componentType, count, type, ...extra });
  }
  positions(position, box) {
    // 16-bit positions inside box = { min, size }. A node with that scale and offset puts them back.
    const q = Int16Array.from(position, (v, i) => Math.round(((v - box.min[i % 3]) / box.size * 2 - 1) * 32767));
    const { min, max } = bounds(q);
    this.need('KHR_mesh_quantization');
    return this.accessor(q, 'VEC3', { normalized: true, min, max });
  }
  normals(normal) {
    this.need('KHR_mesh_quantization');
    return this.accessor(Int8Array.from(normal, v => Math.round(Math.max(-1, Math.min(1, v)) * 127)), 'VEC3', { normalized: true });
  }
  uvs(uv) { return this.accessor(Uint16Array.from(uv, v => Math.round(Math.max(0, Math.min(1, v)) * 65535)), 'VEC2', { normalized: true }); }
  indices(index) {
    const max = index.reduce((m, v) => Math.max(m, v), 0);
    return this.accessor(max < 65535 ? Uint16Array.from(index) : Uint32Array.from(index), 'SCALAR', {}, 34963);
  }
  webp(bytes) {
    // Returns a texture that uses this WebP picture
    this.need('EXT_texture_webp');
    const source = this.add('images', { mimeType: 'image/webp', bufferView: this.view(bytes) });
    if (!this.json.samplers) this.add('samplers', { magFilter: 9729, minFilter: 9987 });
    return this.add('textures', { sampler: 0, extensions: { EXT_texture_webp: { source } } });
  }
  save(file) {
    this.json.buffers = [{ byteLength: this.size }];
    for (const k in this.json) if (Array.isArray(this.json[k]) && !this.json[k].length) delete this.json[k];
    let text = Buffer.from(JSON.stringify(this.json));
    text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, ' ')]);
    const head = Buffer.alloc(20), mid = Buffer.alloc(8);
    head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + this.size, 8);
    head.writeUInt32LE(text.length, 12); head.write('JSON', 16);
    mid.writeUInt32LE(this.size, 0); mid.write('BIN\0', 4, 'latin1');
    fs.writeFileSync(file, Buffer.concat([head, text, mid, ...this.parts]));
    return fs.statSync(file).size;
  }
}
export function boxAround(position) {
  const { min, max } = bounds(position);
  return { min, size: Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]) };
}
export function unpackNode(box) {
  // Undoes GLB.positions()
  return { scale: [box.size / 2, box.size / 2, box.size / 2], translation: box.min.map(v => v + box.size / 2) };
}
export function compact(index, vertices) {
  // Numbers the vertices in the order the triangles use them, leaving out unused ones
  const remap = new Int32Array(vertices).fill(-1), source = [];
  const out = index.map(i => {
    if (remap[i] < 0) { remap[i] = source.length; source.push(i); }
    return remap[i];
  });
  return { index: out, source: Uint32Array.from(source) };
}
