"""Deterministic relief model for the high country. Horizontal grid pitch 2 m."""
import numpy as np, cv2
from numba import njit
N=1401
rng=np.random.default_rng(34680)
z,x=np.mgrid[-1400:1401:2,-1400:1401:2].astype('f')
r=np.hypot(x,z)
def noise(scale):
    s=3+round(2800/scale)
    return cv2.resize(rng.standard_normal((s,s),dtype='f'),(N,N),interpolation=cv2.INTER_CUBIC)
def smooth(a,b,x):
    k=np.clip((x-a)/(b-a),0,1)
    return k*k*(3-2*k)
def warp():
    return sum(noise(s)*s**.91*.19 for s in [140,74,37,18,8,4])
X=x+warp()
Z=z+warp()
height=np.zeros_like(r)
def peak(x0,z0,h,wx,wz,rot):
    global height
    u=((X-x0)*np.cos(rot)-(Z-z0)*np.sin(rot))/wx
    v=((X-x0)*np.sin(rot)+(Z-z0)*np.cos(rot))/wz
    d=(np.abs(u)**1.34+np.abs(v)**1.34)**(1/1.34)
    raw=h*(1-d)
    height=np.maximum(height,raw)
for ring,r0 in enumerate([535,865,1220]):
    for a in np.linspace(0,np.pi*2,[17,22,28][ring],endpoint=False):
        p=a+rng.uniform(-.14,.14)
        if np.cos(p)>.45 and ring<2:continue
        rad=r0+rng.uniform(-75,95)
        peak(np.sin(p)*rad,-np.cos(p)*rad,rad*rng.uniform(.28,.61),rng.uniform(250,440),rng.uniform(260,470),rng.random()*3.)
for p in [(-140,-735,409,398,530,-.38),(-230,-680,327,295,330,-.12),(-350,-724,283,340,450,-.55),(-15,-800,306,225,323,-.41),(144,-920,317,332,363,-.2),(300,-770,235,310,334,0),(480,-660,258,284,461,-.2),(510,-422,150,234,209,0),(-458,-385,184,250,318,0),(-585,-540,304,297,352,0),(-730,-542,409,260,333,0),(706,-302,345,277,309,1.8)]:peak(*p)
detail=sum((.64-np.abs(noise(s)))*s**.89*.28 for s in [100,50,24,12,6,3])
base=.102*r+np.abs(noise(165))*31+noise(88)*12+detail*.52
relief=np.maximum(height+detail,base)*smooth(135,327,r)
# Cut runnels along the steepest downslope routes. Preserve the rock walls.
@njit
def erode(terrain,order):
    n=terrain.shape[0]
    flux=np.ones_like(terrain)
    for i in order:
        j=i//n;k=i%n
        if j==0 or k==0 or j>=n-1 or k>=n-1:continue
        lowest=terrain[j,k];a=j;b=k
        for p in range(-1,2):
            for q in range(-1,2):
                y=terrain[j+p,k+q]
                if y<lowest:lowest=y;a=j+p;b=k+q
        flux[a,b]+=flux[j,k]*.958
    return np.log(flux)
for _ in range(5):
    channels=erode(relief,np.argsort(relief.ravel())[::-1].copy())
    relief-=cv2.GaussianBlur(channels,(5,5),1.1)*.96
    relief=np.maximum(relief,cv2.GaussianBlur(relief,(9,9),1.8)-1.2)
relief=np.maximum(0,relief)
np.round(relief*80).clip(0,65535).astype('<u2').tofile('pack/range.bin')
print(relief.max(),np.max(relief/(r+1)))
