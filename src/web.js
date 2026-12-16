// 网络版先完整接收资源，再交给现有的离线加载器。重试时保留已下载成功的文件。
const status = document.getElementById('status')
const files = Object.entries(window.files)
let ready = {}
const total = files.reduce((sum, [,file]) => sum + file.size, 0)
const received = new Map()
const retrying = new Set()

function progress() {
  const bytes = [...received.values()].reduce((a,b) => a+b, 0)
  const label = retrying.size ? '网络中断，正在重试' : '下载湖谷资源'
  status.textContent = label+' · '+(bytes/1e6).toFixed(1)+' / '+(total/1e6).toFixed(1)+' MB'
}

async function download(key, {url,size}) {
  const controller = new AbortController()
  let timer
  // 较慢的连接只要持续收到数据就继续加载。
  function resetTimer() {
    clearTimeout(timer)
    timer = setTimeout(() => controller.abort(), 45000)
  }
  resetTimer()
  try {
    const response = await fetch(url, {signal:controller.signal, cache:retrying.has(key)?'reload':'default'})
    if (!response.ok) throw Error(url+' HTTP '+response.status)
    const reader = response.body.getReader()
    const parts = []
    let length = 0
    while (true) {
      const {value,done} = await reader.read()
      if (done) break
      resetTimer()
      parts.push(value)
      length += value.byteLength
      received.set(key,length)
      progress()
    }
    if (length !== size) throw Error(url+' 下载不完整')
    return await new Promise((resolve,reject) => {
      const file = new FileReader()
      file.onload = () => resolve(file.result.split(',')[1])
      file.onerror = () => reject(file.error)
      file.readAsDataURL(new Blob(parts))
    })
  } finally {
    clearTimeout(timer)
  }
}

async function load() {
  const queue = files.filter(([key]) => !(key in ready))
  async function worker() {
    while (queue.length) {
      const [key,file] = queue.shift()
      for (let attempt=0; attempt<4; attempt++) {
        try {
          ready[key] = await download(key,file)
          retrying.delete(key)
          break
        } catch (error) {
          received.delete(key)
          retrying.add(key)
          progress()
          if (attempt===3) console.warn(file.url,error)
          else await new Promise(resolve => setTimeout(resolve,1000*2**attempt))
        }
      }
    }
  }
  progress()
  await Promise.all(Array.from({length:6},worker))
  if (retrying.size) {
    status.textContent = '有 '+retrying.size+' 项资源未下载完成　'
    const retry = document.createElement('button')
    retry.className = 'pill'
    retry.textContent = '继续下载'
    retry.onclick = () => { retry.disabled = true; load() }
    status.appendChild(retry)
    return
  }
  window.files = ready
  ready = null
  window.packed = true
  await import('./main')
}
load()
