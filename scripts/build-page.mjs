import {readFile,writeFile} from 'node:fs/promises';
import {services} from '../lib/service-catalog.mjs';
const escape = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
// Fuente editable conservada; el archivo público no depende de assets locales.
let html=await readFile('src/page.html','utf8');
html=html.replace('<!-- bv:catalogo -->',()=>services.map(s=>`<details class="mt"><summary>${escape(s.titulo)} · ${escape(s.id)} v${s.version}</summary><p class="small mt">${escape(s.responsable)}</p><ol>${s.pasos.map(p=>'<li>'+escape(p)+'</li>').join('')}</ol><p class="small">${escape(s.cierre)}</p></details>`).join(''));
const avatar = await readFile('assets/asistente.webp');
html = html.replaceAll('src="assets/asistente.webp"', 'src="data:image/webp;base64,' + avatar.toString('base64') + '"');
for(const match of [...html.matchAll(/<link rel="stylesheet" href="(assets\/[\w.-]+\.css)">/g)]){
 let css=await readFile(match[1],'utf8');
 for(const font of [...css.matchAll(/url\("fonts\/([\w.-]+\.woff2)"\)/g)]){
  const data=await readFile('assets/fonts/'+font[1]);css=css.replaceAll(font[0],'url("data:font/woff2;base64,'+data.toString('base64')+'")');
 }
 html=html.replace(match[0],()=>'<style>\n'+css+'\n</style>');
}
for(const match of [...html.matchAll(/<script src="(assets\/[\w.-]+\.js)"><\/script>/g)]){
 const code=await readFile(match[1],'utf8'),marker=match[1]==='assets/scene-cdn.js'?' data-bv-cdn':'';
 html=html.replace(match[0],()=>'<script'+marker+'>\n'+code+'\n</script>');
}
if(/<(?:script|link)[^>]*(?:src|href)="assets\//.test(html))throw Error('Quedó una dependencia local en el HTML público.');
await writeFile('index.html',html.replace(/[\t ]+$/gm,''));
console.log('index.html autocontenido listo; solo librerías opcionales desde cdnjs con versión fija.');
