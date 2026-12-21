// Vectors are [x,y,z], rotations are quaternions [x,y,z,w], matrices are column-major. Units are meters.
export const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const ease = x => 1 - Math.pow(1 - cl(x), 3);
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const norm = a => mul(a, 1 / (len(a) || 1));
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const qid = () => [0, 0, 0, 1];
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qinv = q => [-q[0], -q[1], -q[2], q[3]];
export const qnorm = q => { const l = Math.hypot(...q) || 1; return q.map(x => x / l); };
export const qaxis = (a, t) => { const s = Math.sin(t / 2); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(t / 2)]; };
export const qrot = (q, v) => { const u = [q[0], q[1], q[2]], t = mul(cross(u, v), 2); return add(add(v, mul(t, q[3])), cross(u, t)); };
export const qmix = (a, b, t) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1; return qnorm(a.map((x, i) => x + (b[i] * s - x) * t)); };
// shortest turn that takes direction a to direction b
export const qfrom = (a, b) => { a = norm(a); b = norm(b); const d = dot(a, b); if (d < -0.9999) return qaxis(norm(cross(a, Math.abs(a[0]) < .8 ? [1, 0, 0] : [0, 1, 0])), Math.PI); const c = cross(a, b); return qnorm([c[0], c[1], c[2], 1 + d]); };
// turn as axis times angle
export const qvec = q => { if (q[3] < 0) q = q.map(x => -x); const l = Math.hypot(q[0], q[1], q[2]); return l < 1e-6 ? [0, 0, 0] : mul([q[0], q[1], q[2]], 2 * Math.atan2(l, q[3]) / l); };
export const mat = (p, q, s = 1) => { const [x, y, z, w] = q, [a, b, c] = Array.isArray(s) ? s : [s, s, s]; return new Float32Array([(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0, 2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0, 2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, p[0], p[1], p[2], 1]); };
export const mmul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
export const persp = (fy, as, n = .02, f = 50) => { const t = 1 / Math.tan(fy / 2); return new Float32Array([t / as, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); };
export const view = (p, q) => { const i = qinv(q), m = mat([0, 0, 0], i), t = qrot(i, mul(p, -1)); m[12] = t[0]; m[13] = t[1]; m[14] = t[2]; return m; };
