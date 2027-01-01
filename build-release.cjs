const fs=require('node:fs'),path=require('node:path');
const root=__dirname,read=n=>fs.readFileSync(path.join(root,n),'utf8');
const sources=['photo-markup.js','photo-journal.js','passport-data.js','geometry.js','geometry3.js','mounting-geometry.js','hydraulics.js','catalog.js','engineer10.js','app.js','ifc.js','editor2.js','editor3.js','pdf.js','passport-ui.js','mounting-ui.js','hydraulics-ui.js','spatial-editor.js','mobile-layout.js','installation.js','render-cache.js','start.js'];
const make=(name)=>'<script data-source="'+name+'">\n'+read(name)+'\n</script>';
// Separate inline scripts preserve global script semantics; every module is in the same HTML response.
const bundle=[read('boot.js'),...sources.map(read)];if(bundle.some(s=>/<\/script/i.test(s)))throw Error('Script contains closing HTML tag');
const html=read('index.template.html').replace('<!-- RELEASE_CSS -->\n',()=>read('style.css')).replace('<!-- RELEASE_JS -->',()=>['boot.js',...sources].map(make).join('\n'));
for(const dest of ['index.html','mobile-1.0.8.html'])fs.writeFileSync(path.join(root,dest),html);
console.log('Atomic HTML build:',Buffer.byteLength(html),'bytes; both entry points identical');
