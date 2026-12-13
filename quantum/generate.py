"""Offline asset compiler. Original deterministic cylindrical nebula fields and stereo score."""
from pathlib import Path
import numpy as np, subprocess as sp
from PIL import Image
from scipy.ndimage import map_coordinates
import sys
out=Path('media')
out.mkdir(exist_ok=True)
def sky(i):
 w,h=3072,1536
 rng=np.random.default_rng(791+i)
 y,x=np.mgrid[:h,:w].astype('f')/h
 def noise(n,x=x,y=y):
  grid=rng.standard_normal((n,2*n),dtype=np.float32)
  return map_coordinates(grid,[y*n,x*n],order=1,mode='grid-wrap')
 a=noise(3)*.04+noise(9)*.017
 b=noise(4)*.039+noise(14)*.014
 u=x+a;v=y+b
 f,g=np.zeros_like(x),np.zeros_like(x)
 for j in range(10):
  n=4<<j
  q=noise(n,u,v)
  f+=q*.68**j
  g+=np.abs(q)*.72**j
  if j<6:u+=q*.093/n;v-=q*.29/n
 axis=.47+(.11+i*.009)*np.sin(x*np.pi*(1+i%2)+i*.8)+a
 d=(v-axis)
 density=np.exp(-abs(d)*9)*np.exp(np.clip(f*.75,-2,2))
 sky=np.zeros((h,w,3),'f')
 cool,warm=[
 ([16,66,142],[106,212,255]),([47,24,128],[241,83,176]),([42,25,103],[235,105,37]),
 ([69,32,22],[255,192,107]),([101,17,51],[255,144,35]),([19,81,113],[119,255,231]),
 ([42,23,155],[41,226,251]),([67,38,72],[252,172,68])][i]
 layer=np.maximum(0,2.6-g)*np.exp(-abs(d+.024)*10)
 dark=np.clip(1.6-np.exp(-abs(d+f*.04)*18)*1.48,.06,1)
 for j in range(3):
  sky[:,:,j]=[3,6,17][j]+dark*(cool[j]*density*.65+warm[j]*layer*density*.52)+warm[j]*.018*layer
 for k in range(3):
  n=[42000,5000,125][k]
  a=rng.integers(17,h-17,n);b=rng.integers(17,w-17,n)
  col=rng.uniform(.35,1,(n,1))*np.array([167,191,253])*(k+.55)
  for j in range(-k*4,k*4+1):
   for l in range(-k*4,k*4+1):
    r=(j*j+l*l)**.5
    sky[a+j,b+l]+=col*(np.exp(-r*r/(.5+k*.44))+.21*np.exp(-r/2)+.22*(j*l==0)*np.exp(-r/3))
 # Fade the pole singularities, keep the horizon sharp
 sky*=np.minimum(1,np.sin(np.pi*y)*3)[:,:,None]
 im=Image.fromarray(np.uint8(sky.clip(0,255)))
 im.save(out/f'arc{i}.webp',quality=94,method=4)
 print(i,(out/f'arc{i}.webp').stat().st_size,flush=True)
def song(k):
 # 32 bars, four variations. Sidechain ducking, pitched kick, resonant sub, detuned fifths.
 rate=44100;step=round(15*rate/[144,156,136][k]);n=step*512
 rng=np.random.default_rng(619+k)
 score=np.zeros((n,2))
 def put(j,a,pan=.5):
  a=np.asarray(a);idx=(j*step+np.arange(len(a)))%n
  score[idx,0]+=a*(1-pan)**.5;score[idx,1]+=a*pan**.5
 def time(beats):return np.arange(round(step*beats))/rate
 def sine(a):return np.sin(2*np.pi*a)
 for j in range(512):
  bar=j//16;beat=j%16;phase=bar//8
  root=[46.249,55,41.203][k]*2**([[0,-2,-5,-2],[0,3,-2,5],[0,7,5,3]][k][bar//2%4]/12)
  if beat%4==0 and (phase!=2 or bar%8>3):
   t=time(3)
   put(j,1.05*sine(47*t-2.1*np.exp(-68*t))*np.exp(-11*t))
  if beat in [4,12] or (bar%8==7 and beat>12):
   t=time(1.9);z=rng.normal(size=len(t))
   put(j,(.21*z+.39*sine(172*t))*np.exp(-22*t))
  if beat%2==0 or phase==3:
   t=time(1);z=np.diff(rng.normal(size=len(t)+1))
   put(j,.064*z*np.exp(-(30 if j%4==2 else 74)*t),.28 if j%4 else .72)
  if beat in [[2,3,6,9,10,14],[1,2,5,6,9,11,14],[2,6,8,10,14,15]][k]:
   t=time(1.9);f=root*(2 if beat==15 else 1)
   put(j,.48*np.tanh(1.55*sine(f*t)+.31*sine(2*f*t)+.21*sine(3*f*t))*np.minimum(t*240,1)*np.exp(-8*t))
  if beat==0:
   t=time(16)
   for m in [0,7,12,15]:
    f=root*2*2**(m/12)
    put(j,.08*(sine(f*t)+sine(f*1.004*t))*np.sin(np.linspace(0,np.pi,len(t)))**.6,.23 if m%2 else .77)
  if j%2==1 and (phase or beat%4==3):
   t=time(3);f=4*root*2**([[0,7,12,15,19,12,7,10],[12,7,0,15,10,7,0,3],[7,12,15,12,19,22,15,10]][k][beat//2]/12)
   a=.18*sine(f*t+.29*sine(2*f*t)*np.exp(-24*t))*np.exp(-13*t)*np.minimum(t*250,1)
   put(j,a,.3);put(j+3,a*.47,.82);put(j+6,a*.23,.13)
 sp.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(rate),'-ac','2','-i','-','-b:a','160k',str(out/f'phase{k}.mp3')],input=np.tanh(score*1.13).astype('f').tobytes(),check=True)
if __name__=='__main__':
 for i in range(8):sky(i)
 for i in range(3):song(i)
