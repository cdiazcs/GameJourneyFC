
varying vec3 vNormal;
varying vec3 vViewPosition;
varying vec2 vUV;
#ifdef USE_CLASSROOM_AMBIENT
    varying vec3 vBuildingPosition;
#endif
uniform vec2 uvTileSize;
#include <common>
#include <shadowmap_pars_vertex>

void main(){

    vec4 p=vec4(position,1.0);
    vec3 n=normal;
    vUV=uv;

    #ifdef USE_INSTANCING

        p=instanceMatrix*p;

        mat3 a=mat3(instanceMatrix);

        // UV métricas para las caras del cubo texturizado (escala local de instancia).
        // Los materiales sin uvTileSize conservan sus UV originales.
        if(uvTileSize.x>0.0 && uvTileSize.y>0.0){
            vec3 size=vec3(length(a[0]),length(a[1]),length(a[2]));
            vec3 face=abs(normal);
            vec2 faceSize=face.x>0.5?vec2(size.z,size.y):
                face.y>0.5?vec2(size.x,size.z):vec2(size.x,size.y);
            vUV=uv*faceSize/uvTileSize;
        }

        n=a*(
            n/vec3(
                dot(a[0],a[0]),
                dot(a[1],a[1]),
                dot(a[2],a[2])
            )
        );

    #endif

    #ifdef USE_CLASSROOM_AMBIENT
        // Coordenadas del modelo arquitectónico tras aplicar la instancia.
        vBuildingPosition=p.xyz;
    #endif

    // Posición en el mundo
    vec4 worldPosition=modelMatrix*p;

    // Posición respecto a la cámara
    vec4 viewPosition=modelViewMatrix*p;

    vViewPosition=viewPosition.xyz;

    vec3 transformedNormal=normalize(normalMatrix*n);
    vNormal=transformedNormal;

    // Coordenadas de sombras con normalBias y soporte de instancias.
    #include <shadowmap_vertex>

    gl_Position=projectionMatrix*viewPosition;
}
