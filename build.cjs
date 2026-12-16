const esbuild=require('esbuild'),fs=require('fs'),path=require('path')
const dev=process.argv.includes('--dev')
const web=process.argv.includes('--web')
// 网页版按需读取相对路径，离线版直接嵌入资源，两者使用相同的渲染代码。
let base=fs.readFileSync('src/game.html','utf8')
const code=esbuild.buildSync({entryPoints:[web?'src/web.js':'src/main.js'],bundle:true,platform:'browser',minify:!dev,target:'es2020',write:false}).outputFiles[0].text
let data={}
for(let f of fs.readdirSync('pack')){
 let k=f.split('.')[0]
 const url='pack/'+f
 data[k]=web?{url,size:fs.statSync(url).size}:dev?url:fs.readFileSync(url).toString('base64')
}
let credits=fs.readFileSync("NOTICES.txt","utf8")
let html=base.replace("</body>",()=>"<!--\n"+credits+"\n--></body>").replace('<!--bundle-->',()=>'<script>window.packed='+!(dev||web)+';window.files='+JSON.stringify(data)+';\n'+code.replace(/<\/script/gi,'<\\/script')+'</script>')
if(web){
 fs.mkdirSync('dist',{recursive:true})
 fs.cpSync('pack',path.join('dist','pack'),{recursive:true})
 fs.writeFileSync('dist/.nojekyll','')
 fs.writeFileSync('dist/index.html',html)
}else fs.writeFileSync(dev?'game.html':(process.argv[2]||'Aurel.html'),html)
