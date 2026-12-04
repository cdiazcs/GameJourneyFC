import {cameraError} from './camera.js';

export function describeARState({phase,name,error}){
  const messages={
    inactive:'Cámara desactivada',
    'source-ready':'Fuente detenida · Elige la entrada y pulsa Usar fuente.',
    'loading-runtime':'Cargando reconocimiento de imágenes…',
    'loading-targets':'Cargando fotografías registradas…',
    'loading-scene':'Cargando maqueta y avatar…',
    'creating-renderer':'Preparando imagen de realidad aumentada…',
    'initializing-mindar':'Iniciando reconocimiento…',
    'importing-targets':'Preparando fotografías registradas…',
    'warming-up':'Preparando reconocimiento con la cámara…',
    'requesting-camera':'Solicitando permiso de cámara…',
    searching:'Buscando fotografía · Muestra la fachada o el salón R.',
    stopped:'Sesión detenida · Cámara desactivada'
  };
  if(phase==='recognized'&&name!=='Fachada'&&name!=='Salón R')return {phase:'searching',text:messages.searching};
  if(phase==='recognized')return {phase:name==='Fachada'?'facade-recognized':'room-recognized',
    text:name==='Fachada'?'Fachada reconocida · Maqueta del pabellón':'Salón R reconocido · Avatar'};
  if(phase==='lost')return {phase:'tracking-lost',text:`Seguimiento perdido: ${name}. Vuelve a mostrar la fotografía completa.`};
  if(phase==='error'){
    const camera=['NotAllowedError','NotFoundError','NotReadableError','OverconstrainedError','SecurityError'].includes(error?.name);
    const category=error?.name==='ARWebGLError'?'WebGL':error?.name==='ARDependencyError'?'de carga':null;
    return {phase:camera?'camera-error':'error',text:(camera?'Error de cámara: ':category?'Error '+category+': ':'Error: ')+cameraError(error)};
  }
  return {phase,text:messages[phase]||'Cargando recursos…'};
}
