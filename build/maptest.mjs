import fs from 'fs';
import * as d3 from 'd3-geo';
import * as topo from 'topojson-client';
for (const res of ['110m','50m']) {
  const t = JSON.parse(fs.readFileSync(`node_modules/world-atlas/countries-${res}.json`));
  const fc = topo.feature(t, t.objects.countries);
  const feats = fc.features.filter(f => f.properties.name !== 'Antarctica');
  const proj = d3.geoNaturalEarth1().fitExtent([[0,0],[1000,500]], {type:'FeatureCollection',features:feats});
  const path = d3.geoPath(proj).digits(1);
  let total=0; const ids=[];
  for (const f of feats) { const d=path(f)||''; total+=d.length; ids.push((f.id||'?')+':'+f.properties.name); }
  console.log(res, feats.length, 'features, path chars', total);
  if (res==='50m') console.log(ids.filter(s=>s.startsWith('?')||s.startsWith('-')).join(' | '));
}
