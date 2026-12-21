const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),{once}=require('node:events')
const origin='http://127.0.0.1:44348',home=fs.mkdtempSync('work/discovery-check-'),pause=ms=>new Promise(r=>setTimeout(r,ms))
const prompts=[]
let worker,browser,held=false,queries=[],requests=[],offline=false
const mock=http.createServer(async(req,res)=>{
 let body='';for await(const b of req)body+=b
 const send=o=>res.end(JSON.stringify(o))
 if(req.url==='/dw-model'){
 const {key,prompt}=JSON.parse(body); requests.push(key);prompts.push({key,prompt})
 if(held)await pause(1300)
 if(key.endsWith('/Director'))return send({weights:[2,3,5],rationale:'Balance novelty and overlap',jobs:(key.startsWith('1/')?['Open Library','Wikipedia','Crossref','Zenodo']:['Internet Archive','Europe PMC','Wikipedia','Crossref']).map((shelf,i)=>({shelf,query:(prompt.includes('hidden trail')?'follow ':'start ')+i,reason:'Go deeper'}))})
 return send({links:[{a:'S1',b:'S2',kind:'Tension',why:'A hidden trail',challenge:'Could this be chance?',next:'rare terminology'},{a:'S1',b:'S999',why:'bogus',challenge:'fake'}]})
 }
 queries.push(req.url)
 if(offline){res.writeHead(503);return res.end()}
 if(req.url.startsWith('/search.json'))return send({docs:[{key:'/works/OL123W',title:'Clock book'}]})
 if(req.url.startsWith('/w/api'))return send({query:{search:[{pageid:123,title:'Water page',snippet:req.url.includes('follow')?'Recognizable evidence about water clocks and their many historical applications across large regions.':''}]}})
 if(req.url.startsWith('/works'))return send({message:{items:[{title:['Time paper'],DOI:'10.1234/example'}]}})
 if(req.url.startsWith('/api/records'))return send({hits:{hits:[{id:12,metadata:{title:'Open data'}}]}})
 if(req.url.startsWith('/advancedsearch'))return send({response:{docs:[{identifier:'history',title:'Archival clock'}]}})
 if(req.url.startsWith('/europepmc'))return send({resultList:{result:[{id:'222',source:'MED',title:'Natural cycles'}]}})
 res.writeHead(404);res.end()
})
async function get(route){return (await fetch(origin+'/'+route)).json()}
async function post(op,data={},code=200){
 const res=await fetch(origin+'/action',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({op,...data})})
 const v=await res.json();assert.equal(res.status,code,JSON.stringify(v).slice(0,200));return v
}
async function until(f){for(let i=0;i<130;i++){if(await f())return;await pause(70)}throw Error('Timeout')}
async function start(){
 worker=spawn(process.execPath,['server.js'],{windowsHide:true,env:{...process.env,PORT:'44348',NODE_ENV:'test',EPIS_HOME:home,TEST_MODEL_PORT:String(mock.address().port),EPIS_CODEX:'missing-discovery-test-cli'},stdio:'inherit'})
 await until(async()=>{try{return (await get('health')).app==='EPIS-ALE-42'}catch{return false}})
}
async function kill(){if(worker&&worker.exitCode===null){const exited=once(worker,'exit');worker.kill();await exited}worker=null}
;(async()=>{
 mock.listen(0,'127.0.0.1');await once(mock,'listening');await start()
 const brief={schema:'epis-dotweaver/1',prompt:'Clocks and mechanisms',focus:'Transmission and independent discovery',lenses:{archivist:'original manuals',patternHunter:'oscillation rates',outsider:'automatic organs',contrarian:'chronological mismatch'}}
 const text=JSON.stringify(brief)
 assert.deepEqual(await post('weavePreview',{text:'\uFEFF'+text}),brief)
 for(const bad of [{...brief,approve:true},{...brief,rounds:30},{...brief,focus:'token=abc'},{...brief,lenses:{}},{...brief,prompt:'x'.repeat(401)},{schema:'epis-wizard/1'}]){
 await post('weavePreview',{text:JSON.stringify(bad)},400);await post('weaveStart',{brief:bad,approve:true,rounds:1},400)
 }
 assert.equal((await get('discovery')).length,0);assert.equal(requests.length,0)
 const data={seed:'Clocks',rounds:2,approve:true,brief}
 await post('weaveStart',{...data,approve:false},400);await post('weaveStart',{...data,rounds:31},400)
 held=true
 const {id}=await post('weaveStart',data),read=()=>get('discovery/'+id)
 await post('weaveStart',data,400);await post('weavePause',{id});held=false
 await until(async()=>!(await read()).busy)
 assert.equal((await read()).state,'Paused');await post('weaveResume',{id})
 await until(async()=>!(await read()).busy)
 const w=await read()
 assert.equal(w.state,'Complete');assert.equal(w.sources.length,6);assert.equal(w.links.length,1);assert.equal(w.calls,12);assert.equal(requests.length,12);assert(queries.some(q=>q.includes('follow%20')))
 assert.equal((await get('state')).projects.length,0);assert.equal((await get('state')).events.length,0)
 assert(w.events.every((e,i)=>e.seq===i+1&&Date.parse(e.at)))
 for(const m of ['Started from Dotweaver TXT','Response saved','matching records','Round complete','Discovery complete','Paused by you'])assert(w.events.some(e=>e.message.includes(m)),m)
 assert.equal(w.seed,brief.prompt)
 for(const [i,name] of ['Archivist','Pattern hunter','Outsider','Contrarian'].entries())assert(prompts.some(p=>p.key==='1/'+name&&p.prompt.includes(Object.values(brief.lenses)[i])))
 assert(prompts.some(p=>p.key==='1/Director'&&p.prompt.includes(brief.focus)))
 console.log('PASS third TXT preview, rejected unsafe fields, role context and isolated progress')
 console.log('PASS approval, pause, six catalogues, adaptive queries, invalid links, deduplication, isolation')
 if(process.env.DW_BROWSER){
 browser=await require('playwright').chromium.launch({executablePath:process.env.DW_BROWSER,headless:true})
 const page=await browser.newPage({viewport:{width:1366,height:800}}),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(origin);await page.locator('.dw').waitFor({timeout:6000});await page.getByText('under construction',{exact:true}).waitFor()
 await page.getByText('Statistical charts · CSV, distributions and candlesticks').click()
 const panel=page.locator('.chartPanel')
 await panel.locator('input[type=checkbox]').check()
 const upload=async s=>panel.locator('input[type=file]').setInputFiles({name:'demo.csv',mimeType:'text/csv',buffer:Buffer.from(s)})
 await upload('group,measurement\nA,1\nA,2\nA,4\nB,3\nB,6\nB,9\n')
 await panel.getByText(/Descriptive only/).waitFor({timeout:6000})
 await panel.locator('select').last().selectOption('independent')
 await panel.getByText('Update chart').click()
 await panel.getByText(/Bayesian sensitivity/).waitFor({timeout:6000})
 const pdf=page.waitForEvent('download');await panel.getByText('Download PDF ↓').click()
 assert.equal(fs.readFileSync(await (await pdf).path()).subarray(0,4).toString(),'%PDF')
 await upload('date,open,high,low,close\n2024-01-02,5,7,1,6\n2024-01-03,6,8,4,5\n')
 await panel.getByText(/Validated OHLC/).waitFor({timeout:6000})
 await page.getByText('Statistical charts · CSV, distributions and candlesticks').click()
 console.log('PASS Chrome chart upload, independent test, Bayesian sensitivity, PDF download and OHLC selection')

 await page.getByLabel('Discovery history').selectOption(id)
 await page.getByText('A hidden trail',{exact:true}).waitFor({timeout:5000})
 await page.locator('.dwMap g').first().click();await page.getByText('Dispatch',{exact:true}).click()
 await page.getByText('Round 2',{exact:true}).waitFor()
 await page.getByText('Records',{exact:true}).last().click();await page.locator('.dw article a[target]').first().waitFor()
 await page.getByText('Connections',{exact:true}).last().click()
 const down=page.waitForEvent('download');await page.getByText('Export notes ↓').click();assert(fs.readFileSync(await (await down).path(),'utf8').includes('hidden trail'))
 await page.getByText('Explore → rare terminology').click();assert.equal(await page.locator('.dw textarea').inputValue(),'rare terminology')
 await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await page.getByText('← Academic',{exact:true}).click();assert.equal(await page.locator('.dw').count(),0)
 assert.deepEqual(errors,[]);await browser.close();browser=null;console.log('PASS Chrome mode switch, map, dispatch, sources, export, branch, mobile width')
 }
 await kill();await start();assert.equal((await read()).links.length,1);assert.deepEqual((await read()).events,w.events)
 held=true;const x=await post('weaveStart',{...data,rounds:1});await until(()=>requests.length===13);await kill();held=false;await start()
 const check=()=>get('discovery/'+x.id)
 assert.equal((await check()).ledger[0].state,'Uncertain');await post('weaveResume',{id:x.id})
 await until(async()=>!(await check()).busy);assert.equal(requests.length,18)
 await post('weaveDelete',{id:x.id});assert.equal((await get('discovery')).length,1)
 offline=true;const bad=await post('weaveStart',{...data,rounds:1})
 await until(async()=>!(await get('discovery/'+bad.id)).busy);assert.equal((await get('discovery/'+bad.id)).state,'Paused')
 offline=false;await post('weaveResume',{id:bad.id});await until(async()=>!(await get('discovery/'+bad.id)).busy)
 assert.equal((await get('discovery/'+bad.id)).state,'Complete')
 console.log('PASS restart persistence, uncertain call skipped, deletion, unavailable catalogues, recovery')
 const loop=await post('weaveStart',{...data,loop:true,interval:15})
 const live=()=>get('discovery/'+loop.id)
 await until(async()=>{const a=await live();return a.done===1&&a.state==='Scheduled'})
 const first=await live()
 assert.equal(first.lab.round,1);assert(first.lab.chart.length>1000);assert.equal(first.lab.coverage,0)
 await kill();await start()
 await until(async()=>{const a=await live();return a.done===2&&a.state==='Scheduled'})
 const second=await live()
 assert.equal(second.used,12);assert(second.next>Date.now()+80000000)
 assert.equal(second.lab.evaluation.count,1);assert.equal(second.lab.history.length,2);assert.equal(second.lab.gain,1);assert.deepEqual(second.lab.trial,[0.2,0.3,0.5])
 assert(second.lab.entropy>first.lab.entropy);assert.equal(second.lab.evaluation.hits,0)
 await post('weavePause',{id:loop.id})
 await kill();await start();assert.equal((await live()).state,'Paused')
 await post('weaveResume',{id:loop.id});await until(async()=>!(await live()).busy)
 assert.equal((await live()).used,12)
 await post('weavePause',{id:loop.id})
  if(process.env.DW_BROWSER){
 browser=await require('playwright').chromium.launch({executablePath:process.env.DW_BROWSER,headless:true})
 const page=await browser.newPage({viewport:{width:1366,height:860}}),errors=[]
 page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message))
 await page.goto(origin);await page.locator('.dw').waitFor()
 await page.getByLabel('Discovery history').selectOption(loop.id)
 await page.getByText('How the harvest is changing').waitFor()
 await page.waitForFunction(()=>document.querySelector('.dwReport img')?.naturalWidth===1200)
 await page.locator('.dwReport').screenshot({path:'work/dw-report-check.png'})
 await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.querySelector('main').scrollWidth<=document.querySelector('main').clientWidth))
 assert.deepEqual(errors,[]);await browser.close();browser=null;console.log('PASS autonomous brief, R chart and mobile report')
 }

 if(process.env.DW_BROWSER){
 browser=await require('playwright').chromium.launch({executablePath:process.env.DW_BROWSER,headless:true})
 const page=await browser.newPage({viewport:{width:1280,height:880}})
 page.setDefaultTimeout(8500)
 await page.route('**/account',r=>r.fulfill({json:{state:'Connected'}}))
 await page.goto(origin);await page.locator('.dw').waitFor()
 const count=requests.length
 await page.getByLabel('Import Dotweaver TXT').setInputFiles({name:'test-Dotweaver.txt',mimeType:'text/plain',buffer:Buffer.from(text)})
 await page.getByText(/Four scout briefs loaded/).waitFor()
 assert.equal(await page.locator('.dw textarea').inputValue(),brief.prompt);assert.equal(requests.length,count)
 await page.getByText('Fixed rounds',{exact:true}).click()
 await page.locator('.dw input[type=number]').fill('1')
 held=true
 await page.getByText('Launch · up to 6 calls →',{exact:true}).click()
 await page.getByRole('log').getByText('Model request started',{exact:true}).first().waitFor()
 held=false
 await page.getByRole('log').getByText('Discovery complete',{exact:true}).waitFor()
 assert.equal(requests.length,count+6)
 await page.locator('.dwLog button').click()
 await page.getByRole('log').getByText(/matching records/).first().waitFor()
 await page.reload();await page.getByRole('log').getByText('Discovery complete',{exact:true}).waitFor()
 assert.deepEqual((await get('state')).events,[])
 await page.setViewportSize({width:390,height:844})
 assert(await page.evaluate(()=>document.querySelector('main').scrollWidth<=document.querySelector('main').clientWidth))
 await browser.close();browser=null
 console.log('PASS Chrome import to one-click launch, live pending and completion, log expansion, reload and mobile')
 }
 console.log('PASS autonomous rounds, restart, R trend, next-round scoring, rolling cap, persistent pause')

})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();await kill();mock.close();for(const f of ['history.sqlite','history.sqlite-shm','history.sqlite-wal','history.sqlite-journal'])fs.rmSync(home+'/'+f,{force:true});fs.rmdirSync(home)})
