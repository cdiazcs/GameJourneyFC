varying vec3 vNormal;
varying vec3 vViewPosition;
varying vec2 vUV;
uniform vec3 baseColor;
uniform vec3 lightView;
uniform sampler2D colorMap;
uniform bool useMap;
uniform float alpha;
uniform int mode;
uniform vec3 components;
void main(){
    vec3 N=normalize(vNormal), L=normalize(lightView-vViewPosition), V=normalize(-vViewPosition);
    vec3 R=reflect(-L,N);
    float d=max(dot(N,L),0.0);
    float s=d>0.0?pow(max(dot(R,V),0.0),24.0):0.0;
    vec3 color=baseColor;
    if(useMap) color*=texture2D(colorMap,vUV).rgb;
    vec3 lit=color*(0.42*components.x+0.85*d*components.y)+vec3(0.18*s*components.z);
    if(mode==1) lit=N*0.5+0.5;
    if(mode==2) lit=vec3(gl_FragCoord.z);
    gl_FragColor=vec4(lit, mode==0?alpha:1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}
