// Rebuilds the shipped single-file pages (site/index.html, site/ru.html and
// site/zh.html) from the readable source in src/, matching the original
// artifact's structure:
// inline CSS, inline JSON data, an asset loader that gunzips the .bin payloads
// into placeholder <script> elements, and one esbuild IIFE bundle of the app.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const ASSETS = {
  cad: 'cad-0835583bcd547a.bin',
  'rack-data': 'rack-data-b1091f5534de7a.bin',
  'kit-data': 'kit-data-a62cfda847a4b4.bin',
};
// Compressed byte sizes, used as progress weights until Content-Length arrives.
const ASSET_WEIGHTS = { cad: 14243623, 'rack-data': 450450, 'kit-data': 4496860 };

const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  minify: true,
  target: 'es2022',
  write: false,
});
const app = result.outputFiles[0].text;
const buildId = createHash('sha256').update(app).digest('hex').slice(0, 16);

const assetLoader = `
window.alanProgress=(()=>{const state={assets:{}};const subs=[];let queued=false;
 const emit=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;for(const f of subs)f(state)})};
 return{state,on(f){subs.push(f);f(state)},emit}})();
window.alanAsset={};
const weights=${JSON.stringify(ASSET_WEIGHTS)};
for(const [id,path] of Object.entries(${JSON.stringify(ASSETS)})){
 window.alanAsset[id]=(async()=>{
  const st=window.alanProgress.state.assets[id]={got:0,len:weights[id],done:false};
  const r=await fetch(path,{priority:id==='cad'?'high':'low'})
  if(!r.ok)throw new Error('HTTP '+r.status)
  st.len=+r.headers.get('Content-Length')||weights[id];
  const reader=r.body.getReader();const chunks=[];
  for(;;){const{done,value}=await reader.read();if(done)break;chunks.push(value);st.got+=value.length;window.alanProgress.emit()}
  const gz=new Uint8Array(st.got);let o=0;for(const c of chunks){gz.set(c,o);o+=c.length}
  const stream=new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))
  const bytes=new Uint8Array(await new Response(stream).arrayBuffer())
  document.getElementById(id).bytes=bytes;st.done=true;st.got=st.len;window.alanProgress.emit();return bytes;
 })();
}
window.alanAssets=Promise.all(Object.values(window.alanAsset));
`;

const fill = {
  '{{STYLES}}': readFileSync('src/styles.css', 'utf8').trim(),
  '{{STYLES_EXTRA}}': readFileSync('src/styles-extra.css', 'utf8').trim(),
  '{{STYLES_KIT}}': readFileSync('src/styles-kit.css', 'utf8').trim(),
  '{{SAMPLES}}': readFileSync('src/data/samples.json', 'utf8').trim(),
  '{{KIT_INDEX}}': readFileSync('src/data/kit-index.json', 'utf8').trim(),
  '{{ASSET_LOADER}}': assetLoader,
  '{{APP}}': app,
  '{{BUILD_ID}}': buildId,
};

mkdirSync('site', { recursive: true });
for (const [template, output] of [
  ['src/template.html', 'site/index.html'],
  ['src/template.ru.html', 'site/ru.html'],
  ['src/template.zh.html', 'site/zh.html'],
]) {
  let html = readFileSync(template, 'utf8');
  // Function replacer: bundle text contains $& etc., which a string replacement
  // would interpret as substitution patterns.
  for (const [token, value] of Object.entries(fill)) html = html.replaceAll(token, () => value);
  writeFileSync(output, html);
  console.log(output, html.length, 'bytes');
}
for (const file of [...Object.values(ASSETS), 'preview.png', 'NOTICE.txt']) {
  copyFileSync(`assets/${file}`, `site/${file}`);
}
console.log('build id', buildId);

// Qianlong D01: a second robot under /d01/, same single-file pattern.
const d01 = await build({
  entryPoints: ['src/d01/app.js'],
  bundle: true,
  format: 'iife',
  minify: true,
  target: 'es2022',
  write: false,
});
const d01App = d01.outputFiles[0].text;
const d01Fill = {
  '{{STYLES}}': readFileSync('src/d01/styles.css', 'utf8').trim(),
  '{{RENDER_IMG}}': 'd01-render.png',
  '{{APP}}': d01App,
};
mkdirSync('site/d01', { recursive: true });
for (const [template, output] of [
  ['src/d01/template.html', 'site/d01/index.html'],
  ['src/d01/template.ru.html', 'site/d01/ru.html'],
  ['src/d01/template.zh.html', 'site/d01/zh.html'],
]) {
  let html = readFileSync(template, 'utf8');
  for (const [token, value] of Object.entries(d01Fill)) html = html.replaceAll(token, () => value);
  writeFileSync(output, html);
  console.log(output, html.length, 'bytes');
}
copyFileSync('assets/d01-render.png', 'site/d01/d01-render.png');
