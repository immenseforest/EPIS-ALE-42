# Run inside the archived R analysis environment.
if(numericStudy){
 # Leave-one-out residuals via the hat matrix. Exclude singular deletion fits.
 candidates=list(Constant=lm(y~1),Linear=fit)
 if(length(unique(x))>=3&&length(x)>=8)candidates$Quadratic=lm(y~poly(x,2))
 score=function(m){
  h=hatvalues(m)
  if(any(!is.finite(h))||max(h)>=1-1e-8||anyNA(coef(m)))return(NA_real_)
  sqrt(mean((resid(m)/(1-h))^2))
 }
 scores=vapply(candidates,score,0.0)
 models=data.frame(Model=names(scores),LeaveOneOutRMSE=unname(scores))
 write.csv(models,"model-comparison.csv",row.names=FALSE)
 for(i in seq_along(scores))row(paste(names(scores)[i],"CV error"),if(is.finite(scores[i]))fmt(scores[i]) else "Unavailable","Leave-one-out RMSE, assuming independent rows")
 if(sum(is.finite(scores))>1){
  choice=names(which.min(scores))
  row("Lowest CV error",choice,"Exploratory prediction only. Primary regression unchanged. Time or cluster dependence can invalidate this comparison.")
  summaryText=paste(summaryText,"Lowest leave-one-out prediction error:",choice,"(exploratory, assumes independent rows).")
 }
}
if(method %in% c("Qualitative","Mixed methods","Historical-comparative")){
 # Codes and case descriptions are proposals tied to exact excerpts.
 coded=lapply(claims,function(v){
  a=v$annotation
  data.frame(ID=v$id,Source=v$document,Theme=val(a$theme),Case=val(a$case),Period=val(a$period),Event=val(a$event),Rationale=val(a$rationale),Quote=v$quote)
 })
 if(length(coded)){
  codes=do.call(rbind,coded)
  write.csv(codes,"coded-excerpts.csv",row.names=FALSE)
  usable=subset(codes,nzchar(Theme)&nzchar(Rationale))
  if(nrow(usable))for(k in unique(usable$Theme)){
   subsetCodes=usable[usable$Theme==k,,drop=FALSE]
   row(k,nrow(subsetCodes),paste("Curator-coded excerpts in",length(unique(subsetCodes$Source)),"documents. Provisional."))
  }
  if(method=="Historical-comparative"){
   events=subset(usable,nzchar(Case)&nzchar(Period)&nzchar(Event))
   comparisons=list()
   if(nrow(events)>1)for(ij in combn(nrow(events),2,simplify=FALSE)){
    u=events[ij[1],];v=events[ij[2],]
    if(u$Case==v$Case||u$Source==v$Source||u$Theme!=v$Theme)next
    comparisons[[length(comparisons)+1]]=data.frame(Theme=u$Theme,Left=u$ID,Right=v$ID,CaseA=u$Case,CaseB=v$Case,PeriodA=u$Period,PeriodB=v$Period,EventA=u$Event,EventB=v$Event)
    row(u$Theme,paste(u$Case,"/",v$Case),paste(u$Period,"vs",v$Period,". Provisional source comparison."))
   }
   if(length(comparisons))write.csv(do.call(rbind,comparisons),"case-comparisons.csv",row.names=FALSE)
   row("Candidate case pairs",length(comparisons),"Distinct documents and cases with a shared code. Dates must appear in the quoted text.")
  }
 }else row("Qualitative coding","Unavailable","No textually matched excerpts")
}
if(method=="Systematic literature review"){
 screen=p$flow$extraction$screening
 logRows=lapply(documents,function(d){
  a=Filter(function(v)identical(v$document,d$id),screen)
  v=if(length(a)==1)a[[1]] else NULL
  valid=val(v$decision) %in% c("Include","Exclude","Unclear")&&nzchar(val(v$reason))&&nzchar(val(v$criterion))
  data.frame(Document=d$id,Hash=d$rawHash,Decision=if(valid)val(v$decision) else "Unclear",Criterion=val(v$criterion),Reason=if(valid)val(v$reason) else "Missing or ambiguous eligibility assessment")
 })
 if(length(logRows)){
  screening=do.call(rbind,logRows)
  screening$Decision[duplicated(screening$Hash)]="Duplicate"
  write.csv(screening,"screening-log.csv",row.names=FALSE)
  for(k in c("Include","Exclude","Unclear","Duplicate"))row(paste("Screening",k),sum(screening$Decision==k),"Protocol-based screening of sampled documents, pending full-text confirmation")
 }
 if(file.exists("effects.csv")){
  effects=read.csv("effects.csv",colClasses="character",check.names=FALSE,na.strings=c("","NA"))
  required=c("study","effect","se","measure","outcome","eligible","reason","independent")
  if(anyDuplicated(names(effects))||!all(required %in% names(effects))||!nrow(effects))stop("Effect CSV needs study,effect,se,measure,outcome,eligible,reason,independent.")
  effects[]=lapply(effects,trimws)
  if(anyNA(effects[c("study","eligible","reason")])||any(!nzchar(effects$reason))||any(!effects$eligible %in% c("yes","no","unclear")))stop("Record eligibility (yes/no/unclear) and a reason for every study.")
  z=effects[effects$eligible=="yes",,drop=FALSE]
  yi=as.numeric(z$effect);err=as.numeric(z$se);k=nrow(z)
  if(k<2||anyNA(z[required])||anyDuplicated(tolower(z$study))||any(!nzchar(z$study))||any(z$independent!="yes")||any(!is.finite(c(yi,err)))||any(err<=0)||length(unique(z$measure))!=1||length(unique(z$outcome))!=1||any(!nzchar(z$outcome))||!z$measure[1] %in% c("MD","SMD","logOR","logRR")) {
   row("Meta-analysis","Withheld","Require 2+ distinct independent studies, same outcome and effect scale, finite effects and positive standard errors.")
  }else{
   w=1/err^2
   mu=weighted.mean(yi,w);se=sqrt(1/sum(w))
   Q=sum(w*(yi-mu)^2);df=k-1
   tau2=max(0,(Q-df)/(sum(w)-sum(w^2)/sum(w)))
   wr=1/(err^2+tau2);random=weighted.mean(yi,wr);sr=sqrt(1/sum(wr))
   if(any(!is.finite(c(mu,se,Q,tau2,random,sr))))stop("Effect magnitudes prevent stable pooling.")
   pool=data.frame(Model=c("Common effect","Random effects (DL)"),Estimate=c(mu,random),SE=c(se,sr))
   pool$Lower=pool$Estimate-qnorm(.975)*pool$SE;pool$Upper=pool$Estimate+qnorm(.975)*pool$SE
   write.csv(pool,"pooled-effects.csv",row.names=FALSE)
   for(i in 1:2)row(pool$Model[i],fmt(pool$Estimate[i]),paste(z$measure[1],"95% normal interval",fmt(pool$Lower[i]),"to",fmt(pool$Upper[i])))
   row("Heterogeneity I-squared",paste0(round(if(Q>0)100*max(0,(Q-df)/Q) else 0,1),"%"),paste("Q",fmt(Q),"df",df,"tau squared",fmt(tau2)))
   summaryText=sprintf("Across %d eligible supplied studies of %s, common-effect %s was %.4g (95%% interval %.4g to %.4g).",k,z$outcome[1],z$measure[1],mu,pool$Lower[1],pool$Upper[1])
   warningText="Eligibility and independence are supplied by the analyst. Check compatibility, bias and heterogeneity. Random-effects uncertainty may be understated with few studies."
   drawMethod=function(){
    ix=seq_len(min(k,18));yy=rev(seq_along(ix));lo=yi[ix]-qnorm(.975)*err[ix];hi=yi[ix]+qnorm(.975)*err[ix]
    par(mar=c(4,8,2,1),fg=paperMuted,col.axis=paperMuted,col.lab=paperInk,col.main=paperInk)
    plot(yi[ix],yy,xlim=range(c(lo,hi,mu)),yaxt="n",ylab="",xlab=z$measure[1],pch=16,col="#91BDFF",main=paste("Study estimates and 95% intervals (",length(ix),"of",k,")"))
    segments(lo,yy,hi,yy,col="#91BDFF");axis(2,at=yy,labels=substr(z$study[ix],1,14),las=1,cex.axis=.7);abline(v=mu,col="#FFB35C",lty=2)
   }
   png("method-figure.png",width=1320,height=800,res=155,bg=paper);drawMethod();dev.off()
   cairo_pdf("method-figure.pdf",width=7,height=4.5,bg=paper);drawMethod();dev.off()
  }
 }else row("Meta-analysis","Unavailable","No supplied study-level effects and standard errors")
}
writeLines(c(summaryText,warningText),"results.txt")
