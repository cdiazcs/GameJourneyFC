// dummyRun de MindAR 1.2.5 es síncrono. Sus cachés usan tf.keep; el scope libera
// los temporales que Detector crea sin retener. No se toca el backend global.
export function warmupTracker(tf,controller,video){
  if(tf)return tf.tidy(()=>controller.dummyRun(video));
  return controller.dummyRun(video); // Contrato de los dobles de pruebas existentes.
}
