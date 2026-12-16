import * as T from 'three'
import {times} from './atmos'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {vec,geo,put,ground,rand,cabins,R,PI,sin,cos,hypot,abs,clamp,mix,max,min} from './land'
const V=vec,standard=(color,opts={})=>new T.MeshStandardMaterial({color,...opts})
function group(parent,x=0,y=0,z=0,r=0){let o=new T.Group();parent.add(o);o.position.set(x,y,z);o.rotation.y=r;return o}
const unit=new T.BoxGeometry(1,1,1)
function box(g,m,x,y,z,a,b,c,rx=0,ry=0,rz=0){
 let o=put(g,unit,m,x,y,z);o.rotation.set(rx,ry,rz,'YXZ');o.scale.set(a,b,c);return o
}
function pole(g,m,x,y,z,b,t,h,s=14){
 return put(g,new T.CylinderGeometry(t,b,h,s),m,x,y,z)
}
function rod(g,m,a,b,r,r2=r,steps=10){
 const d=b.clone().sub(a),o=pole(g,m,0,0,0,r,r2,d.length(),steps)
 o.position.copy(a).lerp(b,.5);o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o
}
function tube(g,m,points,r=.025,len=18,sides=7){
 const path=new T.CatmullRomCurve3(points.map(a=>V(...a)))
 return put(g,new T.TubeGeometry(path,len,r,sides),m)
}
function ring(g,m,x,y,z,a,b,rx=PI/2){
 let o=put(g,new T.TorusGeometry(a,b,7,28),m,x,y,z);o.rotation.x=rx;return o
}
// Collapse static fittings by surface, keeping mobile assemblies independent.
function bake(g){
 g.updateMatrixWorld(true)
 const inv=g.matrixWorld.clone().invert(),byMaterial=new Map()
 g.traverse(o=>{
  if(!o.isMesh)return
  let model=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
  if(!model.attributes.uv)model.setAttribute('uv',new T.BufferAttribute(new Float32Array(model.attributes.position.count*2),2))
  model.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld))
  if(!byMaterial.has(o.material))byMaterial.set(o.material,[])
  byMaterial.get(o.material).push(model)
 })
 g.clear()
 for(let [m,ar] of byMaterial){
  let obj=put(g,mergeGeometries(ar),m)
  if(m.isMeshBasicMaterial)obj.castShadow=false
  ar.forEach(v=>v.dispose())
 }
}
function glow(w,g,x,y,z,size,color){
 if(!w.halo){
  let c=document.createElement('canvas');c.width=c.height=128
  let p=c.getContext('2d'),grad=p.createRadialGradient(64,64,0,64,64,64)
  for(let [d,a] of [[0,1],[.12,.64],[.4,.18],[.66,.051],[1,0]])grad.addColorStop(d,'rgba(255,255,255,'+a+')')
  p.fillStyle=grad;p.fillRect(0,0,128,128);w.halo=new T.CanvasTexture(c)
 }
 const o=new T.Sprite(new T.SpriteMaterial({map:w.halo,transparent:true,color,depthWrite:false,blending:T.AdditiveBlending}))
 o.position.set(x,y,z);o.scale.setScalar(size);g.add(o);o.renderOrder=3;return o
}
function timber(w,tint=0xffffff,ry=1){
 const map=w.tex.wood.clone(),normalMap=w.tex.woodN.clone(),roughnessMap=w.tex.woodR.clone()
 for(let t of [map,normalMap,roughnessMap]){t.repeat.y=ry;t.needsUpdate=true}
 return standard(tint,{map,normalMap,roughnessMap,normalScale:new T.Vector2(.66,.66)})
}
function dock(w,m,x,z,rot,len,width,special){
 const g=group(w.scene,x,0,z,rot)
 const count=Math.round(len/.265),s=len/count
 for(let i=0;i<count;i++){
  const y=.677+R(-.004,.004),pz=-len/2+(i+.5)*s
  let board=new RoundedBoxGeometry(width+R(-.024,.024),.107,s-.009,1,.009)
  const uv=board.attributes.uv
  let v0=Math.floor(rand()*12)/13
  for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)*.96+R(0,.0007),v0+uv.getY(k)*.075)
  const plank=put(g,board,m.plank,R(-.008,.008),y,pz)
  plank.rotation.y=R(-.003,.003)
  for(let d of [-1,1])for(let a of [-.064,.064])pole(g,m.steel,d*(width*.5-.174),y+.054,pz+a,.012,.012,.005,7)
 }
 for(let sign of [-1,1]){
  let xx=sign*(width*.5+.04)
  box(g,m.dark,sign*(width/2-.2),.52,0,.18,.23,len)
  const num=Math.round(len/2.92)
  for(let i=0;i<=num;i++){
   let pz=-len/2+.16+i*(len-.32)/num,top=1.32+R(-.06,.04)
   if(special&&i===1&&sign===1)top=1.47
   let wood=pole(g,m.pole,xx,(top-3.6)/2,pz,.129,.116,top+3.6,18)
   wood.rotation.y=R(0,PI)
   pole(g,m.cap,xx,top+.004,pz,.116,.109,.018,18)
   pole(g,m.steel,xx,.58,pz,.136,.136,.087)
   for(let j=0;j<4;j++)ring(g,m.rope,xx,top-.12-j*.028,pz,.126,.017)
   if(i<num&&(!special||sign===1&&i<3)){
    let end=pz+(len-.32)/num
    tube(g,m.rope,[[xx,top-.17,pz],[xx+.014,.86,(end+pz)*.5],[xx,1.12,end]],.022)
   }
   w.colliders.push({x:x+cos(rot)*xx+sin(rot)*pz,z:z+cos(rot)*pz-sin(rot)*xx,r:.125,y:-3.6,h:top})
   if(special&&i===1&&sign===1){
    let l=group(g,xx,top,pz)
    pole(l,m.steel,0,.035,0,.151,.137,.059,8);pole(l,m.brass,0,.087,0,.126,.109,.074,12)
    pole(l,m.lamp,0,.249,0,.101,.089,.265,10)
    for(let a=0;a<4;a++)rod(l,m.steel,V(cos(a*PI*.5)*.117,.095,sin(a*PI*.5)*.117),V(cos(a*PI*.5)*.115,.393,sin(a*PI*.5)*.115),.011)
    pole(l,m.steel,0,.425,0,.154,.072,.095,10);pole(l,m.brass,0,.483,0,.073,.066,.039)
    ring(l,m.steel,0,.541,0,.066,.009,0)
    const pos=V(xx,top+.238,pz).applyAxisAngle(V(0,1,0),rot).add(g.position)
    const halo=glow(w,w.scene,pos.x,pos.y,pos.z,1.27,0xffa437)
    const lamp=new T.PointLight(0xff993f,5.1,6,2);lamp.position.copy(pos);lamp.position.x-=.18;w.scene.add(lamp)
    w.lights.push(i=>{lamp.intensity=[7,0,3,9][i];halo.material.opacity=[.68,.1,.45,.89][i]})
   }
  }
 }
 if(special){
  const coil=[]
  for(let i=0;i<215;i++){
   let f=i/214,a=f*PI*10,r=.115+.195*f
   coil.push([.69+cos(a)*r,.758+.003*sin(a),-2.02+sin(a)*r])
  }
  coil.push([1.09,.76,-1.92],[.959,.803,-1.67],[.648,.8,-1.81],[.38,.798,-2.04],[.17,.76,-2.25],[.24,.755,-2.43])
  tube(g,m.rope,coil,.018,245,9)
 }
 bake(g)
 w.decks.push({x,z,rot,width,len,h:.733})
}
function cabin(w,m,x,z,y,r,k,index){
 const g=group(w.scene,x,y,z,r);g.scale.setScalar(k)
 const timber=index%3===1?m.dark:m.wall,roof=index%2?m.slate:m.tile
 box(g,m.rock,0,-1.49,0,6.6,4.12,5.69)
 box(g,timber,0,2.09,0,6.54,3.26,5.63)
 for(let sign of [-1,1]){
  const tri=geo([-3.27,3.71,sign*2.81,3.27,3.71,sign*2.81,0,5.97,sign*2.81],sign>0?[0,1,2]:[0,2,1],[0,0,1,0,.5,.59])
  put(g,tri,timber)
  for(let x0 of [-3.24,-1.05,1.05,3.24])box(g,m.dark,x0,2.04,sign*2.84,.136,3.44,.14)
  for(let side of [-1,1]){
   const q=group(g,side*1.91,4.746,sign*1.97)
   q.rotation.z=-side*.60
   box(q,roof,0,0,0,4.72,.195,4.0)
   for(let j=-9;j<=9;j++)box(q,roof,j*.247,.102,0,.045,.058,4.02)
   box(q,m.cap,0,-.039,sign*2,4.82,.234,.12)
   box(q,m.dark,side*2.32,-.085,0,.188,.2,4.12)
  }
  for(let y0 of [.48,3.47])box(g,m.dark,0,y0,sign*2.865,6.75,.17,.156)
  for(let a of [-1,1])windowFrame(group(g,a*2.06,2.15,sign*2.87,sign===1?0:PI),1.23,1.42)
  windowFrame(group(g,0,4.45,sign*2.87,sign===1?0:PI),1.08,1.04)
  for(let z0 of [-1.4,1.4])windowFrame(group(g,sign*3.286,2.12,z0,sign*PI/2),1.19,1.3)
  for(let z0 of [-2.5,-1,1,2.5])box(g,m.dark,sign*3.31,3.55,z0,1.19,.17,.144,0,0,-sign*.59)
 }
 function windowFrame(a,b,h){
  box(a,m.dark,0,0,0,b+.24,h+.18,.122)
  box(a,m.glass,0,0,.073,b,h,.025)
  for(let s of [-1,1]){
   box(a,m.cap,0,h*.54*s,.09,b+.27,.09,.18)
   box(a,m.dark,s*b*.49,0,.098,.057,h,.093)
   box(a,m.dark,s*b*.23,0,.105,.033,h,.048)
  }
  box(a,m.dark,0,0,.11,b,.041,.047)
  box(a,m.dark,0,0,.11,.048,h,.047)
 }
 box(g,m.dark,0,1.77,2.85,1.42,2.55,.19)
 box(g,m.plank,0,1.75,2.981,1.16,2.39,.076)
 box(g,m.glass,0,2.35,3.024,.75,.65,.035)
 box(g,m.dark,0,2.35,3.06,.059,.69,.035)
 pole(g,m.brass,.4,1.68,3.067,.058,.058,.085)
 box(g,m.plank,0,.49,3.57,7.33,.216,1.49)
 for(let d of [-1,1]){
  for(let i=0;i<11;i++)box(g,m.dark,d*(.89+i*.256),1,4.18,.062,.931,.062)
  box(g,m.cap,d*2.18,1.493,4.18,2.78,.105,.12)
  box(g,m.dark,d*3.22,1.99,3.85,.181,4.21,.18)
 }
 for(let i=0;i<5;i++)box(g,m.plank,0,.434-i*.176,4.43+i*.332,1.83,.181,.349)
 box(g,m.rock,2.15,5.36,-1.76,.82,3.21,.86)
 box(g,m.slate,2.15,7.032,-1.76,1.08,.185,1.08)
 box(g,m.steel,2.15,7.22,-1.76,.69,.225,.69)
 bake(g)
 w.colliders.push({x,z,rot:r,dx:3.39*k,dz:3.05*k,y:y-2,h:y+5.9*k})
 w.decks.push({x:x+sin(r)*3.61*k,z:z+cos(r)*3.61*k,rot:r,width:7.36*k,len:1.59*k,h:y+.61*k})
 for(let i=0;i<4;i++)w.decks.push({x:x+sin(r)*(4.44+i*.332)*k,z:z+cos(r)*(4.44+i*.332)*k,rot:r,width:1.83*k,len:.353*k,h:y+(.537-i*.176)*k})
 const chimney=V(2.15,7.35,-1.76).multiplyScalar(k).applyAxisAngle(V(0,1,0),r).add(g.position)
 w.smoke.push(chimney)
}
function tower(w,m){
 const x=-35.25,z=-11.85,y=ground(x,z),r=.34
 const g=group(w.scene,x,y,z,r)
 box(g,m.rock,0,.58,0,4.22,2.8,4.22)
 box(g,m.plaster,0,6.61,0,3.85,9.87,3.85)
 for(let h of [1.91,7.12,11.53,14.81])box(g,m.cap,0,h,0,4.24,.24,4.24)
 for(let i=0;i<4;i++){
  const a=group(g,0,0,0,PI*.5*i)
  box(a,m.dark,1.85,8.05,1.85,.25,13.61,.25)
  box(a,m.lamp,0,13.19,1.32,2.64,2.77,.095)
  for(let j=0;j<7;j++)box(a,m.dark,0,11.88+j*.41,1.64,3.6,.18,.12)
  box(a,m.dark,0,4.85,1.951,.92,2.27,.073)
  box(a,m.glass,0,4.85,1.992,.64,2.01,.05)
  box(a,m.dark,0,4.85,2.03,.058,2.11,.048)
  for(let u of [3.71,4.52,5.18,5.98])box(a,m.dark,0,u,2.03,.92,.079,.08)
  for(let u of [2.27,2.49,6.68,10.96,11.16])box(a,m.cap,0,u,1.937,3.91,.083,.12)
  for(let s of [-1,1])box(a,m.dark,s*1.35,4.59,1.94,.09,4.15,.099)
  let face=pole(a,m.slate,0,9.27,1.98,1.24,1.24,.09,36);face.rotation.x=PI*.5
  ring(a,m.brass,0,9.27,2.064,1.26,.072,0)
  for(let j=0;j<12;j++){
   let k=j*PI/6;box(a,m.glass,1.018*sin(k),9.27+1.018*cos(k),2.072,.077,.25,.034,0,0,-k)
  }
  put(a,new T.SphereGeometry(.099,10,7),m.brass,0,9.27,2.129)
 }
 pole(g,m.tile,0,15.32,0,3.67,2.65,1.02,4).rotation.y=PI*.25
 pole(g,m.tile,0,19.28,0,2.73,.145,6.91,4).rotation.y=PI*.25
 pole(g,m.brass,0,23.21,0,.079,.046,1.57)
 put(g,new T.SphereGeometry(.19,12,9),m.brass,0,22.88,0)
 bake(g)
 for(let i=0;i<4;i++){
  const side=group(g,0,0,0,PI*.5*i),h=group(side,0,9.27,2.088),minute=group(side,0,9.27,2.115)
  rod(h,m.glass,V(0,-.09,0),V(0,.643,0),.063,.042)
  rod(minute,m.glass,V(0,-.14,0),V(0,.91,0),.042,.025)
  w.lights.push(index=>{
   let [a,b]=times[index][1].split(':').map(Number)
   h.rotation.z=-(a+b/60)*PI/6;minute.rotation.z=-b*PI/30
  })
 }
 w.colliders.push({x,z,rot:r,dx:2.1,dz:2.1,h:y+21,y:y-2})
}
function boat(w,m){
 const g=group(w.scene,-2.62,0,69.52,.049)
 let profile=[[-2.53,.018,.21],[-2.17,.42,.088],[-1.62,.677,.035],[-.7,.826,0],[.47,.85,0],[1.43,.776,.046],[2.02,.583,.103],[2.28,.436,.146]]
 function line(u,d){return profile.map(([z,b,h])=>[d*b*(.59+.41*u),-.204+.695*u+h,z])}
 for(let d of [-1,1]){
  for(let i=0;i<8;i++){
   let p=[],uv=[],idx=[]
   for(let j=0;j<8;j++){
    let a=line(i/8,d)[j],b=line((i+1)/8,d)[j]
    p.push(...a,...b);uv.push(j/6,i/13,j/6,(i+1)/13)
    if(j<7)idx.push(j*2,j*2+1,j*2+2,j*2+2,j*2+1,j*2+3)
   }
   put(g,geo(p,idx,uv),i===6?m.cream:i===7?m.cap:m.red)
   tube(g,m.rib,line(i/8,d),.009,28)
  }
  tube(g,m.cap,line(1,d),.046,42)
  for(let i=1;i<7;i++){
   let [x,y,z]=line(.97,d)[i]
   rod(g,m.cap,V(x,y,z),V(x*.57,-.112,z),.027)
  }
 }
 for(let j=0;j<8;j++){
  let [z,b,h]=profile[j];if(j===0||j===7)box(g,m.red,0,.17+h,z,2*b,.682,.068)
 }
 for(let i=0;i<7;i++){
  let a=line(.408,1)[i],b=line(.408,1)[i+1];put(g,geo([...a,...b,-b[0],b[1],b[2],-a[0],a[1],a[2]],[0,1,2,0,2,3],[0,0,1,0,1,1,0,1]),m.cap)
 }
 for(let z of [-1.35,.0,1.37])box(g,m.plank,0,.338,z,1.31,.057,.323)
 for(let i=-3;i<=3;i++)box(g,m.dark,i*.122,.05,0,.115,.059,3.71)
 for(let d of [-1,1]){

  ring(g,m.brass,d*.83,.563,.23,.065,.013,0)
 }
 bake(g);w.boat=g

 const stowed=group(g),oars=[]
 for(let d of [-1,1]){
  rod(stowed,m.cap,V(d*.37,.42,-1.72),V(d*.53,.439,1.52),.036)
  box(stowed,m.cap,d*.51,.437,1.28,.178,.047,.638,0,.048*d,0)
  const pivot=group(g,d*.83,.563,.23)
  rod(pivot,m.cap,V(d*-.68,0,0),V(d*1.96,0,0),.032,.043)
  rod(pivot,m.rope,V(d*-.69,0,0),V(d*-.441,0,0),.04)
  box(pivot,m.cap,d*1.85,0,0,.65,.17,.042)
  box(pivot,m.red,d*2.12,0,0,.077,.174,.045)
  bake(pivot);oars.push({pivot,d})
 }
 let phase=0,force=0,lastHit=-5,vy=0
 w.ticks.push((dt,t)=>{
  const s=1+w.weather*1.3
  const angle=g.rotation.y
  function surface(u,v){
   const x=g.position.x+cos(angle)*u+sin(angle)*v,z=g.position.z+cos(angle)*v-sin(angle)*u
   return s*(.014*sin(t*1.09+x*1.68+z*.57)+.011*cos(t*1.42-z*2.1+x*.6))
  }
  const left=surface(-.62,0),right=surface(.62,0),front=surface(0,-1.3),back=surface(0,1.3)
  const target=(left+right+front+back+surface(0,0)*2)/6+.017
  vy+=((target-g.position.y)*30-6.8*vy)*dt;g.position.y+=dt*vy
  g.rotation.order='YXZ'
  g.rotation.z=mix(g.rotation.z,(right-left)/1.24-(w.rudder||0)*.012,1-Math.exp(-7*dt))
  g.rotation.x=mix(g.rotation.x,(front-back)/2.6-.007*force*sin(phase),1-Math.exp(-7*dt))
  stowed.visible=!w.aboard
  let effort=w.aboard?w.stroke||0:0
  force=mix(force,Math.abs(effort),1-Math.exp(-dt*5))
  phase+=dt*Math.sign(effort||1)*(3.8+Math.abs(w.speed||0)*.21)
  for(let {pivot,d} of oars){
   pivot.visible=!!w.aboard
   let amp=clamp(force+.28*Math.abs(w.rudder||0))
   pivot.rotation.set(0,-d*.54*sin(phase)*amp,-d*(.2+amp*(.056+.144*cos(phase))),'YXZ')
   if(w.aboard&&amp>.58&&cos(phase)>.66&&t-lastHit>.75){
    let tip=pivot.localToWorld(V(d*1.94,0,0))
    w.u[d===1?'oarR':'oarL'].value.set(tip.x,tip.z,t,1)
    if(d===1)lastHit=t
   }
  }
 })
}
export function built(w){
 const m={wall:timber(w,0xe5bb97,1.3),dark:timber(w,0x907566),cap:timber(w,0xffd39e,.12),plank:timber(w),pole:standard(0xbda280,{map:w.tex.bark,normalMap:w.tex.barkN}),steel:standard(0x383c3d,{metalness:.36,roughness:.41}),rope:standard(0xae9367,{map:w.tex.bark}),brass:standard(0xe1b577,{roughness:.32,metalness:.4}),rock:standard(0xa2a3a0,{map:w.tex.cliff,normalMap:w.tex.cliffN}),tile:timber(w,0xd9775c),slate:timber(w,0x706c70),glass:standard(0x332823,{emissive:0xffa145,emissiveIntensity:1.3,roughness:.18}),lamp:new T.MeshBasicMaterial({color:new T.Color(6,2.35,.39)}),red:standard(0xb2281c,{normalMap:w.tex.woodN,side:T.DoubleSide}),cream:standard(0xf6d9a3,{side:T.DoubleSide}),rib:standard(0x791b17),plaster:standard(0xfff6e3,{map:w.tex.cliff,emissive:0x55483c,emissiveIntensity:.34,normalMap:w.tex.cliffN,normalScale:new T.Vector2(.15,.15)})}
 m.cap.side=T.DoubleSide
 w.lights.push(i=>{m.glass.emissiveIntensity=[1.41,.18,.74,2.47][i];m.lamp.color.setRGB(6,2.65,.58).multiplyScalar([1,.34,.66,1][i])})
 w.decks=[];w.smoke=[]
 dock(w,m,0,73.23,0,15.3,2.48,true)
 dock(w,m,-38,1.18,.12,13.1,2.16,false)
 dock(w,m,38,7.96,PI/2,17.61,2.27,false)
 cabins.forEach((c,i)=>cabin(w,m,...c,i));tower(w,m);boat(w,m);camp(w,m)
 w.clock(0)
}
function camp(w,m){
 const g=group(w.scene,-4,1.86,-103)
 const suncloth=standard(0xc26728,{side:T.DoubleSide,normalMap:w.tex.woodN,normalScale:new T.Vector2(.09,.09)})
 const tent=group(g,-.4,0,-1.87,-.25)
 for(let d of [-1,1]){
  box(tent,suncloth,.766*d,1,0,2.55,.035,3.31,0,0,-d*.896)
  for(let z of [-1.54,1.54])rod(tent,m.cap,V(0,2.11,z),V(d*1.59,.0,z),.043)
  tube(tent,m.rope,[[0,1.95,d*1.52],[0,.97,d*2.11],[0,0,d*2.54]],.011)
  put(tent,geo([d*1.52,0,1.598,d*.58,0,1.598,0,1.95,1.598],[0,1,2],[0,0,1,0,.5,1]),suncloth)
  box(tent,m.dark,d*.75,.084,0,1.5,.12,3.1)
 }
 put(tent,geo([-1.52,0,-1.6,1.52,0,-1.6,0,1.95,-1.6],[0,1,2],[0,0,1,0,.5,1]),suncloth)
 box(tent,m.cap,0,1.97,0,.093,.075,3.57)
 box(tent,m.red,.36,.23,0,.72,.15,1.8)
 w.colliders.push({x:-4.4,z:-104.87,dx:1.56,dz:1.55,rot:-.25,h:3.91,y:1.7})
 const pit=group(g,.38,0,1.88)
 for(let i=0;i<17;i++){
  let a=i*2*PI/17
  let o=put(pit,new T.DodecahedronGeometry(.16,1),m.rock,.59*cos(a),.105,.59*sin(a));o.scale.y=R(.58,1.21)
 }
 for(let i=0;i<7;i++){
  let a=i*2*PI/7;rod(pit,m.pole,V(.39*cos(a),.06,.39*sin(a)),V(-.12*cos(a),.42,-.12*sin(a)),.073)
 }
 for(let d of [-1,1]){
  rod(g,m.pole,V(1.86*d,.29,.39),V(d*1.86,.29,2.91),.207)
  for(let z of [.6,2.68])rod(g,m.cap,V(d*1.57,.105,z),V(d*2.15,.105,z),.128)
 }
 bake(g)
 const lamp=new T.PointLight(0xff841c,9,7.2);lamp.position.set(.38,.77,1.88);g.add(lamp)
 let f=[],flame=glow(w,g,.38,.56,1.88,2.8,0xff7620)
 for(let i=0;i<27;i++)f.push(glow(w,g,0,0,0,.7,i%3?0xff9f13:0xff5213))
 w.ticks.push((dt,t)=>{
  lamp.intensity=9+sin(t*14)*2.18+sin(t*3.26)*2.6
  flame.material.opacity=lamp.intensity*.046
  f.forEach((v,i)=>{
   let a=(t*(.78+(i%4)*.31)+i/27)%1
   v.position.set(.38+.21*sin(i*4)+a*a*.21,.24+a*.76,1.88+.17*cos(i*8))
   v.scale.set(.45*(1-a),.86*(1-a),1);v.material.opacity=.91-a*.72
  })
 })
}
