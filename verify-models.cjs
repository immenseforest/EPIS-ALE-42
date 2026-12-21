// Isolated application database, local fixture catalogue, no live inference.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const temp=fs.mkdtempSync('work/models-check-'),port=44378,base='http://127.0.0.1:'+port
process.env.PORT=''+port;process.env.EPIS_HOME=path.resolve(temp);process.env.EPIS_CODEX='missing-test-client'
const models=[{id:'model-a',name:'Model A',efforts:['low','medium','high','xhigh','max','ultra'],default:true,normal:'low'},{id:'model-b',name:'Model B',efforts:['low','high','max'],normal:'low'}]
const calls=[]
function serverFixture(){
const source=fs.readFileSync('server.js','utf8').replace(/^status\(\);/m,'')
return new Function('require','models','calls',source+'\n'+
"auth.state='Connected';accountModels=async()=>models;readUsage=async()=>({windows:[]});cliRun=async args=>{if(args[0]==='login')return 'Connected';calls.push(args);return JSON.stringify({index:0,question:'What else?',links:[]})};return {server,db,setModels,modelPolicy,agent,create,dwAsk,socialPick,routing,agentArgs,auth}") (require,models,calls)
}
let a=serverFixture(),b
async function close(){await new Promise(resolve=>a.server.close(resolve));a.db.close()}
;(async()=>{
 const defaults=a.modelPolicy();assert.equal(defaults.preset,'Provider default');assert(!a.agentArgs(await a.routing('coach')).includes('--model'))
 const basePolicy={revision:0,model:'model-a',preset:'Deep Research',overrides:{archive:{model:'model-b',effort:'max'}}}
 await assert.rejects(a.setModels({...basePolicy,overrides:{archive:{model:'model-b',effort:'ultra'}}}))
 await a.setModels(basePolicy);await assert.rejects(a.setModels(basePolicy))
 const p=a.create();p.team.forEach(t=>t.model='@chatgpt')
 for(let i=0;i<6;i++)await a.agent(p,i,'fixture',new AbortController().signal,{},{})
 const w={id:'test',seed:'fixture',state:'Complete',waves:[],rounds:1,receipts:{}}
 for(const key of ['Director','Synthesis','Archivist','Pattern hunter','Outsider','Contrarian'])await a.dwAsk(w,'1/'+key,'fixture',{})
 await a.socialPick({...p,evidence:[{verified:true,source:'test',quote:'data'}]})
 const expected=['ultra','ultra','xhigh','medium','medium','ultra','ultra','ultra','max','xhigh','high','xhigh','high']
 assert.equal(calls.length,13)
 calls.forEach((args,i)=>{assert(args.includes('--ignore-user-config'));assert.equal(args[args.indexOf('--model')+1],i===8?'model-b':'model-a');assert.equal(args[args.indexOf('-c')+1],'model_reasoning_effort='+JSON.stringify(expected[i]))})
 await close();a=serverFixture()
 assert.equal(a.modelPolicy().overrides.archive.model,'model-b')
 console.log('PASS 13 role routes, CLI options, unsupported level rejection, stale update protection, restart')
 if(process.env.DW_BROWSER){
 b=await require('playwright').chromium.launch({headless:true,executablePath:process.env.DW_BROWSER})
 const page=await b.newPage({viewport:{width:1366,height:900}});page.setDefaultTimeout(5500)
 const errors=[];page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 await page.goto(base);await page.getByText('← Academic',{exact:true}).click();await page.locator('.mpTrigger').click()
 const dlg=page.locator('.mp')
 await dlg.getByText('Maximum Intelligence',{exact:true}).click()
 await dlg.getByLabel('Team model').selectOption('model-b')
 assert.equal(await dlg.getByLabel('Dotweaver CEO reasoning').inputValue(),'max')
 await dlg.getByText('Academic',{exact:true}).click()
 await dlg.getByLabel('Supervising Coach model').selectOption('model-a')
 await dlg.getByLabel('Supervising Coach reasoning').selectOption('ultra')
 await dlg.getByText('Apply settings').click();await dlg.waitFor({state:'hidden'})
 assert.equal((await a.routing('coach')).effort,'ultra');assert.equal((await a.routing('director')).effort,'max')
 await page.getByText('✦ Dotweaver',{exact:true}).click();await page.locator('.mpTrigger').click()
 await dlg.getByText('Balanced',{exact:true}).click();await dlg.getByText('Apply settings').click();await dlg.waitFor({state:'hidden'})
 assert.equal((await a.routing('scout')).effort,'low');assert.equal((await a.routing('director')).effort,'high')
 await page.locator('.mpTrigger').click();await dlg.getByText('Economy',{exact:true}).click();await dlg.getByText('Apply settings').click();await dlg.waitFor({state:'hidden'})
 assert.equal((await a.routing('coach')).effort,'low')
 await page.setViewportSize({width:390,height:844});await page.locator('.mpTrigger').click()
 await dlg.getByText('Provider default',{exact:true}).click();await dlg.getByText('Apply settings').click();await dlg.waitFor({state:'hidden'})
 assert.equal(await a.routing('director'),null);assert.deepEqual(errors,[])
 console.log('PASS Chrome presets, supported efforts, overrides, mode switching, mobile and default reset')
 }
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await b?.close();await close();for(const name of ['history.sqlite','history.sqlite-journal','history.sqlite-wal','history.sqlite-shm'])fs.rmSync(path.join(temp,name),{force:true});fs.rmdirSync(temp)})
