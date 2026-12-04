import {loadTracker,resolveTargets} from './tracker.js';
import {setupScene} from './ar_scene.js';
import {ARTracker} from './runtime.js';
import {createARSession} from './session.js';
import {createInputSource} from './input_sources.js';

// Única composición concreta para /ar.html y el futuro panel del recorrido.
export function createBrowserARSession({container,onStatus,onState,onPhase,onCompiled=()=>{},
  pixelRatioCap=2,antialias=true,document:doc=document,inputSelection=()=>({kind:'camera'}),onInputReady=()=>{}}){
  const mediaDevices=doc.defaultView?.navigator.mediaDevices||globalThis.navigator?.mediaDevices;
  return createARSession({
    loadRuntime:loadTracker,resolveTargets,setupScene,
    prepareInput:(signal,onEnded)=>createInputSource(inputSelection(),{document:doc,mediaDevices,signal,onEnded}),
    createTracker:(runtime,options,signal)=>new ARTracker(runtime,{...options,pixelRatioCap,antialias},signal),
    createContainer(){
      const element=doc.createElement('div');element.style.cssText='position:absolute;inset:0';
      container.appendChild(element);return element;
    },
    onStatus,onState:state=>{if(state==='running')onInputReady();onState(state);},onPhase,onCompiled
  });
}
