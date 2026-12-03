
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function makePlayer() {
    // Grupo principal: posición y orientación controladas por main.js
    const group = new THREE.Group();

    // Grupo interno: permite corregir la orientación original del GLB
    const modelPivot = new THREE.Group();
    group.add(modelPivot);

    let mixer = null;
    const actions = {};
    let currentAction = null;

    const loader = new GLTFLoader();

    // Ajuste de orientación del modelo.
    // Si el personaje sigue mirando hacia atrás, prueba Math.PI.
    const MODEL_ROTATION_Y = 0;

    loader.load(
        import.meta.env.BASE_URL + 'models/man-in-hoodie.glb',

        (gltf) => {
            const model = gltf.scene;

            // Corregir orientación original del modelo
            model.rotation.y = MODEL_ROTATION_Y;

            // Activar sombras
            model.traverse((object) => {
                if (object.isMesh) {
                    object.castShadow = true;
                    object.receiveShadow = true;
                }
            });

            modelPivot.add(model);

            // Configurar animaciones
            mixer = new THREE.AnimationMixer(model);

            console.log(
                'Animaciones encontradas en el GLB:',
                gltf.animations.map(animation => animation.name)
            );

            gltf.animations.forEach((clip) => {
                actions[clip.name.toLowerCase()] =
                    mixer.clipAction(clip);
            });

            // Buscar animación idle
            const idleAction =
                actions['idle'] ||
                actions['idle_2'] ||
                actions['breathing'] ||
                actions['standing'] ||
                null;

            if (idleAction) {
                currentAction = idleAction;
                currentAction.play();
            } else if (gltf.animations.length > 0) {
                currentAction = mixer.clipAction(gltf.animations[0]);
                currentAction.play();
            }

        },

        undefined,

        (error) => {
            console.error('Error cargando el modelo GLB:', error);
        }
    );

    return {
        group,

        animate(t, state, dt) {
            // Actualizar animaciones con el tiempo real
            if (mixer) {
                mixer.update(dt || 0.016);
            }

            if (!mixer) return;

            // Identificar animaciones disponibles
            const runAction =
                actions['run'] ||
                actions['running'] ||
                actions['run_forward'];

            const walkAction =
                actions['walk'] ||
                actions['walking'] ||
                actions['walk_forward'];

            const idleAction =
                actions['idle'] ||
                actions['idle_2'] ||
                actions['breathing'] ||
                actions['standing'];

            let nextAction = null;

            if (state === 'run' && runAction) {
                nextAction = runAction;
            } else if (state === 'walk' && walkAction) {
                nextAction = walkAction;
            } else if (idleAction) {
                nextAction = idleAction;
            }

            // Transición suave entre animaciones
            if (nextAction && nextAction !== currentAction) {
                if (currentAction) {
                    currentAction.fadeOut(0.2);
                }

                nextAction.reset();
                nextAction.fadeIn(0.2);
                nextAction.play();

                currentAction = nextAction;
            }
        }
    };
}
