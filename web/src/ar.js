import {createBrowserARSession} from './ar/browser_session.js';
import {describeARState} from './ar/status.js';
import {createSourceSelector} from './ar/source_selector.js';
import './ar/ar_overlay.css';
const $=id=>document.getElementById(id);
const start=$('start'),stop=$('stop'),download=$('download'),targetFile=$('targetFile');
let compiled=null,inputChanging=false,closed=false;
const sources=createSourceSelector({showActivate:false});$('source-controls').append(sources.element);
const session=createBrowserARSession({
  container:$('container'),
  inputSelection:()=>sources.selection(),onInputReady:()=>void sources.refresh(),
  onStatus:message=>{$('status').textContent=message;},
  onPhase:event=>{
    const state=describeARState(event);$('status').textContent=state.text;$('status').dataset.state=state.phase;
    sources.setBusy(inputChanging||['loading-runtime','loading-targets','loading-scene','requesting-camera','initializing-mindar','importing-targets','warming-up'].includes(event.phase));
  },
  onState:state=>{
    start.disabled=state!=='idle'||inputChanging;stop.disabled=state==='idle';targetFile.disabled=state!=='idle'||inputChanging;
  },
  onCompiled:blob=>{compiled=blob;download.disabled=false;}
});
async function stopInput(){
  inputChanging=true;sources.setBusy(true);start.disabled=true;
  const kind=sources.selection().kind;start.textContent=kind==='image'?'Reconocer fotografía':kind==='screen'?'Elegir pantalla o ventana':'Activar cámara';
  try{await session.stop();}finally{inputChanging=false;if(!closed){sources.setBusy(false);start.disabled=false;targetFile.disabled=false;}}
}
sources.bind({prepare:()=>void stopInput()});void sources.refresh();
start.onclick=()=>{if(!inputChanging)void session.start(targetFile.files[0]);};
stop.onclick=()=>void stopInput();
download.onclick=()=>{
  if(!compiled)return;
  const url=URL.createObjectURL(compiled),link=document.createElement('a');
  link.href=url;link.download='targets.mind';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
addEventListener('pagehide',()=>{closed=true;void session.stop();sources.dispose();});
