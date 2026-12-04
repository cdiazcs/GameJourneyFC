import {startVideo,stopStream} from './camera.js';

export function cameraConstraints({deviceId='',facingMode='environment'}={}){
  return deviceId?{deviceId:{exact:deviceId}}:{facingMode:facingMode==='user'?'user':'environment'};
}

// Enumerar no pide acceso a cámara ni micrófono. Las etiquetas pueden estar vacías.
export function createCameraCatalog({mediaDevices,onDevices,onError=()=>{}}){
  let disposed=false,revision=0;
  async function refresh(){
    const token=++revision;
    try{
      const all=await mediaDevices?.enumerateDevices?.()||[];
      const devices=all.filter(device=>device.kind==='videoinput').map((device,index)=>({
        deviceId:device.deviceId,label:device.label||`Cámara ${index+1} · nombre disponible al permitir acceso`
      }));
      if(!disposed&&token===revision)onDevices(devices);
      return devices;
    }catch(error){if(!disposed&&token===revision)onError(error);return [];}
  }
  const change=()=>void refresh();mediaDevices?.addEventListener?.('devicechange',change);
  return {refresh,dispose(){disposed=true;revision++;mediaDevices?.removeEventListener?.('devicechange',change);}};
}

export function createCameraSource(selection,{mediaDevices,signal,onEnded=()=>{}}){
  let video,disposed=false,tracks=[];
  const ended=()=>{if(!disposed&&!signal.aborted)onEnded(new Error('La cámara se desconectó. Selecciona otra cámara o vuelve a intentarlo.'));};
  return {
    kind:'camera',
    async attach(element){
      video=element;await startVideo(video,signal,mediaDevices,cameraConstraints(selection));
      signal.throwIfAborted();
      tracks=video.srcObject.getVideoTracks();tracks.forEach(track=>track.addEventListener('ended',ended));
    },
    dispose(){if(disposed)return;disposed=true;tracks.forEach(track=>track.removeEventListener('ended',ended));stopStream(video?.srcObject);}
  };
}
