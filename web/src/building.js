import * as THREE from 'three';
import {academicMaterial} from './academic.js';
import {bounds} from './collision.js';
export function makeBuilding(data,scene){const materials={};const palette={brick:0xffffff,concrete:0xe1dfd6,floor:0x874d3c,stairs:0x96928a,wood:0xa17b4d,metal:0x373d40,glass:0x789ba5,board:0x346c57,red:0x963b3c,grass:0x536e40,light:0xf5f4db};
const tex=new THREE.TextureLoader().load(import.meta.env.BASE_URL+'textures/brick.jpg');tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
for(const [name,color] of Object.entries(palette))materials[name]=academicMaterial(color,name==='brick'?tex:null,name==='glass'?.45:1);
function geometry(m){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(m.positions,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(m.normals,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(m.uvs,2));g.setIndex(m.indices);return g;}
const gs={cube:geometry(data.mesh),cylinder:geometry(data.cylinder)};
for(const [name,mat] of Object.entries(materials))for(const [primitive,g] of Object.entries(gs)){const list=data.objects.filter(o=>o.material===name&&(o.primitive||'cube')===primitive);if(!list.length)continue;const mesh=new THREE.InstancedMesh(g,mat,list.length);list.forEach((o,i)=>mesh.setMatrixAt(i,new THREE.Matrix4().fromArray(o.matrix)));scene.add(mesh);}
const points=data.vegetation.flat(2);const plant=new THREE.BufferGeometry();plant.setAttribute('position',new THREE.Float32BufferAttribute(points,3));const leaves=new THREE.LineSegments(plant,new THREE.LineBasicMaterial({color:0x387443}));leaves.position.set(-16,.5,2);scene.add(leaves);
for(const l of data.labels){const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;const c=canvas.getContext('2d');c.fillStyle='#eee9de';c.fillRect(0,0,512,96);c.fillStyle='#55352e';c.font='bold 25px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(l.text,256,48,490);const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:true}));sp.position.set(...l.position);sp.scale.set(1.9,.36,1);scene.add(sp);}
return {materials,solids:data.objects.filter(o=>o.solid).map(bounds),surfaces:data.objects.filter(o=>o.walk).map(bounds)};}
