
import * as THREE from 'three';
import {readGraphicsSettings} from './graphics-settings.js';

import vertexShader from './shaders/phong.vert?raw';
import fragmentShader from './shaders/phong.frag?raw';

// Una configuración por carga de página; también funciona sin parámetros en AR.
const graphicsSettings=readGraphicsSettings(globalThis.location?.search ?? '');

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
            ambientColor:{value:new THREE.Color(0x8796a8).multiplyScalar(graphicsSettings.ambient)},
            shadowsEnabled:{value:graphicsSettings.shadowsEnabled}
        }
    ]);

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
        uniforms
    });
}

export function updateAcademic(materials,camera,mode,components,sun){

    camera.updateMatrixWorld();

    // Three.js actualiza las luces en espacio de vista por cada cámara.
    // Conservamos la firma para el recorrido y AR; sun ya no es necesario.
    for(const m of Object.values(materials)){

        m.uniforms.mode.value=
            mode===2?1:
            mode===3?2:0;

        m.wireframe=mode===1;

        m.uniforms.components.value.set(...components);
    }
}
