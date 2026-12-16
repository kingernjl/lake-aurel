import * as T from 'three'
import {createNoise2D} from 'simplex-noise'
export const {sin,cos,abs,hypot,min,max,sqrt,PI,pow,floor}=Math
export const clamp=(x,a=0,b=1)=>max(a,min(b,x)),mix=(a,b,t)=>a+(b-a)*t
export const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
let seed=8314
export function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
export const R=(a,b)=>mix(a,b,rand()),n=createNoise2D(rand),gauss=(x,z,w,d)=>Math.exp(-((x/w)**2+(z/d)**2))
let range
export function initLand(buffer){range=new Uint16Array(buffer)}
function summit(x,z){
 // range.py 以 2 米为间隔采样，中心索引为 700。双线性插值后将每米 80 个单位还原为米。
 const u=clamp(x/2+700,0,1399.999),v=clamp(z/2+700,0,1399.999),i=floor(u)+floor(v)*1401,a=u%1,b=v%1
 return mix(mix(range[i],range[i+1],a),mix(range[i+1401],range[i+1402],a),b)/80
}
export function shore(x,z){
 const a=1-smooth(0,28,hypot(x,z-77)),b=1-smooth(0,26,hypot(x-45,z-8))
 let lake=(hypot(x*.855,z+8)-86)+(n(x*.028,z*.028)*5+n(x*.082,z*.082)*1.5+n(x*.29,z*.29)*.32)*(1-a)*(1-b)
 let east=(x-(89-50*gauss(0,z-6,1,27)))+n(.1*x,.1*z)*1.2
 lake=mix(lake,max(lake,east),1-smooth(41,73,abs(z-6)))
 let isle=12.6-hypot((x+38)*.84,(z+12)*1.24)+n(x*.13,z*.13)*1.5
 let spit=11-hypot((x-21)*.7,(z-74)*1.12)+n(x*.1,z*.1)*1.2
 return max(lake,isle,spit)
}
export const cabins=[[51,8,1.95,-1.14,1.13],[60,-5,3.35,-1.06,.99],[64,18,3.1,-1.74,.88],[75,1,5.75,-1.1,.83],[-39,-13,2.35,.45,.77],[-29,108,5.2,2.3,1.08],[-77,-68,3.6,.92,.95]]
export function ground(x,z){
 let r=hypot(x,z)
 if(r>=273)return summit(x,z)
 const s=shore(x,z)
 let low=s<0?max(-14,s*.37):s*.158
 low+=.07*n(x*.74,z*.74)+.18*n(x*.26,z*.26)+.34*n(x*.12,z*.12)
 let hill= (n(x*.034,z*.034)*1.12+n(.016*x,.016*z)*2.45+2.1)*smooth(4,32,s)
 let mid=low+hill+smooth(102,210,r)*(15+n(x*.014,z*.014)*12+n(x*.039,z*.039)*4+n(x*.102,z*.102)*1.8)
 mid+=23*gauss(x+102,z-4,21,42)+18*gauss(x+44,z+126,34,24)+12*gauss(x-88,z+87,33,26)+15*gauss(x-88,z-78,18,28)
 mid=mix(mid,(z-78)*.25,1-smooth(2,8,hypot(x,z-78)))
 mid=mix(mid,1.06+.058*(z-82),1-smooth(1,9,hypot(x,z-85)))
 for(const [cx,cz,h,rot,k] of cabins){
  let d=hypot(x-cx,z-cz)/k
  if(d<10)mid=mix(h,mid,smooth(5.1,10,d))
 }
 mid=mix(2.2,mid,smooth(4,9,hypot(x-56,z-21)))
 mid=mix(1.86,mid,smooth(4,8,hypot(x+4,z+103)))
 return r>161?mix(mid,summit(x,z),smooth(161,273,r)):mid
}
export function path(x,z){
 let loop=abs(hypot(x*.867,z+8)-97 + n(x*.035,z*.035)*1.15)
 let way=min(loop,z>76?abs(x+2*sin((z-81)*.18)):99, x>36&&x<90?abs(z-14-.016*(x-54)**2):99)
 return 1-smooth(.93,1.74,way+n(.42*x,.42*z)*.26)
}
export function reserved(x,z,pad=0){
 if((abs(x+38)<2&&z>-9&&z<10)||(abs(z-8)<2&&x>26&&x<48))return true
 if(abs(x)<2.25+pad&&z>61&&z<87||hypot(x-56,z-21)<5.4+pad||hypot(x+4,z+103)<5.2+pad)return true
 for(const [a,b,h,r,s] of cabins)if(hypot(x-a,z-b)<5.6*s+pad)return true
 return path(x,z)>.12
}
export const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export function put(parent,g,m,x=0,y=0,z=0,shadow=true){
 const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=shadow;o.receiveShadow=true;parent.add(o);return o
}
export function attr(g,k,ar,sz=3){g.setAttribute(k,new T.Float32BufferAttribute(ar,sz));return g}
export function geo(p,i,uv,c){
 const g=attr(new T.BufferGeometry(),'position',p)
 if(i)g.setIndex(i); if(uv)attr(g,'uv',uv,2); if(c)attr(g,'color',c)
 g.computeVertexNormals();return g
}
export function terrain(w){
 const m=new T.MeshStandardMaterial({roughness:.9})
 const maps=['cliff','cliffN','grass','grassN','pebble','pebbleN']
 m.onBeforeCompile=s=>{
  s.uniforms.west=w.u.sunVec;s.uniforms.midday=w.u.day;s.uniforms.night=w.u.night;s.uniforms.weather=w.u.weather;
  for(const k of maps)s.uniforms[k]={value:w.tex[k]}
  s.vertexShader='attribute vec2 biomes;varying vec2 bio;varying vec3 wp,wn;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n wp=position;wn=normal;bio=biomes;')
  s.fragmentShader='varying vec3 wp,wn;varying vec2 bio;uniform vec3 west;uniform float midday,night,weather;uniform sampler2D '+maps.join(',')+';\n'+s.fragmentShader.replace('#include <map_fragment>',`
   vec3 N=normalize(wn);
   float h=wp.y;
   float slope=N.y;
   vec2 uvRock=vec2(wp.x*.82+wp.z*.43,wp.y*.95-wp.z*.56+wp.x*.32);

   vec3 rock=texture2D(cliff,uvRock*.069).rgb;
   float grey=dot(rock,vec3(.3,.58,.12));
   float cliffDetail=texture2D(cliff,uvRock*.31).r;
   float bands=texture2D(pebble,uvRock*.021).r;
   vec3 stone=vec3(.78,.84,.90)*(grey*.78+cliffDetail*.27)*(.55+bands*2.2);
   vec2 uvEarth=wp.xz*.19;
   vec3 leaf=texture2D(grass,uvEarth).rgb*vec3(.87,1.36,.67);
   float varg=texture2D(grass,wp.xz*.029).g;
   leaf*=vec3(.42+varg*3.,.63+varg*2.,.54+varg*2.);
   vec3 gravel=texture2D(pebble,wp.xz*.39).rgb;
   float shore=1.-smoothstep(.12,.83,h+(gravel.g-.15)*1.15);
   float soil=max(shore,smoothstep(.08,1.,bio.x+gravel.g*.56));
   float rockMix=max(1.-smoothstep(.58,.91,slope+rock.g*.23),smoothstep(58.,137.,h+grey*60.));
   vec3 turf=mix(leaf,gravel*vec3(1.17,1.05,.91),soil);
   vec3 land=mix(turf,stone,rockMix);
   float cover=smoothstep(105.,224.,h+grey*85.+bands*62.+20.*sin(wp.z*.047));
   float snow=smoothstep(.639,.813,slope*.76+cover*.43+(grey-.15)*.57+(bands-.2)*.33+(cliffDetail-.18)*.34)*cover;
   float occl=clamp((bio.y+.17)*.92,.32,1.);
   land=mix(land,vec3(1.12,1.13,1.18)*(.84+.32*cliffDetail),snow);
   diffuseColor.rgb=land*occl*mix(.43,1.,smoothstep(-.2,.32,h));
   if(h<0.)diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.75,1.47,1.46),vec3(.015,.103,.113),smoothstep(0.,4.,-h));
   vec2 bump=mix(texture2D(grassN,uvEarth).xy,texture2D(pebbleN,wp.xz*.39).xy,soil)-.5;
   vec2 br=texture2D(cliffN,uvRock*.11).xy-.5;
   vec3 detailN=mix(vec3(bump.x,0.,-bump.y)*1.45,vec3(br.x,br.y,-br.x*.38)*1.7,rockMix)*(1.-snow*.66);
  `).replace('#include <normal_fragment_maps>',`normal=normalize(normal+mat3(viewMatrix)*detailN);`).replace('#include <opaque_fragment>',`
   float dusk=(1.-night)*(1.-midday)*(1.-weather);
   float alpenglow=smoothstep(105.,245.,h)*smoothstep(-.44,.69,dot(normalize(vec3(west.x,.11,.09)),N))*dusk;
   outgoingLight.rgb+=vec3(1.12,.43,.16)*alpenglow*land*1.45;
   float belt=exp(-abs(h-49.)*.044)*smoothstep(123.,364.,length(cameraPosition-wp));
   outgoingLight+=vec3(.16,.181,.224)*belt*(1.-night*.86);
   #include <opaque_fragment>
  `)
 }
 // Batched grid patches with a common edge along each level of detail
 const patches=[[0,156,.5,78],[156,312,1,78],[312,1400,2,136]]
 for(let [inner,outer,step,chunk] of patches){
  const edges=[]
  for(let a of [-outer,-inner,inner]){const b=a===-outer?-inner:a===-inner?inner:outer
   if(b<=a)continue
   for(let i=a;i<b;i+=chunk)edges.push([i,min(b,i+chunk)])}
  if(inner===0){edges.length=0;for(let i=-outer;i<outer;i+=chunk)edges.push([i,i+chunk])}
  for(let [x0,x1] of edges)for(let [z0,z1] of edges){
   if(x0>=-inner&&x1<=inner&&z0>=-inner&&z1<=inner)continue
   const p=[],idx=[],b=[],nx=(x1-x0)/step,nz=(z1-z0)/step
   for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    let x=x0+i*step,z=z0+j*step,h=ground(x,z)
    if(outer<1400){
     if(abs(x)===outer&&(z/step)%2)h=(ground(x,z-step)+ground(x,z+step))*.5
     if(abs(z)===outer&&(x/step)%2)h=(ground(x-step,z)+ground(x+step,z))*.5
    }
    let a=p.length/3,l=a+nx+1
    if(i<nx&&j<nz)idx.push(a,l,a+1,a+1,l,l+1)
    p.push(x,h,z)
    b.push(inner===0?path(x,z):0,1)
   }
   let g=geo(p,idx),y=(a)=>p[3*a+1]
   for(let j=1;j<nz;j++)for(let i=1;i<nx;i++){
    let a=i+j*(nx+1),k=nx+1
    b[a*2+1]=clamp(1+(4*y(a)-y(a-1)-y(a+1)-y(a-k)-y(a+k))/(step*4),.27,1)
   }
   attr(g,'biomes',b,2)
   let mesh=put(w.scene,g,m,0,0,0,inner===0)
   if(inner>0)mesh.receiveShadow=false
  }
 }
}
