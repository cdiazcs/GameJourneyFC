// MindAR 1.2.5 InputLoader usa texData/gpgpu directamente; CPU no es compatible.
// Se usa el mismo namespace tf que exporta MindAR, sin cargar otro TensorFlow.
export async function ensureTrackingBackend(tf,signal){
  signal?.throwIfAborted();
  try{
    if(!tf||typeof tf.ready!=='function')throw Error('MindAR no expuso su instancia de TensorFlow.');
    await tf.ready();signal?.throwIfAborted();
    if(tf.getBackend()!=='webgl'){
      if(!await tf.setBackend('webgl'))throw Error('TensorFlow no pudo activar el backend webgl.');
      await tf.ready();signal?.throwIfAborted();
    }
    const backend=tf.backend();
    if(tf.getBackend()!=='webgl'||typeof backend?.texData?.get!=='function'||
      typeof backend.makeTensorInfo!=='function'||typeof backend.getTexture!=='function'||
      typeof backend.compileAndRun!=='function'||typeof backend.gpgpu?.uploadPixelDataToTexture!=='function'){
      throw Error('El backend activo no cumple el contrato WebGL de MindAR 1.2.5.');
    }
    return backend;
  }catch(cause){
    signal?.throwIfAborted();
    const error=new Error('El reconocimiento necesita WebGL. Habilita la aceleración gráfica del navegador y vuelve a intentarlo.',{cause});
    error.name='ARWebGLError';throw error;
  }
}
