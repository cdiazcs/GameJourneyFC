
import * as THREE from 'three';
import {updateAcademic} from './academic.js';
import {makeBuilding} from './building.js';
import {makePlayer} from './player.js';
import {movePlayer} from './collision.js';
import './style.css';

async function main(){

    const status=document.querySelector('#status');

    const response=await fetch(
        import.meta.env.BASE_URL+'generated/building.json'
    );

    if(!response.ok)throw Error('Genera building.json con Python');

    const data=await response.json();

    // ==========================================
    // ESCENA
    // ==========================================
    const scene=new THREE.Scene();

    scene.background=new THREE.Color(0xbacdd7);
    scene.fog=new THREE.Fog(0xbacdd7,35,105);

    // ==========================================
    // RENDERIZADOR Y SOMBRAS
    // ==========================================
    const renderer=new THREE.WebGLRenderer({
        antialias:false
    });

    renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));
    renderer.setSize(innerWidth,innerHeight);

    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=THREE.PCFSoftShadowMap;

    document.body.appendChild(renderer.domElement);

    // ==========================================
    // CÁMARA
    // ==========================================
    const camera=new THREE.PerspectiveCamera(
        67,
        innerWidth/innerHeight,
        .06,
        150
    );

    // ==========================================
    // ILUMINACIÓN AMBIENTAL
    // ==========================================
    scene.add(
        new THREE.HemisphereLight(
            0xffffff,
            0x252525,
            0.5
        )
    );

    // ==========================================
    // TAREA 8: LUZ SOLAR
    // ==========================================
    const sun=new THREE.DirectionalLight(
        0xfff3de,
        1.5
    );

    sun.position.set(-20,28,12);
    sun.castShadow=true;

    // Resolución de sombras
    sun.shadow.mapSize.width=2048;
    sun.shadow.mapSize.height=2048;

    // Cámara de sombras
    sun.shadow.camera.near=0.5;
    sun.shadow.camera.far=100;

    sun.shadow.camera.left=-30;
    sun.shadow.camera.right=30;
    sun.shadow.camera.top=30;
    sun.shadow.camera.bottom=-30;

    // Corrección de artefactos
    sun.shadow.bias=-0.0005;
    sun.shadow.normalBias=0.05;

    scene.add(sun);

    // ==========================================
    // CONSTRUCCIÓN DEL EDIFICIO
    // ==========================================
    const world=makeBuilding(data,scene);

    // Activar sombras en los objetos
    scene.traverse((object)=>{
        if(object.isMesh){
            object.castShadow=true;
            object.receiveShadow=true;
        }
    });

    // ==========================================
    // JUGADOR
    // ==========================================
    const avatar=makePlayer();

    scene.add(avatar.group);

    // Sombras del jugador
    avatar.group.traverse((object)=>{
        if(object.isMesh){
            object.castShadow=true;
            object.receiveShadow=true;
        }
    });

    const p={
        x:0,
        y:0,
        z:0,
        vy:0
    };

    let yaw=-Math.PI/2;
    let pitch=.22;
    let drag=false;
    let mode=0;
    let components=[1,1,1];

    let cameraMode=3;

    const keys=new Set();

    // ==========================================
    // REINICIAR JUGADOR
    // ==========================================
    function reset(){

        [p.x,p.y,p.z]=data.spawn;

        p.vy=0;

        yaw=-Math.PI/2;
        pitch=.22;

        avatar.group.rotation.y=-Math.PI/2;
    }

    reset();

    // ==========================================
    // CONTROLES DEL TECLADO
    // ==========================================
    addEventListener('keydown',e=>{

        keys.add(e.code);

        if([
            'ArrowUp',
            'ArrowDown',
            'ArrowLeft',
            'ArrowRight',
            'Space'
        ].includes(e.code)){
            e.preventDefault();
        }

        if(e.repeat)return;

        // Reiniciar posición
        if(e.code==='KeyR'){
            reset();
        }

        // Alternar cámaras con V
        if(e.code==='KeyV'){
            cameraMode=cameraMode===3?1:3;
        }

        // Alternar componentes
        if([
            'Digit1',
            'Digit2',
            'Digit3'
        ].includes(e.code)){

            const i=Number(e.code.slice(-1))-1;

            components[i]=1-components[i];
        }

        // Modos de visualización
        if(e.code==='KeyT'){

            mode=(mode+1)%4;

            document.querySelector('#mode').textContent=[
                'Phong',
                'Mallas',
                'Normales',
                'Profundidad (no lineal)'
            ][mode];
        }
    });

    addEventListener('keyup',e=>{
        keys.delete(e.code);
    });

    addEventListener('blur',()=>{
        keys.clear();
        drag=false;
    });

    // ==========================================
    // CONTROL DE CÁMARA CON RATÓN
    // ==========================================
    renderer.domElement.addEventListener('pointerdown',e=>{

        drag=true;

        renderer.domElement.setPointerCapture(e.pointerId);
    });

    renderer.domElement.addEventListener('pointerup',()=>{
        drag=false;
    });

    renderer.domElement.addEventListener('pointercancel',()=>{
        drag=false;
    });

    renderer.domElement.addEventListener('pointermove',e=>{

        if(drag){

            yaw-=e.movementX*.004;

            pitch=THREE.MathUtils.clamp(
                pitch+e.movementY*.003,
                -.15,
                .8
            );
        }
    });

    // ==========================================
    // REDIMENSIONAR VENTANA
    // ==========================================
    addEventListener('resize',()=>{

        camera.aspect=innerWidth/innerHeight;

        camera.updateProjectionMatrix();

        renderer.setSize(innerWidth,innerHeight);
    });

    // ==========================================
    // VARIABLES DE MOVIMIENTO Y COLISIONES
    // ==========================================
    const clock=new THREE.Clock();

    let elapsed=0;

    const target=new THREE.Vector3();
    const desired=new THREE.Vector3();
    const ray=new THREE.Ray();

    const boxes=world.solids.map(b=>new THREE.Box3(
        new THREE.Vector3(b.minX,b.minY,b.minZ),
        new THREE.Vector3(b.maxX,b.maxY,b.maxZ)
    ));

    const hit=new THREE.Vector3();

    status?.remove();

    // ==========================================
    // BUCLE PRINCIPAL
    // ==========================================
    function tick(){

        const dt=Math.min(clock.getDelta(),.04);

        elapsed+=dt;

        // Movimiento hacia adelante y atrás
        let f=
            Number(keys.has('KeyW')||keys.has('ArrowUp'))-
            Number(keys.has('KeyS')||keys.has('ArrowDown'));

        // Movimiento lateral
        let s=
            Number(keys.has('KeyD')||keys.has('ArrowRight'))-
            Number(keys.has('KeyA')||keys.has('ArrowLeft'));

        const norm=Math.hypot(f,s)||1;

        // Estado de movimiento
        let state='idle';

        if(f!==0||s!==0){
            state=keys.has('ShiftLeft')?'run':'walk';
        }

        // Velocidad
        const speed=state==='run'?4.3:2.5;

        const dx=(
            -Math.sin(yaw)*f+
            Math.cos(yaw)*s
        )*speed*dt/norm;

        const dz=(
            -Math.cos(yaw)*f-
            Math.sin(yaw)*s
        )*speed*dt/norm;

        const ox=p.x;
        const oz=p.z;

        // ==========================================
        // TAREAS 5 Y 6: COLISIONES, ESCALERAS Y SALTO
        // ==========================================
        const isJumping=keys.has('Space');

        movePlayer(
            p,
            dx,
            dz,
            dt,
            world.solids,
            world.surfaces,
            isJumping
        );

        if(p.y< -3){
            reset();
        }

        const moving=Math.hypot(
            p.x-ox,
            p.z-oz
        )>.001;

        avatar.group.position.set(
            p.x,
            p.y,
            p.z
        );

        // Rotación del personaje
        if(moving){
            avatar.group.rotation.y=Math.atan2(-dx,-dz);
        }

        // Animación
        avatar.animate(
            elapsed,
            moving?state:'idle'
        );

        // ==========================================
        // SISTEMA DE CÁMARAS
        // ==========================================
        if(cameraMode===1){

            // Primera persona
            avatar.group.visible=false;

            const eyeHeight=1.55;

            camera.position.set(
                p.x,
                p.y+eyeHeight,
                p.z
            );

            camera.rotation.order='YXZ';

            camera.rotation.y=yaw;
            camera.rotation.x=-pitch;

        }else{

            // Tercera persona
            avatar.group.visible=true;

            target.set(
                p.x,
                p.y+1.25,
                p.z
            );

            desired.set(
                p.x+Math.sin(yaw)*3.2,
                p.y+1.25+Math.sin(pitch)*3.2,
                p.z+Math.cos(yaw)*3.2
            );

            const dir=desired.clone().sub(target);

            let distance=dir.length();

            ray.set(
                target,
                dir.normalize()
            );

            // Colisión de cámara
            for(const b of boxes){

                if(b.containsPoint(target))continue;

                const h=ray.intersectBox(b,hit);

                if(h){

                    distance=Math.min(
                        distance,
                        Math.max(
                            .3,
                            h.distanceTo(target)-.15
                        )
                    );
                }
            }

            camera.position.copy(target).addScaledVector(
                dir,
                distance
            );

            camera.lookAt(target);
        }

        // ==========================================
        // ACTUALIZACIÓN DE MATERIALES E ILUMINACIÓN
        // ==========================================

        // CAMBIO IMPORTANTE:
        // Ahora enviamos sun al shader para sincronizar
        // el color y la intensidad de la luz solar.
        updateAcademic(
            world.materials,
            camera,
            mode,
            components,
            sun
        );

        // Renderizado
        renderer.render(scene,camera);

        // ==========================================
        // INFORMACIÓN DEL ESCENARIO
        // ==========================================
        document.querySelector('#floor').textContent=
            p.x< -11
            ?'Exterior'
            :`Piso ${Math.min(
                4,
                Math.floor((p.y+.15)/data.floorHeight)+1
            )} · Recorrido libre`;

        document.querySelector('#stats').textContent=
            `${Math.round(1/Math.max(dt,.001))} FPS aprox. · ${
                renderer.info.render.triangles.toLocaleString()
            } triángulos · prototipo`;

        requestAnimationFrame(tick);
    }

    tick();
}

// ==========================================
// MANEJO DE ERRORES
// ==========================================
main().catch(e=>{

    console.error(e);

    const status=document.querySelector('#status')||
        document.body.appendChild(
            Object.assign(
                document.createElement('div'),
                {id:'status'}
            )
        );

    status.textContent='Error: '+e.message;
});
