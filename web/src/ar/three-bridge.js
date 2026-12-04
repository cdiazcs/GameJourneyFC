// MindAR 1.2.5 y los módulos de Vite deben compartir los mismos constructores.
// r160 conserva sRGBEncoding para compatibilidad; la aplicación usa SRGBColorSpace.
export {Matrix4,Vector3,Quaternion,Scene,WebGLRenderer,PerspectiveCamera,Group,sRGBEncoding,SRGBColorSpace} from 'three';
export {CSS3DRenderer} from 'three/addons/renderers/CSS3DRenderer.js';
