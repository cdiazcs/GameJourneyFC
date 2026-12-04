import {cameraError} from './camera.js';

// Las continuaciones canceladas no pueden tocar una sesión posterior.
export function createARSession({loadRuntime,resolveTargets,createTracker,setupScene,createContainer,
  onStatus,onState,onCompiled,onPhase=()=>{},prepareInput,urls=URL,now=()=>performance.now()/1000,log=console.error}){
  let current=null,cleanupTask=Promise.resolve();
  function cleanup(session){
    if(session.cleaned)return cleanupTask;
    session.cleaned=true;session.abort.abort();
    session.input?.dispose();
    try{cleanupTask=Promise.resolve(session.tracker?.dispose()).catch(log);}catch(error){log(error);cleanupTask=Promise.resolve();}
    session.container?.remove();
    if(session.url)urls.revokeObjectURL(session.url);
    return cleanupTask;
  }
  function stop(){
    const session=current;current=null;
    if(session)cleanup(session);
    onState('idle');onStatus('Cámara detenida');onPhase({phase:'stopped'});
    return cleanupTask;
  }
  async function start(file){
    if(current)return;
    const session={abort:new AbortController(),visible:new Set(),stage:'loading-runtime',state:'starting'};current=session;
    const signal=session.abort.signal;
    const status=message=>{if(current===session)onStatus(message);};
    const phase=event=>{session.stage=event.phase;if(current===session)onPhase(event);};
    onState('starting');
    try{
      session.input=prepareInput?.(signal,error=>fail(error));
      status('Cargando MindAR…');phase({phase:'loading-runtime'});
      const runtime=await loadRuntime(signal);signal.throwIfAborted();
      phase({phase:'loading-targets'});
      const targets=await resolveTargets(file,p=>status(`Compilando fotografías: ${Math.round(p)}%`),signal);
      signal.throwIfAborted();onCompiled(targets);
      session.url=urls.createObjectURL(targets);session.container=createContainer();
      session.stage='creating-renderer';
      session.tracker=createTracker(runtime,{container:session.container,imageTargetSrc:session.url,maxTrack:1,input:session.input},signal);
      const tracker=session.tracker;
      phase({phase:'loading-scene'});
      const view=await setupScene(tracker,(name,found)=>{
        if(current!==session)return;
        if(found)session.visible.add(name);else session.visible.delete(name);
        status(session.visible.size?'Detectado: '+[...session.visible].join(', '):'Buscando fotografía…');
        phase({phase:found?'recognized':'lost',name});
      },signal);
      signal.throwIfAborted();status('Solicitando cámara…');phase({phase:'requesting-camera'});
      await tracker.start(stage=>phase({phase:stage}));signal.throwIfAborted();
      session.state='running';
      status('Buscando fotografía…');onState('running');phase({phase:'searching'});
      let previous=now(),elapsed=0;
      tracker.renderer.setAnimationLoop(()=>{
        if(current!==session)return;
        try{
          session.stage='rendering';
          const time=now(),dt=Math.max(0,Math.min(time-previous,.1));previous=time;elapsed+=dt;
          view.update(elapsed,dt);tracker.renderer.render(tracker.scene,tracker.camera);
        }catch(error){fail(error);}
      });
    }catch(error){fail(error);}
    function fail(error){
      if(current!==session)return;
      const details={stage:session.stage,state:session.state,trackerStage:session.tracker?.initializationStage,
        backend:session.tracker?.runtime?.tf?.getBackend(),secureContext:globalThis.isSecureContext};
      current=null;cleanup(session);onState('idle');
      log(error,{module:'AR',...details});onStatus('Error: '+cameraError(error));onPhase({phase:'error',error,details});
    }
  }
  return {start,stop};
}
