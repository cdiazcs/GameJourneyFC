// Colisión AABB para el cuerpo; superficies de soporte independientes.
export function bounds(o){const [x,y,z]=o.position,[w,h,d]=o.size;return {minX:x-w/2,maxX:x+w/2,minY:y-h/2,maxY:y+h/2,minZ:z-d/2,maxZ:z+d/2};}
export function overlaps(b,x,z,r=0){return x+r>b.minX&&x-r<b.maxX&&z+r>b.minZ&&z-r<b.maxZ;}
export function supportAt(surfaces,x,z,y,step=.24){let best=-Infinity;for(const b of surfaces)if(overlaps(b,x,z)&&b.maxY<=y+step+1e-6)best=Math.max(best,b.maxY);return best;}
export function blocked(solids,x,z,y,r=.24,h=1.65){return solids.some(b=>overlaps(b,x,z,r)&&y+h>b.minY+.025&&y+.04<b.maxY);}
export function movePlayer(p,dx,dz,dt,solids,surfaces){
  for(const [a,b] of [[dx,0],[0,dz]]){const x=p.x+a,z=p.z+b;const s=supportAt(surfaces,x,z,p.y);const y=s>=p.y-.26?s:p.y;if(!blocked(solids,x,z,y)){p.x=x;p.z=z;p.y=y;}}
  const s=supportAt(surfaces,p.x,p.z,p.y);if(s>=p.y-.26){p.y=s;p.vy=0;}else{p.vy-=9.8*dt;p.y+=p.vy*dt;if(p.y<=s){p.y=s;p.vy=0;}}
}
