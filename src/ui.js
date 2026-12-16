import {ground,clamp,sin,cos,PI,hypot,abs,floor,rand,n} from './land'
import {sites} from './player'
import {times} from './atmos'
import {photograph} from './photo'
const $=id=>document.getElementById(id),body=document.body,el=(type,cn='')=>{let o=document.createElement(type);o.className=cn;return o}
const icons={
 tour:'<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H15v14H4.5A1.5 1.5 0 0 1 3 17.5zm12 3L21 6v12l-6-3.5"/><path d="m7.4 9.2 4.1 2.8-4.1 2.8z"/>',
 mute:'<path d="M11 4 5 9H2v6h3l6 5zM16 9l6 6m0-6-6 6"/>',
 sound:'<path d="M11 4 5 9H2v6h3l6 5zM15 8a5.5 5.5 0 0 1 0 8m3-11a9.5 9.5 0 0 1 0 14"/>',
 camera:'<path d="M2 8q0-2 2-2h3l2-3h6l2 3h3q2 0 2 2v10q0 2-2 2H4q-2 0-2-2Z"/><circle cx="12" cy="12.6" r="4.1"/>',
 settings:'<path d="M3 6h4m4 0h10M3 12h10m4 0h4M3 18h5m4 0h9"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>',
 full:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
 exit:'<path d="M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6"/>',
 close:'<path d="m5 5 14 14M19 5 5 19"/>',
 map:'<path d="M2 5.8 8.7 3 15.3 6 22 3v15.2L15.3 21l-6.6-3L2 21zM8.7 3v15m6.6-12v15"/>',
 set:'<path d="M2 16h20M5 20h14M6 16a6 6 0 1 1 12 0M3 9l1.6 1.4M12 7V2m7.4 8.4L21 9M9.5 4.5 12 7l2.5-2.5"/>',
 dawn:'<path d="M2 16h20M5 20h14M6 16a6 6 0 1 1 12 0M3 9l1.6 1.4M12 7V2m7.4 8.4L21 9M9.5 4.5 12 2l2.5 2.5"/>',
 noon:'<circle cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2m11-11h-2M3 12H1m19-8-1.6 1.6M5.6 18.4 4 20m0-16 1.6 1.6m12.8 12.8L20 20"/>',
 moon:'<path d="M20 15A9.2 9.2 0 0 1 9 3a9.2 9.2 0 1 0 11 12ZM17 2v6m-3-3h6"/>',
 next:'<path d="M9 6l6 6-6 6"/>',
 mouse:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
 done:'<path d="m5 12 5 5L20 7"/>'
}
function icon(n){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[n]+'</svg>'}
function drawMap(){
 const c=$('map').getContext('2d'),sz=720,s=sz/308,arr=c.createImageData(sz,sz)
 let prev=new Float32Array(sz),last=0
 for(let j=0;j<sz;j++)for(let i=0;i<sz;i++){
  let x=i/s-154,z=j/s-154,h=ground(x,z),o=(j*sz+i)*4
  let a=clamp((h-prev[i])*.48+(last-h)*.74,-.29,.29),contour=(floor(h/4)!==floor(last/4)||floor(h/4)!==floor(prev[i]/4))
  let k=.98+a+(contour?.22:0)+rand()*.061,d=clamp(h/41)
  let rgb=h<0?[26,77+h*1.53,92+h*.96]:[79+d*92,106+d*59,88+d*61]
  if(abs(h)<.16)rgb=[184,183,141]
  for(let u=0;u<3;u++)arr.data[o+u]=rgb[u]*k
  arr.data[o+3]=255;last=prev[i]=h
 }
 c.putImageData(arr,0,0);c.lineWidth=1;c.strokeStyle='#e5f3e722'
 for(let v=60;v<720;v+=100){c.beginPath();c.moveTo(v,0);c.lineTo(v,720);c.moveTo(0,v);c.lineTo(720,v);c.stroke()}
 c.fillStyle='#ffffffce';c.textAlign='center';c.font='500 21px Segoe UI';c.fillText('N',663,47)
 c.beginPath();c.moveTo(663,55);c.lineTo(653,90);c.lineTo(663,81);c.lineTo(673,90);c.fill()
 c.fillStyle='#fff9';c.font='italic 23px Georgia';c.fillText('Lake Aurel',370,413)
 c.fillStyle='#fff';c.font='18px Segoe UI';c.fillText('50 m',91,656);c.fillRect(32,670,50*s,3)
}
function compass(heading){
 const c=$('compass').getContext('2d')
 c.clearRect(0,0,540,98);c.save();c.scale(2,2);c.textAlign='center';c.textBaseline='middle'
 for(let i=Math.ceil((heading-59)/5)*5;i<heading+59;i+=5){
  let x=135+(i-heading)*2.51,major=i%15===0
  if(i%45===0){c.font='600 13px Segoe UI';c.fillStyle='#fff';c.fillText(['N','NE','E','SE','S','SW','W','NW'][((i%360+360)%360)/45],x,11)}
  c.fillStyle=major?'#ffffffea':'#fffb';c.fillRect(x-.5,major?21:24,1,major?8:5)
 }
 c.beginPath();c.fillStyle='#ffe3ad';c.moveTo(135,31);c.lineTo(131,38);c.lineTo(139,38);c.fill();c.restore()
}
export function controls(w){
 const {cam,keys}=w
 w.sensitivity=1;w.menu=null;w.photo=false
 let timer=0,photoWidth=7680,mapReady=false,visited=new Set([0]),lastHeading=-1,prevMode='',oldLoc='',tick=.5
 try{let a=JSON.parse(localStorage.getItem('aurel-explored-1'));if(Array.isArray(a))visited=new Set(a.filter(i=>Number.isInteger(i)&&i>=0&&i<6))}catch{}
 w.notify=t=>{clearTimeout(timer);$('notice').textContent=t;$('notice').classList.add('on');timer=setTimeout(()=>$('notice').classList.remove('on'),2100)}
 w.zoom=v=>{cam.fov=clamp(v,20,90);cam.updateProjectionMatrix();$('fov').value=cam.fov;$('deg').textContent=Math.round(cam.fov)+'°'}
 for(let b of document.querySelectorAll('[data-icon]')){b.innerHTML=icon(b.dataset.icon);b.setAttribute('aria-label',b.title)}
 const press=(id,fn)=>{$(id).onclick=e=>{if(w.exporting)return;fn();e.currentTarget.blur()}}
 const select=(id,i)=>[...$(id).children].forEach((b,j)=>b.classList.toggle('on',i===j))
 const bind=(id,fn)=>[...$(id).children].forEach((b,i)=>b.onclick=()=>{if(w.exporting)return;select(id,i);fn(i);b.blur()})
 const setTime=i=>{w.clock(i,w.weather);select('time',i);$('day').innerHTML=icon(['set','noon','dawn','moon'][i])+'<span class="dayText">'+times[i][0]+'</span><span class="num">'+times[i][1]+'</span>'+icon('next')}
 setTime(0)
 function menu(name=null){
  if(name===w.menu)name=null
  if(document.pointerLockElement)document.exitPointerLock()
  w.stop();w.menu=name;body.classList.remove('clean');body.classList.toggle('menu',!!name)
  $('overlay').hidden=!name;$('atlas').hidden=name!=='atlas';$('opts').hidden=name!=='opts'
  if(name==='atlas'){
   if(!mapReady){drawMap();mapReady=true}
   for(let i=0;i<sites.length;i++){
    $('mark'+i).classList.toggle('done',visited.has(i));$('route'+i).querySelector('svg').outerHTML=icon(visited.has(i)?'done':'next')
   }
   $('progress').textContent='已抵达 '+visited.size+' / 6　·　点击地点快速前往。返回南岸栈桥时，木舟也会回到原位。'
   $('here').hidden=abs(w.pos.x)>154||abs(w.pos.z)>154
   $('here').style.left=(50+w.pos.x/3.08)+'%';$('here').style.top=(50+w.pos.z/3.08)+'%'
  }
 }
 sites.forEach(([name,en,x,z],i)=>{
  let m=el('button'),b=el('button'),ix=String(i+1).padStart(2,'0')
  m.textContent=ix;m.title=name;m.id='mark'+i;b.id='route'+i
  m.style.left=(50+x/3.08)+'%';m.style.top=(50+z/3.08)+'%'
  m.onclick=b.onclick=()=>{menu();w.go(i)}
  b.innerHTML='<b>'+ix+'</b><div>'+name+'<small>'+en+'</small></div>'+icon('next')
  $('chart').insertBefore(m,$('here'));$('routes').append(b)
 })
 for(let b of document.querySelectorAll('.close'))b.onclick=()=>menu()
 $('overlay').onclick=e=>{if(e.target===$('overlay'))menu()}
 function photo(){
  if(document.pointerLockElement)document.exitPointerLock()
  body.classList.remove('clean');w.photo=!w.photo;body.classList.toggle('photo',w.photo);w.resize()
 }
 w.syncTour=()=>{body.classList.toggle('tour',w.tour);body.classList.remove('clean');if(document.pointerLockElement)document.exitPointerLock();if(w.photo)photo()}
 press('tour',w.toggleTour);press('endTour',w.toggleTour)
 press('settings',()=>menu('opts'));press('mapOpen',()=>menu('atlas'))
 press('day',()=>setTime((w.phase+1)%4));press('camera',photo);press('exitPhoto',photo)
 press('audio',()=>{let v=w.audio();$('audio').innerHTML=icon(v?'sound':'mute');w.notify('环境音已'+(v?'开启':'关闭'))})
 press('full',async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen()}catch{w.notify('请按 F11 切换浏览器全屏')}})
 document.addEventListener('fullscreenchange',()=>{$('full').innerHTML=icon(document.fullscreenElement?'exit':'full')})
 press('thirds',()=>{$('lines').hidden=!$('lines').hidden})
 press('shoot',()=>photograph(w,photoWidth))
 bind('res',i=>photoWidth=[1920,3840,7680][i]);bind('quality',i=>{w.quality=i;w.resize()})
 bind('time',setTime);bind('weather',i=>w.clock(w.phase,[0,.49,1][i]))
 $('sens').oninput=()=>{$('sv').textContent=$('sens').value;w.sensitivity=+$('sens').value}
 $('fov').oninput=()=>w.zoom(+$('fov').value)
 addEventListener('keydown',e=>{
  if(w.exporting||e.metaKey||e.altKey||e.ctrlKey&&e.code!=='ControlLeft')return
  let k=e.code
  if(['Tab','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home'].includes(k))e.preventDefault()
  if(e.repeat)return
  if(w.tour&&k!=='KeyT'&&k!=='KeyV'){w.toggleTour();return}
  if(k==='KeyG'&&!w.menu){w.toggleTour();return}
  if(k==='Escape'){
   if(w.menu)menu();else if(body.classList.contains('clean'))body.classList.remove('clean');else if(w.photo)photo();return
  }
  if(k==='Tab'){menu('opts');return}
  if(k==='KeyM'){menu('atlas');return}
  if(w.menu)return
  keys.add(k)
  switch(k){
   case 'Space':w.jump=true;break
   case 'KeyE':w.board();break
   case 'KeyF':w.toggleFly();break
   case 'KeyH':body.classList.toggle('clean');$('notice').classList.remove('on');break
   case 'KeyP':photo();break
   case 'KeyT':$('day').click();break
   case 'KeyV':$('audio').click();break
   case 'Home':w.go(0);break
   case 'Enter':if(w.photo)$('shoot').click();break
  }
 })
 addEventListener('keyup',e=>keys.delete(e.code))
 const stick=$('stick')
 function axis(e){
  const p=stick.getBoundingClientRect(),x=e.clientX-p.left-p.width*.5,y=e.clientY-p.top-p.height*.5,s=Math.max(36,hypot(x,y))
  w.joy=[x/s,y/s];w.sprint=s>56;$('nub').style.transform='translate('+36*x/s+'px,'+36*y/s+'px)'
 }
 stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);axis(e)}
 stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))axis(e)}
 stick.onlostpointercapture=()=>{w.joy=[0,0];w.sprint=false;$('nub').style.transform=''}
 press('air',w.toggleFly);press('board',w.board)
 for(let [id,k] of [['up','Space'],['down','KeyQ']]){
  $(id).onpointerdown=e=>{$(id).setPointerCapture(e.pointerId);keys.add(k);if(k==='Space')w.jump=true}
  $(id).onlostpointercapture=()=>keys.delete(k)
 }
 w.hud=dt=>{
  let heading=-cam.rotation.y*180/PI
  if(abs(heading-lastHeading)>.04){compass(heading);lastHeading=heading}
  let mode=w.mode+(w.canBoat?'b':'')
  if(mode!==prevMode){
   prevMode=mode
   let extra=w.aboard?'下船':'上船'
   $('mode').textContent=w.mode
   $('hints').innerHTML='<span><kbd>W A S D</kbd>'+(w.aboard?'划行':'移动')+'</span><span>'+icon('mouse')+'拖动环视</span>'+
    (w.canBoat?'<button id="promptBoat"><kbd>E</kbd>'+extra+'</button>':'')+
    '<button id="promptFly"><kbd>F</kbd>'+(w.fly?'落地':'飞行')+'</button><button id="promptMap"><kbd>M</kbd>地图</button><button class="extra" id="hide"><kbd>H</kbd>隐藏</button>'
   if(w.canBoat)press('promptBoat',w.board)
   press('promptFly',w.toggleFly);press('promptMap',()=>menu('atlas'));press('hide',()=>body.classList.add('clean'))
   $('air').textContent=w.fly?'落':'飞';$('board').textContent=w.aboard?'下':'舟'
  }
  tick+=dt;if(tick<.17)return
  tick=0
  let p=w.pos,near=-1,best=20
  sites.forEach(([a,b,x,z,c,d,h],i)=>{
   let dist=hypot(p.x-x,p.z-z,(h||0)-p.y)
   if(dist<best){near=i;best=dist}
  })
  let loc=near>=0?sites[near][0]:w.fly&&p.y>48?'雪峰上空':ground(p.x,p.z)<.1?'云岫湖心':p.y>115?'雪线之上':p.z>72?'南麓花径':p.x<0?'西岸杉林':'东岸林道'
  if(!w.tour&&near>=0&&best<12&&!visited.has(near)){
   visited.add(near)
   try{localStorage.setItem('aurel-explored-1',JSON.stringify([...visited]))}catch{}
   if(visited.size===sites.length)w.notify('六处风景已全部抵达')
  }
  if(loc!==oldLoc){$('loc').textContent=loc;oldLoc=loc}
  $('elevation').textContent='海拔 '+Math.round(1285+Math.max(0,p.y)).toLocaleString('en-US')+' m'
 }
}
