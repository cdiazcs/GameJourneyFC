import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {build,createServer} from 'vite';

const root=fileURLToPath(new URL('../',import.meta.url));
// Compila solo el módulo AR en memoria, sin editar la configuración compartida.
const result=await build({configFile:false,root,logLevel:'error',build:{write:false,
  rollupOptions:{preserveEntrySignatures:'strict',input:fileURLToPath(new URL('../src/ar/game_ar_browser.js',import.meta.url))}}});
const output=Array.isArray(result)?result.flatMap(item=>item.output):result.output;
assert.ok(output.some(item=>item.type==='chunk'&&item.exports.includes('createGameARIntegration')));
assert.ok(output.some(item=>item.type==='asset'&&item.fileName.endsWith('.css')));
const server=await createServer({root,server:{middlewareMode:true,preTransformRequests:false},
  optimizeDeps:{noDiscovery:true,include:[]},appType:'mpa'});
try{
  for(const path of ['/src/ar/game_ar_browser.js','/src/ar/browser_session.js','/src/ar/ar_scene.js'])await server.ssrLoadModule(path);
  assert.ok((await server.transformRequest('/src/ar.js')).code.includes('createBrowserARSession'));
}finally{await server.close();}
console.log('Módulo integrado y CSS compilan en memoria; la página independiente y el panel comparten la composición de sesión.');
console.log('Este verificador no escribe archivos compartidos. No se probó navegador/cámara.');
