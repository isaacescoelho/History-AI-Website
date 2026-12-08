import fs from 'fs';
import * as d3 from 'd3-geo';
import * as topo from 'topojson-client';
for (const f0 of ['simp8.json','simp15.json','simp25.json']) {
  const t = JSON.parse(fs.readFileSync(f0));
  const key = Object.keys(t.objects)[0];
  const fc = topo.feature(t, t.objects[key]);
  const feats = fc.features.filter(f => f.properties.name !== 'Antarctica');
  const proj = d3.geoNaturalEarth1().fitExtent([[0,0],[1000,500]], {type:'FeatureCollection',features:feats});
  const path = d3.geoPath(proj).digits(1);
  let total=0; for (const f of feats) total+=(path(f)||'').length;
  console.log(f0, feats.length, total);
}
