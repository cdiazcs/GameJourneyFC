import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {build,normalizePath} from 'vite';

const web=new URL('../',import.meta.url),repo=new URL('../../',import.meta.url);
const proposal=JSON.parse(await readFile(new URL('../src/ar/integration-proposal.json',import.meta.url),'utf8'));
const states=[];
for(const file of proposal.files){
  const current=await readFile(new URL(file.path,repo));
  if(current.toString('utf8').replaceAll('\r\n','\n')===file.after.replaceAll('\r\n','\n'))states.push('applied');
  else{
    assert.equal(createHash('sha256').update(current).digest('hex'),file.beforeSha256,'Cambió el archivo compartido: '+file.path);
    states.push('prepared');
  }
}
assert.equal(new Set(states).size,1,'El parche no debe estar aplicado parcialmente.');
const main=proposal.files.find(file=>file.path==='web/src/main.js');
const config=proposal.files.find(file=>file.path==='web/vite.config.js');
// Evalúa la propuesta de configuración en memoria conservando su import.meta.url.
const configSource=config.after.replace("from 'vite'",'from '+JSON.stringify(import.meta.resolve('vite')))
  .replaceAll('import.meta.url',JSON.stringify(new URL('vite.config.js',web).href));
const {default:options}=await import('data:text/javascript;base64,'+Buffer.from(configSource).toString('base64'));
const base=process.argv.includes('--pages')?'/GameJourneyFC/':'./';
const result=await build({...options,configFile:false,root:fileURLToPath(web),base,logLevel:'error',
  plugins:[...options.plugins,{name:'preview-only-game-ar',enforce:'pre',transform(source,id){
    if(normalizePath(id)===normalizePath(fileURLToPath(new URL('src/main.js',web))))return main.after;
  }}],build:{...options.build,write:false}});
const output=Array.isArray(result)?result.flatMap(item=>item.output):result.output;
for(const name of ['index.html','ar.html']){
  const html=String(output.find(item=>item.fileName===name).source);
  const imports=JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
  assert.ok(output.some(item=>base+item.fileName===imports.three),name+': import map válido');
}
assert.ok(output.some(item=>item.type==='asset'&&item.fileName.endsWith('.css')&&String(item.source).includes('gjar-root')));
console.log('Compilación EN MEMORIA: recorrido, panel, CSS e import maps de ambas páginas. Base: '+base);
console.log(states[0]==='applied'?'El parche autorizado está aplicado y coincide con la propuesta.':'El parche sigue preparado, sin aplicar.');
