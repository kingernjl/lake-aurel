import * as T from 'three'
import {vec,ground,geo,attr,put,R,sin,cos,PI,n,clamp,max} from './land'
export const times=[
 ['落日','18:36', [.52,.40,-.94],0xffb276,4.85,0xadcfff,0x7a7189,1.32,0xffc381,0x8da9c4,1.08,0],
 ['晴昼','12:20',[-.55,.94,.38],0xfff3de,2.87,0xc1e3ff,0x9f9692,1.64,0xfff7e2,0x9bc1dc,1.02,1],
 ['晨曦','06:15',[-.88,.34,-.15],0xffbf91,3.5,0xb9d9f9,0xa497aa,1.64,0xffe1c8,0xc3ccdc,1.22,.18],
 ['星夜','22:40',[.56,.65,-.51],0x8ea9fd,.93,0x92bdff,0x524772,.52,0xb1d8ff,0x354974,.94,.05]
]
const U=value=>({value})
export function atmosphere(w){
 const {scene,renderer:r,cam,tex}=w
 const amb=new T.HemisphereLight(0xffffff,0x737373,1.2),sun=new T.DirectionalLight(0xffffff,3.3)
 scene.add(sun,sun.target,amb);sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-56,right:56,bottom:-56,top:56,near:.5,far:252})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.mapSize.set(3072,3072);sun.shadow.bias=-.00012;sun.shadow.normalBias=.036;sun.shadow.radius=2.2
 r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.shadowMap.autoUpdate=false
 const fog=scene.fog=new T.FogExp2(0xbfd9ee,.0011)
 // Linear HDR fog with a low band of haze around the tree line
 T.ShaderChunk.fog_fragment=`
 #ifdef USE_FOG
 float distFog=max(vFogDepth,0.);
 float fogFactor=1.-exp(-fogDensity*(distFog*.74+82.*(1.-exp(-distFog*.009))));
 gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,saturate(fogFactor));
 #endif`
 const u=w.u={time:U(0),sunVec:U(vec()),haze:U(fog.color),sunGlow:U(new T.Color()),day:U(0),night:U(0),weather:U(0),sunset:U(tex.sun),noon:U(tex.blue),brightness:U(1),mist:U(1)}
 const sky=put(scene,new T.SphereGeometry(2600,56,30),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:u,
  vertexShader:`varying vec3 dir;
  void main(){dir=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
  fragmentShader:`varying vec3 dir;
  uniform sampler2D sunset,noon;uniform float time,day,night,weather;uniform vec3 sunVec,haze,sunGlow;
  float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
  void main(){
   vec3 d=normalize(dir);float h=asin(clamp(d.y,-1.,1.))*.31830989;
   float az=atan(d.x,-d.z)*.159155;
   float ref=atan(sunVec.x,-sunVec.z)*.159155;
   vec3 warm=texture2D(sunset,vec2(az-ref+.602,.5+max(.0,h-.068)*1.36)).rgb;
   vec3 cool=texture2D(noon,vec2(az-ref+.599+time*.000071,.5+max(.0,h)*.98)).rgb;
   float clouds=clamp((cool.r-cool.b*.315)*1.95,0.,1.);
   vec3 col=mix(warm*vec3(1.04,.86,.85)+clouds*vec3(.48,.32,.22)*.77,cool*1.13,day);
   float dist=length(d-sunVec);
   col=mix(col,vec3(.014,.026,.069)*(.54+clouds),night);
   vec3 starCoord=d*460.;float star=hash(floor(starCoord));
   col+=night*smoothstep(.993,1.,star)*pow(max(0.,1.-length(fract(starCoord)-.5)*2.),3.)*7.;
   col+=sunGlow*(.044/(dist+.021)+.32*exp(-dist*9.)+5.*exp(-dist*65.)+8.*(1.-smoothstep(.011,.014,dist)))*mix(1.,.33,night);
   col=mix(haze,col,smoothstep(-.05,.29,d.y)*.71+.29);
   col=mix(col,haze*(.86+clouds*.44),weather*.72);
   gl_FragColor=vec4(col,1.);
  }`
 }),0,0,0,false)
 sky.frustumCulled=false;sky.renderOrder=-100
 const mirror=new T.PerspectiveCamera(),refTarget=new T.WebGLRenderTarget(1440,900,{type:T.HalfFloatType}),proj=new T.Matrix4()
 Object.assign(u,{reflect:U(refTarget.texture),mirrorMatrix:U(proj),ripples:U(waveTex()),oarL:U(new T.Vector4(0,0,0,0)),oarR:U(new T.Vector4(0,0,0,0)),wake:U(new T.Vector4(0,0,0,0))})
 const lake=water(w,u)
 const main=w.main=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:2,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true})
 const finalScene=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
 Object.assign(u,{frame:U(main.texture),crop:U(new T.Vector4(0,0,1,1))})
 const post=put(finalScene,new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  depthTest:false,depthWrite:false,uniforms:u,
  vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 st;uniform sampler2D frame;uniform float brightness,night;uniform vec4 crop;
   void main(){
    vec2 uv=st*crop.zw+crop.xy;
    vec3 c=texture2D(frame,st).rgb;
    vec3 glare=textureLod(frame,st,3.).rgb*.43+textureLod(frame,st,5.).rgb*.57;
    c+=max(vec3(0.),glare-.55)*.172;
    c*=brightness*(1.065-.38*dot(uv-.5,uv-.5));
    c=max(vec3(0.),c);
    vec3 film=clamp((c*(2.24*c+.175))/(c*(2.12*c+.88)+.205),0.,1.);
    float lum=dot(film,vec3(.2126,.7152,.0722));
    film=mix(vec3(lum),film,1.10);
    film+=vec3(-.008,.004,.015)*(1.-smoothstep(.06,.46,lum))*(1.-night*.64);
    film=pow(clamp(film,0.,1.),vec3(.47));
    film+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5)*.0033;
    gl_FragColor=vec4(film,1.);
   }`
 }),0,0,0,false)
 post.frustumCulled=false
 let sx=9999,sz=9999,sy=0
 w.clock=(i,weather=0)=>{
  w.phase=i;w.weather=weather
  let [label,h,d,sc,intensity,ac,gc,env,glow,hz,exp,day]=times[i]
  u.sunVec.value.set(...d).normalize();u.sunGlow.value.set(glow);u.day.value=day;u.night.value=+(i===3);u.weather.value=weather
  sun.color.set(sc);sun.intensity=intensity*(1-weather*.73);amb.color.set(ac);amb.groundColor.set(gc);amb.intensity=env*(1-weather*.1)
  fog.color.set(hz);fog.density=([.00049,.00061,.00132,.00107][i])+weather*.0026
  u.brightness.value=exp;u.mist.value=fog.density
  for(let fn of w.lights)fn(i)
  sx=9999
 }
 w.clock(0)
 w.size=(width,height,quality)=>{
  main.samples=quality<1?0:quality===2?4:2
  main.setSize(width,height);let k=Math.min(quality===0?.48:.84,(quality===2?2400:1600)/width)
  refTarget.setSize(Math.round(width*k),Math.round(height*k))
 }
 const plane=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4(),up=vec(0,1,0)
 w.reflection=()=>{
  // 把相机镜像到湖面下方。渲染倒影时隐藏水面，避免对正在写入的纹理再次采样。
  const c=cam.position
  if(Math.abs(c.x-sx)+Math.abs(c.z-sz)+Math.abs(c.y-sy)>5){
   sx=c.x;sz=c.z;sy=c.y
   sun.target.position.set(sx,Math.max(0,sy-3),sz)
   sun.position.copy(sun.target.position).addScaledVector(u.sunVec.value,131)
   r.shadowMap.needsUpdate=true
  }
  mirror.position.set(c.x,-c.y,c.z);mirror.rotation.set(-cam.rotation.x,cam.rotation.y,0,'YXZ')
  mirror.near=.06;mirror.far=3600;mirror.fov=cam.fov+3.;mirror.aspect=cam.aspect;mirror.updateProjectionMatrix();mirror.updateMatrixWorld()
  proj.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
  plane.set(up,.095).applyMatrix4(mirror.matrixWorldInverse)
  clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant)
  const e=mirror.projectionMatrix.elements
  q.set(Math.sign(clip.x)/e[0],Math.sign(clip.y)/e[5],-1,(1+e[10])/e[14])
  if(clip.dot(q)>.001){
   clip.multiplyScalar(2/clip.dot(q));e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1;e[14]=clip.w
  }
  lake.visible=false;r.setRenderTarget(refTarget);r.render(scene,mirror);lake.visible=true
 }
 w.paint=(out=null)=>{
  r.setRenderTarget(main);r.render(scene,cam);r.setRenderTarget(out);r.render(finalScene,screen)
 }
}
function waveTex(){
 const sz=512,data=new Uint8Array(sz*sz*4)
 for(let j=0;j<sz;j++)for(let i=0;i<sz;i++){
  const x=i/sz,y=j/sz
  for(let k=0;k<3;k++){
   let a=9+k*11
   function noise(x,y){return n(x*a+44*k,y*a)*.64+.25*n(x*a*2,y*a*2)+.11*n(x*a*4,y*a*4)}
   data[(j*sz+i)*4+k]=128+117*((1-y)*((1-x)*noise(x,y)+x*noise(x-1,y))+y*((1-x)*noise(x,y-1)+x*noise(x-1,y-1)))
  }
  data[(j*sz+i)*4+3]=255
 }
 const t=new T.DataTexture(data,sz,sz);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipMapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t
}
function water(w,u){
 const g=new T.PlaneGeometry(232,224,312,312);g.rotateX(-Math.PI*.5);g.translate(0,0,-6)
 const pos=g.attributes.position,depth=[]
 for(let i=0;i<pos.count;i++)depth.push(-ground(pos.getX(i),pos.getZ(i)))
 attr(g,'bed',depth,1)
 let lake=put(w.scene,g,new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:u,
   vertexShader:`
   uniform float time,weather;attribute float bed;varying float bottom;varying vec3 wp;
   void main(){
    wp=position;bottom=bed;
    wp.y=(1.+weather*1.3)*(.014*sin(time*1.09+wp.x*1.68+wp.z*.57)+.011*cos(time*1.42-wp.z*2.1+wp.x*.6));
    gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
   }`,
   fragmentShader:`
   uniform float time,weather,night;uniform vec3 sunVec,sunGlow,haze;uniform vec4 wake,oarL,oarR;
   uniform sampler2D reflectMap,ripples;uniform mat4 mirrorMatrix;varying float bottom;varying vec3 wp;
   vec2 disturbance(vec4 hit){
    vec2 v=wp.xz-hit.xy;
    float t=time-hit.z,r=length(v);
    return .14*hit.w*normalize(v+.0001)*cos(26.*r-9.*t)*exp(-t*1.59)*(1.-smoothstep(.0,.55,abs(r-t*1.07)));
   }
   void main(){
    vec3 V=cameraPosition-wp;float d=length(V);V/=d;
    vec2 xz=wp.xz;
    vec3 a=texture2D(ripples,xz*vec2(.041,.087)+time*vec2(.012,-.011)).rgb-.5;
    vec3 b=texture2D(ripples,xz*vec2(.158,.293)+time*vec2(-.014,.026)).rgb-.5;
    vec3 c=texture2D(ripples,xz*vec2(.47,1.07)+time*vec2(.04,-.043)).rgb-.5;
    vec2 ripple=(a.xy*.066+b.yz*.043+c.xy*.022)*(1.+weather*1.6);
    vec2 delta=wp.xz-wake.xy;float radius=length(delta);float lag=time-wake.z;
    ripple+=.087*wake.w*normalize(delta+.0001)*cos(radius*20.-lag*7.)*(1.-smoothstep(.05,1.6,abs(radius-lag*1.2)))*exp(-lag);
    ripple+=disturbance(oarL)+disturbance(oarR);vec3 N=normalize(vec3(ripple.x,1.,ripple.y));
    vec4 pr=mirrorMatrix*vec4(wp,1.);
    vec2 uv=pr.xy/pr.w*.5+.5;
    float f=clamp(dot(V,N),.0,1.);
    float fres=.115+.82*pow(1.-f,2.24);
    vec3 reflected=texture2D(reflectMap,clamp(uv+ripple*vec2(.39,.79)*(.6+.4*min(1.,10./d)),.002,.998)).rgb;
    vec3 tint=mix(vec3(.008,.151,.127),vec3(.002,.044,.064),smoothstep(0.,9.,bottom))*(1.-night*.85);
    vec3 col=mix(tint,reflected*vec3(.85,.95,.99),fres);
    vec3 H=normalize(V+sunVec);
    float spec=pow(max(0.,dot(H,N)),2200.)*12.+.34*pow(max(0.,dot(H,N)),71.);
    col+=sunGlow*spec*(1.-weather*.84);
    col=mix(col,haze,min(.18,d*.00055));
    float trans=exp(-max(0.,bottom)*.72/max(.16,f))*(1.-fres);
    gl_FragColor=vec4(col,1.-trans);
   }`
  }),0,0,0,false)
 u.reflectMap=u.reflect;lake.renderOrder=1;return lake
}
