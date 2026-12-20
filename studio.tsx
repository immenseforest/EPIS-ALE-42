const {useState:S,useEffect:E}=React
const pages='Command centre|Research proposal|Draft room|Agent headquarters|Research timeline|Hypothesis laboratory|Literature observatory|Evidence repository|R laboratory|Statistical results|Inquisitor chamber|Manuscript studio|Thesis defence|Research archive|Performance analytics|Settings|Quick guide|Social visual studio'.split('|')
const positions=['Safelane','Mid','Offlane','Soft support','Hard support','Coach']
const rounds=['Theory','Empirical validity','Evidence integrity']
function pref(key,def){const [v,set]=S(localStorage[key]||def);return [v,x=>{localStorage[key]=x;set(x)}]}
async function rosterRequest(op,data={}){
 const res=await fetch(op?'/action':'/teams',op?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,...data})}:{})
 const v=await res.json()
 if(!res.ok)throw Error(v.error||'Could not access team library')
 return v
}
function DraftRoom({project,locked,onAssign,onImport,lang,wizardImport}){
 const [lib,setLib]=S(null),[cfg,setCfg]=S(null),[dirty,mark]=S(false),[i,focus]=S(0),[notice,say]=S(''),[pending,working]=S(false)
 const load=async()=>{const data=await rosterRequest('');setLib(data);return data}
 const open=(v,changed=false)=>{setCfg(v);mark(changed);focus(0);say('')}
 const ready=()=>!dirty||confirm('Discard unsaved team edits?')
 async function task(fn){working(true);say('');try{await fn()}catch(e){say(e.message)}finally{working(false)}}
 E(()=>{task(async()=>{
 const l=await load()
 if(!project)open(l.templates[5])
 else if(project.roster)open(await rosterRequest('getTeam',project.roster))
 else try{open(await rosterRequest('importTeam',{pack:{name:'My research team',team:project.team}}))}
 catch{open(l.templates[5]);say('Existing roster needs repair. Start with this six-role template.')}
 })},[])
 E(()=>{const guard=e=>{if(dirty){e.preventDefault();e.returnValue=''}};window.addEventListener('beforeunload',guard);return()=>window.removeEventListener('beforeunload',guard)},[dirty])
 if(!cfg||!lib)return <p>{notice||'Loading team library…'}</p>
 const a=cfg.team[i], assigned=cfg.rid&&cfg.rid===project?.roster?.rid&&cfg.version===project.roster.version
 const update=v=>{setCfg({...cfg,...v});mark(true);say('')}
 const edit=v=>update({team:cfg.team.map((t,j)=>i===j?{...t,...v}:t)})
 const ver=cfg.rid?cfg.rid+'#'+cfg.version:''
 const blank=cfg.team.filter(t=>!t.model).length
 const save=()=>task(async()=>{
 const v=await rosterRequest('saveTeam',cfg)
 await load();setCfg(v);mark(false);say('Saved '+v.name+' · v'+v.version+'. Assign this version when ready.')
 })
 const pack={schema:'epis-team/1',name:cfg.name,team:cfg.team}
 async function readFile(f){if(!f||!ready())return
 await task(async()=>{if(f.size>250000)throw Error('Team files must be smaller than 250 KB.')
 let pack
 try{pack=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()))}catch{throw Error('Choose a UTF-8 Wizard TXT or team JSON containing valid JSON.')}
 if(/\.txt$/i.test(f.name)||pack?.schema==='epis-wizard/1'){
 if(!wizardImport)throw Error('Restart the app to enable Wizard TXT import.')
 const v=await rosterRequest('applyWizard',{pack,...(project?{id:project.id,rev:project.rev}:{})})
 open(v)
 say('Saved '+v.name+' · v'+v.version+(project?' and assigned all six roles to this study.':' in the team library.'))
 await Promise.all([load(),onImport()])
 }else{
 open(await rosterRequest('importTeam',{pack}),true)
 say('Imported for review. Save as a new team to keep it.')
 }
 })}
 const input=(title,k,rows=0)=><label>{title}{rows?<textarea rows={rows} value={a[k]} onChange={e=>edit({[k]:e.target.value})}/>:<input value={a[k]} onChange={e=>edit({[k]:e.target.value})}/>}</label>
 return <fieldset className="draftroom" disabled={pending}>
 <small>{project?'PROJECT · '+project.title+' / '+(project.roster?project.roster.name+' v'+project.roster.version:'Project roster'):'TEAM LIBRARY'}</small>
 <details open><summary>Transfer a team</summary>
 <p>Choose a Wizard TXT to save all six roles{project?' and assign them to this study immediately. Current results and reviews move to history, and used calls remain counted.':'. Open a study when you are ready to assign the team.'} Team JSON opens as an editable draft.</p>
 {ver&&!dirty&&<a download="epis-team.json" href={'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(pack,null,2))}>Export saved version ↓</a>}
 <label>Import Wizard TXT or team JSON<input disabled={locked} type="file" accept=".json,.txt,text/plain,application/json" onChange={e=>{readFile(e.target.files[0]);e.target.value=''}}/></label></details>
 <div className="pair"><label>Start from a template<select value="" onChange={e=>{if(e.target.value!==''&&ready())open(structuredClone(lib.templates[+e.target.value]),true)}}><option disabled value="">Choose discipline</option>{lib.templates.map((t,j)=><option key={j} value={j}>{t.name}</option>)}</select></label>
 <label>Saved teams and versions<select value={ver} onChange={e=>{const v=lib.versions.find(t=>t.rid+'#'+t.version===e.target.value);if(v&&ready())task(async()=>open(await rosterRequest('getTeam',v)))}}><option value="" disabled>Open a saved team</option>{lib.versions.map(v=><option key={v.rid+v.version} value={v.rid+'#'+v.version}>{v.name} · v{v.version} / {v.rid.slice(0,5)}</option>)}</select></label></div>
 <label>Team name<input maxLength={100} value={cfg.name} onChange={e=>update({name:e.target.value})}/></label>
 <div className="links"><button className="primary" onClick={save} disabled={!!ver&&!dirty}>{ver?'Save next version':'Save team'}</button>
 <button onClick={()=>open({name:cfg.name+' copy',team:structuredClone(cfg.team)},true)}>Duplicate</button>
 {project&&<button disabled={locked||!ver||dirty||assigned} onClick={()=>{if(confirm('Assign '+cfg.name+' v'+cfg.version+' to '+project.title+'? Current results and reviews move to history. Used calls remain counted.'))onAssign(cfg)}}>{assigned&&!dirty?'Assigned to this project':'Assign to project'}</button>}</div>
 <small>{dirty?'UNSAVED EDITS':ver?'SAVED · V'+cfg.version:'NEW TEAM'} · {blank?blank+' models unset · team runs blocked':'6 models selected · access checked at runtime'}</small>
 {notice&&<p role="status" className="warn">{notice}</p>}
 <div className="roster">{cfg.team.map((t,j)=><button key={j} aria-pressed={i===j} className={i===j?'active':''} onClick={()=>focus(j)}><small>0{j+1} / {lang==='Game'?positions[j]:t.role}</small><b>{t.name||'Unnamed'}</b><small>{t.specialization}</small></button>)}</div>
 <article><h2>0{i+1} · {a.role}</h2><p>{lib.duties[i]}</p>
 <div className="pair">{input('Agent name','name')}<label>Specialization<input list="specialties" value={a.specialization} onChange={e=>edit({specialization:e.target.value})}/><datalist id="specialties">{lib.templates.map(t=><option key={t.name} value={t.team[i].specialization}/>)}</datalist></label></div>
 {input('Persona','persona',2)}{input('System instructions · core duties stay active','instruction',4)}
 <div className="pair"><label>Provider<select value={a.model==='@chatgpt'?'codex':'local'} onChange={e=>edit(e.target.value==='codex'?{model:'@chatgpt',credential:'codex-session'}:{model:'',credential:'none'})}><option value="local">Ollama · local</option><option value="codex">ChatGPT via Codex</option></select></label>
 <label>Call budget<input type="number" min={[1,1,3,1,1,2][i]} step="1" value={a.budget||''} onChange={e=>edit({budget:Number(e.target.value)})}/></label></div>
 {a.model==='@chatgpt'?<p>Model selected by Codex · codex-session</p>:<div className="pair">{input('Local model ID','model')}<label>Credential reference<select value={a.credential} onChange={e=>edit({credential:e.target.value})}>{['none','local-primary','local-secondary'].map(v=><option key={v}>{v}</option>)}</select></label></div>}
 <button onClick={()=>update({team:cfg.team.map(t=>({...t,model:a.model,credential:a.credential}))})}>Copy provider and model to all</button>
 <h2>Context permissions</h2>
 {['sources','results','notes'].map((k,j)=><label key={k} className="permission"><input type="checkbox" disabled={j===2?[2,5].includes(i):[2,4,5].includes(i)} checked={a.access[k]} onChange={e=>edit({access:{...a.access,[k]:e.target.checked}})}/>{['Sources and evidence','R summaries','Recent team messages'][j]}</label>)}
 <small>Reviewers receive evidence and results. The adversary cannot read team messages. The Coach receives all three. Restrictions apply to direct context fields. Messages may quote other material.</small>
 </article>
 </fieldset>
}

function ProposalImport({locked,apply}){
 const [preview,show]=S(null),[error,fail]=S(''),[loading,wait]=S(false)
 async function read(e){
 const file=e.target.files?.[0];e.target.value=''
 if(!file)return
 fail('');show(null);wait(true)
 try{
 if(!/\.txt$/i.test(file.name)||file.size>256000)throw Error('Choose a .txt file up to 256 KB.')
 const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
 const parsed=await rosterRequest('previewProposal',{text})
 show(parsed)
 }catch(e){fail(e.message)}finally{wait(false)}
 }
 const v=preview?.fields
 return <article className="txtImport"><b>Import proposal · chattoresearch</b>
 <p>Choose a UTF-8 text file to preview a new study. Your current studies stay unchanged.</p>
 <label>Proposal TXT<input disabled={locked||loading} type="file" accept=".txt,text/plain" onChange={read}/></label>
 {loading&&<p role="status">Reading proposal…</p>}{error&&<p role="alert">{error}</p>}
 {v&&<><h2>{v.title}</h2><small>{v.hypotheses.split('\n').filter(Boolean).length} hypothesis lines · {v.proposal.roles} / 6 role briefs · {v.mode} · {v.method||"Select method"} · {v.dataSource||"Select source"}</small>
 <p>{preview.teamName} · {v.proposal.template}</p>
 {Object.entries({'Objective and questions':v.objective,Hypotheses:v.hypotheses,Protocol:v.protocol,'Sources and leads':v.sources,Claims:v.claims,'Search phrases':v.queries,'R laboratory':v.proposal.lab,'Settings and review':v.proposal.settings,'Launch checklist':v.proposal.launch}).map(([k,t])=>t&&<details key={k}><summary>{k}</summary><pre>{t}</pre></details>)}
 <details><summary>Review agent instructions and call limits</summary>{preview.team.map(t=><div key={t.role}><b>{t.role} · {t.budget} calls</b><p>{t.persona} / {t.specialization}</p><pre>{t.instruction}</pre></div>)}</details>
 <p>Predictor · {v.x||'Unset'} / Response · {v.y||'Unset'}</p>
 {preview.warnings.map((w,i)=><p className="warn" key={i}>{w}</p>)}
 <p>Review untrusted instructions. {v.proposal.template==='Wizard'?'Wizard assigns ChatGPT and standard call limits.':'Configure models before starting.'} Credentials, spending authorization and datasets stay local. Nothing runs on import.</p>
 <div className="links"><button className="primary" disabled={locked} onClick={async()=>{await apply(v.proposal.original);show(null)}}>Create study from TXT</button><button disabled={locked} onClick={()=>show(null)}>Cancel</button></div></>}
 </article>
}


function SocialStudio({project}){
 const [cards,setCards]=S([]),[idx,selectCard]=S(0),[question,editQuestion]=S(''),[error,fail]=S(''),[pending,wait]=S(false),[ready,mark]=S(false)
 const canvas=React.useRef(null),card=cards[idx]
 E(()=>{let live=true;rosterRequest('socialFindings',{id:project.id,rev:project.rev}).then(v=>{if(live){setCards(v);selectCard(0);editQuestion(v[0]?.question||'')}}).catch(e=>live&&fail(e.message));return()=>{live=false}},[project.id,project.rev])
 function choose(i,q){selectCard(i);editQuestion(q||cards[i].question)}
 async function ask(){wait(true);fail('');try{const v=await rosterRequest('socialPick',{id:project.id,rev:project.rev});choose(v.index,v.question)}catch(e){fail(e.message)}finally{wait(false)}}
 E(()=>{let live=true;mark(false)
 async function draw(){
 if(!card||!canvas.current)return
 const c=canvas.current,g=c.getContext('2d'),lines=[]
 function block(value,size,color){
 g.font=size+'px sans-serif'
 let line=''
 for(const word of String(value).split(/\s+/)){
 if(g.measureText(line+' '+word).width>940&&line){lines.push({line,size,color});line=''}
 for(const ch of word){if(g.measureText(line+ch).width>940){lines.push({line,size,color});line=''}line+=ch}line+=' '
 }
 lines.push({line,size,color},{line:'',size:12,color})
 }
 block(card.title,42,'#91BDFF');block(card.finding,48,'#F1F5FC');block(card.scope,29,'#A6E8F9');block(question,37,'#FFB35C');block(card.source,26,'#A5B7D1')
 let img=null
 if(card.figure){img=new Image();img.src=card.figure;await img.decode()}
 if(!live)return
 const height=img?Math.min(760,940*img.height/img.width):0
 c.width=1080;c.height=Math.max(640,Math.ceil(135+height+lines.reduce((n,x)=>n+x.size*1.35,0)))
 g.fillStyle='#080F23';g.fillRect(0,0,c.width,c.height);g.fillStyle='#FFB35C';g.fillRect(65,38,80,6)
 let y=82
 if(img){g.drawImage(img,65,y,height*img.width/img.height,height);y+=height+18}
 for(const item of lines){g.font=item.size+'px sans-serif';g.fillStyle=item.color;y+=item.size*1.35;g.fillText(item.line,65,y)}
 mark(true)
 }
 draw().catch(()=>live&&fail('Could not render the saved figure. Choose another finding.'));return()=>{live=false}
 },[card,question])
 return <><p>Build a shareable PNG from saved study results. You choose what to publish.</p>{cards.length?<><label>Finding<select value={idx} onChange={e=>choose(Number(e.target.value))}>{cards.map((v,i)=><option key={i} value={i}>{v.title} · {v.finding.slice(0,65)}</option>)}</select></label><button disabled={pending} onClick={ask}>{pending?'Reviewing findings…':'Ask the social editor · 1 separate ChatGPT request'}</button><small>The editor reviews up to 40 finding excerpts and suggests a question. Check the wording and source before sharing.</small><label>Question on the visual<textarea maxLength={240} value={question} onChange={e=>editQuestion(e.target.value)}/></label><canvas ref={canvas} style={{width:'100%',maxWidth:620,display:'block'}} aria-label={card?.title+' · '+card?.finding}/><button disabled={!ready} onClick={()=>{const a=document.createElement('a');a.download='research-finding.png';a.href=canvas.current.toDataURL('image/png');a.click()}}>Download PNG</button></>:<p>Available after the study has R method results or a sourced, matched or checked quotation.</p>}{error&&<p role="alert">{error}</p>}</>
}


function QuickGuide({go,hasProject}){
 const [autonomous,showAutonomous]=S(false)
 const steps=[
 ['Define the study','Import a proposal TXT or fill in the title and objective. Choose a research method and save.',1],
 ['Collect material','Quantitative and mixed studies need a CSV. Internet search delegates file and column selection to the agents. For offline data, upload a CSV and enter two different numeric columns. Other modes use sources instead.',8],
 ['Evidence status','Agents find literature leads and assess limitations. R checks exact quotations against retrieved passages. Reviewers assess their meaning. You can inspect the leads after the draft is generated; manual evidence entry is optional.',7],
 ['Build the team','Import a Wizard TXT in Draft room, or customize a built-in template. Saved team versions can be reused across studies.',2],
 ['Review your settings','Manual mode advances one task at a time. Supervised mode pauses at checkpoints. The autonomous launch is covered in the second guide.',15]
 ]
 const launch=[
 ['Create or import a study','Select New, or choose a Proposal TXT and select Create study from TXT. Review the question, hypotheses, protocol and method.',1],
 ['Set up data and sources','For quantitative or mixed methods, choose Internet search or upload a CSV in R laboratory and identify two different numeric columns. For evidence studies, review the scope and public search terms.',8],
 ['Check the six roles and connection','A Study TXT already assigns its Wizard team. To replace it, choose a Wizard TXT in Draft room. Check that the ChatGPT dot is green when any role uses ChatGPT.',2],
 ['Review your limits','Allow nine remaining model calls within Settings. If adaptive review is enabled, the app may use up to two extra calls within your limits. Review the displayed cost before starting.',15],
 ['Start research','Open Command centre, resolve the highlighted setup items and select Start research. Follow Activity for progress or a request for input.',0],
 ['Read and download the draft','When Draft ready appears, select Download PDF in Activity. Review sources, limitations and independent challenges before approving the findings.',0]
 ]
 return <>
 <nav className="links" aria-label="Guide pages">
 <button aria-pressed={!autonomous} onClick={()=>showAutonomous(false)}>Studio basics</button>
 <button aria-pressed={autonomous} onClick={()=>showAutonomous(true)}>Full autonomous research</button>
 </nav>
 <section aria-label={autonomous?'Full autonomous research':'Studio basics'}>
 <h2>{autonomous?'Launch a full autonomous study':'From a research question to a study'}</h2>
 {!hasProject&&<button onClick={()=>go(0)}>Start an investigation →</button>}
 {(autonomous?launch:steps).map(([title,body,to],i)=><article className="guideStep" key={title}><small>{i+1}</small><div><b>{title}</b><p>{body}</p>{(hasProject||to===2)&&<button onClick={()=>go(to)}>Open {pages[to]} →</button>}</div></article>)}
 </section>
 </>
}

const tips=[
 'See what is ready, start the team and follow its decisions.',
 'Define the question, evidence requirements and stopping rules.',
 'Choose specialists, review permissions and import a Wizard team.',
 'Ask one scientist a focused question. Each request uses a call.',
 'Inspect task order, dependencies and decisions after a restart.',
 'Specify competing predictions and what would disprove each one.',
 'Find publication records. A listing alone cannot support a claim.',
 'Inspect exact quotations, source links and independent judgments.',
 'Attach local data and choose the columns R should analyse.',
 'Read estimates, uncertainty, diagnostics and the limits of each result.',
 'Review objections to the theory, methods and evidence.',
 'Choose the paper format, inspect citations and preview the PDF.',
 'Record a final assessment after reviewing the three challenges.',
 'Open earlier revisions or branch from a preserved study.',
 'Check project usage and the calls consumed by each position.',
 'Set spending limits, reading size, display theme and run mode.',
 'Follow the steps from a research idea to a downloadable report.',
 'Explore saved findings with a separate visual editor and export a PNG for sharing.'
]
const hints={title:'Name the topic, setting and period without assuming a result.',objective:'State the main question and define the population or cases.',hypotheses:'Use one prediction per line starting with H1, H2 and so on. These IDs connect claims to evidence.',protocol:'Define inclusion criteria, methods, sources of bias and a stopping rule before analysis.',discussion:'Explain the findings and uncertainty in your own words.',sources:'List original documents with persistent links and locators.',x:'Choose the explanatory variable from your CSV.',y:'Choose the measured outcome from your CSV.'}
function Help({tip}){
 return <button type="button" className="explain" aria-label={tip} title={tip} onClick={e=>{e.preventDefault();e.currentTarget.focus()}}>?</button>
}
function Journey({p,nav}){
 const tasks=p.flow?.tasks||[]
 const stages=[['Plan',1,['plan']],['Sources',7,['scout','theory','audit']],['Analyse',9,['analysis','fit']],['Review',10,['challenge1','challenge2','challenge3']],['Report',11,['synthesis','report']]]
 return <nav className="journey" aria-label="Study progress">{stages.map(([label,to,keys],i)=>{
 const group=tasks.filter(t=>keys.includes(t.key)||(i===3&&t.key.startsWith('extra-')))
 const count=group.filter(t=>t.status==='COMPLETED').length
 const problem=group.some(t=>['BLOCKED','FAILED','WAITING_FOR_INPUT','CANCELLED'].includes(t.status))
 const done=group.length>0&&count===group.length
 const live=group.some(t=>['RUNNING','READY'].includes(t.status))
 return <button key={label} title={tips[to]} onClick={()=>nav(to)} className={problem?'problem':done?'done':live?'live':''}><b>{label}</b><progress max={group.length||1} value={count}/><small>{problem?'Inspect':done?'Done':live?'Active':group.length?count+' / '+group.length:'Waiting'}</small></button>
 })}</nav>
}
function wizardOf(name,team){
 return {schema:'epis-wizard/1',name:name.slice(0,100),agents:team.map(({name,persona,specialization,instruction},i)=>({position:['safelane','mid','offlane','soft support','support','coach'][i],name,persona:persona||name,specialization:specialization||positions[i],instruction}))}
}
function downloadText(name,data){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'text/plain;charset=utf-8'}))
 link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
function Transfer({p,method,source,notify}){
 const wizard=wizardOf(p.roster?.name||p.title+' team',p.team)
 const study={method,dataSource:source,template:p.template||'Research article',citationStyle:p.citationStyle||'Numbered'}
 for(const k of ['title','objective','hypotheses','protocol','dataQuery','queries','sources','claims','x','y'])study[k]=p[k]||''
 study.lab=p.proposal?.lab||'';study.launch=p.proposal?.launch||''
 async function send(teamOnly){
 try{
 const data=teamOnly?wizard:{schema:'epis-study/2',study,wizard}
 if(teamOnly)await rosterRequest('importTeam',{pack:wizard})
 else await rosterRequest('previewProposal',{text:JSON.stringify(data,null,2)})
 downloadText(teamOnly?'EPIS-Wizard.txt':'EPIS-Study.txt',data)
 }catch(e){notify(e.message)}
 }
 return <div className="links"><button onClick={()=>send(false)} title="Export all proposal fields and the six specialist briefs in one TXT. Offline CSV files stay local.">Export study + team ↓</button><button onClick={()=>send(true)} title="Reusable six-role briefs with standard ChatGPT defaults. Model secrets and spending permissions are excluded.">Wizard team TXT ↓</button></div>
}
function SentenceReview({p,act,busy}){
 const items=p.flow?.manuscript?.sentences
 if(!items?.length)return null
 return <article><h2>Sentence review</h2><p>Check cited statements against their sources. Replacing a sentence creates a new PDF revision with the exact quotation and resets director review. No model calls.</p>{items.map(s=><details key={s.number} className="sentenceRow"><summary>{s.number} · {s.status} · {s.text.slice(0,65)}</summary><p>{s.text}</p>{s.reason&&<p>{s.reason}</p>}{s.ids.map(id=>{const v=p.evidence?.find(v=>v.id===id&&v.machineMatched&&v.relation!=='Withdrawn');return v?<div key={id}><blockquote>{v.quote}</blockquote><small>{v.source}</small>{s.status!=='Exact excerpt'&&<button disabled={busy||!p.flow.closed||!p.autoLaunch} onClick={()=>act('repairSentence',{number:s.number,claim:id,hash:s.hash})}>Replace sentence with this quote and rebuild PDF</button>}</div>:<p key={id} className="warn">Missing source {id}</p>})}</details>)}</article>
}
function PaperSettings({p,change}){
 return <div className="pair"><label title="Controls the emphasis and ordering of your R manuscript.">Publication template<select value={p.template||'Research article'} onChange={e=>change({template:e.target.value})}>{['Research article','Evidence brief','Technical report'].map(x=><option key={x}>{x}</option>)}</select></label><label title="Order metadata records numerically or alphabetically by title and year.">Bibliography style<select value={p.citationStyle||'Numbered'} onChange={e=>change({citationStyle:e.target.value})}><option>Numbered</option><option>Title-year</option></select></label></div>
}

const blueprint=[
 ['00','Scientific purpose','Give the director a way to test an idea, trace its evidence and expose uncertainty.','A local workspace connects the question, protocol, evidence, analysis and review.'],
 ['01','Command studio','Make a long investigation easy to navigate.','Stage indicators, setup checks and a live activity panel show progress.'],
 ['02','Draft room','Give six specialists distinct duties.','Versioned teams carry role instructions, access rules and call allocations.'],
 ['03','Orchestration','Coordinate dependent work and retain it across interruptions.','A local task ledger records attempts, reservations, replies and decisions.'],
 ['04','R laboratory','Make the numerical work reproducible.','R runs twice and the app compares results and report page counts.'],
 ['05','Evidence review','Test competing explanations against the source material.','Passage matching and independent assessments expose gaps and disagreement.'],
 ['06','Publication','Keep a readable manuscript connected to its inputs.','R produces a PDF, an archive and a record of claim dependencies.'],
 ['07','Verification','Check failures as well as successful runs.','Controlled tests exercise imports, spending limits, cancellation, restart and report generation.']
]
const history42=[
 ['Dec 18','Build a personal research studio','Set up local storage, six configurable roles, project history, an R worker and a browser interface.'],
 ['Dec 18','Connect a model and preserve progress','Added account checks, saved teams, task dependencies, bounded retries and revision history.'],
 ['Dec 18–19','Import study proposals and launch autonomously','Added proposal preview, method selection, automatic data search and an explicit launch action.'],
 ['Dec 18–19','Repair incomplete reports','Corrected multipage PDF output and reorganized the manuscript around methods, evidence and limitations.'],
 ['Dec 19 · 06:18','Audit the engine against the blueprint','Added bounded full-text retrieval, source snapshots and exact quotation checks in R.'],
 ['Dec 19 · 14:12','Make results and blockers easier to find','Moved report downloads into Activity and linked readiness warnings to the relevant controls.'],
 ['Dec 19 · 15:33','Extend the analysis and publication pipeline','Added method-specific R work, structured judgments, Coach priorities and claim dependencies.'],
 ['Dec 19 · 16:07','Expand analysis, review and team transfer','Added model comparisons, coding, screening, pooling, citation checks and a reusable Wizard team.'],
 ['Dec 19 · 16:29','Prepare a clean start and explain autonomous launch','Specified a fresh workspace, one-step team assignment and a second guide page.'],
 ['Dec 19 · 16:30','Apply the reset and verify imports','Cleared test research, retained built-in templates and checked six-role persistence after restart.'],
 ['Dec 19 · 17:05','Preserve the studio palette','Recorded the navy canvas, blue navigation and orange emphasis as the visual standard.'],
 ['Dec 19 · 17:41','Delete studies and prepare social visuals','Added per-study deletion and a separate editor for source-labelled images.'],
 ['Dec 19 · 17:48','Bring the portable build up to date','Aligned the saved package with the Study and Wizard TXT formats.'],
 ['Dec 19 · 18:02','Continue after a public dataset search fails','Added a reproducible synthetic illustration with explicit labels in the report.'],
 ['Dec 20 · 00:12','Investigate an interrupted review','Restored the local service and identified an unresolved provider request.'],
 ['Dec 20 · 00:14','Look for the missing reply','Checked saved revisions and found no recoverable response. The request stayed unresolved.'],
 ['Dec 20 · 00:19','Improve recovery and show available usage','Saved replies before processing, added quota waits and displayed account limits. An authorized replacement completed the review.'],
 ['Dec 20 · 00:41','Explain the studio and publish its source','Added this home page, process diagrams, a development record and a GitHub link.']
]
const mechanisms=[
 ['Research workflow','The Coach sets the protocol. Independent work can run in parallel before the final synthesis.',[
 ['Coach plan','Scout + theory','Evidence audit','R analysis'],
 ['R analysis','Interpretation + three challenges','Synthesis','PDF + archive']]],
 ['Six roles','The independent reviewer challenges theory, empirical validity and evidence integrity in order.',[
 ['Coach','Scout finds sources','Curator checks passages'],
 ['Theory proposes alternatives','Analyst reads R results','Reviewer challenges claims']]],
 ['Study and team transfer','A Study file already includes its team. A Wizard file makes that team reusable.',[
 ['Study TXT','Preview','New study + team'],
 ['Wizard TXT','Validate six roles','Team library + open study']]],
 ['Data selection','The numerical fallback illustrates a null scenario. It cannot answer the empirical question.',[
 ['Public candidates','R screens columns','Curator selects','Observed data'],
 ['No usable candidate','Autonomous mode','Labelled simulation'],
 ['Local CSV','Check numeric columns','R analysis']]],
 ['From source to claim','An exact text match establishes what the source says. Readers still need to judge its relevance.',[
 ['Search lead','Source snapshot','Passage','Exact match'],
 ['Matched quotation','Analyst + reviewer','Agreement or dissent','Claim record']]],
 ['Analysis and publication','The app checks reproducibility and keeps an archive of the inputs and outputs.',[
 ['Inputs','R run × 2','Compare results','Tables + plots'],
 ['Citation check','Targeted correction','Rebuild PDF','Archive']]],
 ['Recovery and spending','The app retains uncertain reservations. Automatic retries require confirmed availability and room in the budget.',[
 ['Reserve call','Reply received','Save immediately','Process once'],
 ['Limit rejection','Wait for reset','Check allowance + budget','Resume'],
 ['Unknown outcome','Recover reply or authorize replacement','Continue'],
 ['Interruption','Load checkpoint','Verify saved work','Resume unfinished steps']]],
 ['Social visual editor','The editor runs only on request. The director decides what to share.',[
 ['Saved finding or plot','Choose an angle','Edit the question','Download PNG']]]
]
function Home42({go,study}){
 const [section,setSection]=S(0)
 return <div className="home42">
 <a className="source42" href="https://github.com/immenseforest/EPIS-ALE-42" target="_blank" rel="noreferrer">Source code ↗</a><nav aria-label="Home sections">{['Purpose','Process diagrams','Documentation'].map((name,i)=><button key={name} aria-pressed={section===i} onClick={()=>setSection(i)}>{name}</button>)}</nav>
 {section===0&&<>
 <small>PROMPT 00 · SCIENTIFIC PURPOSE</small>
 <h1>EPIS-ALE-42</h1>
 <p className="lead42">A personal research studio for testing an idea against evidence, examining competing explanations and producing a draft you can check.</p>
 <div className="route42">{['Plan','Sources','Analyse','Review','Report'].map((v,i)=><button key={v} onClick={()=>go(study?[1,6,8,10,11][i]:16)}>{v}</button>)}</div>
 <div className="pair"><article><b>You direct the investigation</b><p>Choose the question, hypotheses, methods and spending limits. Six specialist roles plan the work, seek contrary evidence and challenge the interpretation.</p></article>
 <article><b>Inspect the evidence</b><p>Follow a claim back to a passage, inspect the calculations in R and revisit a saved revision. An inconclusive result is a valid outcome.</p></article></div>
 <article><b>What a finished draft means</b><p>Search coverage is limited. A matched quotation can still be misinterpreted. Simulated values illustrate assumptions and cannot establish real-world results. The final judgment belongs to you.</p></article>
 <div className="links"><button className="primary" onClick={()=>go(0)}>{study?'Open command centre':'Start an investigation'} →</button><button onClick={()=>go(16)}>Quick guide</button></div>
 <small>Purpose reconstructed from the saved blueprint requirements and implementation audit.</small></>}
 {section===1&&<><h1>Process diagrams</h1>{mechanisms.map(([title,description,paths])=><article key={title}><h2>{title}</h2>{paths.map((steps,i)=><ol className="flow42" key={i}>{steps.map(label=><li key={label}>{label}</li>)}</ol>)}<p>{description}</p></article>)}</>}
 {section===2&&<><h1>Documentation</h1><p>Public summaries of the available development conversations and build records. All times are Toronto time in December 2026. Earlier records preserve dates or ranges only.</p>
 <h2>Blueprint · prompts 00–07</h2>{blueprint.map(([id,name,goal,result])=><details key={id}><summary>{id} · {name}</summary><p>{goal}</p><p>{result}</p></details>)}
 <h2>Development history</h2>
 <div className="history42">{history42.map(([date,request,outcome])=><article key={request}><time>{date}</time><div><b>{request}</b><p>{outcome}</p></div></article>)}</div></>}
 </div>
}


function Studio(){
 const [db,set]=S({projects:[],events:[]}),[pid,select]=pref('project',''),[tab,goto]=S(42),[draft,edit]=S(null),[msg,notify]=S(''),[csv,upload]=S(''),[idx,pick]=S(0),[q,type]=S(''),[theme,toggle]=pref('theme','dark'),[size,resize]=pref('size','14'),[pin,fold]=S(innerWidth>900),[right,show]=S(innerWidth>1150),[lang,terms]=pref('roles','Game'),[busy,wait]=S(false)
 const [roomOpen,visit]=S(false)
 const [snapshot,inspect]=S(null)
 const [loadedBuild,rememberBuild]=S('')
 const [accountOpen,openAccount]=S(false)
 const [account,setAccount]=S({state:'Checking'})
 async function accountAction(op=''){
 try{const response=await fetch(op?'/action':'/account',op?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op})}:{})
 const data=await response.json()
 if(data.error)return notify(data.error)
 if(data.stopped){document.body.textContent='Preview stopped. Open start.cmd in the extracted EPIS-ALE-42 folder, then refresh this tab.';return}
 if(data.version)rememberBuild(prev=>prev||data.version)
 setAccount(prev=>({...prev,...data}))}catch{setAccount({state:'Disconnected'});notify('Cannot reach the local account service.')}
 }
 E(()=>{accountAction();const t=setInterval(()=>accountAction(),3500);return()=>clearInterval(t)},[])
 const saved=db.projects.find(p=>p.id===pid)||db.projects[0],p=draft||saved,running=saved?.status==='Running'
 async function refresh(){try{const res=await fetch('/state');const v=await res.json();set({...v,projects:v.projects.filter(p=>!(p.status!=='Running'&&(!p.flow||p.flow.closed)&&(p.demo)))})}catch{notify('Local server disconnected. Reopen start.cmd.')}}
 E(()=>{refresh();let t=setInterval(refresh,running?1000:3000);return()=>clearInterval(t)},[running])
 async function act(op,data={}){
 if(draft&&op!=='save')return notify('Save or discard edits first.')
 wait(true);notify('')
 try{const r=await fetch('/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:p?.id,rev:p?.rev,op,...data})}),v=await r.json()
 if(v.error)throw Error(v.error)
 if(op==='snapshot'){inspect(v);return}
 inspect(null)
 await refresh();select(v.id);edit(null);upload('');type('')
 if(op==='deleteEntry'){goto(0);visit(false);notify('Study deleted.')}
 if(op==='importProposal'){visit(false);goto(1);notify('Imported. Start research will save the proposal and launch the autonomous team.')}
 if(['create','branch'].includes(op))goto(op==='branch'||data.demo?0:1)
 if(op==='analyse'){goto(9);show(true)}
 }catch(e){notify(e.message)}finally{wait(false)}
 }
 const importer=()=> <ProposalImport locked={busy||!!draft} apply={text=>act('importProposal',{text})}/>
 const excerpt=(label,text)=>text?<details className="importNotes"><summary>{label}</summary><pre>{text}</pre></details>:null
 const change=(v)=>edit({...p,...v}),team=(v)=>change({team:p.team.map((a,i)=>i===idx?{...a,...v}:a)})
 const field=(label,k,rows=0)=> <label title={hints[k]||label}>{label} {hints[k]&&<Help tip={hints[k]}/>}{rows?<textarea rows={rows} value={p[k]||''} onChange={e=>change({[k]:e.target.value})}/>:<input value={p[k]||''} onChange={e=>change({[k]:e.target.value})}/>}</label>
 const nav=(n)=>{if(n===2)visit(true);document.querySelector('main')?.scrollTo(0,0);goto(n);notify('');if(innerWidth<900)fold(false)}
 const files=(key)=> <div className="links">{['manuscript.pdf','reproduce.zip','diagnostics.csv','estimates.csv','results.json','lab.R','session.txt'].filter(v=>(key!==p.output||!['manuscript.pdf','reproduce.zip'].includes(v))&&(numeric||!v.endsWith('.csv'))).map(f=><a key={f} href={'/files/'+key+'/'+f} download={f}>{f} ↓</a>)}</div>
 const log=db.events.filter(e=>e.pid===p?.id),a=p?.team[idx]
 const roster=()=> <div className="roster">{p.team.map((t,i)=><button key={i} className={idx===i?'active':''} onClick={()=>{pick(i);if(tab!==2)nav(3)}}><b>0{i+1}　{t.name}</b><small>{lang==='Game'?positions[i]:t.role}</small></button>)}</div>
 const feed=()=> <>{p.notes.slice().reverse().map((n,i)=><article key={i}><b>{n.who}</b><small>{new Date(n.time).toLocaleString()}</small><p>{n.text}</p></article>)}{!p.notes.length&&<p>Activity appears after your first action.</p>}</>
 const f=p?.flow,finalTask=f?.tasks.at(-1),draftReady=!!(!running&&p?.autoLaunch&&p.output&&f&&f.closed!=='CANCELLED'&&finalTask?.key==='report'&&['COMPLETED','REVIEW_REQUIRED'].includes(finalTask.status)&&finalTask.output?.artifact===p.output&&f.tasks.slice(0,-1).every(t=>t.status==='COMPLETED')),active=f&&!f.closed&&!draftReady
 const control=(op)=>act(op,{flowId:f?.id})
 const method=p?.method||'Quantitative', numeric=['Quantitative','Mixed methods'].includes(method)
 const source=p?.dataSource||(p?.raw?'Offline upload':'Internet search'),internet=numeric&&source==='Internet search'&&!p?.demo
 const needsData=numeric&&!internet&&p&&!p.demo&&(!p.raw||p.dataOrigin==='Internet search')&&!csv
 const supported=!!db.methods
 const methodMenu=()=> <article className="methodMenu"><small>STUDY DESIGN</small>
 <label>Research method<select disabled={!supported||active||running} value={method} onChange={e=>{upload('');change({method:e.target.value,protocol:p.protocol==='Exploratory linear regression. Retain all observations and report uncertainty.'&&!['Quantitative','Mixed methods'].includes(e.target.value)?db.methods?.[e.target.value]:p.protocol})}}>{Object.keys(db.methods||{'Quantitative':1,'Qualitative':1,'Historical-comparative':1,'Mixed methods':1,'Theoretical':1,'Systematic literature review':1}).map(m=><option key={m}>{m}</option>)}</select></label>
 <p>{db.methods?.[method]}</p>
 {method==='Systematic literature review'&&<details open><summary>Optional meta-analysis</summary><p>Upload an eligibility log with one row per study. Use MD, SMD, logOR or logRR and matching standard errors. Mark eligible as yes, no or unclear. Mark independent as yes only for independent samples.</p><code>study,effect,se,measure,outcome,eligible,reason,independent</code><label>Study effects CSV · {csv?'Ready to save':p.effects&&!p.clearEffects?'Attached':'Optional'}<input type="file" accept=".csv" onChange={e=>{const file=e.target.files[0];if(!file||file.size>10000000)return notify('Choose a CSV under 10 MB');const reader=new FileReader();reader.onload=()=>{upload(String(reader.result).split(',')[1]);change({clearEffects:false})};reader.readAsDataURL(file)}}/></label>{(csv||p.effects)&&<button onClick={()=>{upload('');change({clearEffects:true})}}>Remove effects from next revision</button>}</details>}
 {numeric?<><b>Numerical dataset</b><div className="links">{['Internet search','Offline upload'].map(v=><button type="button" disabled={running||active} key={v} className={source===v?'primary':''} aria-pressed={source===v} onClick={()=>{upload('');change({dataSource:v,demo:false})}}>{v}</button>)}</div>
 {internet?<><p>The Coach prepares keywords. The Scout compares public Zenodo CSV files and relevant World Bank indicators. R checks the data and the Curator selects a file and columns. If no usable dataset is found, Autonomous mode continues with a labelled synthetic null scenario. Simulated values cannot establish a real-world finding.</p>
 <label>Optional public search keywords<input disabled={running||active} maxLength={180} placeholder="Leave blank for Coach selection" value={p.dataQuery||''} onChange={e=>change({dataQuery:e.target.value})}/></label><small>Search terms go to Zenodo; selected indicator codes may go to the World Bank. R processes up to five files locally. Agents receive metadata and summaries.</small></>:<p>{p.demo?'Synthetic demo selected.':csv?'CSV ready to save.':needsData?'CSV needed.':'CSV attached.'} <button onClick={()=>nav(8)}>Open R laboratory</button></p>}</>:<><p>No numerical dataset required. R prepares an evidence register. Without checked sources the output is a provisional draft.</p><div className="links"><button onClick={()=>nav(6)}>Find literature</button><button onClick={()=>nav(7)}>Add evidence</button></div></>}
 </article>
 const missingFields=p&&[(!p.title?.trim()||p.title==='Untitled investigation')&&'title',!p.objective?.trim()&&'objective'].filter(Boolean).join(' and ')
 const missingColumns=numeric&&!internet&&p&&!p.demo&&(!p.x?.trim()||!p.y?.trim()||p.x===p.y)
 const unassigned=p?.team.filter(t=>!t.model?.trim()).length
 const canSpend=n=>p.calls+n<=p.cap&&(p.spent||0)+n*(p.rate||0)<=(p.ceiling||0)
 const available=(i,n)=>(p.callsByRole?.[i]||0)+n<=p.team[i].budget
 const offline=t=>t.model==='@chatgpt'&&account.state!=='Connected'
 const minima=[1,1,3,1,1,2]
 const launchTeam=p?.team.map((t,i)=>({...t,...(!t.model?.trim()&&account.state==='Connected'?{model:'@chatgpt',credential:'codex-session'}:{}),budget:Math.max(t.budget,(p.callsByRole?.[i]||0)+minima[i]+(p.adaptive&&[2,3,4].includes(i)?1:0))}))
 const roleAdjustments=p?.team.filter((t,i)=>t.budget!==launchTeam[i].budget).length||0
 const extraReview=!!p?.adaptive&&method!=='Quantitative'&&method!=='Theoretical'
 const maxCalls=extraReview?(canSpend(11)?11:canSpend(10)?10:9):9
 const startLock=React.useRef(false)
 async function startResearch(){
 if(startLock.current||busy||running||f)return
 startLock.current=true;wait(true);notify('')
 const request=async(body)=>{const r=await fetch('/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const v=await r.json();if(v.error||!r.ok)throw Error(v.error||'Request failed');return v}
 try{
 const value={...p,method,dataSource:source,mode:'Autonomous',team:launchTeam,autoLaunch:true}
 const needsSave=!!draft||!!csv||p.mode!=='Autonomous'||p.method!==method||p.dataSource!==source||!!unassigned||!!roleAdjustments||!p.autoLaunch
 let rev=p.rev
 if(needsSave){
 const v=await request({op:'save',id:p.id,rev,value,csv})
 const state=await (await fetch('/state')).json(),latest=state.projects.find(x=>x.id===p.id)
 if(!latest||latest.status!=='Ready'||latest.objective!==value.objective||latest.title!==value.title||latest.mode!=='Autonomous'||latest.team.some((t,i)=>t.model!==launchTeam[i].model||t.budget!==launchTeam[i].budget)||(v.rev&&latest.rev!==v.rev))throw Error('Project changed during setup. Check its current settings before starting.')
 rev=latest.rev;edit(null);upload('');await refresh()
 }
 await request({op:'team',id:p.id,rev});await refresh();select(p.id);goto(0)
 }catch(e){notify(e.message);await refresh()}finally{wait(false);startLock.current=false}
 }
 const checkedEvidence=(p?.evidence||[]).filter(v=>v.verified&&v.relation!=='Withdrawn').length
 const sourceLeads=f?.literature?.items||p?.matches||[]
 const acquired=f?.acquisition?.documents||[],matched=(p?.evidence||[]).filter(v=>v.machineMatched&&v.relation!=='Withdrawn')
 const evidenceGap=!!(p?.results?.register&&!checkedEvidence&&method!=='Theoretical')
  const reportAvailable=!!(saved?.output&&!running)
 const savedReportUrl=reportAvailable?'/files/'+saved.output+'/manuscript.pdf':''
 const reportDownload=()=>reportAvailable?<section className="activityReport" aria-label="Research report"><b>{saved?.results?.register&&!checkedEvidence&&saved.method!=='Theoretical'?'Evidence-limited draft':'Research report ready'}</b><a className="reportDownload" href={savedReportUrl} download="manuscript.pdf">Download PDF ↓</a><div className="reportLinks"><a href={savedReportUrl} target="_blank" rel="noreferrer">Open PDF</a><a href={'/files/'+saved.output+'/reproduce.zip'} download="reproduce.zip">R archive ↓</a></div>{saved.results?.methodResults&&<div className="reportLinks"><a href={'/files/'+saved.output+'/manuscript-dependencies.json'} download>Claim trace ↓</a><a href={'/files/'+saved.output+'/method-results.csv'} download>R methods ↓</a></div>}{saved.publication&&<small>{saved.publication.knitr==='Rendered'?<a href={'/files/'+saved.output+'/publication.md'} download>Knitr manuscript ↓</a>:'Knitr unavailable'}  · <a href={'/files/'+saved.output+'/publication-source.tex'} download>LaTeX source ↓</a> · {saved.publication.quarto==='Rendered'?<a href={'/files/'+saved.output+'/publication.pdf'} download>Quarto PDF ↓</a>:'Quarto / LaTeX not ready'}</small>}{draft&&<small>Saved revision only · unsaved edits are not included.</small>}</section>:null
 const reportReady=()=>draftReady?<article className="finishedReport"><b>{evidenceGap?"Evidence-limited report ready":"Research draft ready"}</b><p>All workflow tasks finished. <button className="inlineAction" onClick={()=>show(true)}>View report in Activity →</button></p>{evidenceGap&&<div className="evidenceNotice"><b>Evidence limitation - not a task for you</b><p>{sourceLeads.length} literature leads, {acquired.length} retrieved source documents, {matched.length} R-matched quotations; no director-checked claims. The document is provisional. No registry entry is required to download it.</p><button onClick={()=>nav(7)}>View evidence status</button></div>}</article>:null
 const sourceAccessIssue=!!p&&(internet||(method!=='Quantitative'&&method!=='Theoretical'))&&(p.team[3].access?.sources===false||p.team[4].access?.notes===false||(method!=='Quantitative'&&p.team[0].access?.sources===false))
 const issues=[]
 if(p&&!f&&!running){
  if(!supported||!db.autoLaunch||db.engine!==2)issues.push({tab:15,text:'Restart updated engine'})
  if(missingFields)issues.push({tab:1,text:'Missing '+missingFields})
  if(needsData)issues.push({tab:8,text:'Attach CSV'})
  if(missingColumns)issues.push({tab:8,text:'Choose distinct R columns'})
  if(sourceAccessIssue)issues.push({tab:2,text:'Check Scout, Curator and analyst permissions'})
  if((unassigned&&account.state!=='Connected')||p.team.some(offline))issues.push({tab:15,text:'Connect ChatGPT or configure models'})
  if(![p.cap,p.rate||0,p.ceiling||0].every(n=>Number.isSafeInteger(n)&&n>=0)||!canSpend(9))issues.push({tab:15,text:'Check research budget'})
 }
 if(active&&!running){
  const pending=f.tasks.filter(t=>['WAITING_FOR_INPUT','FAILED'].includes(t.status))
  if(pending.length)issues.push({tab:0,text:pending.some(t=>t.status==='WAITING_FOR_INPUT')?'Workflow needs input':'Workflow task failed'})
  else if(p.status==='Blocked')issues.push({tab:0,text:'Workflow blocked — inspect task history'})
 }
 if(draft&&!issues.some(x=>x.tab===1)&&f)issues.push({tab:1,text:'Save or discard unsaved edits'})
 const firstIssue=issues[0]
 E(()=>{
 const annotations={'Research log':'Read timestamped actions, decisions and errors.','Method-specific R outputs':'Inspect calculated measures with their scope and limitations.','Adaptive Coach allocation':'Inspect what ran first, the dependencies and any extra checks.','Research team':'Select a role to inspect its instructions and responsibilities.','Review status':'Three independent challenges inform the optional director assessment.','Research objective':'Read the saved scope and questions.','Transfer a team':'Reuse a Wizard TXT or a complete JSON configuration.','STUDY DESIGN':'Pick the method that determines data collection and the R analysis.'}
 for(const el of document.querySelectorAll('main h2,main h3,main summary,main article>b,main label,main small,.feed h2')){
 if(el.title)continue
 const name=el.firstChild?.textContent?.trim()||''
 if(!name||name.length>90)continue
 el.title=annotations[name]||(/^(COMPLETED|PENDING|RUNNING|READY|FAILED)/.test(name)?'Open this task to see dependencies, outputs and decision history.':tips[tab])
 }
 })

 E(()=>{if(draftReady)show(true)},[draftReady,p?.id])
 const run=()=>{
 const limits=issues.some(x=>x.text==='Check research budget')
 const dataIssue=needsData||missingColumns
 const access=sourceAccessIssue
 const setup=issues.length>0
 return <>
 {reportReady()}
 {!f&&<article className="launchPanel">
 <button className="primary launchStudy" disabled={busy||running||!!setup} onClick={startResearch}>{busy?'Preparing research…':'START RESEARCH'}</button>
 <p className="launchCaption">Autonomous · 6 agents · {maxCalls>9?'9–'+maxCalls:'9'} model calls · 2 R stages · academic PDF</p>
 <small>{setup?'Complete the items below to start.':'One click saves your proposal and runs the entire workflow.'} Up to {p.calls+maxCalls} / {p.cap} total calls after launch. {(p.rate||0)*maxCalls} cents at configured rate.</small>
 {!!unassigned&&account.state==='Connected'&&<small>Automatically assign ChatGPT to {unassigned} unconfigured roles.</small>}
 {!!roleAdjustments&&<small>Allocate the remaining required calls to {roleAdjustments} {roleAdjustments===1?'role':'roles'} within the existing project cap; no increase to the project spending limit.</small>}
 {!db.autoLaunch&&<p>New engine ready. Double-click start.cmd from Windows, then reload to enable autonomous research with automatic literature discovery.</p>}
 {access&&<p>Enable Scout sources and Curator notes; evidence studies also need analyst source access. <button onClick={()=>nav(2)}>Draft room</button></p>}
 {missingFields&&<p>Missing {missingFields}. <button onClick={()=>nav(1)}>Complete proposal</button></p>}
 {dataIssue&&<p>{needsData?'Offline mode needs a CSV. Switch to Internet search for automatic selection.':'Choose distinct predictor and response columns.'} <button onClick={()=>nav(8)}>R laboratory</button></p>}
 {(!!unassigned&&account.state!=='Connected'||p.team.some(offline))&&<p>Connect ChatGPT or configure local models. <button onClick={()=>openAccount(true)}>ChatGPT connection</button></p>}
 {limits&&<p>Insufficient remaining call or spending limit. <button onClick={()=>nav(15)}>Settings</button></p>}
 </article>}
 <div className="links">
 {p.status==='Waiting for allowance'&&<article role="status"><b>Waiting for Codex allowance</b><p>Automatic resume after access returns. {f.tasks.filter(t=>t.status==='QUOTA_WAIT').map(t=>t.history.at(-1).reason).join(' ')}</p><button onClick={()=>control('pause')}>Pause automatic resume</button></article>}
 {active&&!running&&['Paused','Blocked'].includes(p.status)&&<button className="primary launchStudy" disabled={busy} onClick={()=>control('team')}>Resume workflow</button>}
 {running&&<button disabled={!!f?.pauseRequested} onClick={()=>control('pause')}>{f?.pauseRequested?'Pausing after current work':'Pause'}</button>}
 {active&&<button disabled={busy||f.cancelRequested} onClick={()=>confirm('Cancel unfinished tasks? Reservations and checkpoints stay in history.')&&control('cancel')}>Cancel workflow</button>}
 </div>
  {p.status==='Blocked'&&<p role="alert">{p.notes.at(-1)?.text}</p>}
 {!f&&<details className="workflow"><summary>Workflow plan · {maxCalls>9?'11–'+(maxCalls+2):'11'} tasks · {maxCalls>9?'9–'+maxCalls:'9'} model calls · 2 R stages</summary>
 <p>Up to two tasks run together. The agents complete independent review and produce a provisional PDF; final scientific approval is not assumed. Estimated reservation · {(p.rate||0)*maxCalls} cents at your configured rate.</p>
 {db.graph?.map(([k,i,deps,label])=><div key={k} className="taskRow"><small>{k} · {i<0?'R':p.team[i].name}</small> {!numeric&&k==="analysis"?"Index evidence with R":!numeric&&k==="fit"?"Assess source coverage":label}<br/><small>Requires {deps.join(' + ')||'objective'}</small></div>)}</details>}
 {f?.selection&&<article><b>Curator selection · {f.selection.file}</b><p>{f.selection.reason}</p><p>{f.selection.x} → {f.selection.y}</p>{!f.selection.synthetic&&<a href={f.selection.link||'https://zenodo.org/records/'+f.selection.id} target="_blank" rel="noreferrer">View source</a>}</article>}
 {f&&<section className="workflow"><h2>Workflow · {draftReady?'Finished':p.status}</h2>
 <p aria-live="polite">{f.tasks.filter(t=>t.status==='COMPLETED'||(draftReady&&t.key==='report')).length} / {f.tasks.length} complete · {p.calls} / {p.cap} calls · {p.spent||0} / {p.ceiling||0} cents reserved</p>
 {draftReady?<p>Execution complete. The report is available in Activity; source verification and scientific approval are separate.</p>:f.closed&&<p>Save a new project revision to start a new workflow. Earlier records remain in Research timeline.</p>}
 {f.allocation?.adaptations?.length>0&&<details><summary>Adaptive Coach allocation</summary>{f.allocation.adaptations.map((a,i)=><p key={i}>{a.reason}</p>)}</details>}{f.protocol&&<article><b>Coach protocol</b><p>{f.protocol.question}</p><p>{f.protocol.method}</p><small>Stop when · {f.protocol.stoppingRule}</small></article>}
 {active&&!running&&<details><summary>Adjust project limits</summary><form onSubmit={e=>{e.preventDefault();const v=new FormData(e.currentTarget);act('limits',{cap:Number(v.get('cap')),ceiling:Number(v.get('ceiling'))})}}>
 <label>Total calls<input name="cap" type="number" min={p.calls} defaultValue={p.cap}/></label>
 <label>Total cents<input name="ceiling" type="number" min={p.spent||0} defaultValue={p.ceiling||0}/></label><button>Update limits</button></form></details>}
 {f.tasks.map((t,i)=><div className="taskRow" key={t.id}>
 <details><summary><small>{draftReady&&t.key==='report'?'PDF READY':t.status}</small> {i+1} · {t.agent} / {draftReady&&t.key==='report'?'Academic PDF generated':t.required}</summary>
 <p>{t.assignment}</p><p>Requires · {t.dependencies.map(k=>f.tasks.find(v=>v.id===k).key).join(', ')||'Project objective'}</p>
 <p>{t.criteria} · {t.review}</p>
 {t.i<0&&t.output?files(t.output.artifact):<p>{t.output}</p>}
 <details><summary>Task record and history</summary><pre>{JSON.stringify(t,null,2)}</pre></details></details>
 {['WAITING_FOR_INPUT','FAILED'].includes(t.status)&&!running&&<>
 <p role="alert">{t.history.at(-1).reason}</p>
 {t.status==='WAITING_FOR_INPUT'&&<form onSubmit={e=>{e.preventDefault();act('resolve',{task:t.id,reply:new FormData(e.currentTarget).get('reply')})}}>
 <label>{t.invalid?'Correct the Coach JSON. Include question, method, stoppingRule and assignments keyed 0 through 4.':'Paste the original response from provider history. Do not retry a fulfilled call.'}<textarea name="reply" required defaultValue={t.invalid||''}/></label>
 <button disabled={busy}>Record response</button></form>}
 {t.call?.state==='UNKNOWN'&&!t.invalid&&t.attempts<t.budget.attempts&&<button disabled={busy} onClick={()=>{if(confirm('The original request may have completed. Authorize one replacement within the project cap and retain the earlier reservation?'))act('resolve',{task:t.id,replaceUnknown:true})}}>Authorize replacement</button>}
 {!t.invalid&&t.call?.state!=='RECEIVED'&&t.attempts<t.budget.attempts&&<button disabled={busy} onClick={()=>{if(!t.call||confirm('Have you verified the provider did not complete this call? A retry reserves another call.'))act('resolve',{task:t.id,confirmUnfulfilled:true})}}>Prepare retry</button>}
 </>}
 </div>)}
 {!draftReady&&['Review required','Draft complete'].includes(p.status)&&<button onClick={()=>nav(10)}>Optional director review</button>}
 <details><summary>Message ledger · {f.messages.length}</summary><pre>{JSON.stringify(f.messages,null,2)}</pre></details>
 </section>}</>}
 const methodDetail=()=>Array.isArray(p.results?.methodResults)&&<article><h2>Method-specific R outputs</h2>{p.results.methodFigure&&<img src={'/files/'+p.output+'/method-figure.png'} alt="R numerical experiment"/>}{p.results.methodResults.map((r,i)=><div key={i} className="taskRow"><b>{r.Metric}</b><p>{r.Value} · {r.Scope}</p></div>)}</article>
 const result=()=> p.output&&p.results?.register?<><article><b>{p.method==='Theoretical'?'R theoretical results':'R evidence-coverage results'}</b><p>{p.results.summary}</p><p>{p.results.warning}</p>{p.method!=='Theoretical'&&<><img alt="R-generated evidence collection status" src={'/files/'+p.output+'/figure.png'} onError={e=>e.currentTarget.style.display='none'}/><small>Evidence coverage is not a historical finding.</small></>}</article>{methodDetail()}{files(p.output)}</>:p.output?<><article><b>R · matched across two runs</b><p>{p.results.summary}</p><p className="warn">{p.results.warning}</p><img alt="R scatterplot and fitted line" src={'/files/'+p.output+'/figure.png'}/><small>SHA-256 · {p.results.hash}</small></article>{methodDetail()}{files(p.output)}</>:<article>{running?'Working…':'No current report. Run R after saving your inputs.'}</article>
 const settings=<><label>Reading size<select value={size} onChange={e=>resize(e.target.value)}>{[12,14,17].map(n=><option key={n}>{n}</option>)}</select></label><label>Role names<select value={lang} onChange={e=>terms(e.target.value)}><option>Game</option><option>Academic</option></select></label><button onClick={()=>toggle(theme==='dark'?'light':'dark')}>Switch theme</button></>
 const windows=account.usage?.windows||[]
 const duration=w=>w.minutes===10080?'Week':w.minutes%60===0?w.minutes/60+'h':w.minutes+'m'
 const resetLabel=w=>w.reset?new Date(w.reset).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'unavailable'
 const connect=()=> <article><b>ChatGPT via Codex · {account.state}</b>
 {account.state==='Connected'&&<section className="quotaDetail"><b>Signed-in Codex allowance</b>{windows.length?windows.map(w=><p key={w.minutes}>{duration(w)} · {w.remaining}% left · resets {resetLabel(w)}</p>):<p>Allowance unavailable</p>}<small>Project reservations · {p?.calls||0} / {p?.cap??'—'}</small></section>}
 {account.managed&&account.state!=='Connected'&&<p>To use your Windows Codex session, double-click start.cmd in the updated app folder. It will switch the idle preview to your local session. Then choose Check connection.</p>}{account.detail&&<p className="warn">{account.detail}</p>}{account.managed&&account.state==='Network restricted'&&<button onClick={()=>accountAction('stopPreview')}>Stop preview for local restart</button>}<p>Uses your signed-in Codex allowance. Requests include study text, source notes and R summaries. Raw CSV files stay local.</p>
 <div className="links">{account.state!=='Connected'&&<button className="primary" disabled={['Waiting for sign-in','Checking network'].includes(account.state)} onClick={()=>accountAction('login')}>Sign in with ChatGPT</button>}
 {account.link&&<a href={account.link} target="_blank" rel="noreferrer">Continue sign-in ↗</a>}
 <button onClick={()=>accountAction('check')}>Check connection</button>
 {account.state==='Connected'&&p&&<><button disabled={busy||running||!!draft} onClick={()=>act('save',{value:{...p,team:p.team.map(t=>({...t,model:'@chatgpt',credential:'codex-session'}))}})}>Use for all six · resets reviews</button>
 {a.model==='@chatgpt'&&<button disabled={running||busy} onClick={()=>act('ask',{i:idx,question:'State your role and one limitation of this research proposal.'})}>Test {a.name} · 1 call</button>}</>}</div></article>
 function content(){switch(tab){
 case 16:return <QuickGuide go={nav} hasProject/>
 case 0:return <><div className="links"><button onClick={()=>nav(1)}>{method} · Change method</button><button onClick={()=>nav(16)}>Quick guide →</button></div><small>{p.demo?'SYNTHETIC STUDY · SEED 42':'LOCAL PROJECT'} / REV {p.rev}</small><h1 title={tips[0]}>{p.title}</h1><Journey p={p} nav={nav}/>{run()}<details className="importNotes"><summary>Research objective</summary><p>{p.objective||'Define your research question in Research proposal.'}</p></details><h2>Research team</h2>{roster()}<h2>Review status</h2><div className="row">{rounds.map((r,i)=><button key={i} onClick={()=>nav(10)}>{r}<small>{p.reviews[i]}</small></button>)}</div>{result()}</>
 case 1:return <>{methodMenu()}{method!=='Quantitative'&&method!=='Theoretical'&&<article><label title="The Coach can assign an additional source check and a sentence-level review using unreserved calls."><input type="checkbox" checked={!!p.adaptive} disabled={running||!!active} onChange={e=>change({adaptive:e.target.checked})}/> Adaptive review · up to two extra calls</label><p>Uses spare project and role allowances for evidence gaps, disagreements and cited sentences. Required reviews keep their budget.</p></article>}<Transfer p={p} method={method} source={source} notify={notify}/>{importer()}{excerpt("Imported launch checklist",p.proposal?.launch)}{excerpt("Original TXT · all sections",p.proposal?.original)}{field('Study title','title')}{field('Objective and questions','objective',4)}{field('Hypotheses · one per line','hypotheses',5)}{field('Protocol and stopping rules','protocol',5)}{run()}</>
 case 2:return null
 case 3:return <>{roster()}<h2>{a.name} / {a.role}</h2><p>{a.instruction}</p><textarea value={q} onChange={e=>type(e.target.value)} placeholder="Ask for a challenge, explanation or revised approach"/><button disabled={!q||running||busy} onClick={()=>act('ask',{i:idx,question:q})}>Ask {a.name}</button> <button disabled={!q} onClick={()=>act('note',{text:q})}>Record note</button>{run()}{feed()}</>
 case 17:return <SocialStudio key={p.id} project={saved}/>
 case 4:case 13:return <>{tab===13&&<article><h2>Delete this study</h2><p>Removes this entry, its revision history and its unshared output files. Other studies and library teams are kept.</p><button disabled={!!draft||busy||running||!!active} onClick={()=>{if(confirm('Permanently delete “'+p.title+'” and its history?'))act('deleteEntry')}}>Delete study…</button></article>}{snapshot&&<article><small>REV {snapshot.rev} · {snapshot.status}</small><h2>{snapshot.title}</h2><p>{snapshot.objective}</p><p>{snapshot.protocol}</p><p>{snapshot.results?.summary}</p>{snapshot.output&&files(snapshot.output)}<details><summary>Full revision</summary><pre style={{whiteSpace:'pre-wrap'}}>{JSON.stringify(snapshot,null,2)}</pre></details></article>}{log.map(e=><article key={e.rev}><small>{new Date(e.stamp).toLocaleString()} · REV {e.rev}</small><b>{e.event}</b> <button onClick={()=>act('snapshot',{from:e.rev})}>Inspect</button> <button onClick={()=>act('branch',{from:e.rev})}>Branch here</button></article>)}</>
 case 5:return <>{field('Competing hypotheses','hypotheses',6)}{field('Predictions, falsifiers and decision rules','protocol',6)}{field('Claim IDs, tests, objections and dispositions','claims',6)}</>
 case 6:return <>{field('Saved search phrases · one per line','queries',5)}{p.queries?.split('\n').filter(Boolean).map((line,i)=><button key={i} onClick={()=>type(line)}>{line}</button>)}<p>Only your search terms go to Crossref. Results are bibliographic leads. Check the original text before citing.</p><input placeholder="Literature keywords" value={q} onChange={e=>type(e.target.value)}/><button disabled={running||!q} onClick={()=>act('search',{query:q})}>Search Crossref</button>{p.matches?.map(m=><article key={m.doi}>{m.title}<p><a target="_blank" rel="noreferrer" href={'https://doi.org/'+encodeURI(m.doi)}>{m.doi}</a></p><button onClick={()=>change({sources:p.sources+'\nUnverified · '+m.title+' '+m.doi})}>Add lead</button></article>)}</>
 case 7:return <>{reportReady()}<article><h2>Evidence and source status</h2><p>The agents discovered these bibliographic records. They are source leads, not individually verified claims. No registry entry is required to finish a research draft.</p><b>{sourceLeads.length} literature leads · {checkedEvidence} checked claims</b>{sourceLeads.map((m,i)=><p key={m.doi||i}><a href={'https://doi.org/'+encodeURI(m.doi)} target="_blank" rel="noreferrer">{m.title}</a> <small>Metadata only — not evidence by itself</small></p>)}</article><article><h2>Retrieved documents</h2><p>{acquired.length} public source documents retrieved; {matched.length} exact quotations matched by R. Quotation matching is not proof of the claim.</p>{acquired.map(d=><details key={d.id}><summary>{d.title} · {d.provider}</summary><p>{d.scope}</p><a href={d.url} target="_blank" rel="noreferrer">Open recorded source</a><p>SHA-256 {d.rawHash}</p>{d.passages.map(x=><article key={x.id}><small>{x.locator}</small><p>{x.text}</p></article>)}</details>)}{matched.map(v=><article key={v.id}><b>{v.claim}</b><p>{v.quote}</p><small>{v.source}</small><p>{v.verification}</p>{['fit','challenge3'].map(k=>{const j=f?.adjudications?.[k]?.claims?.find(x=>x.id===v.id);return j?<p key={k}>{k==='fit'?'Analyst':'Independent reviewer'}: {j.verdict} — {j.reason}</p>:null})}</article>)}{f?.acquisition?.attempts.filter(x=>x.status!=='RETRIEVED').map((x,i)=><small key={i}>{x.provider}: {x.status} — {x.reason}</small>)}</article><details><summary>Optional manual evidence editing (creates a new revision)</summary><p>Only edit if you have independently reviewed the source. Saving changes resets the current report; the earlier report remains in history.</p><button onClick={()=>change({evidence:[...(p.evidence||[]),{id:crypto.randomUUID(),claim:'',source:'',relation:'Inconclusive',verified:false}]})}>＋ Record evidence</button>{p.evidence?.map((v,i)=>{
const update=patch=>change({evidence:p.evidence.map(t=>t.id===v.id?{...t,...patch}:t)})
return <article key={v.id}><small>C-{v.id.slice(0,8)}</small><label>Claim and hypothesis<input value={v.claim} onChange={e=>update({claim:e.target.value,verified:false})}/></label><label>Source, page or execution ID<input value={v.source} onChange={e=>update({source:e.target.value,verified:false})}/></label><select value={v.relation} onChange={e=>update({relation:e.target.value,verified:false})}>{['Supports','Contradicts','Inconclusive','Withdrawn'].map(x=><option key={x}>{x}</option>)}</select><button disabled={!v.claim.trim()||!v.source.trim()} onClick={()=>update({verified:!v.verified})}>{v.verified?'Director checked · undo':'Confirm I checked the source'}</button></article>})}{field('Sources · citation, page, DOI and verification status','sources',8)}{field('Claims · link identifiers to supporting and conflicting evidence','claims',8)}{p.results&&<small>Input fingerprint · {p.results.hash}</small>}</details></>
 case 8:return <>{methodMenu()}{numeric&&!internet&&<>{excerpt("Imported R laboratory brief",p.proposal?.lab)}<p>{p.demo?'Synthetic fixture · 120 observations. Columns time, signal, instrument, exposure.':p.raw?'CSV attached':'Attach a CSV with column headers.'} The R worker fits one linear model with an intercept. No rows are dropped.</p><label>Replace input · CSV under 10 MB<input type="file" accept=".csv" onChange={e=>{const f=e.target.files[0];if(!f||f.size>10000000)return notify('Choose a CSV under 10 MB');let reader=new FileReader();reader.onload=()=>{upload(String(reader.result).split(',')[1]);change({demo:false,sources:((!p.raw||method==='Mixed methods')?p.sources+'\n\n':'')+'User CSV · '+f.name,discussion:'Interpretation pending.'})};reader.readAsDataURL(f)}}/></label>{field('Predictor column','x')}{field('Response column','y')}</>}{run()}{result()}</>
 case 9:return <>{run()}{result()}{feed()}</>
 case 10:case 12:return <>{reportReady()}<article><h2>Optional director assessment</h2><p>Agent reviews are already recorded. This is not a step required to obtain your PDF. Do not mark evidence integrity Pass without checked claims.</p>{evidenceGap&&<p className="warn">Evidence integrity cannot pass yet. Select Insufficient evidence or leave this assessment unfinished. <button onClick={()=>nav(7)}>View discovered sources</button></p>}</article>{excerpt("Imported review guidance",p.proposal?.settings)}{rounds.map((r,i)=><article key={i}><small>ROUND 0{i+1} · {p.reviews[i]}</small><h2>{r}</h2><p>{['Which alternative mechanisms remain plausible?','Do the assumptions and diagnostics support this inference?','Which claims lack a verified primary source?'][i]}</p><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.target);act('review',{i,reason:f.get('reason'),verdict:f.get('verdict')})}}><select name="verdict">{['Insufficient evidence','Critical defect','Major revision','Pass'].map(v=><option key={v} disabled={i===2&&v==='Pass'&&evidenceGap&&method!=='Theoretical'}>{v}</option>)}</select><textarea required name="reason" placeholder="Director assessment and evidence"/><button disabled={!p.output||running}>Record assessment</button></form></article>)}<p>All three rounds must pass only for internal scientific approval. The PDF is available without that approval.</p>{feed()}</>
 case 11:return <><PaperSettings p={p} change={change}/><SentenceReview p={p} busy={busy||running||!!draft} act={act}/>{field('Discussion and conclusions','discussion',7)}{field('References','sources',5)}{run()}{p.output&&<><iframe title="Manuscript PDF" src={'/files/'+p.output+'/manuscript.pdf'}/>{files(p.output)}</>}</>
 case 14:return <><h1>{p.calls} / {p.cap} model calls</h1>{p.team.map((t,i)=><article key={i}>{t.name} · {p.callsByRole?.[i]||0} of {t.budget} calls reserved</article>)}<p>Failures count toward limits. Actual token costs are unavailable.</p></>
 case 15:return <>{excerpt("Imported settings and review brief",p.proposal?.settings)}{settings}<label>Project call limit<input type="number" min="0" value={p.cap} onChange={e=>change({cap:Number(e.target.value)})}/></label><label>Estimated maximum cents per call<input type="number" min="0" value={p.rate||0} onChange={e=>change({rate:Number(e.target.value)})}/></label><label>Project spending ceiling in cents<input type="number" min="0" value={p.ceiling||0} onChange={e=>change({ceiling:Number(e.target.value)})}/></label><p>Reservations use your estimate. Zero tracks only calls. Provider billing is unavailable. Failures still consume reservations.</p><label>Team execution<select value={p.mode} onChange={e=>change({mode:e.target.value})}>{['Manual','Supervised','Autonomous'].map(s=><option key={s}>{s}</option>)}</select></label><p>Manual runs one step. Supervised pauses after planning, evidence audit and R. Autonomous continues to a draft. Review remains with you.</p></>
 }}
 return <div className={theme} style={{fontSize:size+'px'}}><header><button aria-label="Toggle navigation" onClick={()=>fold(!pin)}>☰</button><strong className="brand42" title={"Build "+loadedBuild}>⬡ EPIS-ALE-42 <small>{loadedBuild.slice(0,8)}</small></strong><a className="github42" href="https://github.com/immenseforest" target="_blank" rel="noreferrer">GitHub ↗</a><div className="headerStatus">{firstIssue?<button className="headerIssue" onClick={()=>firstIssue.text.startsWith('Connect ChatGPT')?openAccount(true):nav(firstIssue.tab)} title={issues.map(v=>v.text).join(' · ')} aria-label={issues.map(v=>v.text).join(' · ')}>{issues.map(v=>v.text).join(' · ')}</button>:<span>{draftReady?'Draft ready':p?.status}</span>}</div><div className="accountDock" onKeyDown={e=>{if(e.key==='Escape')openAccount(false)}}><button className="accountButton" aria-expanded={accountOpen} onClick={()=>openAccount(!accountOpen)} title="Check the local ChatGPT session or sign in"><i className={account.state==='Connected'?'online':''}/>ChatGPT <b>{account.state==='Connected'?'Connected':'Pending'}</b>{windows.map(w=><span key={w.minutes} className="quotaMeter" title={duration(w)+' · '+w.remaining+'% remaining · resets '+resetLabel(w)}>{duration(w)} {w.remaining}% left<meter min="0" max="100" value={w.remaining}/></span>)} ▾</button>{accountOpen&&<section className="accountPanel"><button className="dismiss" aria-label="Close connection panel" onClick={()=>openAccount(false)}>×</button>{connect()}</section>}</div><button aria-expanded={right} onClick={()=>show(!right)}>Activity ◫</button></header><div className="shell">{pin&&<aside><small>RESEARCH STUDIO</small><select aria-label="Project" disabled={!!draft} value={p?.id||''} onChange={e=>{select(e.target.value);inspect(null);goto(0)}}>{db.projects.map(v=><option key={v.id} value={v.id}>{v.title}</option>)}</select><div className="row"><button onClick={()=>act('create')}>＋ New</button></div><button className="homeLink42" aria-current={tab===42?"page":undefined} onClick={()=>nav(42)}>42 Home</button>{pages.map((v,i)=><React.Fragment key={i}>{[0,5,10,13].includes(i)&&<small>{({0:'PROJECT',5:'INVESTIGATION',10:'PUBLICATION',13:'SYSTEM'})[i]}</small>}<button title={tips[i]} className={tab===i?'active':''} onClick={()=>nav(i)}>{String(i).padStart(2,'0')} {v}{issues.some(x=>x.tab===i)&&<span className="navIssue" title={issues.filter(x=>x.tab===i).map(x=>x.text).join('; ')} aria-label="Needs attention">!</span>}</button></React.Fragment>)}</aside>}<main>{loadedBuild&&account.version&&loadedBuild!==account.version&&<article role="status">Update ready. Save any edits, then <button disabled={!!draft||running} onClick={()=>location.reload()}>Load new version</button></article>}{msg&&<p role="alert">{msg}</p>}{draft&&<div className="bar"><button className="primary" disabled={busy||running} onClick={()=>act('save',{value:draft,csv,rev:draft.rev})}>Save revision</button> <button onClick={()=>{edit(null);upload('');notify('')}}>Discard</button> · Resets current review</div>}{!db.wizardImport&&db.methods?<article role="alert">The older server is still active. Double-click start.cmd in the app folder to enable Wizard import and the updated engine.</article>:null}{tab===42?<Home42 go={nav} study={!!p}/>:!p&&tab===16?<><h1>Quick guide</h1><QuickGuide go={nav}/></>:!p&&tab===2?<><h1>Draft room</h1><DraftRoom lang={lang} onImport={refresh} wizardImport={db.wizardImport}/></>:!p?<><button onClick={()=>goto(16)}>Quick guide</button><h1>Start an investigation</h1>{importer()}<button className="primary launchStudy" onClick={()=>act('create')}>NEW RESEARCH</button> </>:<><small>EPIS / {String(tab).padStart(2,'0')} / {pages[tab].toUpperCase()}</small>{tab!==0&&<h1 title={tips[tab]}>{pages[tab]} <Help tip={tips[tab]}/></h1>}<div hidden={tab!==2}>{roomOpen&&!draft?<DraftRoom key={p.id} project={p} locked={running||busy||!!active} lang={lang} onImport={refresh} wizardImport={db.wizardImport} onAssign={v=>act("assignTeam",{rid:v.rid,version:v.version})}/>:<p>Save or discard your project edits to open the Draft Room.</p>}</div>{content()}</>}</main>{right&&p&&tab!==42&&<aside className="feed"><small>ACTIVITY / {p.mode.toUpperCase()}</small>{reportDownload()}<h2>Research log</h2><button onClick={()=>nav(3)}>Contact team →</button>{feed()}</aside>}</div></div>
}
ReactDOM.createRoot(document.getElementById('root')).render(<Studio/>)
