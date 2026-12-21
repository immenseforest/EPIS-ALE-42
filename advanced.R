# Run inside the archived R analysis environment.
if(numericStudy){
 # Leave-one-out residuals via the hat matrix. Exclude singular deletion fits.
 candidates=list(Constant=lm(y~1),Linear=fit)
 if(length(unique(x))>=3&&length(x)>=8){
  candidate=tryCatch(lm(y~poly(x,2)),error=function(e)NULL)
  if(!is.null(candidate))candidates$Quadratic=candidate
 }
 score=function(m){
  h=hatvalues(m)
  if(any(!is.finite(h))||max(h)>=1-1e-8||anyNA(coef(m)))return(NA_real_)
  sqrt(mean((resid(m)/(1-h))^2))
 }
 scores=vapply(candidates,score,0.0)
 models=data.frame(Model=names(scores),LeaveOneOutRMSE=unname(scores))
 write.csv(models,"model-comparison.csv",row.names=FALSE)
 for(i in seq_along(scores))row(paste(names(scores)[i],"CV error"),if(is.finite(scores[i]))fmt(scores[i]) else "Unavailable","Typical prediction error when each row takes a turn as the hidden answer. Smaller is better.")
 if(sum(is.finite(scores))>1&&length(unique(y))>1){
  choice=names(which.min(replace(scores,!is.finite(scores),Inf)))
  row("Lowest CV error",choice,"Lowest error on hidden rows. This comparison assumes the rows are independent.")
  if(!tolower(p$x)%in%c("date","time","year","day","month","period","timestamp","round","datetime")){
   nickname=switch(choice,Constant="one average for every row",Linear="a straight line",Quadratic="a curved line")
   summaryText=paste(summaryText,"When we hid one row at a time,",nickname,"had the smallest prediction error.")
  }else row("Time order","Use caution","Hiding random dates lets future data affect predictions. This is not a forecast.")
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
   row(k,nrow(subsetCodes),paste("Passages with this label in",length(unique(subsetCodes$Source)),"documents. Check the original wording."))
  }
  if(method=="Historical-comparative"){
   events=subset(usable,nzchar(Case)&nzchar(Period)&nzchar(Event))
   comparisons=list()
   if(nrow(events)>1)for(ij in combn(nrow(events),2,simplify=FALSE)){
    u=events[ij[1],];v=events[ij[2],]
    if(u$Case==v$Case||u$Source==v$Source||u$Theme!=v$Theme)next
    comparisons[[length(comparisons)+1]]=data.frame(Theme=u$Theme,Left=u$ID,Right=v$ID,CaseA=u$Case,CaseB=v$Case,PeriodA=u$Period,PeriodB=v$Period,EventA=u$Event,EventB=v$Event)
    row(u$Theme,paste(u$Case,"/",v$Case),paste(u$Period,"vs",v$Period,". Compare the original passages."))
   }
   if(length(comparisons))write.csv(do.call(rbind,comparisons),"case-comparisons.csv",row.names=FALSE)
   row("Candidate case pairs",length(comparisons),"Different cases share a label. The quoted text must include the dates.")
  }
 }else row("Qualitative coding","Unavailable","No quotes matched the saved text")
}
if(method=="Systematic literature review"){
 screen=p$flow$extraction$screening
 logRows=lapply(documents,function(d){
  a=Filter(function(v)identical(v$document,d$id),screen)
  v=if(length(a)==1)a[[1]] else NULL
  valid=val(v$decision) %in% c("Include","Exclude","Unclear")&&nzchar(val(v$reason))&&nzchar(val(v$criterion))
  data.frame(Document=d$id,Hash=d$rawHash,Decision=if(valid)val(v$decision) else "Unclear",Criterion=val(v$criterion),Reason=if(valid)val(v$reason) else "No clear reason to include or exclude this document")
 })
 if(length(logRows)){
  screening=do.call(rbind,logRows)
  screening$Decision[duplicated(screening$Hash)]="Duplicate"
  write.csv(screening,"screening-log.csv",row.names=FALSE)
  for(k in c("Include","Exclude","Unclear","Duplicate"))row(paste("Screening",k),sum(screening$Decision==k),"Counts from the pages we could read. Check the full documents before deciding.")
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
   summaryText="We could not combine the study results. The uploaded rows did not pass the checks for a fair comparison."
   warningText="Check for repeated studies, missing values, different units or outcomes, and uncertainty estimates of zero."
   row("Meta-analysis","Withheld","Use at least two independent studies of the same outcome on the same scale. Each needs a number and a positive standard error.")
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
   metric=switch(z$measure[1],MD="difference in means",SMD="difference in standard deviation units",logOR="log odds ratio",logRR="log risk ratio")
   summaryText=sprintf("We combined %d studies of %s. If they share one underlying effect, the estimated %s is %.4g. The 95%% confidence range is %.4g to %.4g.",k,z$outcome[1],metric,mu,pool$Lower[1],pool$Upper[1])
   warningText="This calculation trusts the independence and eligibility labels in the file. If the studies differ in important ways, a single average can hide those differences."
   drawMethod=function(){
    ix=seq_len(min(k,14));yy=rev(seq_along(ix))+2
    lo=yi[ix]-qnorm(.975)*err[ix];hi=yi[ix]+qnorm(.975)*err[ix]
    ticks=c(yy,2,1)
    xRange=range(c(lo,hi,pool$Lower,pool$Upper,0))
    labels=ifelse(nchar(z$study[ix])>16,paste0(substr(z$study[ix],1,14),".."),z$study[ix])
    if(anyDuplicated(labels))labels=paste(ix,substr(labels,1,12))
    par(mar=c(5.2,9.3,3,1.2),mgp=c(2.45,.58,0),bty="n",fg=paperMuted,col.axis=paperMuted,col.lab=paperInk,col.main=paperInk)
    plot.new();plot.window(xlim=xRange,ylim=c(.42,max(ticks)+.5))
    abline(v=axTicks(1),col="#293E62",lty=3);abline(v=0,col=paperMuted,lty=2)
    abline(h=2.52,col="#405371")
    axis(1,cex.axis=.78)
    axis(2,at=ticks,labels=c(labels,"Shared effect","Varying effects"),tick=FALSE,las=1,cex.axis=min(.77,par("pin")[2]/length(ticks)/strheight("M","inches")*.76),gap.axis=0)
    segments(lo,yy,hi,yy,col="#91BDFF",lwd=1.7);points(yi[ix],yy,pch=16,col="#91BDFF",cex=.86)
    segments(pool$Lower,2:1,pool$Upper,2:1,col="#FFB35C",lwd=2.5)
    points(pool$Estimate,2:1,pch=18,cex=1.25,col="#FFB35C")
    title(main=paste0("How much do the studies agree?  (",length(ix)," of ",k," shown)"),xlab=metric,cex.main=.92,cex.lab=.82)
    legendText="Blue: individual studies    /    Orange: all studies combined    /    Bars: 95% confidence ranges"
    mtext(legendText,1,line=3.75,col=paperInk,cex=min(.73,(par("pin")[1]+.7)/strwidth(legendText,"inches")))
   }
   png("method-figure.png",width=1320,height=800,res=155,bg=paper);drawMethod();dev.off()
   cairo_pdf("method-figure.pdf",width=7,height=4.5,bg=paper);drawMethod();dev.off()
  }
 }else row("Meta-analysis","Unavailable","To combine studies, add each study result and its standard error.")
}
writeLines(c(summaryText,warningText),"results.txt")
