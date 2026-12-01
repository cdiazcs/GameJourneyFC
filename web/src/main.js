import * as THREE from 'three';
import {updateAcademic} from './academic.js';
import {makeBuilding} from './building.js';
import {makePlayer} from './player.js';
import {movePlayer} from './collision.js';
import './style.css';

async function main(){
    const status=document.querySelector('#status');
    const response=await fetch(import.meta.env.BASE_URL+'generated/building.json');
    if(!response.ok)throw Error('Genera building.json con Python');
    const data=await response.json();

    const scene=new THREE.Scene();
    scene.background=new THREE.Color(0xbacdd7);
    scene.fog=new THREE.Fog(0xbacdd7,35,105);
    
    const renderer=new THREE.WebGLRenderer({antialias:false});
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));
    renderer.setSize(innerWidth,innerHeight);
    document.body.appendChild(renderer.domElement);

    // Proyección en perspectiva
    const camera=new THREE.PerspectiveCamera(67,innerWidth/innerHeight,.06,150);
    scene.add(new THREE.HemisphereLight(0xffffff,0x65534a,2));
    const sun=new THREE.DirectionalLight(0xfff3de,2);
    sun.position.set(-20,28,12);
    scene.add(sun);

    const world=makeBuilding(data,scene);
    const avatar=makePlayer();
    scene.add(avatar.group);
    
    const p={x:0,y:0,z:0,vy:0};
    let yaw=-Math.PI/2, pitch=.22, drag=false, mode=0, components=[1,1,1];
    let cameraMode = 3; // 3 = Tercera persona, 1 = Primera persona
    const keys=new Set();

    function reset(){
        [p.x,p.y,p.z]=data.spawn;
        p.vy=0;
        yaw=-Math.PI/2;
        pitch=.22;
        avatar.group.rotation.y=-Math.PI/2;
    }
    reset();

    addEventListener('keydown',e=>{
        keys.add(e.code);
        if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();
        if(e.repeat)return;
        
        if(e.code==='KeyR')reset();
        
        // Tarea 3 y 4: Alternar cámara con la tecla V
        if(e.code==='KeyV') {
            cameraMode = cameraMode === 3 ? 1 : 3;
        }

        if(['Digit1','Digit2','Digit3'].includes(e.code)){
            const i=Number(e.code.slice(-1))-1;
            components[i]=1-components[i];
        }
        if(e.code==='KeyT'){
            mode=(mode+1)%4;
            document.querySelector('#mode').textContent=['Phong','Mallas','Normales','Profundidad (no lineal)'][mode];
        }
    });

    addEventListener('keyup',e=>keys.delete(e.code));
    addEventListener('blur',()=>{keys.clear();drag=false;});

    renderer.domElement.addEventListener('pointerdown',e=>{
        drag=true;
        renderer.domElement.setPointerCapture(e.pointerId);
    });
    renderer.domElement.addEventListener('pointerup',()=>drag=false);
    renderer.domElement.addEventListener('pointercancel',()=>drag=false);
    renderer.domElement.addEventListener('pointermove',e=>{
        if(drag){
            yaw-=e.movementX*.004;
            pitch=THREE.MathUtils.clamp(pitch+e.movementY*.003,-.15,.8);
        }
    });

    addEventListener('resize',()=>{
        camera.aspect=innerWidth/innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(innerWidth,innerHeight);
    });

    const clock=new THREE.Clock();
    let elapsed=0;
    const target=new THREE.Vector3(),desired=new THREE.Vector3(),ray=new THREE.Ray();
    const boxes=world.solids.map(b=>new THREE.Box3(new THREE.Vector3(b.minX,b.minY,b.minZ),new THREE.Vector3(b.maxX,b.maxY,b.maxZ)));
    const hit=new THREE.Vector3();
    status.remove();

    function tick(){
        const dt=Math.min(clock.getDelta(),.04);
        elapsed+=dt;
        
        let f=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
        let s=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
        const norm=Math.hypot(f,s)||1;
        
        // Determinamos el estado de movimiento para la animación
        let state = 'idle';
        if (f !== 0 || s !== 0) {
            state = keys.has('ShiftLeft') ? 'run' : 'walk';
        }
        
        const speed = state === 'run' ? 4.3 : 2.5;
        const dx=(-Math.sin(yaw)*f+Math.cos(yaw)*s)*speed*dt/norm;
        const dz=(-Math.cos(yaw)*f-Math.sin(yaw)*s)*speed*dt/norm;
        const ox=p.x,oz=p.z;
        
        // AQUI ESTA LA MAGIA DEL SALTO (Tarea 6)
        const isJumping = keys.has('Space');
        movePlayer(p, dx, dz, dt, world.solids, world.surfaces, isJumping);
        
        if(p.y< -3)reset();
        
        const moving=Math.hypot(p.x-ox,p.z-oz)>.001;
        avatar.group.position.set(p.x,p.y,p.z);
        
        // Rotar al personaje en la dirección del movimiento
        if(moving) {
            avatar.group.rotation.y=Math.atan2(-dx,-dz);
        }
        
        // Llamar a la máquina de estados del jugador
        avatar.animate(elapsed, moving ? state : 'idle');

        // --- LÓGICA DE CÁMARAS ---
        if (cameraMode === 1) {
            // Tarea 4: Cámara en primera persona (Perspectiva)
            avatar.group.visible = false; // Ocultar cuerpo
            const eyeHeight = 1.55; // Altura de los ojos
            camera.position.set(p.x, p.y + eyeHeight, p.z);
            
            // En Three.js, la rotación 'YXZ' es ideal para cámaras FPS
            camera.rotation.order = 'YXZ'; 
            camera.rotation.y = yaw;
            camera.rotation.x = -pitch; 
        } else {
            // Tarea 3: Cámara en tercera persona (Matriz de Vista)
            avatar.group.visible = true; // Mostrar cuerpo
            target.set(p.x,p.y+1.25,p.z);
            desired.set(p.x+Math.sin(yaw)*3.2, p.y+1.25+Math.sin(pitch)*3.2, p.z+Math.cos(yaw)*3.2);
            
            const dir=desired.clone().sub(target);
            let distance=dir.length();
            ray.set(target,dir.normalize());
            
            // Colisión de la cámara para que no atraviese paredes
            for(const b of boxes){
                if(b.containsPoint(target))continue;
                const h=ray.intersectBox(b,hit);
                if(h)distance=Math.min(distance,Math.max(.3,h.distanceTo(target)-.15));
            }
            camera.position.copy(target).addScaledVector(dir,distance);
            camera.lookAt(target);
        }
        // -------------------------

        updateAcademic(world.materials,camera,mode,components);
        renderer.render(scene,camera);
        
        document.querySelector('#floor').textContent=p.x< -11?'Exterior':`Piso ${Math.min(4,Math.floor((p.y+.15)/data.floorHeight)+1)} · Recorrido libre`;
        document.querySelector('#stats').textContent=`${Math.round(1/Math.max(dt,.001))} FPS aprox. · ${renderer.info.render.triangles.toLocaleString()} triángulos · prototipo`;
        
        requestAnimationFrame(tick);
    }
    tick();
}

main().catch(e=>{
    console.error(e);
    const status=document.querySelector('#status')||document.body.appendChild(Object.assign(document.createElement('div'),{id:'status'}));
    status.textContent='Error: '+e.message;
});