import {CatmullRomCurve3} from 'three'
import {vec,ground,clamp,abs,PI,min,max,mix,hypot,sin,cos,floor} from './land'
// 景点顺序同时用于地图标记和本地探索记录。每项依次为中英文名、x、z、偏航、俯仰及可选飞行高度。
export const sites=[
 ['南岸栈桥','South Pier',0,75.2,0,.028],
 ['钟楼岛','Bell Island',-37.55,6.2,-.032,.236],
 ['松林村','Pine Village',33.24,8,-PI/2,.125],
 ['北岸营地','Ember Camp',-3.37,-97.2,.14,-.077],
 ['西岭','West Ridge',-100,1,-1.46,-.37,57],
 ['云海之上','Cloudline',17,136,.15,-.43,143]
]
function inside(x,z,b,r=0){
 let a=x-b.x,c=z-b.z,u=cos(b.rot),v=sin(b.rot)
 return abs(a*u-c*v)<(b.width/2||b.dx)+r&&abs(a*v+c*u)<(b.len/2||b.dz)+r
}
export function player(w){
 let pos=vec(0,.733,75.2),vel=vec(),cam=w.cam,boat=w.boat,keys=w.keys=new Set(),drag=null
 let yaw=0,pitch=.028,fly=false,aboard=false,water=false,standing=true,walk=0,eye=1.615,shipSpeed=0,turnSpeed=0,acc=0,elapsed=0,lastWake=0
 const index=new Map(),key=(x,z)=>floor(x/8)+floor(z/8)*10000
 for(let b of w.colliders){
  let size=b.r||hypot(b.dx,b.dz)
  for(let j=floor((b.z-size-1)/8);j<=floor((b.z+size+1)/8);j++)for(let i=floor((b.x-size-1)/8);i<=floor((b.x+size+1)/8);i++){
   let k=i+j*10000
   if(!index.has(k))index.set(k,[]);index.get(k).push(b)
  }
 }
 function deck(x,z){
  let y=ground(x,z)
  if(y<12)for(let d of w.decks)if(inside(x,z,d,.065))y=max(y,d.h)
  return y
 }
 function blocked(x,z,y){
  if(!aboard&&y<.57&&inside(x,z,{x:boat.position.x,z:boat.position.z,rot:boat.rotation.y,dx:.79,dz:2.21},.13))return true
  let list=index.get(key(x,z))
  if(list)for(let b of list){
   if(y>b.h-.02||y+1.5<b.y)continue
   if(b.r?hypot(x-b.x,z-b.z)<b.r+.23:inside(x,z,b,.24))return true
  }
  return false
 }
 function clear(){vel.set(0,0,0);keys.clear();shipSpeed=turnSpeed=w.speed=w.rudder=w.stroke=0;w.joy=[0,0];w.sprint=false;w.jump=false}
 w.joy=[0,0];w.stop=clear;w.pos=pos
 // Closed camera path with a separately interpolated point of interest.
 const route=new CatmullRomCurve3([[0,2.42,75.2],[0,2.55,62],[-7,3.55,42],[-21,5,20],[-14,9,-4],[-22,15,-35],[-44,21,-45],[-68,34,-26],[-79,52,9],[-56,67,48],[-19,52,56],[24,27,35],[24,8,6],[15,5,-22],[4,17,-49],[-9,41,-64],[-52,76,-55],[-71,96,2],[-47,106,69],[5,85,101],[22,51,72],[18,20,56],[9,7,42],[3,3.7,58]].map(a=>vec(...a)),true)
 const gaze=new CatmullRomCurve3([[0,5,-100],[0,6,-94],[-20,8,-47],[-36,10,-13],[-36,11,-13],[-38,12,-13],[-38,8,-13],[-35,9,-11],[-10,9,0],[13,3,3],[46,5,7],[52,6,8],[51,4,8],[49,8,10],[25,6,20],[0,4,22],[0,2,0],[-17,5,-9],[-18,5,-16],[-1,1,-46],[-18,12,-66],[-24,15,-80],[-16,12,-91],[0,8,-100]].map(a=>vec(...a)),true)
 let routeTime=0,remember=null
 w.tour=false
 w.toggleTour=()=>{
  clear()
  if(!w.tour){
   remember={p:pos.clone(),yaw,pitch,fly,water,aboard,fov:cam.fov}
   aboard=false;fly=true;water=false;routeTime=0;w.tour=true;w.zoom(61)
  }else{
   pos.copy(remember.p);yaw=remember.yaw;pitch=remember.pitch;fly=remember.fly
   water=remember.water;aboard=remember.aboard;w.zoom(remember.fov);w.tour=false
   if(aboard)pos.copy(boat.position)
  }
  w.syncTour?.();w.updateCamera(0)
 }
 function glide(dt){
  routeTime=(routeTime+dt/144)%1
  let a=route.getPoint(routeTime),b=gaze.getPoint(routeTime)
  pos.copy(a);pos.y=max(pos.y-1.615,deck(a.x,a.z)+.27)
  yaw=Math.atan2(a.x-b.x,a.z-b.z)
  pitch=Math.atan2(b.y-a.y,hypot(a.x-b.x,a.z-b.z))
 }
 w.go=i=>{
  let [name,_,x,z,a,b,h]=sites[i]
  aboard=false;fly=!!h;standing=!fly;water=false;clear()
  yaw=a;pitch=b;pos.set(x,h||deck(x,z),z);eye=1.615
  if(i===0){boat.position.set(-2.62,0,69.52);boat.rotation.y=.049}
  w.zoom(61);w.updateCamera(0);w.notify?.(name)
 }
 w.toggleFly=()=>{
  if(aboard){pos.copy(boat.position);pos.y=1;aboard=false}
  clear();fly=!fly;water=false
  if(fly)pos.y+=.48
  else pos.y=max(pos.y,deck(pos.x,pos.z))
  w.notify(fly?'自由飞行  ·  空格上升   Q 下降':'徒步模式')
 }
 function canBoat(){return hypot(boat.position.x-pos.x,boat.position.z-pos.z)<6.55&&abs(pos.y-boat.position.y)<2.1}
 function wake(x,z){
  if(elapsed-lastWake<.54)return
  lastWake=elapsed;w.u.wake.value.set(x,z,w.u.time.value,1)
 }
 w.board=()=>{
  if(aboard){
   let best=null
   for(let i=0;i<16;i++){
    let a=i*PI/8+boat.rotation.y
    for(let d of [1.54,2.2,2.84]){
     let x=boat.position.x+cos(a)*d,z=boat.position.z-sin(a)*d,y=deck(x,z)
     if(y>1.25||blocked(x,z,max(-1.16,y)))continue
     if(!best||y>best.y)best=vec(x,y,z)
    }
   }
   if(!best)return
   pos.copy(best);pos.y=max(pos.y,-1.14);aboard=false;clear();w.notify(best.y<-.65?'已下船  ·  游向岸边':'已上岸')
  }else if(canBoat()){
   aboard=true;fly=water=false;clear();yaw=boat.rotation.y;pitch=-.048;pos.copy(boat.position)
   w.notify('W / S 划行与倒退　A / D 转向　E 下船')
  }else w.notify('走近红色木舟，按 E 上船')
 }
 function sail(dt,s,f,sprint){
  w.stroke=f;w.rudder=s;w.speed=shipSpeed
  let p=boat.position
  turnSpeed+=(-s*1.35-turnSpeed)*(1-Math.exp(-dt*4.5))
  let turn=turnSpeed*dt
  shipSpeed+=dt*(f*(sprint?6.2:3.7)-shipSpeed*(.36+.068*abs(shipSpeed)))
  let a=boat.rotation.y+turn
  function free(x,z,a){
   for(let l of [-1.99,0,2.16]){
    let px=x-sin(a)*l,pz=z-cos(a)*l
    if(ground(px,pz)>-.29||w.decks.slice(0,3).some(d=>inside(px,pz,d,.56)))return false
    let group=index.get(key(px,pz))
    if(group&&group.some(b=>b.r&&b.h>-.15&&hypot(px-b.x,pz-b.z)<b.r+.43))return false
   }
   return true
  }
  if(free(p.x,p.z,a)){boat.rotation.y=a;yaw+=turn}
  else a=boat.rotation.y
  let x=p.x-sin(a)*shipSpeed*dt,z=p.z-cos(a)*shipSpeed*dt
  if(free(x,z,a)){p.x=x;p.z=z}else shipSpeed*=-.16
  if(abs(shipSpeed)>.34)wake(p.x+sin(a)*2,p.z+cos(a)*2)
  pos.copy(p)
 }
 function simulate(dt){
  elapsed+=dt
  let f=+keys.has('KeyW')-keys.has('KeyS')-w.joy[1],s=+keys.has('KeyD')-keys.has('KeyA')+w.joy[0]
  let lift=+(keys.has('Space')||keys.has('KeyR'))-(keys.has('KeyQ')||keys.has('ControlLeft')||keys.has('KeyC'))
  let boost=keys.has('ShiftLeft')||keys.has('ShiftRight')||w.sprint
  yaw+=dt*(+keys.has('ArrowLeft')-keys.has('ArrowRight'))*1.61
  pitch=clamp(pitch+dt*(+keys.has('ArrowUp')-keys.has('ArrowDown'))*1.25,-1.5,1.52)
  if(aboard){sail(dt,s,f,boost);return}
  const speed=(fly?(boost?54:12.8):water?(boost?4.8:2.46):(boost?7.32:3.54))/max(1,hypot(f,s))
  let factor=fly?cos(pitch):1,friction=1-Math.exp(-dt*(fly?6.8:water?4.4:standing?13:3.2))
  vel.x=mix(vel.x,(s*cos(yaw)-f*sin(yaw)*factor)*speed,friction)
  vel.z=mix(vel.z,(-s*sin(yaw)-f*cos(yaw)*factor)*speed,friction)
  if(fly)vel.y=mix(vel.y,(f*sin(pitch)+lift)*speed,friction)
  else if(w.jump&&(standing||water)){vel.y=water?4.3:4.72;standing=false}
  w.jump=false
  let x=clamp(pos.x+vel.x*dt,-840,840),z=clamp(pos.z+vel.z*dt,-840,840)
  if(!fly){
   const maxStep=water?2.35:.51
   if(deck(x,pos.z)>pos.y+maxStep||blocked(x,pos.z,pos.y)){vel.x=0;x=pos.x}
   if(deck(x,z)>pos.y+maxStep||blocked(x,z,pos.y)){vel.z=0;z=pos.z}
  }
  let floorY=deck(x,z)
  pos.x=x;pos.z=z
  if(!fly){
   water=floorY<-.91&&pos.y<-.47
   if(water){
    const buoyant=-1.14+.033*sin(elapsed*2.88)
    vel.y+=((buoyant-pos.y)*31-vel.y*8.4)*dt
    if(hypot(vel.x,vel.z)>.32)wake(x,z)
   }else vel.y-=9.81*dt
   pos.y+=vel.y*dt
   if(pos.y<max(floorY,-1.31)){pos.y=max(floorY,-1.31);vel.y=0}
   standing=pos.y<=floorY+.014
   if(standing&&hypot(vel.x,vel.z)>.42){
    let step=floor(walk/PI);walk+=hypot(vel.x,vel.z)*dt*1.98
    if(step!==floor(walk/PI))w.soundStep?.(floorY<0,w.decks.some(d=>inside(x,z,d)))
   }
  }else pos.y=clamp(pos.y+vel.y*dt,max(-1.06,floorY+.08),882)
 }
 w.updateCamera=(dt)=>{
  if(aboard){
   const a=boat.rotation.y
   cam.position.set(pos.x+sin(a)*1.17,1.26+boat.position.y,pos.z+cos(a)*1.17)
  }else{
   let goal=1.615+(standing&&!fly?sin(walk*2)*.021*clamp(hypot(vel.x,vel.z)/2):0)
   eye=mix(eye,goal,1-Math.exp(-14*dt))
   cam.position.set(pos.x,max(.255,pos.y+eye),pos.z)
  }
  cam.rotation.set(pitch,yaw,aboard?boat.rotation.z*.39:0,'YXZ')
  w.mode=aboard?'划船':fly?'飞行':water?'游泳':'徒步'
  w.canBoat=canBoat()||aboard;w.aboard=aboard;w.fly=fly
 }
 w.step=dt=>{
  if(!w.menu&&!w.exporting){
   if(w.tour)glide(dt)
   // 累积帧间隔，以 120 Hz 更新移动与碰撞，剩余时间留到下一帧。
   else{acc+=dt;while(acc>1/120){simulate(1/120);acc-=1/120}}
  }
  w.updateCamera(dt);w.hud(dt);w.soundTick?.(dt)
 }
 const el=w.renderer.domElement
 el.addEventListener('pointerdown',e=>{
  if(w.menu||w.exporting)return
  if(w.tour){w.toggleTour();return}
  drag={x:e.clientX,y:e.clientY,id:e.pointerId};el.setPointerCapture(e.pointerId);el.classList.add('drag')
 })
 el.addEventListener('lostpointercapture',()=>{drag=null;el.classList.remove('drag')})
 document.addEventListener('mousemove',e=>{if(document.pointerLockElement===el&&!w.tour)turn(e.movementX,e.movementY)})
 function turn(dx,dy){
  let k=.0031*w.sensitivity*cam.fov/61
  yaw-=dx*k;pitch=clamp(pitch-dy*k,-1.51,1.51)
 }
 el.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id||document.pointerLockElement)return
  turn(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY
 })
 el.addEventListener('dblclick',()=>{try{el.requestPointerLock()?.catch(()=>{})}catch{}})
 el.addEventListener('contextmenu',e=>e.preventDefault())
 el.addEventListener('wheel',e=>{if(!w.menu&&!w.exporting)w.zoom(cam.fov+Math.sign(e.deltaY)*3)},{passive:true})
 addEventListener('blur',clear)
}
