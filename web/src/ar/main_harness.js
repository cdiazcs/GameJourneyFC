// Harness Node del main real: dobles de GPU/cámara y una sonda solo en memoria.
// No escribe main.js ni ejecuta un navegador o una cámara física.
import {readFileSync} from 'node:fs';
import * as Three from 'three';
import {createGameAR} from './game_ar.js';
import {createARSession} from './session.js';
import {requestCamera,stopStream} from './camera.js';
import {describeARState} from './status.js';
import {readRenderProfile,configureTourShadow} from '../render-quality.js';

export const flush=()=>new Promise(setImmediate);
export async function startMainHarness({delayCleanup=false}={}){
  const calls={render:0,minimap:0,move:0,animate:0,npcs:0,requests:0,tracksStopped:0,disposed:0,pointerUnlock:0};
  const listeners=new Map(),frames=new Map(),permissions=[],cleanup=[];let frameId=0,probe,integration,sceneView,sessionOptions;
  const win={
    addEventListener(type,fn,capture=false){if(!listeners.has(type))listeners.set(type,[]);listeners.get(type).push({fn,capture:!!capture});},
    removeEventListener(type,fn){listeners.set(type,(listeners.get(type)||[]).filter(item=>item.fn!==fn));}
  };
  class Surface extends EventTarget{
    captured=new Set();style={};
    setPointerCapture(id){this.captured.add(id);}
    hasPointerCapture(id){return this.captured.has(id);}
    releasePointerCapture(id){this.captured.delete(id);this.dispatchEvent(Object.assign(new Event('lostpointercapture'),{pointerId:id}));}
    remove(){}
  }
  const elements=Object.fromEntries(['status','floor','stats','mode'].map(id=>[id,{textContent:'',remove(){}}]));
  elements.minimap=new Surface();
  const doc={body:{children:[],appendChild(node){this.children.push(node);return node;},closest:()=>null},
    querySelector:selector=>elements[selector.slice(1)],getElementById:id=>elements[id],pointerLockElement:null,
    exitPointerLock(){calls.pointerUnlock++;this.pointerLockElement=null;}};
  class Renderer{
    capabilities={maxTextureSize:4096};
    constructor(options){this.domElement=options.canvas||new Surface();this.shadowMap={};this.info={render:{triangles:0}};this.map=!!options.canvas;}
    setPixelRatio(){}setSize(){}
    getContext(){return {MAX_RENDERBUFFER_SIZE:1,MAX_VIEWPORT_DIMS:2,getParameter:key=>key===2?[4096,4096]:4096};}
    render(){if(this.map)calls.minimap++;else calls.render++;}
  }
  class Clock{
    pending=1/60;reads=0;
    getDelta(){this.reads++;const delta=this.pending;this.pending=1/60;return delta;}
  }
  const ui={container:new Surface(),opened:false,available:false,status:null,retry:false,
    setAvailable(value){this.available=value;},show(){this.opened=true;},hide(){this.opened=false;},
    setStatus(event){this.status=describeARState(event);},setRetryVisible(value){this.retry=value;},setClosing(){},destroy(){},
    bind(actions){this.actions=actions;return ()=>{};}};
  const bytes=readFileSync(new URL('../../public/targets/targets.mind',import.meta.url));
  function sessionFactory(options){
    sessionOptions=options;
    return createARSession({...options,
      loadRuntime:async()=>({}),resolveTargets:async()=>new Blob([bytes]),
      createContainer:()=>({remove(){}}),
      setupScene:async(tracker,onChange)=>{sceneView=onChange;return {update(){}};},
      createTracker(runtime,config,signal){
        let stream;
        return {scene:new Three.Scene(),camera:new Three.PerspectiveCamera(),renderer:{setAnimationLoop(){},render(){}},
          async start(){stream=await requestCamera({getUserMedia:()=>{
            calls.requests++;return new Promise((resolve,reject)=>permissions.push({resolve,reject}));
          }},signal);},
          dispose(){
            calls.disposed++;stopStream(stream);
            return delayCleanup?new Promise(resolve=>cleanup.push(resolve)):Promise.resolve();
          }};
      },urls:{createObjectURL:()=>'',revokeObjectURL(){}},log(){}
    });
  }
  const browserSource=readFileSync(new URL('./game_ar_browser.js',import.meta.url),'utf8')
    .replace(/^import .*;\r?\n/gm,'').replace('export function createGameARIntegration','function createGameARIntegration');
  const browserFactory=new Function('createAROverlay','createGameAR','createBrowserARSession','document','window',
    browserSource+'\nreturn createGameARIntegration;')(()=>ui,createGameAR,sessionFactory,doc,win);
  let mainSource=readFileSync(new URL('../main.js',import.meta.url),'utf8').replaceAll('\r\n','\n');
  mainSource=mainSource.slice(mainSource.indexOf('async function main()'),mainSource.indexOf('\n// ==========================================\n// MANEJO DE ERRORES'));
  mainSource=mainSource.replaceAll('import.meta.env.BASE_URL',"'/'");
  const marker='    status?.remove();';
  if(!mainSource.includes(marker))throw Error('No se encontró el punto de observación del main real.');
  mainSource=mainSource.replace(marker,`    testProbe({player:p,clock,camera,avatar,
      state:()=>({...p,yaw,pitch,cameraMode,drag,keys:[...keys],arSuspended,frameRequest,elapsed})});\n`+marker);
  const names=['THREE','updateAcademic','makeBuilding','createNPCSystem','makePlayer','movePlayer','createGameARIntegration',
    'document','fetch','addEventListener','requestAnimationFrame','cancelAnimationFrame','innerWidth','innerHeight','devicePixelRatio','testProbe',
    'location','readRenderProfile','createTourRenderer','configureTourShadow'];
  const values=[{...Three,WebGLRenderer:Renderer,Clock},()=>{},()=>({solids:[],surfaces:[],materials:{}}),
    ()=>({update(){calls.npcs++;}}),()=>({group:new Three.Group(),animate(){calls.animate++;}}),
    (player,dx,dz)=>{calls.move++;player.x+=dx;player.z+=dz;},
    options=>(integration=browserFactory(options)),doc,
    async()=>({ok:true,json:async()=>({spawn:[-3,0,2],floorHeight:3.4})}),
    win.addEventListener.bind(win),callback=>{const id=++frameId;frames.set(id,callback);return id;},id=>frames.delete(id),
    1280,720,1,value=>{probe=value;},
    {search:''},readRenderProfile,()=>new Renderer(),configureTourShadow];
  await new Function(...names,mainSource+'\nreturn main();')(...values);
  function key(code,{repeat=false}={}){
    const event={code,repeat,target:doc.body,defaultPrevented:false,stopped:false,
      preventDefault(){this.defaultPrevented=true;},stopPropagation(){this.stopped=true;}};
    const handlers=listeners.get('keydown')||[];
    for(const handler of handlers.filter(item=>item.capture))handler.fn(event);
    if(!event.stopped)for(const handler of handlers.filter(item=>!item.capture))handler.fn(event);
    return event;
  }
  return {calls,ui,doc,permissions,cleanup,frames,get probe(){return probe;},get integration(){return integration;},
    get sessionOptions(){return sessionOptions;},key,
    pose:()=>({...probe.player,yaw:probe.state().yaw,pitch:probe.state().pitch,
      cameraPosition:probe.camera.position.toArray(),cameraRotation:probe.camera.rotation.toArray()}),
    step(){const entry=frames.entries().next().value;if(!entry)return false;frames.delete(entry[0]);entry[1]();return true;},
    pointer(type,fields){doc.body.children[0].dispatchEvent(Object.assign(new Event(type),fields));},
    grant(index=permissions.length-1){permissions[index].resolve({getTracks:()=>[{stop(){calls.tracksStopped++;}}]});},
    reject(index=permissions.length-1){permissions[index].reject(new DOMException('denied','NotAllowedError'));},
    recognize:(name,found)=>sceneView(name,found)
  };
}
