const cities=require('all-the-cities'); const wc=require('world-countries'); const fs=require('fs');
const EXTRA=['VA','PS','XK','TW'];
const keep=wc.filter(c=>(c.unMember&&c.cca2!=='VA')||EXTRA.includes(c.cca2)).sort((a,b)=>a.name.common.localeCompare(b.name.common));
const OK=new Set(['PPL','PPLA','PPLA2','PPLA3','PPLA4','PPLA5','PPLC','PPLG']);
const strip=s=>s.replace(/[āĀ]/g,'a').replace(/[ēĒ]/g,'e').replace(/[īĪ]/g,'i').replace(/[ōŌ]/g,'o').replace(/[ūŪ]/g,'u').replace(/[ḩḥḨḤ]/g,'h').replace(/[ţṭ]/g,'t').replace(/[ḑḍ]/g,'d').replace(/[ẓ]/g,'z').replace(/[ṣ]/g,'s').replace(/[‘’ʼʻ`]/g,"'").replace(/^'|'$/g,'');
const out={};
for(const c of keep){
  const list=cities.filter(x=>x.country===c.cca2&&OK.has(x.featureCode)).sort((a,b)=>b.population-a.population);
  const seen=new Set(); const arr=[];
  for(const x of list){ const n=strip(x.name); if(seen.has(n.toLowerCase())) continue; seen.add(n.toLowerCase()); arr.push([n,Math.round(x.population/1000),x.featureCode==='PPLC'?1:0, +x.loc.coordinates[1].toFixed(2), +x.loc.coordinates[0].toFixed(2)]); if(arr.length>=9) break; }
  out[c.cca2]=arr;
}
fs.writeFileSync('cities_raw.json',JSON.stringify(out));
for(const c of keep){ console.log(c.cca2+' '+c.name.common+': '+out[c.cca2].map(a=>a[0]+(a[2]?'*':'')+' '+a[1]).join(', ')); }
