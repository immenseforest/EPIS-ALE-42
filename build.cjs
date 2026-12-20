const fs=require('fs'),ts=require(process.env.TS_PATH||'./work/typescript/package/lib/typescript.js');
for(const name of ['studio.tsx','server.ts']){
 const result=ts.transpileModule(fs.readFileSync(name,'utf8'),{fileName:name,reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS}});
 for(const e of result.diagnostics){console.error(name,e.start,e.messageText);process.exitCode=1}
 if(!process.exitCode)fs.writeFileSync(name.replace(/\.tsx?$/,'.js'),result.outputText)
}
