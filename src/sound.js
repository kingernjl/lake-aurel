import {hypot,clamp,R} from './land'
export function sound(w){
 let a,bus,air,wash,fire,buffer,time=3,enabled=false
 function noise(type,hz,q,vol,loop=true){
  const s=a.createBufferSource(),filter=a.createBiquadFilter(),amp=a.createGain()
  s.buffer=buffer;s.loop=loop;filter.type=type;filter.Q.value=q;filter.frequency.value=hz;amp.gain.value=vol;s.connect(filter).connect(amp).connect(bus);s.start(0,R(0,2))
  return {s,filter,amp}
 }
 function tone(h,end,duration,level,delay=0){
  let osc=a.createOscillator(),gain=a.createGain(),t=a.currentTime+delay
  osc.type='sine';osc.frequency.setValueAtTime(h,t);osc.frequency.exponentialRampToValueAtTime(end,t+duration)
  gain.gain.setValueAtTime(.00001,t);gain.gain.exponentialRampToValueAtTime(level,t+.027);gain.gain.exponentialRampToValueAtTime(.00001,t+duration)
  osc.connect(gain).connect(bus);osc.start(t);osc.stop(t+duration+.03)
 }
 w.audio=()=>{
  if(!a){
   a=new AudioContext()
   bus=a.createGain();bus.gain.value=0;bus.connect(a.destination)
   buffer=a.createBuffer(1,a.sampleRate*7,a.sampleRate)
   let arr=buffer.getChannelData(0)
   for(let i=0;i<arr.length;i++)arr[i]=Math.random()*2-1
   air=noise('lowpass',218,.7,.19);wash=noise('bandpass',760,.61,.063);fire=noise('highpass',1700,.42,0)
  }
  enabled=!enabled
  a.resume();bus.gain.setTargetAtTime(enabled?.56:0,a.currentTime,.22)
  return enabled
 }
 w.soundStep=(water,deck)=>{
  if(!enabled)return
  let o=noise('bandpass',water?990:deck?157:R(340,510),1,.23,false)
  o.amp.gain.setTargetAtTime(0,a.currentTime,.058);o.s.stop(a.currentTime+.27)
  if(deck)tone(106,55,.17,.097)
 }
 w.soundTick=dt=>{
  if(!a||!enabled)return
  let p=w.cam.position,t=a.currentTime
  const edge=clamp(1-p.y/14)
  air.filter.frequency.value=178+68*Math.sin(t*.428)+112*w.weather+clamp(p.y/120)*146
  wash.amp.gain.value=edge*(.041+.029*Math.sin(t*1.37))+.029*w.weather
  fire.amp.gain.value=clamp(1-hypot(p.x+3.62,p.z+101.12)/12)*(.075+.027*Math.sin(t*27))
  time-=dt
  if(time<=0){
   time=R(4,10)
   if(w.phase!==3)for(let j=0;j<4;j++)tone(R(1600,2200),R(2740,3320),R(.092,.22),.013,j*.155)
   if(hypot(p.x+35,p.z+12)<41)for(let j=1;j<=4;j++)tone(394*j,393*j,3.4/j,.045/j,j*.003)
  }
 }
 document.addEventListener('visibilitychange',()=>{if(a&&enabled){if(document.hidden)a.suspend();else a.resume()}})
}
