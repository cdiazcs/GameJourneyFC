
varying vec3 vNormal;
varying vec3 vViewPosition;
varying vec2 vUV;
varying vec4 vShadowCoord;

uniform vec3 baseColor;
uniform vec3 lightView;
uniform vec3 ambientColor;
uniform vec3 lightColor;

uniform sampler2D colorMap;
uniform bool useMap;
uniform float alpha;
uniform int mode;
uniform vec3 components;

uniform sampler2D directionalShadowMap[1];
uniform vec2 directionalShadowMapSize;

// ==========================================
// SOMBRAS SUAVIZADAS PCF
// ==========================================
float getShadow(
    sampler2D shadowMap,
    vec2 shadowMapSize,
    vec4 shadowCoord
){
    vec3 coord=shadowCoord.xyz/shadowCoord.w;

    if(
        coord.x<0.0 || coord.x>1.0 ||
        coord.y<0.0 || coord.y>1.0 ||
        coord.z<0.0 || coord.z>1.0
    ){
        return 1.0;
    }

    float shadow=0.0;

    vec2 texelSize=1.0/shadowMapSize;

    for(int x=-1;x<=1;x++){
        for(int y=-1;y<=1;y++){

            float depth=texture2D(
                shadowMap,
                coord.xy+vec2(float(x),float(y))*texelSize
            ).r;

            shadow+=(coord.z-0.0015>depth)?0.0:1.0;
        }
    }

    return shadow/9.0;
}

// ==========================================
// ILUMINACIÓN PHONG MEJORADA
// ==========================================
void main(){

    vec3 N=normalize(vNormal);
    vec3 L=normalize(lightView-vViewPosition);
    vec3 V=normalize(-vViewPosition);
    vec3 R=reflect(-L,N);

    // Luz difusa
    float d=max(dot(N,L),0.0);

    // Reflejo especular
    float s=d>0.0
        ?pow(max(dot(R,V),0.0),48.0)
        :0.0;

    // Color base
    vec3 color=baseColor;

    if(useMap){
        color*=texture2D(colorMap,vUV).rgb;
    }

    // Sombras
    float shadow=1.0;

    if(mode==0){
        shadow=getShadow(
            directionalShadowMap[0],
            directionalShadowMapSize,
            vShadowCoord
        );
    }

    // ==========================================
    // ILUMINACIÓN AMBIENTAL
    // ==========================================
    vec3 ambient=color*ambientColor;

    // ==========================================
    // ILUMINACIÓN SOLAR
    // ==========================================
    vec3 diffuse=color*lightColor*d*shadow;

    // ==========================================
    // REFLEJOS ESPECULARES
    // ==========================================
    vec3 specular=lightColor*(0.16*s*shadow);

    // ==========================================
    // EFECTO FRESNEL
    // ==========================================
    float fresnel=pow(
        1.0-max(dot(N,V),0.0),
        5.0
    );

    vec3 rim=vec3(0.12,0.19,0.25)*fresnel*0.18;

    // Resultado final
    vec3 lit=ambient+diffuse+specular+rim;

    // ==========================================
    // MODOS DE VISUALIZACIÓN
    // ==========================================
    if(mode==1){
        lit=N*0.5+0.5;
    }

    if(mode==2){
        lit=vec3(gl_FragCoord.z);
    }

    // Activar componentes seleccionados
    lit*=components;

    gl_FragColor=vec4(
        lit,
        mode==0?alpha:1.0
    );

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}
