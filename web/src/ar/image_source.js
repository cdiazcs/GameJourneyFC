import {attachVideoStream,stopStream} from './camera.js';

const types=new Set(['image/jpeg','image/png','image/webp']);
export async function validatePhoto(file){
  if(!file||!file.size)throw Error('Selecciona una fotografía JPEG, PNG o WebP.');
  if(file.size>12*1024*1024)throw Error('La fotografía debe ocupar como máximo 12 MB.');
  if(file.type&&!types.has(file.type))throw Error('Formato no compatible. Usa JPEG, PNG o WebP.');
  const header=new Uint8Array(await file.slice(0,12).arrayBuffer());
  const jpeg=header[0]===255&&header[1]===216&&header[2]===255;
  const png=[137,80,78,71,13,10,26,10].every((value,index)=>header[index]===value);
  const webp=String.fromCharCode(...header.slice(0,4))==='RIFF'&&String.fromCharCode(...header.slice(8,12))==='WEBP';
  if(!jpeg&&!png&&!webp)throw Error('El contenido del archivo no es una fotografía JPEG, PNG o WebP válida.');
}

function decode(image,url,signal){return new Promise((resolve,reject)=>{
  const cleanup=()=>{image.onload=null;image.onerror=null;signal.removeEventListener('abort',abort);};
  const abort=()=>{cleanup();image.src='';reject(signal.reason);};
  image.onload=()=>{cleanup();resolve();};image.onerror=()=>{cleanup();reject(Error('No se pudo leer la fotografía. El archivo puede estar dañado.'));};
  signal.addEventListener('abort',abort,{once:true});image.src=url;
  if(signal.aborted)abort();
});}

export function createImageSource({file},{document:doc,signal,urls=URL}){
  let stream,image,canvas,url,disposed=false;
  function dispose(){
    if(disposed)return;disposed=true;stopStream(stream);
    if(image)image.src='';if(url){urls.revokeObjectURL(url);url=null;}
    if(canvas){canvas.width=canvas.height=1;canvas=null;}image=null;
  }
  return {kind:'image',async attach(video){
    try{
      await validatePhoto(file);signal.throwIfAborted();
      image=doc.createElement('img');url=urls.createObjectURL(file);await decode(image,url,signal);signal.throwIfAborted();
      const width=image.naturalWidth,height=image.naturalHeight;
      if(!width||!height||width*height>24_000_000)throw Error('La fotografía debe tener dimensiones válidas y como máximo 24 megapíxeles.');
      canvas=doc.createElement('canvas');
      if(typeof canvas.captureStream!=='function')throw Error('Este navegador no permite usar fotografías como vídeo. La cámara original sigue disponible.');
      const ratio=Math.min(1,960/Math.max(width,height));canvas.width=Math.max(2,Math.round(width*ratio));canvas.height=Math.max(2,Math.round(height*ratio));
      const context=canvas.getContext('2d');if(!context)throw Error('No se pudo preparar la fotografía.');
      context.drawImage(image,0,0,canvas.width,canvas.height);stream=canvas.captureStream(1);
      await attachVideoStream(video,stream,signal);signal.throwIfAborted();
      urls.revokeObjectURL(url);url=null;image.src='';image=null;
    }catch(error){dispose();throw error;}
  },dispose};
}
