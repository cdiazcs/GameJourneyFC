
import * as THREE from 'three';

import vertexShader from './shaders/phong.vert?raw';
import fragmentShader from './shaders/phong.frag?raw';

export function academicMaterial(color, map=null, alpha=1){

    const uniforms=THREE.UniformsUtils.merge([
        THREE.UniformsLib.lights,
        {
            baseColor:{value:new THREE.Color(color)},
            colorMap:{value:null},
            useMap:{value:!!map},
            alpha:{value:alpha},
            mode:{value:0},
            components:{value:new THREE.Vector3(1,1,1)},
            lightView:{value:new THREE.Vector3()},

            // Nuevos controles de iluminación
            ambientColor:{value:new THREE.Color(0x8796a8).multiplyScalar(0.28)},
            lightColor:{value:new THREE.Color(0xfff3de)}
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

    const light=new THREE.Vector3(-20,28,12);

    light.copy(sun.position).applyMatrix4(camera.matrixWorldInverse);

    // Color e intensidad reales de la luz solar
    const solarColor=sun.color.clone().multiplyScalar(sun.intensity*0.65);

    for(const m of Object.values(materials)){

        m.uniforms.lightView.value.copy(light);

        m.uniforms.lightColor.value.copy(solarColor);

        m.uniforms.mode.value=
            mode===2?1:
            mode===3?2:0;

        m.wireframe=mode===1;

        m.uniforms.components.value.set(...components);
    }
}
