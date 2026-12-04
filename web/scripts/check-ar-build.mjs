import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';
import * as THREE from 'three';

const web=new URL('../',import.meta.url),dist=new URL('dist/',web);
const html=await readFile(new URL('ar.html',dist),'utf8');
const parseMap=text=>JSON.parse(text.match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
const map=parseMap(html),bridgeUrl=new URL(map.three,dist);
await access(bridgeUrl);
assert.equal(map.three,map['three/addons/renderers/CSS3DRenderer.js']);
assert.equal(map.three,map['three/examples/jsm/renderers/CSS3DRenderer.js']);
const bridge=await import(bridgeUrl.href);
const bridgeGraph=await graph(bridgeUrl);
const core=[];
// Rollup puede renombrar el chunk al integrar nuevas entradas. Identifica la
// definición real de Scene, no un nombre de archivo elegido por el bundler.
for(const url of bridgeGraph){
  if((await readFile(new URL(url),'utf8')).includes(bridge.Scene.toString()))core.push(url);
}
assert.equal(core.length,1,'Un núcleo Three detrás del bridge');
for(const file of ['targets.mind','targets.manifest.json','fachada.jpg','salon_r.jpg']){
  assert.deepEqual(await readFile(new URL('targets/'+file,dist)),await readFile(new URL('public/targets/'+file,web)),`Asset AR publicado: ${file}`);
}
for(const name of ['Matrix4','Vector3','Quaternion','Scene','WebGLRenderer','PerspectiveCamera','Group','CSS3DRenderer']){
  assert.equal(typeof bridge[name],'function',`Export del CDN: ${name}`);
}
assert.equal(bridge.sRGBEncoding,3001);assert.equal(bridge.SRGBColorSpace,'srgb');
async function graph(url,seen=new Set()){
  if(seen.has(url.href))return seen;
  seen.add(url.href);const source=await readFile(url,'utf8');
  for(const match of source.matchAll(/(?:from\s*|import\s*\()\s*["'](\.[^"']+)["']/g)){
    await graph(new URL(match[1],url),seen);
  }
  return seen;
}
for(const name of ['index.html','ar.html']){
  const page=await readFile(new URL(name,dist),'utf8');
  assert.equal(parseMap(page).three,map.three,`${name}: import map compartido`);
  const module=page.match(/<script type="module"[^>]*src="([^"]+)"/)[1];
  const dependencies=await graph(new URL(module,dist));
  assert.ok(dependencies.has(core[0]),`${name}: utiliza el mismo núcleo Three`);
}
const server=await createServer({root:fileURLToPath(web),server:{middlewareMode:true,preTransformRequests:false},
  optimizeDeps:{noDiscovery:true,include:[]},appType:'mpa'});
try{
  for(const path of ['/','/index.html','/ar.html']){
    const source=path==='/ar.html'?'ar.html':'index.html';
    const dev=await server.transformIndexHtml(path,await readFile(new URL(source,web),'utf8'));
    assert.equal(parseMap(dev).three,'/src/ar/three-bridge.js',path);
  }
  const shared=await server.ssrLoadModule('/src/ar/three-bridge.js');
  assert.equal(shared.Scene,THREE.Scene);assert.equal(shared.Group,THREE.Group);
  for(const path of ['/src/ar/ar_scene.js','/src/ar/runtime.js','/src/player.js','/src/academic.js','/src/building.js']){
    await server.ssrLoadModule(path);
  }
  assert.ok((await server.transformRequest('/src/ar.js')).code);
}catch(error){console.error(error);throw error;}finally{await server.close();}
console.log('AR: import maps dev/build, exports CDN, módulos locales y un único núcleo Three verificados.');
console.log('No se ejecutó un navegador, WebGL ni una cámara física.');
