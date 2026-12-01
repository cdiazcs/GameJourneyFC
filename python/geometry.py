"""Malla de cubo unitario: vértices, normales, UV e índices por cara."""
def cube():
    faces = [
        ((1,0,0),[(.5,-.5,.5),(.5,-.5,-.5),(.5,.5,-.5),(.5,.5,.5)]),
        ((-1,0,0),[(-.5,-.5,-.5),(-.5,-.5,.5),(-.5,.5,.5),(-.5,.5,-.5)]),
        ((0,1,0),[(-.5,.5,.5),(.5,.5,.5),(.5,.5,-.5),(-.5,.5,-.5)]),
        ((0,-1,0),[(-.5,-.5,-.5),(.5,-.5,-.5),(.5,-.5,.5),(-.5,-.5,.5)]),
        ((0,0,1),[(-.5,-.5,.5),(.5,-.5,.5),(.5,.5,.5),(-.5,.5,.5)]),
        ((0,0,-1),[(.5,-.5,-.5),(-.5,-.5,-.5),(-.5,.5,-.5),(.5,.5,-.5)])]
    p,n,u,idx=[],[],[],[]
    for normal,verts in faces:
        base=len(p)//3
        for v,uv in zip(verts,[(0,0),(1,0),(1,1),(0,1)]):
            p.extend(v); n.extend(normal); u.extend(uv)
        idx.extend(base+i for i in [0,1,2,0,2,3])
    return dict(positions=p,normals=n,uvs=u,indices=idx)

def cylinder(segments=24):
    """Tapas por fan y lateral por strip, convertidos a triángulos indexados."""
    import math
    assert segments>=3
    p,n,u,idx=[],[],[],[]
    def vertex(pos,normal,uv):
        i=len(p)//3;p.extend(pos);n.extend(normal);u.extend(uv);return i
    for j in range(segments+1):
        a=2*math.pi*j/segments;x,z=math.cos(a),math.sin(a)
        for y,v in [(-.5,0),(.5,1)]:vertex((x*.5,y,z*.5),(x,0,z),(j/segments,v))
    for j in range(segments):
        a=2*j;idx.extend([a,a+1,a+2,a+2,a+1,a+3])
    for y,sign in [(-.5,-1),(.5,1)]:
        center=vertex((0,y,0),(0,sign,0),(.5,.5))
        ring=[]
        for j in range(segments):
            a=2*math.pi*j/segments;x,z=math.cos(a),math.sin(a)
            ring.append(vertex((x*.5,y,z*.5),(0,sign,0),(.5+x*.5,.5+z*.5)))
        for j in range(segments):
            a,b=ring[j],ring[(j+1)%segments];idx.extend([center,b,a] if sign>0 else [center,a,b])
    return dict(positions=p,normals=n,uvs=u,indices=idx)
