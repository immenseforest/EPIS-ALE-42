# Bounded methodology analysis. All research data calculations are in R.
# These outputs describe evidence or numerical experiments, not universal proof.
method=if(is.null(p$method)) "Quantitative" else p$method
spec=p$flow$protocol$analysis
# Re-running an unpacked report must not reuse old plots or ineligible estimates.
oldOutputs=c("theory-grid.csv","pooled-effects.csv","method-figure.pdf","method-figure.png","model-comparison.csv","coded-excerpts.csv","case-comparisons.csv","screening-log.csv")
if(any(file.exists(oldOutputs)))unlink(oldOutputs[file.exists(oldOutputs)])
methodRows=list()
row=function(metric,value,scope) methodRows[[length(methodRows)+1]] <<- data.frame(Metric=metric,Value=as.character(value),Scope=scope,stringsAsFactors=FALSE)
fmt=function(x) formatC(x,digits=5,format="g")
if(numericStudy){
 # Descriptive and rank sensitivity computed on the identical complete numeric sample.
 row("Observations",length(x),"Rows used in this calculation")
 row("Predictor median",fmt(median(x)),p$x)
 row("Response median",fmt(median(y)),p$y)
 if(length(unique(y))>1&&length(unique(x))>1)row("Spearman rho",fmt(cor(x,y,method="spearman")),"Near +1 means both rise together. Near -1 means one tends to fall as the other rises.") else row("Spearman rho","Unavailable","At least one column has only one value.")
 row("Residual RMSE",fmt(sqrt(mean(resid(fit)^2))),"Typical size of the gap between a point and the straight line")
 if(identical(spec$paired,TRUE)){
  # Paired difference only if protocol explicitly specifies commensurable paired measurements.
  delta=y-x; row("Mean paired difference",fmt(mean(delta)),"Second value minus first value for each pair, in the same units")
  if(sd(delta)>0){ciD=t.test(delta)$conf.int;row("Paired 95% interval",paste(fmt(ciD),collapse=" to "),"95% range for the average difference across independent pairs")}else row("Paired interval","Unavailable","All paired differences are the same")
 }
}
# Claim review: two roles, independent decisions, no automated human approval.
decisions=p$flow$adjudications
claims=Filter(function(v)isTRUE(v$machineMatched)&&!identical(v$relation,"Withdrawn"),records)
adjudicated=lapply(claims,function(v){
 get=function(k){a=Filter(function(d)identical(d$id,v$id),decisions[[k]]$claims);if(length(a)==1)a[[1]] else list(verdict="Unassessed",reason="No valid structured decision")}
 a=get("fit");b=get("challenge3")
 critical=any(vapply(decisions,function(d)isTRUE(d$critical),logical(1)))||any(vapply(Filter(function(t)t$key %in% c("challenge1","challenge2","challenge3")&&is.character(t$output),p$flow$tasks),function(t)grepl("severity.{0,20}critical|overall severity.{0,20}critical",t$output,ignore.case=TRUE),logical(1)))
 disposition=if(critical)"Critical review defect" else if(a$verdict==b$verdict&&a$verdict %in% c("Supports","Contradicts"))paste("Provisional",tolower(a$verdict)) else "Inconclusive"
 list(id=v$id,hypothesis=v$hypothesis,document=v$document,sourceHash=v$sourceHash,claim=v$claim,quote=v$quote,passage=v$passage,analyst=a,reviewer=b,disposition=disposition,humanVerified=isTRUE(v$verified))
})
write_json(adjudicated,"claim-adjudication.json",auto_unbox=TRUE)
if(length(adjudicated)) for(v in adjudicated)row(v$id,v$disposition,paste(v$hypothesis,v$document,sep=" / "))
# A structured method-specific table supplements the ordinary report.
if(method %in% c("Qualitative","Mixed methods")){
 # Literal word frequencies, not semantic themes. Retain all matched excerpts.
 words=unlist(strsplit(tolower(paste(vapply(claims,function(v)v$quote,""),collapse=" ")), "[^[:alnum:]]+"))
 words=words[nchar(words)>=4]
 freq=sort(table(words),decreasing=TRUE)
 if(length(freq))for(i in seq_len(min(5,length(freq))))row(paste("Excerpt token",names(freq)[i]),freq[i],"Number of times the word appears in matched quotes")
 else row("Lexical analysis","Unavailable","No matched quotations")
}
if(method=="Historical-comparative"){
 # Group by source provenance, never infer event dates from metadata.
 if(length(claims)){
  groups=table(vapply(claims,function(v)v$document,""))
  for(i in seq_along(groups))row(paste("Document",names(groups)[i]),groups[i],"Quotes from this document. Several can describe the same event.")
 }else row("Comparative corpus","Unavailable","No matched passages")
 row("Matched historical episodes","Require review","A publication date does not tell us when an event happened.")
}
if(method=="Systematic literature review"){
 attempts=p$flow$acquisition$attempts
 row("Bibliographic leads",length(leads),"Search results. We may have missed other sources.")
 row("Retrieved documents",length(documents),"Documents from which we retrieved some text")
 row("Failed or rejected retrievals",sum(vapply(attempts,function(a)!identical(a$status,"RETRIEVED"),logical(1))),"A failed download does not mean a study was irrelevant.")
 row("Matched claims",length(claims),"Claims linked to exact words in a source")

}
if(method=="Theoretical"){
 # Only an explicit bounded polynomial specification; never execute model-generated R.
 if(identical(spec$kind,"polynomial")&&length(spec$coefficients)>=1&&length(spec$coefficients)<=6){
  co=as.numeric(unlist(spec$coefficients));domain=as.numeric(unlist(spec$domain))
  if(length(domain)==2&&all(is.finite(c(co,domain)))&&domain[1]<domain[2]&&max(abs(c(co,domain)))<=1000){
   grid=seq(domain[1],domain[2],length.out=101)
   values=Reduce(function(acc,b)acc*grid+b,rev(co),init=rep(0,length(grid)))
   write.csv(data.frame(x=grid,value=values),"theory-grid.csv",row.names=FALSE)
   drawMethod=function(){
    par(mar=c(5.1,5.2,2.9,1.2),mgp=c(2.5,.65,0),bty="n",fg=paperMuted,col.axis=paperMuted,col.lab=paperInk,col.main=paperInk,cex.axis=.76)
    plot(grid,values,type="n",main="What happens when the input changes?",cex.main=1,xlab="Input (x)",ylab="Value from the formula",cex.lab=.83)
    abline(h=axTicks(2),col="#293E62",lty=3)
    if(min(values)<0&&max(values)>0)abline(h=0,col=paperMuted,lty=2)
    lines(grid,values,lwd=2.6,col="#91BDFF")
    highlights=unique(c(which.min(values),which.max(values)))
    points(grid[highlights],values[highlights],col="#FFB35C",pch=18,cex=1.3)
    mtext("Blue: calculated values    /    Orange: lowest and highest points tested",1,line=3.65,col=paperInk,cex=.76)
   }
   png("method-figure.png",width=1320,height=680,res=155,bg=paper);drawMethod();dev.off()
   cairo_pdf("method-figure.pdf",width=7,height=3.6,bg=paper);drawMethod();dev.off()
   row("Polynomial samples",length(grid),"Inputs tested using the supplied formula")
   row("Sampled minimum",fmt(min(values)),"Lowest or highest value among the points tested")
   row("Sampled maximum",fmt(max(values)),"Lowest or highest value among the points tested")
   row("Mathematical proof","Not established","Numerical experiment only")
  }
 }else row("Numerical experiment","Unavailable","No supported explicit mathematical model")
}
if(method=="Theoretical"){
 if(exists("drawMethod")){
  summaryText=sprintf("We tried %d points from %g to %g in the formula. The answers ran from %g to %g.",length(grid),domain[1],domain[2],min(values),max(values))
  warningText="This is a calculation, not a mathematical proof. We could have missed a peak or dip between the points we checked."
 }else{
  summaryText="We could not find a usable formula with a range to test, so there is no curve to show."
  warningText="Add a polynomial and a start and end value before drawing a conclusion."
 }
 writeLines(c(summaryText,warningText),"results.txt")
}
source("advanced.R",local=TRUE)
if(!length(methodRows))row("Analysis","Unavailable","No compatible observations")
methodTable=do.call(rbind,methodRows)
write.csv(methodTable,"method-results.csv",row.names=FALSE)
resultPayload=read_json("results.json",simplifyVector=TRUE)
resultPayload$summary=summaryText
resultPayload$warning=warningText
resultPayload$methodResults=methodTable
resultPayload$methodFigure=file.exists("method-figure.png")
write_json(resultPayload,"results.json",auto_unbox=TRUE,digits=12)
# Versioned claim-level dependencies. Link actual archived evidence and review output hashes.
taskHash=function(key){t=Filter(function(t)identical(t$key,key),p$flow$tasks);if(length(t))t[[1]]$hash else NULL}
deps=lapply(adjudicated,function(v)list(id=v$id,hypothesis=v$hypothesis,claim=v$claim,disposition=v$disposition,source=list(document=v$document,rawHash=v$sourceHash,passage=v$passage),analysisHash=if(file.exists("claim-check.json"))digest::digest(file="claim-check.json",algo="sha256") else NULL,review=list(fit=taskHash("fit"),challenge3=taskHash("challenge3"))))
# Stable result identifiers are emitted in the PDF; source and task identities remain in the archive.
synth=Filter(function(t)identical(t$key,"synthesis")&&is.character(t$output),p$flow$tasks)
paragraphs=if(!is.null(p$flow$manuscript$text))strsplit(p$flow$manuscript$text,"\n",fixed=TRUE)[[1]] else if(length(synth))strsplit(synth[[1]]$output,"\n",fixed=TRUE)[[1]] else character()
links=lapply(seq_along(paragraphs),function(i){
 ids=vapply(deps,function(v)v$id,"")
 # Exact tokens avoid linking C1 when a sentence cites only C10.
 tokens=regmatches(paragraphs[i],gregexpr("[[:alnum:]_-]+",paragraphs[i]))[[1]]
 hits=ids[ids%in%tokens]
 list(line=i,textHash=digest::digest(paragraphs[i],algo="sha256",serialize=FALSE),claimIds=as.list(hits),status=if(length(hits))"Citation ID present; semantic support not guaranteed" else "No claim ID")
})
write_json(list(schema="epis-manuscript-dependencies/1",sentences=p$flow$manuscript$sentences,repairs=p$flow$manuscript$repairs,synthesisLinks=links,methodResultsHash=digest::digest(file="method-results.csv",algo="sha256"),inputHash=digest::digest(file="input.json",algo="sha256"),resultsHash=digest::digest(file="results.json",algo="sha256"),claims=deps,sections=list(results="method-results.csv",hypotheses="hypothesis-status.csv",evidence="claim-adjudication.json",discussionTask=taskHash("synthesis"))),"manuscript-dependencies.json",auto_unbox=TRUE)
