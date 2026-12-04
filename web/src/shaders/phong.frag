
varying vec3 vNormal;
varying vec3 vViewPosition;
varying vec2 vUV;

uniform vec3 baseColor;
uniform vec3 ambientColor;

uniform sampler2D colorMap;
uniform bool useMap;
uniform float alpha;
uniform int mode;
uniform vec3 components;
uniform float specularStrength;
uniform float shininess;
uniform bool shadowsEnabled;

#ifdef USE_CLASSROOM_AMBIENT
    varying vec3 vBuildingPosition;
    uniform vec4 classroomX[3];
    uniform vec4 classroomY;
    uniform vec4 classroomZ;
    uniform float classroomAmbientGain;

    float axisFalloff(float p,vec4 edges){
        return smoothstep(edges.x,edges.y,p)*(1.0-smoothstep(edges.z,edges.w,p));
    }

    float classroomWeight(){
        float yz=axisFalloff(vBuildingPosition.y,classroomY)*axisFalloff(vBuildingPosition.z,classroomZ);
        if(yz==0.0) return 0.0;

        float x=vBuildingPosition.x;
        float across=max(axisFalloff(x,classroomX[0]),axisFalloff(x,classroomX[1]));
        return yz*max(across,axisFalloff(x,classroomX[2]));
    }
#endif

// Uniforms de luces y sombras de Three.js r160.
#if NUM_DIR_LIGHTS > 0
    struct DirectionalLight {
        vec3 direction;
        vec3 color;
    };
    uniform DirectionalLight directionalLights[NUM_DIR_LIGHTS];
#endif

uniform bool receiveShadow;
#include <common>
#include <packing>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>

// ==========================================
// ILUMINACIÓN PHONG MEJORADA
// ==========================================
vec3 phongLighting(vec3 N){

    // Dirección constante por cámara; no depende de la posición del fragmento.
    vec3 L=vec3(0.0,1.0,0.0);
    vec3 lightColor=vec3(0.0);
    #if NUM_DIR_LIGHTS > 0
        L=normalize(directionalLights[0].direction);
        lightColor=directionalLights[0].color*0.65;
    #endif
    // En proyección ortográfica todos los rayos de visión son paralelos.
    vec3 V=isOrthographic?vec3(0.0,0.0,1.0):normalize(-vViewPosition);
    vec3 R=reflect(-L,N);

    // Luz difusa
    float d=max(dot(N,L),0.0);

    // Reflejo especular
    float s=d>0.0
        ?pow(max(dot(R,V),0.0),shininess)
        :0.0;

    // Color base
    vec3 color=baseColor;

    if(useMap){
        color*=texture2D(colorMap,vUV).rgb;
    }

    // PCF solo si se solicita y hay algún componente de iluminación directa.
    // shadows=0 permite aislar artefactos sin modificar las luces ni la geometría.
    float shadow=1.0;
    if(shadowsEnabled && d>0.0 && (components.y>0.0 || components.z>0.0)){
        shadow=getShadowMask();
    }

    // ==========================================
    // ILUMINACIÓN AMBIENTAL
    // ==========================================
    vec3 ambient=color*ambientColor;
    #ifdef USE_CLASSROOM_AMBIENT
        if(components.x>0.0 && classroomAmbientGain>0.0){
            ambient*=1.0+classroomAmbientGain*classroomWeight();
        }
    #endif

    // ==========================================
    // ILUMINACIÓN SOLAR
    // ==========================================
    vec3 diffuse=color*lightColor*d*shadow;

    // ==========================================
    // REFLEJOS ESPECULARES
    // ==========================================
    vec3 specular=lightColor*(specularStrength*s*shadow);

    // Componentes independientes del modelo de Phong
    return ambient*components.x
        +diffuse*components.y
        +specular*components.z;
}

void main(){
    vec3 N=normalize(vNormal);
    vec3 lit;

    // ==========================================
    // MODOS DE VISUALIZACIÓN
    // ==========================================
    if(mode==1){
        lit=N*0.5+0.5;
    }else if(mode==2){
        lit=vec3(gl_FragCoord.z);
    }else{
        lit=phongLighting(N);
    }

    gl_FragColor=vec4(
        lit,
        mode==0?alpha:1.0
    );

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}
