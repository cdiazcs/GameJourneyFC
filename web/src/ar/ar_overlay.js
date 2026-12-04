import {describeARState} from './status.js';
import {createSourceSelector} from './source_selector.js';

let nextId=0;
export function createAROverlay({document:doc=document,host=doc.body}={}){
  const id='gjar-'+(++nextId);
  function element(tag,className,text){
    const node=doc.createElement(tag);node.className=className;if(text)node.textContent=text;return node;
  }
  const root=element('div','gjar-root');
  const activate=element('button','gjar-trigger');activate.type='button';activate.hidden=true;
  const icon=element('span','gjar-trigger-icon');icon.setAttribute('aria-hidden','true');
  icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M8 5 9.5 3h5L16 5h4a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"/><circle cx="12" cy="12" r="4"/></svg>';
  const triggerText=element('span','gjar-trigger-text'),triggerHint=element('span','gjar-trigger-hint','Activar cámara · F');
  triggerText.append(element('span','gjar-trigger-title','Escáner AR'),triggerHint);activate.append(icon,triggerText);
  activate.setAttribute('aria-label','Escáner AR. Activar cámara. Atajo F.');
  activate.setAttribute('aria-haspopup','dialog');activate.setAttribute('aria-controls',id);
  const notice=element('p','gjar-notice');notice.hidden=true;notice.setAttribute('role','alert');
  const dialog=element('dialog','gjar-dialog');dialog.id=id;dialog.setAttribute('aria-labelledby',id+'-title');
  const header=element('div','gjar-header'),title=element('h2','gjar-title','Realidad aumentada');title.id=id+'-title';
  const close=element('button','gjar-close','Cerrar AR');close.type='button';header.append(title,close);
  const instructions=element('p','gjar-instructions','Muestra en tu celular una fotografía completa, sin reflejos. Fachada: maqueta. Salón R: avatar. Mantén el teléfono quieto al principio.');
  const status=element('p','gjar-status','Cámara desactivada');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const viewport=element('div','gjar-viewport');viewport.setAttribute('aria-label','Cámara física y modelos de realidad aumentada');
  const footer=element('div','gjar-footer'),retry=element('button','gjar-retry','Reintentar');retry.type='button';retry.hidden=true;
  footer.append(element('small','gjar-shortcuts','F abre AR · Escape cierra · V cambia de vista'),retry);
  const sources=createSourceSelector({document:doc});
  dialog.append(header,instructions,sources.element,status,viewport,footer);root.append(activate,notice,dialog);host.appendChild(root);
  let previousFocus=null,bindings=()=>{};
  // Lee el HUD existente para evitar taparlo; no cambia su diseño ni sus estilos.
  const win=doc.defaultView,hud=doc.getElementById?.('hud');
  const positionTrigger=()=>{
    if(!win||activate.hidden)return;
    activate.style.top='';activate.style.left='';activate.style.right='';activate.style.width='';activate.dataset.compact='false';
    const bounds=activate.getBoundingClientRect(),obstacle=hud?.getBoundingClientRect();
    if(obstacle&&bounds.left<obstacle.right+12&&bounds.top<obstacle.bottom+12){
      activate.style.top=(obstacle.bottom+12)+'px';
    }
    const map=doc.getElementById('minimap')?.getBoundingClientRect(),placed=activate.getBoundingClientRect();
    if(map&&placed.left<map.right&&placed.right>map.left&&placed.top<map.bottom&&placed.bottom>map.top){
      // En ventanas muy pequeñas queda una columna libre a la izquierda del mapa.
      activate.dataset.compact='true';activate.style.left='12px';activate.style.right='auto';
      activate.style.width=Math.max(64,map.left-24)+'px';
    }
  };
  win?.addEventListener('resize',positionTrigger);
  const observer=win?.ResizeObserver?new win.ResizeObserver(positionTrigger):null;
  if(hud)observer?.observe(hud);
  return {
    container:viewport,
    getSource:()=>sources.selection(),refreshSources:()=>sources.refresh(),setSourceBusy:value=>sources.setBusy(value),
    bind(handlers){
      bindings();
      const unbindSources=sources.bind({prepare:handlers.prepareSource,activate:handlers.activateSource});
      const cancel=event=>{event.preventDefault();handlers.close();};
      activate.addEventListener('click',handlers.activate);close.addEventListener('click',handlers.close);
      retry.addEventListener('click',handlers.retry);dialog.addEventListener('cancel',cancel);
      bindings=()=>{
        unbindSources();
        activate.removeEventListener('click',handlers.activate);close.removeEventListener('click',handlers.close);
        retry.removeEventListener('click',handlers.retry);dialog.removeEventListener('cancel',cancel);
      };
      return bindings;
    },
    setAvailable(value){activate.hidden=!value;positionTrigger();},
    show(){
      if(typeof dialog.showModal!=='function')throw Error('Este navegador no admite el panel AR. Usa un navegador actualizado.');
      previousFocus=doc.activeElement;notice.hidden=true;activate.disabled=true;dialog.showModal();close.focus();
      void sources.refresh();
    },
    hide(){
      if(dialog.open)dialog.close();activate.disabled=false;
      sources.reset();
      activate.setAttribute('aria-busy','false');activate.dataset.loading='false';triggerHint.textContent='Activar cámara · F';
      if(previousFocus?.isConnected&&!previousFocus.hidden&&!previousFocus.disabled)previousFocus.focus({preventScroll:true});
      previousFocus=null;
    },
    setStatus(event){
      const state=describeARState(event);status.textContent=state.text;status.dataset.state=state.phase;
      const busy=['loading-runtime','loading-targets','loading-scene','requesting-camera','initializing-mindar','importing-targets','warming-up'].includes(event.phase);
      activate.setAttribute('aria-busy',String(busy));activate.dataset.loading=String(busy);
      triggerHint.textContent=busy?'Iniciando cámara…':'Activar cámara · F';
      sources.setBusy(busy);
      sources.setReady(event.phase==='source-ready');
      if(event.phase==='error'&&!dialog.open){notice.textContent=state.text;notice.hidden=false;}
    },
    setRetryVisible(value){retry.hidden=!value;},
    setClosing(value){
      close.disabled=value;retry.disabled=value;
      if(value){status.textContent='Deteniendo cámara…';status.dataset.state='closing';}
    },
    destroy(){bindings();sources.dispose();win?.removeEventListener('resize',positionTrigger);observer?.disconnect();if(dialog.open)dialog.close();root.remove();}
  };
}
