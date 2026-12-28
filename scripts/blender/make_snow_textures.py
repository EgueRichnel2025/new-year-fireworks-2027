"""Create seamless PBR snow albedo and normal textures using deterministic noise."""
from PIL import Image, ImageFilter
import numpy as np
from pathlib import Path
root=Path(__file__).resolve().parents[2]/'assets/3d/textures'
root.mkdir(parents=True,exist_ok=True)
rng=np.random.default_rng(2027);size=1024;height=np.zeros((size,size),np.float32)
for grid,amp in [(12,1.7),(32,1.4),(96,1.0),(256,.7),(1024,.75)]:
    coarse=rng.normal(0,1,(grid,grid)).astype(np.float32)
    layer=Image.fromarray(np.uint8(np.clip(coarse*38+128,0,255))).resize((size,size),Image.Resampling.BICUBIC)
    height+=(np.asarray(layer,dtype=np.float32)-128)/38*amp
height=np.clip(height,-7,7)
albedo=np.zeros((size,size,3),np.uint8)
for channel,(base,factor) in enumerate([(238,.72),(244,.78),(251,.92)]):albedo[:,:,channel]=np.clip(base+height*factor,0,255)
for _ in range(12500):
    x=int(rng.integers(size));y=int(rng.integers(size));value=int(rng.integers(-15,10))
    albedo[y,x]=np.clip(albedo[y,x].astype(int)+value,0,255)
Image.fromarray(albedo,'RGB').save(root/'snow-albedo.jpg',quality=92,optimize=True)
h=Image.fromarray(np.uint8(np.clip(128+height*8,0,255))).filter(ImageFilter.GaussianBlur(.8))
H=np.asarray(h,dtype=np.float32)/255
nx=-(np.roll(H,-1,axis=1)-np.roll(H,1,axis=1))*18
ny=-(np.roll(H,-1,axis=0)-np.roll(H,1,axis=0))*18
nz=np.ones_like(nx);length=np.sqrt(nx*nx+ny*ny+nz*nz)
normal=np.stack([(nx/length*.5+.5)*255,(ny/length*.5+.5)*255,(nz/length*.5+.5)*255],axis=2).astype(np.uint8)
Image.fromarray(normal,'RGB').save(root/'snow-normal.png',optimize=True)
print('Created seamless snow textures in',root)
