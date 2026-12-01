"""Matrices homogéneas con vectores columna, como en OpenGL."""
import numpy as np

def translate(x,y,z):
    m=np.eye(4); m[:3,3]=[x,y,z]; return m

def scale(x,y,z): return np.diag([x,y,z,1.])

def rotate_x(a):
    c,s=np.cos(a),np.sin(a); return np.array([[1,0,0,0],[0,c,-s,0],[0,s,c,0],[0,0,0,1]])

def rotate_y(a):
    c,s=np.cos(a),np.sin(a); return np.array([[c,0,s,0],[0,1,0,0],[-s,0,c,0],[0,0,0,1]])

def rotate_z(a):
    c,s=np.cos(a),np.sin(a); return np.array([[c,-s,0,0],[s,c,0,0],[0,0,1,0],[0,0,0,1]])

def model(position,size,angle=0): return translate(*position) @ rotate_y(angle) @ scale(*size)

def normal_matrix(m): return np.linalg.inv(m[:3,:3]).T
