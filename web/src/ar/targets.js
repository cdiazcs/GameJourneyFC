// Este orden es parte del contrato del archivo .mind y de los anclajes.
export const targets=Object.freeze([
  Object.freeze({index:0,file:'fachada.jpg',name:'Fachada',model:'building',width:.9,rotationX:Math.PI/2}),
  Object.freeze({index:1,file:'salon_r.jpg',name:'Salón R',model:'avatar',width:.75,rotationX:0})
]);

// Valores por defecto del Controller de MindAR 1.2.5, explícitos y sin otro filtro.
export const trackingOptions=Object.freeze({
  maxTrack:1,filterMinCF:.001,filterBeta:1000,warmupTolerance:5,missTolerance:5
});
