void import('./offline-client.mjs').then(module=>module.prepareOffline()).catch(()=>{document.documentElement.dataset.offline='unavailable';document.dispatchEvent(new Event('xiaoming-offline-state'));});
const status=document.querySelector('#loading-status');
const query=new URL(location.href).searchParams;
let preferred;
try { preferred=localStorage.getItem('shape-study-scheme'); } catch {}
// Links to the original courses, lessons and filters keep their original destination.
const legacyLink=['course','view','q','type','state','page'].some(key=>query.has(key));
const scheme=query.get('scheme') || (legacyLink?'xiaoming':preferred) || 'xiaoming';
if(query.get('scheme')==='xiaoming'){try{localStorage.setItem('shape-study-scheme','xiaoming');}catch{}}
const entry=new URL(scheme==='xiaoming'?'./practice.mjs':'./shape-ui.mjs',import.meta.url);
const version=new URL(import.meta.url).searchParams.get('v');
if(version)entry.searchParams.set('v',version);
import(entry.href).then(module=>{if(scheme!=='xiaoming')return module.startShapeStudy(scheme);}).catch(error=>{
  console.error('Page initialization failed',error);
  if(status)status.textContent='页面未能打开，请检查网络后重新加载。';
});
