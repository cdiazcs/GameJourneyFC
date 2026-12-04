import {createCameraSource} from './camera_source.js';
import {createImageSource} from './image_source.js';
import {createScreenSource} from './screen_source.js';

export function createInputSource(selection={kind:'camera'},context){
  if(selection.kind==='image')return createImageSource(selection,context);
  if(selection.kind==='screen')return createScreenSource(selection,context);
  if(selection.kind!=='camera')throw Error('Esta fuente de entrada todavía no está disponible.');
  return createCameraSource(selection,context);
}
