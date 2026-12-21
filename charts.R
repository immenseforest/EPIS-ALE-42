# One selector for report figures, the standalone CSV workspace and discovery.
chartPlan=function(data,xname="",yname="",design="unknown",synthetic=FALSE,kind="auto"){
 if(!nrow(data)||!ncol(data)||anyDuplicated(names(data))||any(!nzchar(names(data))))stop("Use a nonempty CSV with distinct headers.")
 names0=names(data); low=tolower(trimws(names0)); nums=names0[vapply(data,is.numeric,TRUE)]
 time=names0[low%in%c("date","datetime","timestamp","time","day","year","month","round","period")]
 ohlc=c("open","high","low","close")
 candles=all(ohlc%in%low)
 if(candles&&anyDuplicated(low[low%in%ohlc]))stop("Each of open, high, low and close needs one column. Check names and spaces.")
 idField=grepl("^(id|index|row|row_id|subject_id|participant_id|sample_id|record_id)$",low)
 groupField=grepl("(^|[ ._-])(group|class|treatment|arm|condition|batch|cohort|category)($|[ ._-])",low)
 # Avoid treating a numeric ID or trailing group code as the outcome.
 measures=names0[names0%in%nums & !idField & !groupField & !names0%in%time]
 if(!length(nums))stop("A numeric measurement column is required.")
 if(!nzchar(yname)){
  eligible=setdiff(measures,xname)
  if(!length(eligible))eligible=setdiff(nums,c(xname,names0[idField]))
  if(!length(eligible))stop("Choose a numeric outcome other than the ID column.")
  yname=if(candles&&tolower(xname)!="close")names0[match("close",low)] else tail(eligible,1)
 }
 if(!yname%in%nums)stop("Select a numeric outcome.")
 if(!nzchar(xname)){
  xs=setdiff(names0,c(yname,names0[idField]))
  groups=xs[vapply(xs,function(k)(!is.numeric(data[[k]])||groupField[match(k,names0)])&&length(unique(data[[k]]))%in%2:8,TRUE)]
  uniqueTime=Filter(function(k)!anyDuplicated(data[[k]]),intersect(time,xs))
  if(candles&&tolower(yname)=="close"&&kind=="auto"&&!length(uniqueTime))stop("For candles, include a unique date or time for each row. Or choose a different chart.")
  xname=if(kind=="histogram")"" else c(if(kind!="groups")uniqueTime,intersect(names0[groupField],groups),groups,intersect(nums,xs),"")[1]
 }
 if(nzchar(xname)&&(!xname%in%names0||xname==yname))stop("Choose distinct input and outcome fields.")
 y=data[[yname]];x=if(nzchar(xname))data[[xname]] else seq_along(y)
 if((is.character(x)&&any(!nzchar(trimws(x))))||anyNA(x)||any(!is.finite(y))||(is.numeric(x)&&any(!is.finite(x))))stop("Selected fields contain missing or non-finite values. No rows were dropped.")
 n=length(y);isTime=xname%in%time; levelsN=length(unique(x))
 group=!isTime&&levelsN%in%2:8&&(!is.numeric(x)||levelsN==2||groupField[match(xname,names0)]||grepl("group|class|dose|treatment|arm|condition|batch",xname,ignore.case=TRUE))
 if(kind=="auto")kind=if(candles&&tolower(yname)=="close"&&isTime)"candles" else if(!nzchar(xname)||levelsN==1)"histogram" else if(isTime&&!anyDuplicated(x))"series" else if(group)"groups" else if(is.numeric(x))"scatter" else if(levelsN<=8)"groups" else "histogram"
 if(!kind%in%c("series","candles","groups","scatter","histogram"))stop("Unknown chart.")
 if(kind=="scatter"&&(!nzchar(xname)||!is.numeric(x)||levelsN<2))stop("A scatterplot requires a varying numeric input.")
 if(kind=="groups"&&(!levelsN%in%1:8||!nzchar(xname)))stop("Choose a grouping variable with up to eight levels.")
 if(kind%in%c("series","candles")){
  if(!nzchar(xname)||anyDuplicated(x))stop("Choose a unique time or sequence field.")
  key=if(is.numeric(x))x else {
   rawTime=as.character(x)
   if(any(!grepl("^[0-9]{4}-[0-9]{2}-[0-9]{2}([ T][0-9]{2}:[0-9]{2}(:[0-9]{2})?Z?)?$",rawTime)))stop("Use dates like 2026-03-15 or 2026-03-15T14:30:00Z.")
   stamp=sub("Z$","",sub("T"," ",rawTime))
   stamp[nchar(stamp)==10]=paste(stamp[nchar(stamp)==10],"00:00:00")
   stamp[nchar(stamp)==16]=paste0(stamp[nchar(stamp)==16],":00")
   as.numeric(as.POSIXct(stamp,tz="UTC",format="%Y-%m-%d %H:%M:%S"))
  }
  if(any(!is.finite(key))||anyDuplicated(key))stop("Supply unique numeric times or ISO dates.")
  ord=order(key);x=x[ord];y=y[ord];data=data[ord,,drop=FALSE];key=key[ord]
 }
 if(kind=="candles"){
  if(!candles||tolower(yname)!="close")stop("Candlesticks require open, high, low and close with close as the outcome.")
  bars=data[match(ohlc,low)]
  if(!all(vapply(bars,is.numeric,TRUE))||any(!is.finite(as.matrix(bars))))stop("OHLC fields must be finite numbers.")
  op=bars[[1]];hi=bars[[2]];lo=bars[[3]]
  if(any(hi<pmax(op,y)|lo>pmin(op,y)))stop("High and low must contain both open and close.")
 }
 orange="#FFB35C";ice="#91BDFF";cyan="#A6E8F9";fg="#F1F5FC";muted="#C6D4EA";grid="#405371";red="#FF8B90"
 fmt=function(z)ifelse(is.finite(z),formatC(z,digits=4,format="g"),"n/a")
 fence=function(z){q=quantile(z,c(.25,.75),names=FALSE);which(z<q[1]-1.5*diff(q)|z>q[2]+1.5*diff(q))}
 mu=mean(y);sig=sd(y);out=fence(y);g=if(kind=="groups")split(y,if(is.numeric(x))factor(x,levels=sort(unique(x))) else as.factor(x)) else list(All=y)
 stats=do.call(rbind,lapply(names(g),function(k){
 z=g[[k]];data.frame(group=k,n=length(z),mean=mean(z),sd=sd(z),median=median(z),q1=unname(quantile(z,.25)),q3=unname(quantile(z,.75)),outliers=length(fence(z)))
 }))
 test="Descriptive only. The rows alone cannot tell us whether they come from separate people or events."
 technical=""
 if(kind=="groups"&&length(g)>1){
  if(any(stats$n<2)||any(!is.finite(stats$sd)|stats$sd==0))test="Descriptive only. Each group needs at least two values and some variation."
  else if(design%in%c("independent","equal")){
   equal=design=="equal"
   if(length(g)==2){
    z=tryCatch(t.test(g[[1]],g[[2]],var.equal=equal),error=function(e)NULL)
    if(is.null(z))test="Descriptive only. The values are too close together for a reliable comparison." else {
     set.seed(42)
     post=function(v)mean(v)+sd(v)/sqrt(length(v))*rt(40000,length(v)-1)
     delta=post(g[[1]])-post(g[[2]]);ci=quantile(delta,c(.025,.975))
     diffMean=stats$mean[1]-stats$mean[2]
     test=sprintf("%s averaged %.4g and %s averaged %.4g. The gap (first minus second) was %.4g. The 95%% confidence range runs from %.4g to %.4g. %s %s t test. Bayesian sensitivity check: Posterior chance that the first average is higher, %.1f%%.",names(g)[1],stats$mean[1],names(g)[2],stats$mean[2],diffMean,z$conf.int[1],z$conf.int[2],if(prod(sign(z$conf.int))<=0)"That range includes a tie." else "That range excludes a tie.",if(equal)"Student pooled" else "Welch",100*mean(delta>0))
     technical=sprintf("t(%.2f) = %.4g, two-sided p = %.4g. The Bayesian model uses separate normal samples with reference priors proportional to 1/variance. Its 95%% credible interval for the difference is [%.4g, %.4g] (40,000 posterior draws, seed 42).",z$parameter,z$statistic,z$p.value,ci[1],ci[2])
    }
   }else{
    z=oneway.test(y~factor(x),var.equal=equal)
    test=sprintf("%s one-way ANOVA compared %d groups. %s It cannot tell us which pairs differ.",if(equal)"Classical" else "Welch",length(g),if(z$p.value<.05)"The gaps are larger than we would usually expect if all groups had the same true average." else "We do not have clear evidence that the true averages differ.")
    technical=sprintf("F(%.2f, %.2f) = %.4g, p = %.4g. We used a 5%% cutoff.",z$parameter[1],z$parameter[2],z$statistic,z$p.value)
   }
   if(nzchar(technical))technical=paste(technical,"These tests assume independent observations and roughly normal errors.",if(equal)"The classical test assumes equal variance." else "The test allows different variances.")
  }
 }
 title=switch(kind,groups="How do the groups compare?",histogram="Where do the values cluster?",candles="From open to close",series="How did the values change?",scatter="How do the two measures move together?")
 reason=switch(kind,groups="Each box covers the middle half of the group. The white line marks its midpoint. Whiskers reach the lowest and highest values inside the outlier limits.",histogram="Taller bars mean more values fall in that range.",candles="Validated OHLC data. The box runs from open to close. The thin line marks the low and high. The average and spread use closing values.",series="Follow the blue line from left to right. The dashed lines show how widely values vary around their average.",scatter="Each dot represents a row. The orange line shows the average trend. Shading shows the 95% confidence range for the average, not a prediction for each point.")
 if(kind=="scatter"){
  model=lm(y~x);band=n>=3&&is.finite(summary(model)$sigma)&&summary(model)$sigma>1e-10
  if(!band)reason="Each dot represents a row. There is too little variation around the line to draw a reliable uncertainty band."
  if(band)technical=paste(technical,"The pointwise confidence band assumes independent, roughly normal errors and similar spread along a linear trend.")
 }
 details=paste(reason,if(kind!="scatter")"Red crosses flag unusually high or low values. They still count." else "The outlier count uses the vertical values alone.")
 technical=trimws(paste(technical,"Outlier limits are Q1 minus 1.5 times the interquartile range and Q3 plus 1.5 times that range. SD is the sample standard deviation."))
 draw=function(){
  par(mar=c(5.3,5.3,3.4,1.2),mgp=c(2.65,.66,0),fg=muted,col.axis=muted,col.lab=fg,col.main=fg,cex.axis=.76,cex.lab=.85,las=1,bty="n",xpd=FALSE)
  prettyLabel=function(z){
   z=trimws(gsub("_"," ",z,fixed=TRUE))
   if(nchar(z)>48)paste0(substr(z,1,45),"...") else z
  }
  axes=function(xx,yy,xl,yl,custom=FALSE){
   plot.new();plot.window(xx,yy);abline(h=axTicks(2),col=grid,lty=3)
   axis(2);if(!custom)axis(1)
   heading=paste0(if(synthetic)"SYNTHETIC   /   " else "",title,"   (n = ",n,")")
   title(main=heading,cex.main=min(1.12,.98*par("pin")[1]/strwidth(heading,"inches",font=2)),line=1.15)
   mtext(prettyLabel(xl),1,line=2.65,col=fg,cex=min(.9,.95*par("pin")[1]/max(.01,strwidth(prettyLabel(xl),"inches"))))
   mtext(prettyLabel(yl),2,line=3.75,col=fg,las=0,cex=min(.9,1.07*par("pin")[2]/max(.01,strwidth(prettyLabel(yl),"inches"))))
  }
  keyline=function(txt){mtext(txt,side=1,line=4.05,col=fg,cex=min(.74,par("pin")[1]/strwidth(txt,"inches")*.96))}
  sy=if(is.finite(sig))sig else 0
  if(kind=="groups"){
   k=length(g);rg=range(c(y,stats$mean+stats$sd,stats$mean-stats$sd),finite=TRUE)
   axes(c(.5,k+.5),rg,xname,yname,TRUE)
   nm=names(g);budget=max(5,floor(par("pin")[1]/k/strwidth("M","inches",cex=.7)));labels=ifelse(strwidth(nm,"inches",cex=.70)>.94*par("pin")[1]/k,paste0(substr(nm,1,budget-2),".."),nm)
   axis(1,seq_len(k),labels=FALSE);mtext(labels,side=1,at=seq_len(k),line=.5,cex=.70,col=fg);mtext(paste0("n=",stats$n),side=1,at=seq_len(k),line=1.4,cex=.67,col=muted)
   for(i in seq_len(k)){
    z=g[[i]];q=quantile(z,c(.25,.5,.75));f=fence(z);inside=if(length(f))z[-f] else z;v=i-.065
    segments(v,min(inside),v,max(inside),col=ice,lwd=1.5)
    segments(v-.09,range(inside),v+.09,range(inside),col=ice)
    rect(v-.18,q[1],v+.18,q[3],col="#203957",border=ice,lwd=1.6)
    segments(v-.18,q[2],v+.18,q[2],col=fg,lwd=2.4)
    if(length(f))points(rep(v,length(f)),z[f],pch=4,col=red,lwd=2,cex=.8)
    if(length(z)>1){segments(i+.23,mean(z)-sd(z),i+.23,mean(z)+sd(z),col=orange,lwd=2);segments(i+.18,mean(z)+c(-1,1)*sd(z),i+.28,mean(z)+c(-1,1)*sd(z),col=orange,lwd=1.5)}
    points(i+.23,mean(z),pch=18,col=orange,cex=1.15)
   }
   keyline("Box = middle half     /     White = median     /     Orange = mean +/- 1 SD     /     Red x = outlier")
  }else if(kind=="histogram"){
   h=hist(y,breaks=min(60,max(1,nclass.FD(y))),plot=FALSE)
   axes(range(c(h$breaks,mu+c(-sy,sy))),c(0,max(h$counts)*1.08),yname,"Observation count")
   rect(head(h$breaks,-1),0,tail(h$breaks,-1),h$counts,col="#416899",border=ice)
   abline(v=mu,col=orange,lwd=2);if(sy>0)abline(v=mu+c(-sy,sy),col=cyan,lty=2,lwd=2)
   if(length(out))points(y[out],rep(0,length(out)),col=red,pch=4,lwd=2)
   keyline("Orange: mean   |   Dashed: mean +/- 1 sample SD   |   Red x: 1.5 IQR outlier")
  }else if(kind=="scatter"){
   xx=seq(min(x),max(x),length.out=160)
   if(band)pred=predict(model,data.frame(x=xx),interval="confidence")
   axes(range(x),if(band)range(c(y,pred)) else range(y),xname,yname)
   if(band)polygon(c(xx,rev(xx)),c(pred[,2],rev(pred[,3])),col="#315276",border=NA)
   points(x,y,pch=16,col=adjustcolor(ice,alpha.f=if(n>300).48 else .85),cex=if(n>300).48 else .8)
   abline(model,col=orange,lwd=2)
   keyline(paste0("Dots = rows     /     Orange = trend",if(band)"     /     Shading = 95% range for average" else ""))
  }else{
   candle=kind=="candles";ix=if(candle)seq_len(n) else key
   axes(range(ix)+if(candle)c(-.6,.6) else 0,range(c(y,mu+c(-sy,sy),if(candle)c(hi,lo))),if(candle)paste(xname,"(ordered bars)") else xname,yname,TRUE)
   at=unique(round(seq(1,n,length.out=min(if(is.character(x))4 else 6,n))))
   tickLabels=as.character(x[at])
   if(is.character(x)&&any(nchar(tickLabels)>10))tickLabels=if(length(unique(substr(x,1,10)))==1)substr(tickLabels,12,19) else gsub("T"," ",substr(tickLabels,1,16))
   axis(1,ix[at],tickLabels,cex.axis=.68)
   abline(h=mu,col=fg,lty=3,lwd=1.5);if(sy>0)abline(h=mu+c(-sy,sy),col=cyan,lty=2)
   if(candle){
    cc=ifelse(y>=op,ice,orange)
    segments(ix,lo,ix,hi,col=cc);rect(ix-.32,pmin(y,op),ix+.32,pmax(y,op),border=cc,col=cc)
    segments(ix-.32,y,ix+.32,y,col=cc)
   }else lines(ix,y,type=if(n<100)"o" else "l",pch=16,cex=.65,lwd=1.5,col=ice)
   if(length(out))points(ix[out],y[out],col=red,pch=4,lwd=2,cex=1.2)
   keyline(paste0(if(candle)"Blue = up or flat   Orange = down   /   Wick = range" else "Blue: observations","   |   Dotted: mean   Dashed: +/- 1 SD   |   Red x: outlier"))
  }
 }
 list(draw=draw,meta=list(kind=kind,title=title,x=xname,y=yname,reason=details,summary=stats,test=test,technical=technical,n=n))
}
renderChart=function(plan,file="chart",bg="#101C36"){
 png(paste0(file,".png"),width=1650,height=990,res=165,bg=bg);plan$draw();dev.off()
 cairo_pdf(paste0(file,".pdf"),width=10,height=6,bg=bg);plan$draw();dev.off()
}
if(file.exists("chart-request.json")&&sys.nframe()==0){
 req=jsonlite::read_json("chart-request.json",simplifyVector=FALSE)
 tryCatch({
 data=read.csv("raw.csv",check.names=FALSE,row.names=NULL,fileEncoding="UTF-8-BOM")
 plan=chartPlan(data,req$x,req$y,req$design,req$synthetic,req$kind)
 renderChart(plan)
 jsonlite::write_json(list(info=plan$meta,fields=as.list(names(data))),"chart-result.json",auto_unbox=TRUE,digits=8,na="null")
 },error=function(e)jsonlite::write_json(list(error=conditionMessage(e)),"chart-result.json",auto_unbox=TRUE))
}
