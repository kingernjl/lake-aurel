import * as T from 'three'
const frame=()=>new Promise(requestAnimationFrame)
export async function photograph(w,width){
 if(w.exporting)return
 const {cam,renderer:r}=w,old=cam.aspect,u=w.u.crop.value
 const status=document.getElementById('printing')
 w.exporting=true;w.stop();status.hidden=false
 let target
 try{
  // 每块四周多渲染 64 像素，给后期滤镜留出采样范围。拼接时仅取中央的 1920 × 1080。
  const height=width*9/16,columns=width/1920,extra=64,tw=1920+extra*2,th=1080+extra*2
  const paper=document.createElement('canvas');paper.width=width;paper.height=height
  const ctx=paper.getContext('2d',{alpha:false})
  let tile=document.createElement('canvas');tile.width=tw;tile.height=th
  const tc=tile.getContext('2d'),area=tc.createImageData(tw,th)
  status.textContent='正在准备 '+width+' × '+height+' 画面'
  await frame()
  cam.aspect=width/height;cam.updateProjectionMatrix()
  w.size(tw,th,2);w.reflection()
  target=new T.WebGLRenderTarget(tw,th,{depthBuffer:false})
  for(let j=0;j<columns;j++)for(let i=0;i<columns;i++){
   const x=i*1920,y=j*1080
   status.textContent='正在合成照片  '+(i+1+j*columns)+' / '+columns*columns
   await frame()
   cam.setViewOffset(width,height,x-extra,y-extra,tw,th)
   u.set((x-extra)/width,1-(y+1080+extra)/height,tw/width,th/height)
   w.paint(target)
   r.readRenderTargetPixels(target,0,0,tw,th,new Uint8Array(area.data.buffer))
   tc.putImageData(area,0,0)
   // WebGL 从底行开始读回像素，写入 Canvas 时需翻转纵轴。
   ctx.save();ctx.translate(x,y+1080);ctx.scale(1,-1);ctx.drawImage(tile,extra,extra,1920,1080,0,0,1920,1080);ctx.restore()
  }
  status.textContent='正在保存照片'
  const blob=await new Promise(resolve=>paper.toBlob(resolve,'image/jpeg',.98))
  if(!blob)throw Error('image size')
  let a=document.createElement('a');a.href=URL.createObjectURL(blob)
  a.download='Aurel-'+width+'x'+height+'-'+Date.now()+'.jpg';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),45000)
  w.notify('照片已导出　'+width+' × '+height)
 }catch(err){
  console.error(err);w.notify('照片未能保存，请降低导出分辨率')
 }finally{
  target?.dispose();cam.clearViewOffset();cam.aspect=old;cam.updateProjectionMatrix();u.set(0,0,1,1)
  r.setRenderTarget(null);w.exporting=false;w.resize();status.hidden=true
 }
}
