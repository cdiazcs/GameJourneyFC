import * as THREE from 'three';
// Avatar procedural original: articulaciones jerárquicas y ciclo de marcha.
export function makePlayer(){const group=new THREE.Group(); const cloth=new THREE.MeshStandardMaterial({color:0x273f64}),skin=new THREE.MeshStandardMaterial({color:0xc99069}),pants=new THREE.MeshStandardMaterial({color:0x263139}),bag=new THREE.MeshStandardMaterial({color:0xa14439});
function part(parent,mat,size,pos){const m=new THREE.Mesh(new THREE.BoxGeometry(...size),mat);m.position.set(...pos);parent.add(m);return m;}
part(group,cloth,[.46,.56,.28],[0,1.03,0]);part(group,skin,[.27,.29,.27],[0,1.49,0]);part(group,pants,[.29,.09,.29],[0,1.65,0]);part(group,bag,[.39,.46,.17],[0,1.05,.22]);
const legs=[],arms=[];for(const side of [-1,1]){const leg=new THREE.Group();leg.position.set(side*.12,.73,0);group.add(leg);part(leg,pants,[.18,.62,.21],[0,-.31,0]);part(leg,pants,[.20,.12,.31],[0,-.66,-.05]);legs.push(leg);const arm=new THREE.Group();arm.position.set(side*.31,1.22,0);group.add(arm);part(arm,cloth,[.15,.37,.17],[0,-.18,0]);part(arm,skin,[.13,.20,.15],[0,-.44,0]);arms.push(arm);}
return {group,animate(t,moving){const a=moving?Math.sin(t*11)*.55:0;legs[0].rotation.x=a;legs[1].rotation.x=-a;arms[0].rotation.x=-a;arms[1].rotation.x=a;}};}
