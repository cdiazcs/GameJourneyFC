import * as THREE from 'three';
import { updateAcademic } from './academic.js';
import { makeBuilding } from './building.js';
import { createNPCSystem } from './npc.js';
import { makePlayer } from './player.js';
import { movePlayer } from './collision.js';
import './style.css';
import { createGameARIntegration } from './ar/game_ar_browser.js';

async function main() {
    const status = document.querySelector('#status');

    const response = await fetch(
        import.meta.env.BASE_URL + 'generated/building.json'
    );

    if (!response.ok) {
        throw Error('Genera building.json con Python');
    }

    const data = await response.json();

    // ==========================================
    // ESCENA
    // ==========================================

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xbacdd7);
    scene.fog = new THREE.Fog(0xbacdd7, 35, 105);

    // ==========================================
    // RENDERIZADOR Y SOMBRAS
    // ==========================================

    const renderer = new THREE.WebGLRenderer({
        antialias: false
    });

    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
    renderer.setSize(innerWidth, innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    document.body.appendChild(renderer.domElement);

    // ==========================================
    // CÁMARA PRINCIPAL
    // ==========================================

    const camera = new THREE.PerspectiveCamera(
        67,
        innerWidth / innerHeight,
        0.06,
        150
    );

    // ==========================================
    // MINIMAPA
    // ==========================================

    const minimapCanvas = document.getElementById('minimap');

    const minimapRenderer = new THREE.WebGLRenderer({
        canvas: minimapCanvas,
        alpha: true,
        antialias: true
    });

    minimapRenderer.setSize(200, 200);
    minimapRenderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));

    const minimapCamera = new THREE.OrthographicCamera(
        -15, 15, 15, -15, 0.1, 50
    );

    // ==========================================
    // ILUMINACIÓN AMBIENTAL
    // ==========================================

    scene.add(
        new THREE.HemisphereLight(0xffffff, 0x252525, 0.5)
    );

    // ==========================================
    // LUZ SOLAR Y SOMBRAS
    // ==========================================

    const sun = new THREE.DirectionalLight(0xfff3de, 1.5);

    sun.position.set(-20, 28, 12);
    sun.castShadow = true;

    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;

    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 100;
    sun.shadow.camera.left = -30;
    sun.shadow.camera.right = 30;
    sun.shadow.camera.top = 30;
    sun.shadow.camera.bottom = -30;

    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.05;

    scene.add(sun);

    // ==========================================
    // CONSTRUCCIÓN DEL EDIFICIO
    // ==========================================

    const world = makeBuilding(data, scene);
    
    // ==========================================
    // SISTEMA DE NPCs
    // ==========================================
    const npcSystem = createNPCSystem(scene, world, 7);

    scene.traverse((object) => {
        if (object.isMesh) {
            object.castShadow = true;
            object.receiveShadow = true;
        }
    });

    // ==========================================
    // JUGADOR GLB
    // ==========================================

    const avatar = makePlayer();
    scene.add(avatar.group);

    // ==========================================
    // VARIABLES DEL JUGADOR
    // ==========================================

    const p = {
        x: 0,
        y: 0,
        z: 0,
        vy: 0
    };

    let yaw = -Math.PI / 2;
    let pitch = 0.22;

    let drag = false;
    let mode = 0;
    let components = [1, 1, 1];
    let cameraMode = 3;

    const keys = new Set();
    let arSuspended = false;
    let frameRequest = 0;
    let gameAR = null;

    function reset() {
        [p.x, p.y, p.z] = data.spawn;

        p.vy = 0;

        yaw = -Math.PI / 2;
        pitch = 0.22;

        avatar.group.rotation.y = yaw;
    }

    reset();

    // ==========================================
    // CONTROLES DEL TECLADO
    // ==========================================

    addEventListener('keydown', (e) => {
        if (arSuspended && e.code !== 'KeyV') return;
        keys.add(e.code);

        if (
            ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']
                .includes(e.code)
        ) {
            e.preventDefault();
        }

        if (e.repeat) return;

        if (e.code === 'KeyR') reset();

        if (e.code === 'KeyV') {
            cameraMode = cameraMode === 3 ? 1 : 3;
            gameAR?.setCameraMode(cameraMode);
        }

        if (['Digit1', 'Digit2', 'Digit3'].includes(e.code)) {
            const i = Number(e.code.slice(-1)) - 1;
            components[i] = 1 - components[i];
        }

        if (e.code === 'KeyT') {
            mode = (mode + 1) % 4;

            document.querySelector('#mode').textContent = [
                'Phong',
                'Mallas',
                'Normales',
                'Profundidad (no lineal)'
            ][mode];
        }
    });

    addEventListener('keyup', (e) => {
        keys.delete(e.code);
    });

    addEventListener('blur', () => {
        keys.clear();
        drag = false;
    });

    // ==========================================
    // CONTROL DE CÁMARA CON RATÓN
    // ==========================================

    renderer.domElement.addEventListener('pointerdown', (e) => {
        if (arSuspended) return;
        drag = true;
        renderer.domElement.setPointerCapture(e.pointerId);
    });

    renderer.domElement.addEventListener('pointerup', () => {
        drag = false;
    });

    renderer.domElement.addEventListener('pointercancel', () => {
        drag = false;
    });

    renderer.domElement.addEventListener('pointermove', (e) => {
        if (arSuspended) return;
        if (drag) {
            yaw -= e.movementX * 0.004;

            pitch = THREE.MathUtils.clamp(
                pitch + e.movementY * 0.003,
                -0.15,
                0.8
            );
        }
    });

    // ==========================================
    // REDIMENSIONAR VENTANA
    // ==========================================

    addEventListener('resize', () => {
        camera.aspect = innerWidth / innerHeight;
        camera.updateProjectionMatrix();

        renderer.setSize(innerWidth, innerHeight);
    });

    // ==========================================
    // MOVIMIENTO Y COLISIONES
    // ==========================================

    const clock = new THREE.Clock();

    let elapsed = 0;

    const target = new THREE.Vector3();
    const desired = new THREE.Vector3();

    const ray = new THREE.Ray();

    const boxes = world.solids.map((b) =>
        new THREE.Box3(
            new THREE.Vector3(b.minX, b.minY, b.minZ),
            new THREE.Vector3(b.maxX, b.maxY, b.maxZ)
        )
    );

    const hit = new THREE.Vector3();

    gameAR = createGameARIntegration({
        gameSurface: renderer.domElement,
        onSuspend() {
            arSuspended = true;
            keys.clear();
            drag = false;
            cancelAnimationFrame(frameRequest);
            frameRequest = 0;
            return () => {
                keys.clear();
                drag = false;
                clock.getDelta();
                arSuspended = false;
                if (!frameRequest) frameRequest = requestAnimationFrame(tick);
            };
        }
    });
    gameAR.setCameraMode(cameraMode);

    status?.remove();

    // ==========================================
    // BUCLE PRINCIPAL
    // ==========================================

    function tick() {
        frameRequest = 0;
        if (arSuspended) return;
        const dt = Math.min(clock.getDelta(), 0.04);

        elapsed += dt;

        // Dirección de movimiento
        const f =
            Number(keys.has('KeyW') || keys.has('ArrowUp')) -
            Number(keys.has('KeyS') || keys.has('ArrowDown'));

        const s =
            Number(keys.has('KeyD') || keys.has('ArrowRight')) -
            Number(keys.has('KeyA') || keys.has('ArrowLeft'));

        const norm = Math.hypot(f, s) || 1;

        // Estado de animación
        let state = 'idle';

        if (f !== 0 || s !== 0) {
            state = keys.has('ShiftLeft') ? 'run' : 'walk';
        }

        const speed = state === 'run' ? 4.3 : 2.5;

        // Desplazamiento
        const dx =
            (-Math.sin(yaw) * f + Math.cos(yaw) * s) *
            speed * dt / norm;

        const dz =
            (-Math.cos(yaw) * f - Math.sin(yaw) * s) *
            speed * dt / norm;

        const ox = p.x;
        const oz = p.z;

        // ==========================================
        // COLISIONES, ESCALERAS Y SALTO
        // ==========================================

        const isJumping = keys.has('Space');

        movePlayer(
            p,
            dx,
            dz,
            dt,
            world.solids,
            world.surfaces,
            isJumping
        );

        if (p.y < -3) {
            reset();
        }

        // ==========================================
        // ACTUALIZACIÓN DEL PERSONAJE
        // ==========================================

        const actualDx = p.x - ox;
        const actualDz = p.z - oz;

        const moving = Math.hypot(actualDx, actualDz) > 0.001;

        avatar.group.position.set(p.x, p.y, p.z);

        // Orientar el personaje hacia su desplazamiento real
        if (moving) {
            avatar.group.rotation.y = Math.atan2(
                actualDx,
                actualDz
            );
        }

        avatar.animate(elapsed, moving ? state : 'idle', dt);

        // ==========================================
        // ACTUALIZAR NPCs
        // ==========================================
        if (npcSystem) {
            npcSystem.update(dt);
        }

        // ==========================================
        // SISTEMA DE CÁMARAS
        // ==========================================

        if (cameraMode === 1) {
            avatar.group.visible = false;

            const eyeHeight = 1.55;

            camera.position.set(
                p.x,
                p.y + eyeHeight,
                p.z
            );

            camera.rotation.order = 'YXZ';
            camera.rotation.y = yaw;
            camera.rotation.x = -pitch;

        } else {
            avatar.group.visible = true;

            target.set(
                p.x,
                p.y + 1.25,
                p.z
            );

            desired.set(
                p.x + Math.sin(yaw) * 3.2,
                p.y + 1.25 + Math.sin(pitch) * 3.2,
                p.z + Math.cos(yaw) * 3.2
            );

            const dir = desired.clone().sub(target);

            let distance = dir.length();

            ray.set(target, dir.normalize());

            for (const b of boxes) {
                if (b.containsPoint(target)) continue;

                const h = ray.intersectBox(b, hit);

                if (h) {
                    distance = Math.min(
                        distance,
                        Math.max(0.3, h.distanceTo(target) - 0.15)
                    );
                }
            }

            camera.position.copy(target).addScaledVector(dir, distance);
            camera.lookAt(target);
        }

        // ==========================================
        // MATERIALES E ILUMINACIÓN
        // ==========================================

        updateAcademic(
            world.materials,
            camera,
            mode,
            components,
            sun
        );

        // ==========================================
        // RENDERIZADO PRINCIPAL
        // ==========================================

        renderer.render(scene, camera);

        // ==========================================
        // RENDERIZADO DEL MINIMAPA
        // ==========================================

        minimapCamera.position.set(p.x, 30, p.z);
        minimapCamera.lookAt(p.x, 0, p.z);

        // Ocultar temporalmente al jugador
        const prevVis = avatar.group.visible;
        avatar.group.visible = false;

        minimapRenderer.render(scene, minimapCamera);

        // Restaurar visibilidad
        avatar.group.visible = prevVis;

        // ==========================================
        // INFORMACIÓN DEL ESCENARIO
        // ==========================================

        document.querySelector('#floor').textContent =
            p.x < -11
                ? 'Exterior'
                : `Piso ${Math.min(
                    4,
                    Math.floor((p.y + 0.15) / data.floorHeight) + 1
                )} · Recorrido libre`;

        document.querySelector('#stats').textContent =
            `${Math.round(1 / Math.max(dt, 0.001))} FPS aprox. · ` +
            `${renderer.info.render.triangles.toLocaleString()} triángulos · prototipo`;

        frameRequest = requestAnimationFrame(tick);
    }

    tick();
}

// ==========================================
// MANEJO DE ERRORES
// ==========================================

main().catch((e) => {
    console.error(e);

    const status =
        document.querySelector('#status') ||
        document.body.appendChild(
            Object.assign(document.createElement('div'), {
                id: 'status'
            })
        );

    status.textContent = 'Error: ' + e.message;
});