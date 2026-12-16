import * as T from 'three'
import {terrain,initLand,vec} from './land'
import {player} from './player'
import {sound} from './sound'
import {controls} from './ui'
import {life} from './life'
import {built} from './build'
import {nature} from './nature'
import {atmosphere} from './atmos'
const $=id=>document.getElementById(id),canvas=$('game')
const show=(s)=>{$('status').textContent=s;return new Promise(r=>setTimeout(r,15))}
async function init(){
 await show('载入湖谷')
 const r=new T.WebGLRenderer({canvas,powerPreference:'high-performance',alpha:false,antialias:false})
 const w={scene:new T.Scene(),renderer:r,cam:new T.PerspectiveCamera(61,innerWidth/innerHeight,.055,3600),tex:{},lights:[],ticks:[],colliders:[]}
 let completed=0
 // 离线版从 HTML 解码数据，开发版按相对路径读取同一套资源。
 await Promise.all(Object.entries(window.files).map(async ([k,path])=>{
  if(k==='range'){
   let a=window.packed?Uint8Array.from(atob(path),c=>c.charCodeAt(0)).buffer:await (await fetch(path)).arrayBuffer()
   initLand(a)
  }else{
   const t=await new T.TextureLoader().loadAsync(window.packed?'data:image/jpeg;base64,'+path:path)
   // N 和 R 存储法线、蒙版或粗糙度数值，只有颜色贴图需要 sRGB 转换。
   if(!k.match(/[NR]$/))t.colorSpace=T.SRGBColorSpace
   t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=k==='sun'||k==='blue'?1:4;w.tex[k]=t
  }
  $('status').textContent='正在载入材质 · '+(++completed)+' / 19'
 }))
 window.files=null
 await show('生成山脊与湖岸')
 atmosphere(w);terrain(w)
 nature(w)
 built(w)
 life(w)
 await show('计算光照')
 let cam=w.cam;cam.position.set(0,2.34,75.2);cam.rotation.set(.028,0,0,'YXZ')
 w.quality=1
 function resize(){
  const screenW=w.photo?Math.min(innerWidth,innerHeight*16/9):innerWidth
  const screenH=w.photo?screenW*9/16:innerHeight
  let k=Math.min(devicePixelRatio,[.72,1.25,2][w.quality],Math.sqrt([1280*720,2560*1440,3840*2160][w.quality]/(screenW*screenH)))
  if(w.quality===2&&devicePixelRatio<1.4)k=Math.min(1.4,3840/screenW)
  let width=Math.round(screenW*k),height=Math.round(screenH*k)
  r.setSize(width,height,false);w.size(width,height,w.quality);cam.aspect=width/height;cam.updateProjectionMatrix()
 }
 w.resize=resize;resize();window.addEventListener('resize',resize)
 player(w);sound(w);controls(w)
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();w.exporting=true;$('load').style.display='grid';$('status').textContent='显卡连接中断，正在等待恢复。可按 F5 重新载入。'})
 canvas.addEventListener('webglcontextrestored',()=>location.reload())
 let start=performance.now()
 function loop(ms){
  requestAnimationFrame(loop)
  if(w.exporting||document.hidden||ms-start<1000/125)return
  let dt=Math.min(Math.max((ms-start)*.001,0),.09);start=ms
  if(!w.paused){w.u.time.value+=dt;for(let fn of w.ticks)fn(dt,w.u.time.value)}
  w.step?.(dt);w.reflection();w.paint()
  if(!w.ready){w.ready=true;$('load').style.display='none'}
 }
 if(!window.packed)window.w=w
 requestAnimationFrame(loop)
}
init().catch(e=>{console.error(e);$('status').innerText='启动失败，请使用开启硬件加速的 Chrome 或 Edge 浏览器。 '+e.message})
