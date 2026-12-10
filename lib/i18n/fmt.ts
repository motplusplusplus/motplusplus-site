/** "{n} photos of {title}" + { n: 3, title: 'flowers' }. Plain module: server and client. */
export const fmt = (s: string, vars: Record<string, string | number> = {}) =>
  s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
