import './ar_overlay.css';
import {createAROverlay} from './ar_overlay.js';
import {createGameAR} from './game_ar.js';
import {createBrowserARSession} from './browser_session.js';

const integrations=new WeakMap();
export function createGameARIntegration({onSuspend,gameSurface,document:doc=document,window:win=window}){
  const host=doc.body;
  if(integrations.has(host))return integrations.get(host);
  const overlay=createAROverlay({document:doc,host}),pointers=new Set();
  const controller=createGameAR({overlay,onSuspend,
    createSession:callbacks=>createBrowserARSession({container:overlay.container,...callbacks,
      document:doc,pixelRatioCap:1.25,antialias:false,
      inputSelection:()=>overlay.getSource(),onInputReady:()=>void overlay.refreshSources()}),
    releaseInput(){
      if(doc.pointerLockElement)doc.exitPointerLock?.();
      for(const id of pointers){if(gameSurface?.hasPointerCapture?.(id))gameSurface.releasePointerCapture(id);}
      pointers.clear();
    }
  });
  const down=event=>pointers.add(event.pointerId),up=event=>pointers.delete(event.pointerId);
  const keydown=event=>{if(controller.handleKeyDown(event))event.stopPropagation();};
  const pagehide=()=>void controller.close();
  gameSurface?.addEventListener('pointerdown',down);
  for(const event of ['pointerup','pointercancel','lostpointercapture'])gameSurface?.addEventListener(event,up);
  win.addEventListener('keydown',keydown,true);win.addEventListener('pagehide',pagehide);
  const dispose=controller.dispose;let disposeTask=null;
  controller.dispose=()=>{
    if(!disposeTask){
      win.removeEventListener('keydown',keydown,true);win.removeEventListener('pagehide',pagehide);
      gameSurface?.removeEventListener('pointerdown',down);
      for(const event of ['pointerup','pointercancel','lostpointercapture'])gameSurface?.removeEventListener(event,up);
      disposeTask=dispose().finally(()=>{if(integrations.get(host)===controller)integrations.delete(host);});
    }
    return disposeTask;
  };
  integrations.set(host,controller);return controller;
}
