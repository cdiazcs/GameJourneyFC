import {defineConfig,normalizePath} from 'vite';
import {fileURLToPath} from 'node:url';
const entry=name=>fileURLToPath(new URL(name,import.meta.url));
const bridge=normalizePath(entry('./src/ar/three-bridge.js'));
// El CDN deja estos imports externos. El mapa apunta al mismo Three que usa Vite,
// incluso tras cambiar los nombres de los chunks durante la compilación.
function arImportMap(){
  let base;
  return {
    name:'ar-import-map',
    configResolved(config){base=config.base;},
    transformIndexHtml:{order:'post',handler(html,context){
      if(!context.path.endsWith('/ar.html')&&!context.path.endsWith('/index.html')&&context.path!=='/')return;
      const chunk=context.bundle&&Object.values(context.bundle).find(item=>item.type==='chunk'&&item.facadeModuleId===bridge);
      if(context.bundle&&!chunk)throw new Error('No se encontró el módulo Three compartido para AR.');
      const url=base+(chunk?chunk.fileName:'src/ar/three-bridge.js');
      return [{tag:'script',attrs:{type:'importmap'},children:JSON.stringify({imports:{
        three:url,
        'three/addons/renderers/CSS3DRenderer.js':url,
        'three/examples/jsm/renderers/CSS3DRenderer.js':url
      }}),injectTo:'head-prepend'}];
    }}
  };
}
export default defineConfig({
  plugins:[arImportMap()],
  resolve:{dedupe:['three']},
  build:{rollupOptions:{preserveEntrySignatures:'strict',input:{
    main:entry('./index.html'),ar:entry('./ar.html'),'three-bridge':bridge
  }}}
});
