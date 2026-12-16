import * as T from 'three'
import {vec,geo,ground,PI,cos,sin,put,R,rand,clamp} from './land'
export function life(w){
 const birds=[]
 const feather=new T.MeshStandardMaterial({side:T.DoubleSide,color:0x5a493c})
 const wing=geo([0,0,-.095,.33,.115,-.084,.86,.072,.18,.41,.075,.102,0,0,.094],[0,1,3,1,2,3,0,3,4])
 const body=new T.SphereGeometry(1,10,7)
 for(let i=0;i<11;i++){
  let bird=new T.Group();w.scene.add(bird)
  let left=put(bird,wing,feather,0,0,0,false),right=put(bird,wing,feather,0,0,0,false)
  right.scale.x=-1
  put(bird,body,feather,0,0,-.045,false).scale.set(.077,.066,.31)
  let s=R(.67,1.12);bird.scale.setScalar(s);birds.push({bird,left,right,s,ang:.041*i,alt:R(12,19),d:R(38,61)})
 }
 const smokeMat=new T.SpriteMaterial({map:w.halo,color:0xeae5db,opacity:.3,transparent:true,depthWrite:false})
 let smoke=[]
 for(let base of w.smoke)for(let i=0;i<12;i++){
  let s=new T.Sprite(smokeMat.clone());w.scene.add(s);smoke.push({s,base,phase:i/12+rand()})
 }
 let p=[]
 for(let i=0;i<3400;i++)p.push(R(-37,37),R(-24,24),R(-37,37))
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(p,3))
 let dust=new T.Points(geometry,new T.PointsMaterial({size:.075,color:0xffecac,transparent:true,opacity:.72,depthWrite:false,map:w.halo,blending:T.AdditiveBlending}))
 w.scene.add(dust)
 let snow=dust.clone();snow.material=dust.material.clone();snow.material.size=.126;snow.material.color.set(0xe1eeff)
 const snowPos=new Float32Array(p),snowG=new T.BufferGeometry();snowG.setAttribute('position',new T.BufferAttribute(snowPos,3));snow.geometry=snowG;w.scene.add(snow)
 w.ticks.push((dt,t)=>{
  for(let [i,{bird,left,right,s,ang,alt,d}] of birds.entries()){
   let a=t*.099+ang-.25
   bird.position.set(sin(a)*d,alt+2.42*sin(a*1.67+s*4),-cos(a)*d+8+i*1.1)
   bird.rotation.y=-a-PI/2;bird.rotation.z=.15+.133*sin(t*.7+i)
   left.rotation.z=.086+sin(t*5.6+i*1.1)*(.15+.4*clamp(sin(t*.87+i*.88)))
   right.rotation.z=-left.rotation.z
  }
  for(let {s,base,phase} of smoke){
   let a=(t*.112+phase)%1
   s.position.set(base.x+a*a*6+.21*sin(a*9+t),base.y+a*8,base.z+a*2)
   s.scale.setScalar(.66+5.2*a)
   s.material.opacity=(1-a)*.23
  }
  dust.visible=!w.weather;dust.position.set(w.cam.position.x+sin(t*.14)*2,Math.min(w.cam.position.y,9)+cos(t*.28),w.cam.position.z)
  dust.rotation.y=t*.016;dust.material.opacity=w.phase===3?.9:.61
  snow.visible=w.weather===1
  if(snow.visible){
   snow.position.set(Math.round(w.cam.position.x/40)*40,Math.round(w.cam.position.y/24)*24,Math.round(w.cam.position.z/40)*40)
   for(let i=0;i<p.length;i+=3){
    snowPos[i]=((p[i]+t*1.23+99)%74)-37
    snowPos[i+1]=24-((p[i+1]+t*(2+i%7*.17)+48)%48)
    snowPos[i+2]=p[i+2]+.4*cos(t+i)
   }
   snowG.attributes.position.needsUpdate=true
  }
 })
}
