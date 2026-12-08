import fs from 'fs';
import * as d3 from 'd3-geo';
import * as topo from 'topojson-client';
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const wc = require('world-countries');
const EXTRA = ['VA','PS','XK','TW'];
const keep = wc.filter(c => (c.unMember && c.cca2!=='VA') || EXTRA.includes(c.cca2));
const byN = {}; for (const c of keep) if (c.ccn3) byN[c.ccn3] = c.cca2;
const t = JSON.parse(fs.readFileSync('simp15.json'));
const key = Object.keys(t.objects)[0];
const fc = topo.feature(t, t.objects[key]);
const feats = fc.features.filter(f => f.properties.name !== 'Antarctica');
function fixPoly(rings){ const g={type:'Polygon',coordinates:rings}; if (d3.geoArea(g) > 2*Math.PI) return rings.map(r=>r.slice().reverse()); return rings; }
for (const f of feats) { const g=f.geometry; if(!g) continue; if (g.type==='Polygon') g.coordinates=fixPoly(g.coordinates); else if (g.type==='MultiPolygon') g.coordinates=g.coordinates.map(fixPoly); }
const W=1000,H=500;
const proj = d3.geoNaturalEarth1().fitExtent([[2,2],[W-2,H-2]], {type:'FeatureCollection',features:feats});
const path = d3.geoPath(proj).digits(1);
const out = {}; const other=[];
const nameFix = {'Kosovo':'XK','N. Cyprus':'CY','Somaliland':'SO','Siachen Glacier':'IN'};
for (const f of feats) {
  let code = byN[f.id] || nameFix[f.properties.name];
  const d = path(f); if (!d) continue;
  if (!code) { other.push(d); continue; }
  (out[code] ||= []).push(f);
}
const recs = [];
const have = new Set();
for (const c of keep) {
  const fs_ = out[c.cca2];
  let d = '', bbox, ctr, area = 0;
  if (fs_) {
    const merged = {type:'FeatureCollection', features: fs_};
    d = fs_.map(f => path(f)).join('');
    // bbox from the largest feature parts to avoid far-flung islands dominating
    const b = path.bounds(merged);
    bbox = b.flat().map(v=>Math.round(v*10)/10);
    // centroid of largest polygon
    let best=null, bestA=-1;
    for (const f of fs_) {
      const geoms = f.geometry.type==='MultiPolygon' ? f.geometry.coordinates.map(p=>({type:'Polygon',coordinates:p})) : [f.geometry];
      for (const g of geoms) { const a = path.area(g); if (a>bestA){bestA=a;best=g;} }
    }
    ctr = path.centroid(best).map(v=>Math.round(v*10)/10);
    const mb = path.bounds(best).flat().map(v=>Math.round(v*10)/10);
    area = Math.round(path.area(merged)*10)/10;
    recs.push({c:c.cca2, d, b:bbox, mb, p:ctr, a:area});
  } else {
    const [lat,lng] = c.latlng; const p = proj([lng,lat]).map(v=>Math.round(v*10)/10);
    recs.push({c:c.cca2, d:'', b:[p[0]-1,p[1]-1,p[0]+1,p[1]+1], mb:[p[0]-1,p[1]-1,p[0]+1,p[1]+1], p, a:0});
  }
  have.add(c.cca2);
}
const otherD = other.join('');
fs.writeFileSync('map_recs.json', JSON.stringify({W,H,recs,other:otherD}));
console.log('countries with shapes', recs.filter(r=>r.d).length, 'without', recs.filter(r=>!r.d).map(r=>r.c).join(','));
console.log('other features path chars', otherD.length, 'total', recs.reduce((s,r)=>s+r.d.length,0));
// preview svg
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="2000" height="1000"><rect width="${W}" height="${H}" fill="#1d6fb8"/><path d="${otherD}" fill="#ccc" stroke="#333" stroke-width=".3"/>${recs.map(r=>r.d?`<path d="${r.d}" fill="hsl(${(r.c.charCodeAt(0)*37+r.c.charCodeAt(1)*11)%360} 70% 75%)" stroke="#222" stroke-width=".3"/>`:'').join('')}${recs.filter(r=>r.a<4).map(r=>`<circle cx="${r.p[0]}" cy="${r.p[1]}" r="2.2" fill="none" stroke="#c00" stroke-width=".6"/>`).join('')}</svg>`;
fs.writeFileSync('preview.svg', svg);
const eu = svg.replace(`viewBox="0 0 ${W} ${H}"`, 'viewBox="440 60 150 90"');
fs.writeFileSync('preview_eu.svg', eu);
const car = svg.replace(`viewBox="0 0 ${W} ${H}"`, 'viewBox="250 170 90 55"');
fs.writeFileSync('preview_car.svg', car);
