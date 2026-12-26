// Uma declaração vira o conjunto de versões principais (majors) que ela aceita.
// "22" aceita só 22; ">=20" aceita de 20 em diante; "18 || 20" aceita as duas.
export const MAX = 60;
const ALL = Array.from({ length: MAX + 1 }, (_, i) => i);
const LTS = { argon: 4, boron: 6, carbon: 8, dubnium: 10, erbium: 12, fermium: 14, gallium: 16, hydrogen: 18, iron: 20, jod: 22, krypton: 24 };

const num = (s) => {
  const m = /^[v=]*(\d+|[x*])(?:\.(\d+|[x*]))?(?:\.(\d+|[x*]))?/i.exec(s);
  if (!m) return null;
  const n = (v) => (v === undefined || /[x*]/i.test(v) ? null : +v);
  return { major: n(m[1]), minor: n(m[2]), patch: n(m[3]) };
};

function comparator(op, v) {
  const { major: M, minor, patch } = v;
  if (M === null) return () => true;
  // "<22" e "<22.0.0" excluem o 22 inteiro; "<22.5" ainda aceita parte dele
  const zero = !minor && !patch;
  switch (op) {
    case ">=": return (m) => m >= M;
    case ">": return (m) => (minor === null ? m > M : m >= M);
    case "<": return (m) => (zero ? m < M : m <= M);
    case "<=": return (m) => m <= M;
    default: return (m) => m === M; // ^, ~, = e versão solta
  }
}

/** Devolve os majors aceitos, "float" se a versão muda com o tempo, ou null se não for versão. */
export function parse(raw) {
  const s = String(raw).trim().replace(/^["']|["']$/g, "").toLowerCase();
  if (!s) return null;
  if (/^(\*|x|latest|current|node|stable|system|lts|lts\/\*|lts\/-\d+)$/.test(s)) return "float";
  const code = s.replace(/^lts\//, "");
  if (code in LTS) return [LTS[code]];
  const tests = [];
  for (const part of s.split("||")) {
    const p = part.trim().replace(/(>=|<=|>|<|\^|~|=)\s+/g, "$1");
    if (!p) return null;
    const hy = /^(\S+)\s+-\s+(\S+)$/.exec(p);
    const words = hy ? [">=" + hy[1], "<=" + hy[2]] : p.split(/[\s,]+/);
    const fs = [];
    for (const w of words) {
      const m = /^(>=|<=|>|<|\^|~|=)?(v?[\dx*][\w.*+-]*)$/.exec(w);
      const v = m && num(m[2]);
      if (!v) return null;
      fs.push(comparator(m[1], v));
    }
    tests.push((n) => fs.every((f) => f(n)));
  }
  const set = ALL.filter((n) => tests.some((t) => t(n)));
  if (set.length === ALL.length) return "float";
  return set.length ? set : null;
}

/** Texto curto para um conjunto: "22", "18, 20", "20 ou mais". */
export function label(set) {
  if (set.length === 1) return String(set[0]);
  const run = set.every((n, i) => !i || n === set[i - 1] + 1);
  if (run && set.at(-1) === MAX) return `${set[0]} ou mais`;
  if (run && set[0] === 0) return `até ${set.at(-1)}`;
  return run && set.length > 2 ? `${set[0]} a ${set.at(-1)}` : set.join(", ");
}

/** Menor lista de versões que atende a todos. Uma só versão significa acordo. */
export function dialects(sets) {
  const picked = [...new Set(sets.filter((s) => s.length === 1).map((s) => s[0]))];
  let left = sets.filter((s) => !s.some((n) => picked.includes(n)));
  while (left.length) {
    let best = -1, score = 0;
    for (const n of ALL) { const k = left.filter((s) => s.includes(n)).length; if (k > score) { score = k; best = n; } }
    picked.push(best);
    left = left.filter((s) => !s.includes(best));
  }
  return picked.sort((a, b) => a - b);
}
