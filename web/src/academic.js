
import * as THREE from 'three';
import {classroomAmbientGain} from './classroom-lighting.js';
import {readGraphicsSettings} from './graphics-settings.js';
import {effectiveComponents, isTransparentPass} from './graphics-controls.js';
import {createGraphicsPanel} from './graphics-panel.js';

import vertexShader from './shaders/phong.vert?raw';
import fragmentShader from './shaders/phong.frag?raw';

// Valores iniciales por URL; el panel permite cambiarlos sin recargar.
const graphicsSettings={...readGraphicsSettings(globalThis.location?.search ?? ''), diffuse:1, specular:1};
// Relleno ambiental de tono casi neutro para conservar detalle en interiores.
// THREE.Color convierte el valor sRGB a espacio lineal antes de multiplicar.
const ambientTint=new THREE.Color(0xc4ccd5);
let graphicsPanel;

export function academicMaterial(color, map=null, alpha=1, options={}){

    const uniforms=THREE.UniformsUtils.merge([
        THREE.UniformsLib.lights,
        {
            baseColor:{value:new THREE.Color(color)},
            colorMap:{value:null},
            useMap:{value:!!map},
            alpha:{value:alpha},
            mode:{value:0},
            components:{value:new THREE.Vector3(1,1,1)},
            specularStrength:{value:options.specularStrength ?? 0.16},
            shininess:{value:options.shininess ?? 48},
            uvTileSize:{value:new THREE.Vector2(...(options.uvTileSize ?? [0,0]))},

            // Nuevos controles de iluminación
            ambientColor:{value:ambientTint.clone().multiplyScalar(graphicsSettings.ambient)},
            shadowsEnabled:{value:graphicsSettings.shadowsEnabled}
        }
    ]);

    const classroomBounds=options.classroomBounds;
    const defines={};
    if(classroomBounds){
        defines.USE_CLASSROOM_AMBIENT=1;
        uniforms.classroomX={value:classroomBounds.x};
        uniforms.classroomY={value:classroomBounds.y};
        uniforms.classroomZ={value:classroomBounds.z};
        uniforms.classroomAmbientGain={value:classroomAmbientGain(graphicsSettings.ambient)};
    }

    if(map){
        map.colorSpace=THREE.SRGBColorSpace;
        uniforms.colorMap.value=map;
    }

    return new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        transparent:alpha<1,
        depthWrite:alpha===1,
        lights:true,
        defines,
        uniforms
    });
}

export function updateAcademic(materials,camera,mode,components,sun){

    camera.updateMatrixWorld();

    if(graphicsPanel===undefined){
        graphicsPanel=createGraphicsPanel(graphicsSettings,components);
    }
    graphicsPanel?.sync(components,mode);
    const weights=effectiveComponents(components,graphicsSettings);
    const classroomGain=classroomAmbientGain(graphicsSettings.ambient);

    // Three.js actualiza las luces en espacio de vista por cada cámara.
    // Conservamos la firma para el recorrido y AR; sun ya no es necesario.
    for(const m of Object.values(materials)){

        m.uniforms.mode.value=
            mode===2?1:
            mode===3?2:0;

        m.wireframe=mode===1;

        m.uniforms.components.value.set(...weights);
        m.uniforms.ambientColor.value.copy(ambientTint).multiplyScalar(graphicsSettings.ambient);
        if(m.uniforms.classroomAmbientGain){
            m.uniforms.classroomAmbientGain.value=classroomGain;
        }
        m.uniforms.shadowsEnabled.value=graphicsSettings.shadowsEnabled;

        // Los modos técnicos deben representar la superficie más próxima, incluso si es vidrio.
        const transparent=isTransparentPass(m.uniforms.alpha.value,mode);
        if(m.transparent!==transparent){
            m.transparent=transparent;
            m.depthWrite=!transparent;
            m.needsUpdate=true;
        }
    }
}
