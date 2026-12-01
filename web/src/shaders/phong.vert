varying vec3 vNormal;
varying vec3 vViewPosition;
varying vec2 vUV;
void main(){
    vec4 p=vec4(position,1.0);
    vec3 n=normal;
    #ifdef USE_INSTANCING
      p=instanceMatrix*p;
      mat3 a=mat3(instanceMatrix);
      // Columnas ortogonales de T*R*S: inversa transpuesta sin invertir una matriz por vértice.
      n= a*(n/vec3(dot(a[0],a[0]),dot(a[1],a[1]),dot(a[2],a[2])));
    #endif
    vec4 viewPosition=modelViewMatrix*p;
    vViewPosition=viewPosition.xyz;
    vNormal=normalize(normalMatrix*n);
    vUV=uv;
    gl_Position=projectionMatrix*viewPosition;
}
