"""Lindenmayer: reescritura y tortuga con pila de estados."""
import math

def branches(iterations=2):
    word='F'
    for _ in range(iterations): word=''.join('F[+F]F[-F]F' if c=='F' else c for c in word)
    x,y,angle=0.,0.,math.pi/2;stack=[];result=[]
    for c in word:
        if c=='F':
            nx,ny=x+.18*math.cos(angle),y+.18*math.sin(angle)
            result.append([[x,y,0],[nx,ny,0]]);x,y=nx,ny
        elif c=='+':angle+=.45
        elif c=='-':angle-=.45
        elif c=='[':stack.append((x,y,angle))
        elif c==']':x,y,angle=stack.pop()
    return result
