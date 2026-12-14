"""Bake original Kestrel IX orbital terrain and cloud density. Python, NumPy, SciPy, Pillow."""
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image

out = Path(__file__).resolve().parents[1] / 'assets'
rng = np.random.default_rng(2186)
n = 2048
y,x = np.indices((n,n), dtype='f')/n
def field(x,y,freq):
    size = int(freq)+3
    data = rng.standard_normal((size,size),dtype='f')
    return map_coordinates(data,[y*freq,x*freq],order=3,mode='grid-wrap')
def fractal(x,y,start,weight,count=8):
    return sum(weight**i*field(x,y,start*2**i) for i in range(count))
def sat(v):
    return np.clip(v,0,1)
def mix(a,b,t):
    return a+(b-a)*t[:,:,None]
def rgb(a):
    return np.array(a,dtype='f')
def save(name,pixels,q):
    Image.fromarray(np.clip(pixels,0,255).astype('uint8')).save(out/('planet-'+name+'.webp'),quality=q,method=6)

# Distort prevailing winds around a cyclone. Bake directional cloud shadows
# into the surface so low-end GPUs need just a single sample per planet pixel.
u=x+.024*fractal(x,y,7,.49,6)
v=y+.020*fractal(y,x,8,.49,6)
dx=u-.59
dy=v-.53
a=3.6*np.exp(-45*(dx*dx+dy*dy))
s=.59+np.cos(a)*dx-np.sin(a)*dy
t=.53+np.sin(a)*dx+np.cos(a)*dy
vapor=fractal(s,t,9,.64)+.45*fractal(u,v,45,.67,6)
height=sat((vapor+.36)*.58)**1.35
density=sat(vapor*.95+.48)
land=fractal(u,v,6,.62,9)
shelf=sat(1+land*6)
rock=fractal(v,u,20,.72,7)
sea=mix(rgb([4,15,28]),rgb([30,92,111]),np.exp(-np.abs(land)*4))
landform=mix(rgb([43,52,59]),rgb([154,115,81]),sat(.4+rock*.28))
def relief(a,scale):
    dy,dx=np.gradient(a)
    return sat(.52-scale*(dx*.5+dy))
landform*=.27+relief(land+.23*rock,4)[:,:,None]
surface=mix(sea,landform,shelf)
# Artificial lights strung along the coastal fault lines and spurs.
industrial=(np.exp(-np.abs(land-.16)*3)+.08)*sat(field(u,v,31)*.65+.12)
beacons=sat((rng.random((n,n),dtype='f')-.96+.09*industrial)*15)*industrial
halos=beacons*1.1+gaussian_filter(beacons,1.9)*3+gaussian_filter(beacons,8)*2
surface=surface*.63+halos[:,:,None]*rgb([440,235,74])
shade=np.zeros_like(height)
for i in [1,2,4,8,16,32,48]:
    shade=np.maximum(shade,np.roll(height,(i,i//2),(0,1))-.018*i-height)
surface*=1-.71*sat(shade*3)[:,:,None]
light=relief(height,2.7)*.7+relief(gaussian_filter(height,2),8)*.3
clouds=mix(rgb([26,46,75]),rgb([255,237,206]),sat(.16+.75*light+.17*height-shade*.78))
save('kestrel',mix(surface,clouds,density),91)
# A premultiplied-looking soft edge without an alpha texture. The red channel
# controls extinction and the green channel carries the sunward ridges.
mist=fractal(x,y,5,.63,8)
save('vapor',np.stack([sat(mist*.23+.5)*255,relief(gaussian_filter(mist,3),6)*255,sat(mist*.23+.5)*255],axis=2)[::2,::2],82)
