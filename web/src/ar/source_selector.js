import {createCameraCatalog} from './camera_source.js';

export function createSourceSelector({document:doc=document,mediaDevices=doc.defaultView?.navigator.mediaDevices,showActivate=true}={}){
  function node(tag,className,text){const element=doc.createElement(tag);element.className=className;if(text)element.textContent=text;return element;}
  function option(select,value,text){const element=node('option','',text);element.value=value;select.append(element);return element;}
  function field(text,control){const label=node('label','gjar-source-field');label.append(node('span','',text),control);return label;}
  const root=node('div','gjar-sources'),kind=node('select','gjar-source-kind');
  option(kind,'camera','Cámara de la computadora');option(kind,'device','Cámara externa o virtual');kind.value='camera';
  const photoOption=option(kind,'image','Cargar fotografía');
  photoOption.disabled=typeof doc.createElement('canvas').captureStream!=='function';
  const screenOption=option(kind,'screen','Compartir pantalla o ventana');
  screenOption.disabled=typeof mediaDevices?.getDisplayMedia!=='function'||photoOption.disabled;
  const devices=node('select','gjar-source-device'),facing=node('select','gjar-source-facing');
  option(facing,'environment','Posterior / cámara predeterminada');option(facing,'user','Frontal');facing.value='environment';
  const deviceField=field('Dispositivo de vídeo',devices),facingField=field('Orientación preferida',facing);
  const file=node('input','gjar-source-file');file.type='file';file.accept='image/jpeg,image/png,image/webp';
  const fileField=field('Fotografía local · JPEG, PNG o WebP',file);
  const hint=node('p','gjar-source-hint','No se solicita micrófono. Los nombres de las cámaras aparecen después de permitir acceso.');
  const activate=node('button','gjar-source-activate','Usar esta cámara');activate.type='button';activate.hidden=!showActivate;
  root.append(field('Fuente de entrada',kind),deviceField,facingField,fileField,hint,activate);
  let bindings=()=>{},busy=false,ready=false;
  function layout(){
    deviceField.hidden=kind.value!=='device';facingField.hidden=kind.value!=='camera';fileField.hidden=kind.value!=='image';
    hint.textContent=kind.value==='image'?'Demostración con imagen estática: MindAR analiza los píxeles. No es seguimiento de cámara en vivo. La fotografía permanece en este navegador.':
      kind.value==='screen'?'Elige una pantalla, ventana o pestaña en el diálogo del navegador. Compartir la propia ventana AR genera una imagen recursiva. No se graba ni transmite la captura.':
      'No se solicita micrófono. Los nombres de las cámaras aparecen después de permitir acceso.';
    activate.textContent=kind.value==='image'?'Reconocer fotografía':kind.value==='screen'?'Elegir pantalla o ventana':'Usar esta cámara';
  }
  const catalog=createCameraCatalog({mediaDevices,onDevices(list){
    const previous=devices.value;
    while(devices.firstChild)devices.firstChild.remove();
    option(devices,'','Cámara predeterminada');for(const device of list)option(devices,device.deviceId,device.label);
    devices.value=list.some(device=>device.deviceId===previous)?previous:'';
    if(previous&&devices.value!==previous)hint.textContent='La cámara seleccionada ya no está disponible. Puedes usar la predeterminada.';
  },onError(){hint.textContent='No se pudo consultar la lista de cámaras. La cámara predeterminada sigue disponible.';}});
  option(devices,'','Cámara predeterminada');layout();
  return {
    element:root,
    selection:()=>kind.value==='image'?{kind:'image',file:file.files?.[0]}:kind.value==='screen'?{kind:'screen'}:
      {kind:'camera',deviceId:kind.value==='device'?devices.value:'',facingMode:facing.value},
    refresh:()=>catalog.refresh(),
    setReady(value){ready=value;activate.disabled=busy||!ready;},
    setBusy(value){busy=value;for(const control of [kind,devices,facing,file])control.disabled=value;activate.disabled=value||!ready;},
    reset(){kind.value='camera';facing.value='environment';devices.value='';file.value='';busy=false;ready=false;layout();for(const control of [kind,devices,facing,file])control.disabled=false;activate.disabled=true;},
    bind(handlers){
      bindings();
      const change=()=>{if(busy)return;layout();handlers.prepare?.();};
      const start=()=>{if(!busy)handlers.activate?.();};
      for(const control of [kind,devices,facing,file])control.addEventListener('change',change);
      activate.addEventListener('click',start);
      bindings=()=>{for(const control of [kind,devices,facing,file])control.removeEventListener('change',change);activate.removeEventListener('click',start);};
      return bindings;
    },
    dispose(){bindings();catalog.dispose();root.remove();}
  };
}
