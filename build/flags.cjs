const fs=require('fs'); const path=require('path'); const {optimize}=require('svgo'); const wc=require('world-countries');
const EXTRA=['VA','PS','XK','TW'];
const keep=wc.filter(c=>(c.unMember&&c.cca2!=='VA')||EXTRA.includes(c.cca2));
let total=0, missing=[];
for(const c of keep){
  const code=c.cca2.toLowerCase();
  const src=path.join('node_modules/flag-icons/flags/4x3', code+'.svg');
  if(!fs.existsSync(src)){missing.push(code);continue;}
  const svg=fs.readFileSync(src,'utf8');
  const r=optimize(svg,{multipass:true,floatPrecision:2,plugins:['preset-default']});
  fs.writeFileSync(path.join('../site/flags',code+'.svg'),r.data); total+=r.data.length;
}
console.log('flags',keep.length-missing.length,'missing',missing,'total KB',Math.round(total/1024));
