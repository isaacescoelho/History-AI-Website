import fs from 'fs';
import { createRequire } from 'module'; const require = createRequire(import.meta.url); let Resvg; try { ({ Resvg } = require('@resvg/resvg-js')); } catch (e) { Resvg = null; }
const R = JSON.parse(fs.readFileSync('../site/regions.json', 'utf8'));
const P = JSON.parse(fs.readFileSync('places.json', 'utf8'));
const pick = process.argv.slice(2);
const cells = pick.map((cc, i) => {
  const r = R[cc]; if (!r || !Object.keys(r.r).length) return "";
  const x = (i % 4) * 420, y = Math.floor(i / 4) * 420;
  const names = Object.keys(r.r); const hl = names[Math.floor(names.length / 2)];
  const prim = Object.entries(r.r).filter(([k, v]) => v.p).map(([k, v]) => `<path d="${v.d}" fill="#cfe3c2" stroke="#2d4a22" stroke-width=".8"/>`).join('');
  const h = r.r[hl];
  // capital pin via the projection
  const cap = null;
  let pin = '';
  if (cap) {
    const lam = cap[1] * Math.PI / 180, phi = cap[0] * Math.PI / 180, p2 = phi * phi, p4 = p2 * p2;
    const X = lam * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4)));
    const Y = phi * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)));
    const wx = tx + k * X, wy = ty - k * Y; const lx = (wx - r.f[0]) * r.f[2], ly = (wy - r.f[1]) * r.f[2];
    pin = `<circle cx="${lx}" cy="${ly}" r="6" fill="#e63946" stroke="#fff" stroke-width="2"/>`;
  }
  if (r.pins && r.pins["@cap"]) pin = `<circle cx="${r.pins["@cap"][0]}" cy="${r.pins["@cap"][1]}" r="6" fill="#e63946" stroke="#fff" stroke-width="2"/>` + Object.entries(r.pins).filter(([k]) => k !== "@cap").map(([k, v]) => `<circle cx="${v[0]}" cy="${v[1]}" r="3" fill="#06d"/>`).join("");
  return `<g transform="translate(${x + 10},${y + 10})"><rect width="${r.w}" height="${r.h}" fill="#a9d3f5"/><path d="${r.base}" fill="#eee" stroke="#333" stroke-width="1"/>${prim}<path d="${h.d}" fill="#ffb703" stroke="#7a4f00" stroke-width="1.2"/><circle cx="${h.c[0]}" cy="${h.c[1]}" r="4" fill="#222"/>${pin}<text x="6" y="18" font-size="16" font-family="sans-serif">${cc}: ${hl}</text></g>`;
}).join('');
const rows = Math.ceil(pick.length / 4);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1680" height="${rows * 420}" viewBox="0 0 1680 ${rows * 420}"><rect width="100%" height="100%" fill="#fff"/>${cells}</svg>`;
fs.writeFileSync('/tmp/regions_prev.svg', svg); if (Resvg) fs.writeFileSync('/tmp/regions_prev.png', new Resvg(svg).render().asPng());
