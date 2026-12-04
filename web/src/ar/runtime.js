import * as THREE from 'three';
import {CSS3DRenderer} from 'three/addons/renderers/CSS3DRenderer.js';
import {startVideo,stopStream} from './camera.js';
import {disposeObjects,disposeTensors} from './resources.js';
import {trackingOptions} from './targets.js';
import {applyTrackingUpdate} from './tracking.js';
import {warmupTracker} from './warmup.js';

// Adaptador para MindAR 1.2.5: conserva sus anclajes y redimensionado.
// Evita el listener resize permanente y las Promises sin rechazo de su wrapper.
export class ARTracker {
  constructor({MindARThree,Controller,tf},options,signal){
    this.runtime={MindARThree,Controller,tf};this.signal=signal;Object.assign(this,options);
    this.scene=new THREE.Scene();this.camera=new THREE.PerspectiveCamera();
    this.anchors=[];this.postMatrixs=[];this.disposed=false;
    this.renderer=new THREE.WebGLRenderer({antialias:this.antialias??true,alpha:true});
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,this.pixelRatioCap??2));
    try{
      this.cssRenderer=new CSS3DRenderer();
      for(const [index,element] of [this.renderer.domElement,this.cssRenderer.domElement].entries()){
        element.style.position='absolute';element.style.zIndex=String(index+1);
        element.style.pointerEvents='none';this.container.appendChild(element);
      }
    }catch(error){this.renderer.dispose();this.renderer.forceContextLoss();throw error;}
    this.resize=()=>{
      if(!this.disposed&&this.video&&this.controller)MindARThree.prototype.resize.call(this);
    };
    window.addEventListener('resize',this.resize);
  }
  addAnchor(index){return this.runtime.MindARThree.prototype.addAnchor.call(this,index);}
  async start(onStage=()=>{}){
    const stage=value=>{this.initializationStage=value;onStage(value);};
    stage('requesting-camera');
    const {signal}=this;signal.throwIfAborted();
    this.video=document.createElement('video');
    this.video.muted=true;this.video.autoplay=true;this.video.playsInline=true;
    this.video.style.position='absolute';this.video.style.zIndex='0';
    this.container.appendChild(this.video);
    if(this.input)await this.input.attach(this.video);
    else await startVideo(this.video,signal);
    signal.throwIfAborted();
    stage('initializing-mindar');
    const controller=new this.runtime.Controller({
      inputWidth:this.video.videoWidth,inputHeight:this.video.videoHeight,...trackingOptions,
      onUpdate:data=>{
        if(data.type==='processDone'){this.finishFrame?.();this.finishFrame=null;}
        if(signal.aborted||data.type!=='updateMatrix')return;
        applyTrackingUpdate(this.anchors,this.postMatrixs,data);
      }
    });
    this.controller=controller;
    stage('importing-targets');
    const response=await fetch(this.imageTargetSrc,{signal});
    if(!response.ok)throw new Error('No se pudo leer el archivo targets.mind.');
    const buffer=await response.arrayBuffer();signal.throwIfAborted();
    let dimensions;
    try{({dimensions}=controller.addImageTargetsFromBuffer(buffer));}
    catch(error){throw new Error('No se pudo interpretar targets.mind. Usa un archivo válido para MindAR 1.2.5.',{cause:error});}
    if(dimensions.length!==2)throw new Error('targets.mind debe contener dos imágenes: fachada primero y salón R después.');
    this.postMatrixs=dimensions.map(([width,height])=>new THREE.Matrix4().compose(
      new THREE.Vector3(width/2,height/2,0),new THREE.Quaternion(),new THREE.Vector3(width,width,width)
    ));
    this.resize();
    stage('warming-up');
    await warmupTracker(this.runtime.tf,controller,this.video);signal.throwIfAborted();
    stage('tracking');
    controller.processVideo(this.video);
  }
  async dispose(){
    if(this.disposed)return;
    this.disposed=true;window.removeEventListener('resize',this.resize);
    this.renderer.setAnimationLoop(null);
    const controller=this.controller;
    const wasProcessing=controller?.processingVideo;
    if(wasProcessing)this.frameDone=new Promise(resolve=>{this.finishFrame=resolve;});
    controller?.stopProcessVideo();
    if(this.input)this.input.dispose();else stopStream(this.video?.srcObject);
    if(this.video){this.video.pause();this.video.srcObject=null;this.video.remove();}
    for(const anchor of this.anchors){anchor.onTargetFound=null;anchor.onTargetLost=null;}
    disposeObjects(this.scene);
    this.renderer.dispose();this.renderer.forceContextLoss();this.container.replaceChildren();
    if(controller){
      if(wasProcessing){
        let timer;
        await Promise.race([this.frameDone,new Promise(resolve=>{timer=setTimeout(resolve,2000);})]);
        clearTimeout(timer);
      }
      try{controller.dispose();}finally{controller.worker?.terminate();}
      disposeTensors(controller,this.runtime.tf?.Tensor);
      const handle=controller.inputLoader?.tempPixelHandle;
      if(handle&&this.runtime.tf)this.runtime.tf.backend().disposeData(handle.dataId);
    }
    this.anchors=[];this.controller=null;this.video=null;
  }
}
