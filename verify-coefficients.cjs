const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process')
const dir=fs.mkdtempSync('work/coefficient-check-')
const R=process.env.RSCRIPT||(process.platform==='win32'?'C:/Program Files/R/R-4.2.1/bin/Rscript.exe':'Rscript')
const sources=Array.from({length:6},(_,i)=>({id:'S'+i,title:i<2?'reservoir capillary '+i:'other '+i,excerpt:'',shelf:'catalogue'+i}))
const forecast=sources.slice(1).map((s,i)=>({a:'S0',b:s.id,score:0.5,trial:i<2?1:0,base:0.5}))
const d={sources,round:2,links:[],history:[],prior:[],seen:['S0','S1','S2'],full:true,forecast,leader:[0,1,0],trial:[1,0,0]}
function run(){
 fs.writeFileSync(path.join(dir,'snapshot.json'),JSON.stringify(d))
 execFileSync(R,['--vanilla',path.resolve('discovery.R')],{cwd:dir,windowsHide:true,stdio:'pipe'})
 return JSON.parse(fs.readFileSync(path.join(dir,'result.json')))
}
try{
 const a=run()
 assert.equal(a.evaluation.promoted,true);assert.equal(a.evaluation.candidate,0);assert.deepEqual(a.leader,d.trial)
 assert.equal(a.candidates.length,1);assert.equal(a.candidates[0].terms.length,2)
 for(const f of forecast)f.trial=1-f.trial
 assert.equal(run().evaluation.promoted,false)
 d.full=false;assert.equal(run().evaluation,null)
 d.sources=[];d.seen=[];d.forecast=[];assert.equal(run().coverage,0)
 console.log('PASS rare pair, stronger model adopted, weaker rejected, incomplete retrieval excluded, empty data')
}finally{
 for(const f of ['snapshot.json','trend.png','spread.png','result.json'])fs.rmSync(path.join(dir,f),{force:true})
 fs.rmdirSync(dir)
}
