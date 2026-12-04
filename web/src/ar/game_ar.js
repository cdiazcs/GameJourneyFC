// Controlador independiente del DOM, de Three y de la implementación del jugador.
// onSuspend() debe devolver una función que restaure la interacción una sola vez.
export function createGameAR({overlay,createSession,onSuspend,releaseInput=()=>{},onError=console.error}){
  if(typeof onSuspend!=='function')throw TypeError('AR requiere el contrato onSuspend() del recorrido.');
  let firstPerson=false,state='closed',destroyed=false,restore=null,epoch=0,closing=null,disposing=null;
  const available=()=>overlay.setAvailable(firstPerson&&!destroyed);
  const report=error=>{onError(error);};
  function failed(error){
    state='error';overlay.setStatus({phase:'error',error});overlay.setRetryVisible(true);report(error);
  }
  const session=createSession({
    onStatus(){},onCompiled(){},onState(){},
    onPhase(event){
      if(destroyed||state==='closed'||state==='closing'||state==='restarting')return;
      if(event.phase==='error'){state='error';overlay.setRetryVisible(true);}
      overlay.setStatus(event);
    }
  });
  available();
  async function begin(token){
    overlay.setRetryVisible(false);
    try{
      await session.start();
      if(epoch!==token||destroyed||state==='closed'||state==='closing')return false;
      if(state==='opening')state='active';
      return state==='active';
    }catch(error){if(epoch===token&&!destroyed)failed(error);return false;}
  }
  async function open(){
    if(destroyed||!firstPerson||state!=='closed')return false;
    state='opening';const token=++epoch;
    try{
      restore=onSuspend();
      if(typeof restore!=='function')throw TypeError('onSuspend() debe devolver la función de restauración.');
      releaseInput();overlay.show();
    }catch(error){
      failed(error);await close();return false;
    }
    return begin(token);
  }
  function close(){
    if(closing)return closing;
    if(state==='closed')return Promise.resolve(false);
    state='closing';epoch++;overlay.setClosing(true);
    closing=(async()=>{
      try{await session.stop();}catch(error){report(error);}
      finally{
        const resume=restore;restore=null;
        for(const action of [()=>overlay.hide(),()=>resume?.(),()=>overlay.setRetryVisible(false),()=>overlay.setClosing(false)]){
          try{action();}catch(error){report(error);}
        }
        state='closed';available();
      }
      return true;
    })().finally(()=>{closing=null;});
    return closing;
  }
  async function retry(){
    if(destroyed||!firstPerson||state!=='error')return false;
    state='restarting';const token=++epoch;overlay.setRetryVisible(false);
    try{await session.stop();}catch(error){if(epoch===token)failed(error);return false;}
    if(epoch!==token||destroyed||!firstPerson)return false;
    state='opening';return begin(token);
  }
  async function prepareSource(){
    if(destroyed||['closed','closing','restarting'].includes(state))return false;
    state='restarting';const token=++epoch;overlay.setSourceBusy?.(true);overlay.setRetryVisible(false);
    try{await session.stop();}catch(error){if(epoch===token)failed(error);return false;}
    if(epoch!==token||destroyed||!firstPerson)return false;
    state='ready';overlay.setSourceBusy?.(false);overlay.setStatus({phase:'source-ready'});return true;
  }
  function activateSource(){
    if(destroyed||!firstPerson||state!=='ready')return false;
    state='opening';return begin(++epoch);
  }
  function setCameraMode(mode){
    if(mode!==1&&mode!==3)throw RangeError('Modo de cámara esperado: 1 o 3.');
    firstPerson=mode===1;available();
    return !firstPerson?close():Promise.resolve(false);
  }
  function handleKeyDown(event){
    if(event.defaultPrevented||event.isComposing||event.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return false;
    if(event.code==='Escape'&&state!=='closed'){
      event.preventDefault();void close();return true;
    }
    if(event.code==='KeyF'&&firstPerson&&!destroyed){
      event.preventDefault();if(!event.repeat)void open();return true;
    }
    return false;
  }
  const unbind=overlay.bind({activate:()=>void open(),close:()=>void close(),retry:()=>void retry(),
    prepareSource:()=>void prepareSource(),activateSource:()=>void activateSource()});
  function dispose(){
    if(disposing)return disposing;
    destroyed=true;available();
    disposing=close().finally(()=>{unbind?.();overlay.destroy();});return disposing;
  }
  return {open,close,retry,prepareSource,activateSource,setCameraMode,handleKeyDown,dispose,get state(){return state;}};
}
