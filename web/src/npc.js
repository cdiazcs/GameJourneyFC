import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { movePlayer, supportAt, blocked } from './collision.js';

const NPC_MODELS = [
    'man-in-flannel-shirt.glb',
    'man-in-polo-shirt.glb',
    'man-with-backpack.glb',
    'older-man-in-cardigan.glb',
    'woman-in-dungarees.glb',
    'woman-in-oversized-sweater.glb',
    'woman-in-summer-dress.glb',
    'woman-in-tracksuit.glb'
];

const loader = new GLTFLoader();

const NPC_RADIUS = 0.24;
const MIN_SPAWN_DISTANCE = 1.5;

function randomBetween(min, max) {
    return min + Math.random() * (max - min);
}

function chooseDirection(npc) {
    npc.angle = randomBetween(-Math.PI, Math.PI);
    npc.directionTime = randomBetween(2, 5);
}

function findAnimation(animations, names) {
    return animations.find(animation => {
        const name = animation.name.toLowerCase();
        return names.some(keyword => name.includes(keyword));
    });
}

// Busca una posición válida sobre una superficie.
function findSpawnPosition(surfaces, solids, existingPositions) {
    const candidates = surfaces.filter(surface => {
        const width = surface.maxX - surface.minX;
        const depth = surface.maxZ - surface.minZ;

        return width > 1.2 && depth > 1.2;
    });

    if (candidates.length === 0) {
        return null;
    }

    // Intentar varias posiciones aleatorias.
    for (let attempt = 0; attempt < 150; attempt++) {
        const surface =
            candidates[Math.floor(Math.random() * candidates.length)];

        const x = randomBetween(
            surface.minX + 0.6,
            surface.maxX - 0.6
        );

        const z = randomBetween(
            surface.minZ + 0.6,
            surface.maxZ - 0.6
        );

        const y = surface.maxY;

        const floor = supportAt(surfaces, x, z, y);

        if (floor === -Infinity) continue;

        if (blocked(solids, x, z, floor, NPC_RADIUS)) continue;

        // Evitar que varios NPC aparezcan en el mismo lugar.
        const tooClose = existingPositions.some(position => {
            const distance = Math.hypot(
                position.x - x,
                position.z - z
            );

            return distance < MIN_SPAWN_DISTANCE;
        });

        if (tooClose) continue;

        return { x, y: floor, z };
    }

    return null;
}

export function createNPCSystem(scene, world, count = 7) {
    const npcs = [];
    const existingPositions = [];

    const total = Math.min(count, NPC_MODELS.length);

    for (let i = 0; i < total; i++) {
        const spawn = findSpawnPosition(
            world.surfaces,
            world.solids,
            existingPositions
        );

        if (!spawn) {
            console.warn(
                'No se encontró una posición válida para el NPC:',
                NPC_MODELS[i]
            );
            continue;
        }

        existingPositions.push(spawn);

        const group = new THREE.Group();

        group.position.set(spawn.x, spawn.y, spawn.z);
        scene.add(group);

        const npc = {
            group,

            position: {
                x: spawn.x,
                y: spawn.y,
                z: spawn.z,
                vy: 0
            },

            angle: randomBetween(-Math.PI, Math.PI),
            directionTime: randomBetween(2, 5),
            speed: randomBetween(0.65, 1.0),

            mixer: null,
            walkAction: null,
            idleAction: null,
            currentAction: null
        };

        npcs.push(npc);

        const modelFile = NPC_MODELS[i];

        loader.load(
            import.meta.env.BASE_URL + 'models/' + modelFile,

            (gltf) => {
                const model = gltf.scene;

                model.traverse(object => {
                    if (object.isMesh) {
                        object.castShadow = true;
                        object.receiveShadow = true;
                    }
                });

                group.add(model);

                if (gltf.animations.length > 0) {
                    npc.mixer = new THREE.AnimationMixer(model);

                    const walk = findAnimation(
                        gltf.animations,
                        ['walk', 'walking']
                    );

                    const idle = findAnimation(
                        gltf.animations,
                        ['idle', 'standing', 'breathing']
                    );

                    if (walk) {
                        npc.walkAction = npc.mixer.clipAction(walk);
                    }

                    if (idle) {
                        npc.idleAction = npc.mixer.clipAction(idle);
                        npc.currentAction = npc.idleAction;
                        npc.currentAction.play();
                    } else if (npc.walkAction) {
                        npc.currentAction = npc.walkAction;
                        npc.currentAction.play();
                    }
                }

                console.log('NPC cargado:', modelFile);
            },

            undefined,

            error => {
                console.error(
                    'Error cargando NPC:',
                    modelFile,
                    error
                );
            }
        );
    }

    function update(dt) {
        for (const npc of npcs) {
            npc.directionTime -= dt;

            if (npc.directionTime <= 0) {
                chooseDirection(npc);
            }

            const oldX = npc.position.x;
            const oldZ = npc.position.z;

            const dx = Math.sin(npc.angle) * npc.speed * dt;
            const dz = Math.cos(npc.angle) * npc.speed * dt;

            // Comprobar que el siguiente punto tenga suelo.
            const nextX = npc.position.x + dx;
            const nextZ = npc.position.z + dz;

            const nextFloor = supportAt(
                world.surfaces,
                nextX,
                nextZ,
                npc.position.y
            );

            // AJUSTE APLICADO AQUÍ: Usar la altura del siguiente escalón para la colisión
            const nextBlocked = blocked(
                world.solids,
                nextX,
                nextZ,
                nextFloor === -Infinity ? npc.position.y : nextFloor,
                NPC_RADIUS
            );

            // Si no hay suelo o hay una pared, cambiar dirección.
            if (nextFloor === -Infinity || nextBlocked) {
                chooseDirection(npc);
            } else {
                movePlayer(
                    npc.position,
                    dx,
                    dz,
                    dt,
                    world.solids,
                    world.surfaces,
                    false
                );
            }

            const actualDx = npc.position.x - oldX;
            const actualDz = npc.position.z - oldZ;

            const moving =
                Math.hypot(actualDx, actualDz) > 0.001;

            npc.group.position.set(
                npc.position.x,
                npc.position.y,
                npc.position.z
            );

            // Girar hacia la dirección real de movimiento.
            if (moving) {
                npc.group.rotation.y = Math.atan2(
                    actualDx,
                    actualDz
                );
            }

            // Actualizar animaciones.
            if (npc.mixer) {
                npc.mixer.update(dt);
            }

            const nextAction = moving
                ? npc.walkAction
                : npc.idleAction;

            if (nextAction && nextAction !== npc.currentAction) {
                if (npc.currentAction) {
                    npc.currentAction.fadeOut(0.2);
                }

                nextAction.reset();
                nextAction.fadeIn(0.2);
                nextAction.play();

                npc.currentAction = nextAction;
            }
        }
    }

    return {
        update,
        npcs
    };
}