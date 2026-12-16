import * as T from 'three'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {vec,attr,geo,put,R,n,rand,ground,path,reserved,smooth,clamp,mix,PI,sin,cos,hypot,abs,max,min,floor,shore} from './land'
function batch(parent,g,mat,list,cast=true,receive=true){
 if(!list.length)return
 let obj=new T.Object3D(),mesh=new T.InstancedMesh(g,mat,list.length)
 list.forEach(([x,y,z,sx,sy,sz,r,c,rx=0,rz=0],i)=>{
  obj.position.set(x,y,z);obj.rotation.set(rx,r,rz,'YXZ');obj.scale.set(sx,sy,sz);obj.updateMatrix()
  mesh.setMatrixAt(i,obj.matrix);if(c)mesh.setColorAt(i,c)
 })
 mesh.castShadow=cast;mesh.receiveShadow=receive
 mesh.computeBoundingSphere();parent.add(mesh);return mesh
}
function canvasTex(w,h,paint){
 const el=document.createElement('canvas');el.width=w;el.height=h;paint(el.getContext('2d'))
 const t=new T.CanvasTexture(el);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
function pineMap(whole){
 return canvasTex(768,1024,c=>{
  c.lineCap='round'
  function stroke(x,y,X,Y,w,color){c.beginPath();c.strokeStyle=color;c.lineWidth=w;c.moveTo(x,y);c.lineTo(X,Y);c.stroke()}
  function twig(x,y,d,h,width,light,level){
   let col='rgb('+[125*light,149*light,105*light].join(',')+')'
   const steps=level===0?6:12
   let a=x,b=y,t=0
   for(let i=1;i<=steps;i++){
    t=i/steps
    let X=x+d*t+R(-.025,.025)*h,Y=y+h*t+sin(t*PI)*abs(d)*.22+R(-.025,.025)*d
    stroke(a,b,X,Y,max(.65,width*(1-t*.75)),col);a=X;b=Y
    if(level>0&&i>1){
     let s=R(.18,.43)*(1-t*.76),sign=i%2?1:-1
     twig(a,b,d*s-h*sign*s*.72,h*s*.76+d*s*sign*.92-abs(d)*.11,width*.55,light*R(.78,1.24),level-1)
    }
   }
  }
  if(whole){
   stroke(384,1019,384,34,9,'#554739')
   for(let i=0;i<145;i++){
    let f=i/145,y=872-f*804,d=(i%2?1:-1)*(1-f*.86)*R(180,371)
    twig(384,y,d,R(-.19,.23)*abs(d)-38*f,12,R(.49,1.07)*(1+f*.26),2)
   }
   twig(384,104,4,-97,6,1.32,2)
  }else{
   stroke(384,1020,384,60,11,'#695842')
   for(let i=0;i<49;i++){
    let t=i/49
    twig(384,1000-847*t,(i%2?1:-1)*R(155,285)*(1-t*.68),R(-284,-143)*(1-t*.42),11,(.69+t*.36)*R(.68,1.19),2)
   }
  }
 })
}
function treeShape(mode){
 let p=[],idx=[],uv=[],colors=[],normals=[],wind=[]
 function add(x,y,z,u,v,nx,ny,nz,shade,weight){
  p.push(x,y,z);uv.push(u,v);normals.push(nx,ny,nz);colors.push(shade,shade,shade);wind.push(weight)
 }
 if(mode===0){
  for(let i=0;i<3;i++){
   let a=PI*i/3
   for(let j=0;j<=6;j++){
    let d=(j/6-.5)*.56,base=p.length/3
    for(let k=0;k<2;k++)add(d*cos(a),k,d*sin(a),j/6,k,cos(a)*d*3,.62,sin(a)*d*3,.91+k*.3,k*.035)
    if(j<6)idx.push(base,base+1,base+2,base+1,base+3,base+2)
   }
  }
 }else{
  let count=mode===1?121:228
  for(let i=0;i<count;i++){
   let f=i/count,y=.125+.841*f+R(-.014,.014),angle=i*2.399+R(-.27,.27)
   let radius=(1-f**1.19)*R(.119,.207)+.009,dx=cos(angle),dz=sin(angle),tilt=R(-.25,.14)+.63*f**4
   if(i>count-7){radius=.028;tilt=1.54}
   const width=radius*R(.36,.61)
   for(let side=0;side<(mode===2?2:1);side++){
    const sections=mode===2?4:2
    for(let j=0;j<=sections;j++){
     let t=j/sections,r=t*radius,k=p.length/3,baseY=y+tilt*r-.17*radius*sin(t*PI)
     for(let s of [-1,1]){
      let sideDist=width*s*(side?.32:1),h=baseY+(side?width*.72*s:.081*s*radius)
      add(dx*r-dz*sideDist,h,dz*r+dx*sideDist,s*.5+.5,t,dx,.62+f*.52,dz,(.41+.67*t+.22*f)*R(.87,1.09),t*.038+.012*f)
     }
     if(j<sections)idx.push(k,k+2,k+1,k+2,k+3,k+1)
    }
   }
  }
 }
 let g=geo(p,idx,uv,colors);attr(g,'normal',normals);attr(g,'sway',wind,1);return g
}
function vegetationMat(w,map,cut){
 let mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,map,alphaTest:cut})
 mat.onBeforeCompile=s=>{
  s.uniforms.clock=w.u.time;s.uniforms.storm=w.u.weather
  s.vertexShader='attribute float sway;uniform float clock,storm;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec3 root=instanceMatrix[3].xyz;
    float t=clock*1.27+dot(root.xz,vec2(.36,.192));
    transformed.x+=sway*(.135+storm*.33)*(sin(t)+.57*sin(t*1.51+position.x*7.));
    transformed.z+=sway*.12*cos(t*.81+position.y*2.);
  `)
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
   if(!gl_FrontFacing)normal=-normal;`)
 }
 return mat
}
function woodland(w){
 const trees=[[],[],[]],wood=[],shadow=[]
 let fir=pineMap(false),sprites=pineMap(true)
 const add=(x,z,h,force)=>{
  let y=ground(x,z),d=hypot(x,z)
  if(!force&&(y<.76||y>112||reserved(x,z,1.2)||n(x*.029,z*.029)<-.62))return
  if(!force&&abs(ground(x+1,z)-y)>.78)return
  let width=h*R(.73,1.18),k=R(.58,.94)
  const gold=n(x*.05+10,z*.05)>.51&&d<178
  let color=gold?new T.Color(R(1.7,2.9),R(.64,1.17),.18):new T.Color(k*.62,k*.84,k*.81)
  let m=d<135?1:0
  if(force||hypot(x,z-76)<35||hypot(x-51,z-8)<32||hypot(x+39,z+13)<24)m=2
  const a=R(0,6.283),lean=R(-.047,.047)
  trees[m].push([x,y-.36,z,width,h,width,a,color,lean,lean*.55])
  if(m>0){
   wood.push([x,y-.5,z,h*.0107,h*.96,h*.0107,a,null,lean,lean*.55])
   shadow.push([x,y+.054,z,width*.31,width*.31,1,0,null,-PI/2,0])
   w.colliders.push({x,z,r:h*.012+.075,h:y+h*.82,y:y-1})
  }
 }
 for(let i=0;i<27500;i++){
  let a=R(0,PI*2),d=sqrt1(R(88**2,384**2)),x=cos(a)*d,z=sin(a)*d
  if(d<145&&rand()<.51)continue
  add(x,z,R(5,15)*(1-.4*smooth(186,380,d)))
 }
 for(let i=0;i<570;i++)add(R(-100,100),R(-99,98),R(4,13))
 for(let [x,z,h] of [[-45,-8,16],[-47,-14,11],[-42,-20,13],[-31,-11,8],[-30,-16,13],[-35,-19,10],[16,73,11],[19,67,8],[22,69,14],[26,70,9],[26,74,11],[22,77,8],[-6,80,14],[7,80,16],[11,82,8],[-13,81,9],[44,2,10],[55,16,13],[48,-2,7]])add(x,z,h,true)
 let mat0=vegetationMat(w,sprites,.35),mat1=vegetationMat(w,fir,.32)
 for(let k=0;k<3;k++){
  let g=treeShape(k),clusters=new Map()
  for(let item of trees[k]){
   let id=floor(item[0]/68)+100*floor(item[2]/68)
   if(!clusters.has(id))clusters.set(id,[])
   clusters.get(id).push(item)
  }
  for(let list of clusters.values())batch(w.scene,g,k?mat1:mat0,list,k>0,k>0)
 }
 let trunk=new T.CylinderGeometry(.08,1,1,8,1,false);trunk.translate(0,.5,0)
 let bark=w.tex.bark,barkN=w.tex.barkN;bark.repeat.y=barkN.repeat.y=4
 batch(w.scene,trunk,new T.MeshStandardMaterial({map:bark,normalMap:barkN,roughness:.98,color:0x898379}),wood)
 // Scanned needle sprays on young firs
 let g=treeShape(1),uv=g.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setXY(i,.236+uv.getX(i)*.458,.221+uv.getY(i)*.426)
 let needle=vegetationMat(w,w.tex.fir,.24);needle.alphaMap=w.tex.firN
 let sprouts=[]
 for(let i=0;i<630;i++){
  let x=R(-125,125),z=R(-120,120),y=ground(x,z),h=R(.7,2.5)
  if(y>.63&&!reserved(x,z,.2))sprouts.push([x,y-.24,z,h*1.35,h,h*1.35,R(0,6.28),new T.Color(.72,.89,.82)])
 }
 batch(w.scene,g,needle,sprouts)
 // Local ambient occlusion under tree trunks
 let shade=canvasTex(96,96,c=>{let g=c.createRadialGradient(48,48,0,48,48,48);g.addColorStop(0,'#0009');g.addColorStop(.5,'#0004');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(0,0,96,96)})
 batch(w.scene,new T.PlaneGeometry(),new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}),shadow,false,false)
}
const sqrt1=Math.sqrt
function stones(w){
 const mat=new T.MeshStandardMaterial({map:w.tex.stone,normalMap:w.tex.stoneN,roughnessMap:w.tex.stoneR,normalScale:new T.Vector2(.84,.84)})
 let buckets=[[],[],[],[]]
 function add(x,z,size,t){
  let y=ground(x,z)
  if(reserved(x,z,size*.36)||y<-3||y>44)return
  let k=R(.53,1.07)*(y<.25?.65:1),c=new T.Color(k*.91,k*.96,k*1.05),sy=size*R(.54,1.09)
  buckets[t].push([x,y-.25*sy,z,size,sy,size*R(.73,1.27),R(0,PI*2),c,R(-.42,.42),R(-.24,.24)])
  if(size>.65)w.colliders.push({x,z,y:y-sy,h:y+sy*.59,r:size*.79})
 }
 for(let i=0;i<4550;i++){
  let a=R(0,PI*2),d=R(78,149),x=cos(a)*d*1.08,z=sin(a)*d-8
  let y=ground(x,z)
  if(y<1.14||rand()<.08||abs(y-ground(x+1,z))>.55){
   let s=R(.12,1.)**3*(y<.65?2.4:4.8)
   add(x,z,s,i%4)
   if(s>.64)for(let k=0;k<7;k++)add(x+R(-1.5,1.5)*s,z+R(-1.5,1.5)*s,s*R(.12,.38),k%4)
  }
 }
 for(let i=0;i<2100;i++){
  let x=R(-120,120),z=R(-108,108)
  if(abs(shore(x,z))<5)for(let j=0;j<12;j++)add(x+R(-2,2),z+R(-2,2),R(.035,.42),j%4)
 }
 for(let i=0;i<4;i++){
  let g=new T.IcosahedronGeometry(1,i+1);g.deleteAttribute('normal');g=mergeVertices(g)
  const p=g.attributes.position
  for(let j=0;j<p.count;j++){
   let x=p.getX(j),y=p.getY(j),z=p.getZ(j),s=.96+n(x*1.36+i,y*1.57+z)*.16+n(z*3.8,x*4)*.068
   p.setXYZ(j,(x+y*.15)*s,clamp(y*s,-.68,.82)+x*.076,z*s)
  }
  g.computeVertexNormals();batch(w.scene,g,mat,buckets[i])
 }
}
function meadow(w){
 const p=[],idx=[],col=[],wind=[]
 function v(x,y,z,c,s){p.push(x,y,z);col.push(c.r,c.g,c.b);wind.push(s)}
 for(let i=0;i<62;i++){
  let a=R(0,PI*2),d=R(.01,.58),x=cos(a)*d,z=sin(a)*d,width=R(.007,.021),h=R(.09,.43)
  let k=R(.44,1.21),c=new T.Color(.27*k,.44*k,.082*k),base=p.length/3
  let dx=cos(a)*width,dz=sin(a)*width
  for(let j=0;j<=2;j++){
   let f=j/2,c0=c.clone().multiplyScalar(.18+1.26*f),lean=.13*f*f
   for(let s of [-1,1])v(x+dx*s*(1-f*.96)-lean*sin(a),h*f-.046,z+dz*s*(1-f*.96)+lean*cos(a),c0,f*.32)
   if(j<2){let b=base+j*2;idx.push(b,b+1,b+2,b+1,b+3,b+2)}
  }
 }
 let g=geo(p,idx,null,col);attr(g,'sway',wind,1)
 const normal=g.attributes.normal
 for(let i=0;i<normal.count;i++)normal.setXYZ(i,normal.getX(i)*.45,1,normal.getZ(i)*.45)
 let mat=vegetationMat(w,null,0),clusters=new Map(),flowers=[]
 for(let i=0;i<42000;i++){
  let x=R(-130,130),z=R(-115,124)
  if(i<4100){x=R(-20,25);z=R(68,96)}
  let h=ground(x,z)
  if(h<.39||reserved(x,z,.03)||n(x*.27,z*.27)<-.53)continue
  let s=R(.53,1.56),k=R(.62,1.34),c=new T.Color(k,k*R(.76,1.15),k*.78)
  let id=floor(x/16)+floor(z/16)*100
  if(!clusters.has(id))clusters.set(id,{x:floor(x/16)*16+8,z:floor(z/16)*16+8,list:[]})
  clusters.get(id).list.push([x,h-.032,z,s,s,s,R(0,PI*2),c])
  if(rand()<.082)flowers.push([x,h,z,s,s,s,R(0,PI*2),new T.Color().setHex([0xffbd34,0xfff8f0,0x9d7fff,0xff6341][floor(rand()*4)])])
 }
 const patches=Array.from(clusters.values())
 for(let a of patches)a.mesh=batch(w.scene,g,mat,a.list,false,true)
 w.ticks.push(()=>{for(let a of patches)a.mesh.visible=hypot(w.cam.position.x-a.x,w.cam.position.z-a.z)<(w.quality===0?27:46)})
 let fp=[],fc=[],fi=[],fw=[]
 for(let j=0;j<8;j++){
  let x=R(-.36,.36),z=R(-.36,.36),y=R(.29,.55),a=fp.length/3
  fp.push(x-.006,0,z,x+.006,0,z,x+.004,y,z,x-.004,y,z);fi.push(a,a+1,a+2,a,a+2,a+3)
  for(let k=0;k<4;k++){fc.push(.18,.45,.07);fw.push(k<2?0:.2)}
  for(let k=0;k<6;k++){
   let u=k*PI/3,base=fp.length/3
   fp.push(x,y,z,x+cos(u-.44)*.032,y+.012,z+sin(u-.44)*.032,x+cos(u)*.044,y+.018,z+sin(u)*.044,x+cos(u+.44)*.032,y+.012,z+sin(u+.44)*.032)
   fi.push(base,base+1,base+2,base,base+2,base+3)
   fc.push(1.5,.69,.114,2,2,2,1.7,1.7,1.7,2,2,2);fw.push(.2,.2,.2,.2)
  }
 }
 const fg=geo(fp,fi,null,fc);attr(fg,'sway',fw,1)
 for(let i=0;i<fg.attributes.normal.count;i++)fg.attributes.normal.setXYZ(i,0,1,0)
 batch(w.scene,fg,mat,flowers,false,true)
}
export function nature(w){woodland(w);stones(w);meadow(w)}
