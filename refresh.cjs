const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{spawn}=require('node:child_process')
const port=Number(process.env.PORT||4242),origin='http://127.0.0.1:'+port
const dir=path.resolve(process.env.EPIS_HOME||(fs.existsSync('EPIS-4242/projects/history.sqlite')?'EPIS-4242/projects':'projects'))
const instance=crypto.createHash('sha256').update(dir.toLowerCase()).digest('hex')
const hash=crypto.createHash('sha256')
for(const f of ['server.js','studio.js','index.html','style.css','lab.R','charts.R','discovery.R','profile.R','evidence.R','advanced.R','method-analysis.R','publication.R','worldbank.R','manuscript.qmd','vendor/react.production.min.js','vendor/react-dom.production.min.js'])hash.update(f).update(fs.readFileSync(f))
const version=hash.digest('hex').slice(0,16)
const wait=ms=>new Promise(r=>setTimeout(r,ms))
async function health(){
 try{
 const res=await fetch(origin+'/health',{signal:AbortSignal.timeout(2000)})
 if(!res.ok)throw Error('Unrecognized listener on '+origin+'. Left it alone.')
 const h=await res.json()
 if(h.app!=='EPIS-ALE-42'||h.instance!==instance)throw Error('Another app or database owns '+origin)
 return h
 }catch(e){if(e.cause?.code==='ECONNREFUSED')return null;throw e}
}
async function main(){
 let h=await health()
 const managed=!!process.env.CODEX_NETWORK_PROXY_ACTIVE
 if(h&&(h.version!==version||h.managed&&!managed)){
 if(h.active||h.signing)throw Error('Finish active work or sign-in and try again.')
 if(!h.managed&&managed)throw Error('Launch start.cmd from Windows to retain the signed-in session.')
 const stop=await fetch(origin+'/action',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({op:'refreshServer',instance,version:h.version})})
 if(!stop.ok)throw Error((await stop.json()).error)
 for(let i=0;i<40&&h;i++){await wait(150);h=await health()}
 if(h)throw Error('Server still closing. Try again.')
 }
 if(!h){
 const child=spawn(process.execPath,['--preserve-symlinks-main','server.js'],{stdio:'inherit',windowsHide:true,env:{...process.env,PORT:String(port),EPIS_HOME:dir,EPIS_BUILD:version,EPIS_INSTANCE:instance}})
 for(let i=0;i<60&&!h;i++){
 await wait(200);h=await health()
 if(!h&&child.exitCode!==null)throw Error('Server could not start')
 }
 }
 if(!h||h.version!==version)throw Error('Build check failed')
 const res=await fetch(origin+'/action',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({op:'check'})})
 const a=await res.json()
 console.log(origin,version,h.studies,'studies. ChatGPT:',a.state)
 if(a.state!=='Connected')console.log('Use Sign in with ChatGPT in the Command centre if needed.')
 if(!process.argv.includes('--quiet'))spawn('explorer.exe',[origin+'/'],{stdio:'ignore'}).unref()
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
