options(warn=1)
if(.Platform$OS.type=='windows'&&!isTRUE(l10n_info()[['UTF-8']]))invisible(Sys.setlocale('LC_CTYPE','English_United States.utf8'))
library(jsonlite)
p=read_json("input.json",simplifyVector=FALSE)
paper="#080F23"; paperInk="#F1F5FC"; paperMuted="#A5B7D1"; paperRule="#293E62"; paperAccent="#91BDFF"; paperWarn="#FFB35C"
numericStudy=is.null(p$method)||p$method %in% c("Quantitative","Mixed methods")
demo=numericStudy && isTRUE(p$demo)
synthetic=numericStudy && identical(p$dataOrigin,"Synthetic simulation")
if(numericStudy){
if(synthetic && !file.exists("raw.csv")){
 set.seed(42)
 simulated=data.frame(x=runif(120),y=rbinom(120,20,.5)/20)
 names(simulated)=c(p$x,p$y)
 write.csv(simulated,"raw.csv",row.names=FALSE)
}
if(demo && !file.exists("raw.csv")){
 set.seed(42)
 time=1:120
 instrument=as.numeric(time>60)
 signal=10+.013*time+instrument*1.8+rnorm(120,0,.45)
 write.csv(data.frame(time,signal,instrument,exposure=instrument),"raw.csv",row.names=FALSE)
}
d=read.csv("raw.csv",check.names=FALSE,row.names=NULL)
if(anyDuplicated(names(d))||any(!nzchar(names(d))))stop("Column names must be unique and nonempty.")
x=d[[p$x]];y=d[[p$y]]
if(!is.numeric(x)||!is.numeric(y)||p$x==p$y||length(x)<5||any(!is.finite(c(x,y)))||length(unique(x))<2)stop("Select two different numeric columns, at least five complete rows and a varying predictor. No rows were dropped.")
fit=lm(y~x)
a=suppressWarnings(summary(fit))
descriptiveOnly=!is.finite(a$r.squared)||!is.finite(a$sigma)||a$sigma<=1e-12*max(1,sd(y))
ci=if(descriptiveOnly)matrix(NA_real_,2,2) else confint(fit)
tab=data.frame(Term=c("Intercept","Slope"),Estimate=coef(fit),Lower95=ci[,1],Upper95=ci[,2],SE=if(descriptiveOnly)rep(NA_real_,2) else coef(a)[,2],row.names=NULL)
write.csv(tab,"estimates.csv",row.names=FALSE)
write.csv(data.frame(field=names(d),type=sapply(d,typeof),missing=sapply(d,function(z)sum(is.na(z)))),"dictionary.csv",row.names=FALSE)
write.csv(data.frame(fitted=fitted(fit),residual=resid(fit),cook=if(descriptiveOnly)rep(NA_real_,length(x)) else cooks.distance(fit)),"diagnostics.csv",row.names=FALSE)
saveRDS(fit,"model.rds")
capture.output(sessionInfo(),file="session.txt")
summaryText=sprintf("Across %d rows, the fitted line changes by %.4g units of Y for each extra unit of X. The 95%% confidence range for that change is %.4g to %.4g.",length(x),coef(fit)[2],ci[2,1],ci[2,2])
warningText=if(demo)"Practice data. The instrument and exposure changed together, so we cannot tell which change made the difference." else "A pattern in this file does not tell us what caused it. Check whether the rows are independent and follow a roughly straight pattern."
if(descriptiveOnly){
 summaryText=if(length(unique(y))==1)sprintf("All %d rows have the same outcome. There is no variation to explain.",length(x)) else sprintf("The %d rows fit a straight line almost exactly. The slope is %.5g.",length(x),coef(fit)[2])
 warningText="The differences from the line are too small to estimate uncertainty reliably. Check the source and rounding before drawing conclusions."
}
if(synthetic){
 summaryText=sprintf("SYNTHETIC DATA. The computer generated %d practice rows to check the calculations. This run cannot answer the real question.",length(y))
 warningText="These numbers were drawn independently, like a random number and a separate set of 20 coin flips. Any pattern here comes from chance."
}
source("charts.R",local=TRUE)
if(synthetic){
 # Keep the exact input and coefficients for replay. Practice axes describe what the generator actually did.
 chart=chartPlan(data.frame("Random input"=x,"Share of heads in 20 coin flips"=y,check.names=FALSE),"Random input","Share of heads in 20 coin flips",synthetic=TRUE)
}else chart=chartPlan(d,p$x,p$y,synthetic=demo)
draw=chart$draw
renderChart(chart,"figure",paper)
write_json(list(summary=summaryText,warning=warningText,chart=chart$meta,table=tab,hash=digest::digest(file="raw.csv",algo="sha256"),seed=if(demo||synthetic)42 else NULL,synthetic=(demo||synthetic)),"results.json",auto_unbox=TRUE,digits=12)
}else{
 records=Filter(function(v)!identical(v$relation,"Withdrawn"),p$evidence)
 checked=sum(vapply(records,function(v)isTRUE(v$verified),logical(1)))
 matched=sum(vapply(records,function(v)isTRUE(v$machineMatched),logical(1)))
 summaryText=sprintf("We found the quoted words for %d of %d claims. The director checked %d claims.",matched,length(records),checked)
 warningText=if(!checked)"A quote can match the source and still be taken out of context. No claim has been checked by the director yet." else "A count of quotes cannot tell us how often something happened."
 capture.output(sessionInfo(),file="session.txt")
 write_json(list(summary=summaryText,warning=warningText,register=TRUE,hash=digest::digest(file="input.json",algo="sha256")),"results.json",auto_unbox=TRUE)
}
writeLines(c("Unpack the archive and run Rscript --vanilla lab.R in this directory.","Requires R with jsonlite, digest and zip. See session.txt for versions.","The raw CSV and project notes can contain sensitive information. Review before sharing.","The optional manuscript.qmd needs Quarto, knitr and LaTeX."),"README.txt")
writeLines(c(summaryText,warningText),"results.txt")
# Structured manuscript. All counts and graphical objects are generated by R.
val=function(x,default="") if(is.null(x)||!length(x)) default else as.character(x[[1]])
task=function(key) {
 hits=Filter(function(t)identical(t$key,key),p$flow$tasks)
 if(length(hits)) hits[[1]] else NULL
}
leads=p$flow$literature$items
if(is.null(leads))leads=p$matches
if(is.null(leads))leads=list()
records=Filter(function(v)!identical(v$relation,"Withdrawn"),p$evidence)
verified=sum(vapply(records,function(v)isTRUE(v$verified),logical(1)))
matched=sum(vapply(records,function(v)isTRUE(v$machineMatched),logical(1)))
 documents=p$flow$acquisition$documents
 if(is.null(documents))documents=list()
 coverage=data.frame(Stage=c("Bibliographic leads","Source documents","Claim records","Quote-matched claims","Director checked"),Count=c(length(leads),length(documents),length(records),matched,verified))
write.csv(coverage,"evidence-coverage.csv",row.names=FALSE)
bibliography=data.frame(Title=vapply(leads,function(x)val(x$title),""),Year=vapply(leads,function(x)val(x$year,"Unknown"),""),DOI=vapply(leads,function(x)val(x$doi),""),Status=rep("Metadata only",length(leads)))
write.csv(bibliography,"literature-leads.csv",row.names=FALSE)
hyp=trimws(strsplit(val(p$hypotheses),"\n",fixed=TRUE)[[1]])
hyp=hyp[nzchar(hyp)]
hypIds=vapply(hyp,function(h){m=regmatches(h,regexpr("^[Hh][0-9]+(?=[^[:alnum:]]|$)",h,perl=TRUE));if(length(m))toupper(m) else "Unmapped"},character(1))
countLinks=function(checkedOnly=FALSE)vapply(hypIds,function(h){
 if(h=="Unmapped")return(0L)
 sum(vapply(records,function(v)identical(toupper(val(v$hypothesis)),h)&&isTRUE(v$machineMatched)&&(!checkedOnly||isTRUE(v$verified)),logical(1)))
},integer(1))
links=countLinks()
checkedLinks=countLinks(TRUE)
hypStatus=ifelse(hypIds=="Unmapped","Needs an ID like H1",ifelse(checkedLinks>0,"Has checked passages",ifelse(links>0,"Read matched passages","No matching passage yet")))
hypTable=data.frame(Hypothesis=hyp,LinkedQuotes=links,CheckedQuotes=checkedLinks,Status=as.character(hypStatus),row.names=NULL)
write.csv(hypTable,"hypothesis-status.csv",row.names=FALSE)
source("method-analysis.R",local=TRUE)
ink=paperInk; muted=paperMuted; blue=paperAccent; orange=paperWarn; pale="#101C36"; cyan="#A6E8F9"; rule=paperRule
# Evidence counts are operational diagnostics, never a proxy for historical prevalence.
coveragePlot=function(){
 par(mar=c(3.7,9,1.3,2.0),family="sans",las=1,bty="n",xaxs="i",fg=muted,col.axis=muted,col.lab=ink)
 mx=max(1,coverage$Count)
 y=barplot(rev(coverage$Count),names.arg=rev(coverage$Stage),horiz=TRUE,xlim=c(0,mx*1.25),col=rev(c("#6FA8DC","#85B7D8","#9CA3AF","#83C9AE","#FFB35C")),border=NA,cex.names=.86,axes=FALSE)
 axis(1,at=pretty(c(0,mx)),col=rule,col.axis=muted,cex.axis=.82)
 text(rev(coverage$Count)+mx*.035,y,rev(coverage$Count),adj=0,col=ink,font=2,cex=.87)
 mtext("Evidence register by stage",side=3,line=.15,font=2,col=paperInk,cex=.92)
 mtext("Number of records (not comparable historical cases)",side=1,line=2.4,cex=.74,col=muted)
}
if(!numericStudy){
 png("figure.png",width=1320,height=680,res=155,bg=paper);coveragePlot();dev.off()
 cairo_pdf("figure.pdf",width=7,height=3.6,onefile=TRUE,bg=paper);coveragePlot();dev.off()
}
for(shortVersion in c(TRUE,FALSE)){
cairo_pdf(if(shortVersion)"quick-read.pdf" else "manuscript.pdf",width=8.27,height=11.69,family="Segoe UI",onefile=TRUE,bg=paper)
page=0
inAppendix=FALSE
newPage=function(){
 page<<-page+1
 par(fig=c(0,1,0,1),mar=rep(0,4),new=FALSE);plot.new();plot.window(c(0,1),c(0,1),xaxs="i",yaxs="i");rect(0,0,1,1,col=paper,border=NA)
 rect(.09,.952,.105,.963,col=orange,border=NA)
 text(.119,.957,if(inAppendix)"APPENDIX A   /   ORIGINAL PLAN" else "EPIS-ALE-42    /    FIELD NOTES",adj=0,cex=.78,font=2,col=ink)
 text(.91,.957,if(synthetic||demo)"SYNTHETIC DATA   /   PRACTICE ONLY" else "STUDY NOTES",adj=1,cex=.76,font=2,col=if(synthetic||demo)orange else cyan)
 segments(.09,.935,.91,.935,col=rule,lwd=1.3)
 segments(.09,.058,.91,.058,col=rule);text(.09,.037,"Made with AI   /   No outside review yet",adj=0,cex=.75,col=muted)
 text(.91,.037,sprintf("%02d",page),adj=1,cex=.88,col=blue,font=2)
 cursor<<-.905
}
fontFor=function(t){
 chars=utf8ToInt(enc2utf8(t))
 if(any(chars>=0xac00 & chars<=0xd7af))"Malgun Gothic" else if(any(chars>=0x3040 & chars<=0x30ff))"Yu Gothic" else if(any(chars>=0x3400 & chars<=0x9fff))"Microsoft YaHei" else "Segoe UI"
}
clean=function(t){
 for(pass in 1:2)t=gsub("&amp;","&",t,fixed=TRUE)
 t=gsub("&lt;","<",gsub("&gt;",">",t,fixed=TRUE),fixed=TRUE)
 t=gsub("</?(?:p|em|i|b|sup|sub|span|strong|br|jats:[[:alpha:]-]+)(?: +[^>]*)?/?>","",t,perl=TRUE,ignore.case=TRUE)
 t=gsub("**","",t,fixed=TRUE)
 t=gsub("\\[([^]]+)\\]\\((https?://[^)]+)\\)","\\1 (\\2)",t)
 t
}
wrap=function(t,width=.82,sz=1,face=1){
 if(!nzchar(t))return("")
 fam=fontFor(t);out=character()
 while(nchar(t)>0){
 n=1L; upper=nchar(t)
 while(n<upper){
  mid=ceiling((n+upper)/2)
  if(strwidth(substr(t,1,mid),cex=sz,font=face,family=fam)<=width)n=mid else upper=mid-1L
 }
 if(n<nchar(t)&&grepl(" ",substr(t,1,n)))n=max(1,max(gregexpr(" ",substr(t,1,n))[[1]]))
 out=c(out,trimws(substr(t,1,n)));t=trimws(substring(t,n+1))
 }
 out
}
ensure=function(h){if(cursor-h<.08)newPage()}
line=function(s,sz=1,face=1,color=ink,space=.011){
 if(is.null(s)||!length(s))return(invisible(NULL))
 for(t in strsplit(paste(as.character(s),collapse="\n"),"\n",fixed=TRUE)[[1]]){
 if(!nzchar(trimws(t))){cursor<<-cursor-.007;next}
 if(grepl("^\\s*\\|[ :|\\-]+\\|\\s*$",t))next
 heading=grepl("^#{1,6} ",t)
 t=clean(sub("^#{1,6} ","",t));weight=if(heading)2 else face
 if(heading)ensure(.06)
 for(row in wrap(t,sz=sz,face=weight)){
 ensure(.022*sz);text(.09,cursor,row,adj=0,cex=sz,font=weight,col=color,family=fontFor(row));cursor<<-cursor-.022*sz
 }
 }
 cursor<<-cursor-space
}
section=function(n,title){ensure(.095);cursor<<-cursor-.014;line(if(nzchar(n))paste(n,title,sep="  |  ") else title,1.35,2,blue,.013)}
caption=function(s){line(s,.86,2,muted,.012)}
# Keep the imported study distinct from later edits and generated material.
original=list()
if(file.exists("original-study.txt")){
 rawProposal=paste(readLines("original-study.txt",warn=FALSE,encoding="UTF-8"),collapse="\n")
 packet=tryCatch(fromJSON(rawProposal,simplifyVector=FALSE),error=function(e)NULL)
 if(is.list(packet)&&identical(packet$schema,"epis-study/2"))original=packet$study
}
hasProposal=length(original)>0
proposalLabels=c(title="Study title",objective="Objective and research questions",hypotheses="Hypotheses",protocol="Proposed protocol",claims="Claims and alternative explanations",sources="Source record and reading list",queries="Literature searches",dataQuery="Dataset search",x="Predictor",y="Response",lab="Analysis plan",launch="Readiness and safeguards",method="Research method",dataSource="Data source",template="Manuscript format",citationStyle="Citation style")
proposalFields=names(proposalLabels)[vapply(names(proposalLabels),function(k)nzchar(trimws(val(original[[k]]))),logical(1))]
proposalText=function(s){
 for(t in strsplit(s,"\n",fixed=TRUE)[[1]]){
  t=trimws(t)
  if(!nzchar(t))next
  head=grepl("^(E[0-9]+ +[|]|Experiment [0-9]+ +[|]|Historical work$|Secondary questions$|Definitions and units$|Common safeguards and analysis$|Chronological provenance$)",t)
  url=grepl("^https?://",t)
  size=if(url).82 else if(head)1.03 else .96
  weight=if(head)2 else 1
  rows=wrap(t,sz=size,face=weight)
  ensure(if(head).102 else min(.145,length(rows)*.0206*size+.008))
  for(i in seq_along(rows)){
   if(i==length(rows)-1)ensure(.045*size)
   ensure(.0206*size)
   text(.09,cursor,rows[i],adj=0,cex=size,font=weight,col=if(head)orange else if(url)"#A6D2FF" else ink,family=fontFor(rows[i]))
   cursor<<-cursor-.0206*size
  }
  cursor<<-cursor-.007
 }
}
# Reader edition. Every number on these pages comes from the saved input or R.
simulated=synthetic||demo
pooled=file.exists("pooled-effects.csv")&&method=="Systematic literature review"&&exists("drawMethod")
theory=method=="Theoretical"
hasCurve=theory&&exists("drawMethod")
brief=if(is.list(p$readerBrief))p$readerBrief else list()
shortText=function(s,limit=200){
 s=trimws(gsub("[[:space:]]+"," ",val(s)))
 if(nchar(s)<=limit)return(s)
 paste0(trimws(sub(" [^ ]*$","",substr(s,1,limit-2))),"\u2026")
}
readBrief=function(k,default,n=240){
 v=val(brief[[k]])
 if(!nzchar(trimws(v))||grepl("(^[[:space:]]*[\\[{]|system prompt|assistant:|task history|^#{1,6} )",v,ignore.case=TRUE))return(default)
 shortText(v,n)
}
num=function(z){if(!is.finite(z))return("—");format(signif(z,3),trim=TRUE,scientific=abs(z)>1e5||(abs(z)>0&&abs(z)<.001))}
human=function(s)gsub("_"," ",sub("^simulated_","",s),fixed=TRUE)
screenName=ifelse(nzchar(val(p$title)),val(p$title),"What did we learn?")
qTitle=strsplit(screenName,"?",fixed=TRUE)[[1]][1]
if(grepl("?",screenName,fixed=TRUE))qTitle=paste0(qTitle,"?")
question=readBrief("question",shortText(qTitle,160),180)
warningExample=identical(brief$illustration,"warning-game")
shapeExample=identical(brief$illustration,"mirror-game")
reportMode=if(simulated)"SIMULATED DATA" else if(theory)"MODEL CHECK" else if(pooled)"STUDY COMPARISON" else if(numericStudy)"DATA EXPLORER" else "SOURCE CHECK"
if(numericStudy){
 reportX=human(p$x);reportY=human(p$y)
 flat=length(unique(y))==1
 change=unname(coef(fit)[2])
 span=diff(range(x))*change
 trend=if(flat)"The second value stayed the same in every row." else if(descriptiveOnly)"These values line up so closely that the usual uncertainty estimate is unreliable." else if(ci[2,1]<=0&&ci[2,2]>=0)"A flat line also fits within the range of uncertainty." else if(change>0)"In these rows, higher values on the horizontal axis tend to go with higher values on the vertical axis." else "In these rows, higher values on the horizontal axis tend to go with lower values on the vertical axis."
}
takeaway=if(synthetic)"We still need real observations." else if(demo)"This is a practice run." else if(numericStudy)trend else if(hasCurve)"We checked what the rule predicts." else if(theory)"We need a rule we can calculate." else if(pooled)paste(nrow(z),"studies could be compared.") else if(!verified)"The question is still open." else "The sources give us a starting point."
explanation=if(synthetic)"The computer made up the numbers to test the chart. Nobody collected them from people. They cannot tell us how anyone would behave." else if(demo)"The example changes two things at the same time. That makes it impossible to tell which one caused the change." else if(numericStudy)"We compared two measurements from the same rows. A pattern in one file can have several causes." else if(hasCurve)"We put numbers into the proposed rule and plotted the answers. A sample of points can miss changes between them." else if(theory)"No usable formula and range were supplied. This report cannot test the idea with numbers yet." else if(pooled)"These studies measured the same outcome on the same scale. More precise estimates carry more weight in the combined result." else if(!matched&&!verified)"A title can point us toward a useful source. We need the actual passage before we can say what it shows." else "We looked for the quoted words in the saved sources. We also need the surrounding text to tell what the writer meant."
missing=if(synthetic)"We need observations that measure the actual question, including cases that could challenge the idea." else if(numericStudy)"Check how the rows were collected. Repeated measurements of one person can make a pattern look more certain than it is." else if(theory)"A rule can work at the points we checked and still fail somewhere else." else if(pooled)"The combined result depends on which studies made the cut. Studies that never got published could change it." else "We need to know who wrote each source, when they wrote it and what the surrounding text says."
nextStep=if(synthetic)"Collect a real example from each situation and compare them under the same conditions." else if(numericStudy)"Check whether the pattern holds in a second set of measurements." else if(theory)"Try a simple case with a known answer, then test the ends of the range." else if(pooled)"Check whether leaving out one large study changes the result." else "Find a passage that challenges the idea. Read it alongside the strongest passage in its favor."
explanation=readBrief("explanation",explanation,260)
missing=readBrief("missing",missing,210)
nextStep=readBrief("next",nextStep,210)
example=readBrief("example","",260)
tag=function(t)line(t,.84,2,orange,.009)
card=function(label,body,accent=blue){
 rows=wrap(body,.756,1.04,1);h=.065+.0235*length(rows)
 ensure(h+.018);top=cursor+.013
 rect(.09,top-h,.91,top,col=pale,border=rule)
 rect(.09,top-h,.097,top,col=accent,border=NA)
 text(.12,top-.024,label,adj=0,font=2,cex=.86,col=accent)
 for(i in seq_along(rows))text(.12,top-.052-(i-1)*.0235,rows[i],adj=0,font=1,cex=1.04,col=ink,family=fontFor(rows[i]))
 cursor<<-top-h-.038
}
metrics=function(values,labels){
 ensure(.125)
 for(i in 1:3){
  x0=.09+.28*(i-1);top=cursor+.01
  rect(x0,top-.096,x0+.26,top,col=pale,border=rule)
  size=min(1.84,.215/max(.001,strwidth(values[i],cex=1,font=2)))
  text(x0+.018,top-.034,values[i],adj=0,col=if(i==1)orange else cyan,font=2,cex=size)
  text(x0+.018,top-.073,labels[i],adj=0,col=ink,cex=min(.84,.225/max(.001,strwidth(labels[i]))))
 }
 cursor<<-cursor-.121
}
# The two examples below explain the proposed tasks. They contain no invented measurements.
examplePanel=function(){
 ensure(.178);top=cursor+.012;yc=top-.064
 rect(.09,top-.153,.91,top,border=rule,col=pale)
 if(warningExample){
  for(j in 1:2){
   left=.116+(j-1)*.406
   text(left,yc+.038,if(j==1)"PATTERN FIRST" else "COLOR FIRST",adj=0,cex=.78,font=2,col=muted)
   for(k in 1:2){
    xl=left+(k-1)*.177;on=k==j
    rect(xl,yc-.019,xl+.162,yc+.018,col=if(on)orange else "#1B3256",border=NA)
    text(xl+.081,yc,if(on)"STRIPED" else "BLACK",cex=.94,col=if(on)paper else ink,font=2)
   }
  }
  text(.5,top-.119,"If stripes tell you which way to move, which warning helps you act sooner?",font=2,col=ink,cex=.91)
 }else{
  for(i in 1:3){
   xc=c(.225,.500,.775)[i]
   dx=list(c(-.064,0,.064),c(-.046,.068,-.046),c(-.068,.018,.064))[[i]]
   dy=list(c(-.031,.047,-.031),c(-.042,0,.042),c(-.028,.04,-.035))[[i]]
   polygon(xc+dx,yc+dy,col="#203957",border=blue,lwd=1.8)
   if(i==1)segments(xc,yc-.037,xc,yc+.054,col=orange,lty=2,lwd=2)
   if(i==2)segments(xc-.056,yc,xc+.078,yc,col=orange,lty=2,lwd=2)
   text(xc,top-.126,c("Both say yes","They disagree","Both say no")[i],col=if(i==2)orange else ink,cex=.96,font=2)
  }
 }
 cursor<<-top-.186
}
newPage()
tag(paste("THE SHORT VERSION    /   ",reportMode))
line(question,1.84,2,ink,.017)
line(takeaway,1.23,2,orange,.012)
line(explanation,1.065,1,ink,.022)
if(warningExample||shapeExample){
 ensure(.285)
 tag("TRY IT YOURSELF    /    AN EXAMPLE FROM THE PLAN")
 if(!nzchar(example))example=if(warningExample)"Imagine that you need to warn a friend about a striped black object. Both messages below describe the same thing." else "One person accepts any mirror line. The other accepts only a vertical one. The middle triangle is the test that tells their rules apart."
 line(example,1.01,1,ink,.015)
 examplePanel()
}else if(nzchar(example))card("A QUICK EXAMPLE",example,cyan) else if(numericStudy)metrics(c(length(x),num(median(x)),num(median(y))),c(if(simulated)"Practice rows" else "Rows","Middle X value","Middle Y value")) else if(hasCurve)metrics(c(length(grid),num(min(values)),num(max(values))),c("Inputs tested","Lowest output","Highest output")) else metrics(c(length(leads),length(documents),verified),c("Search leads","Documents saved","Claims checked"))
card("WHAT'S MISSING",missing)
card("WHAT TO TRY NEXT",nextStep,orange)
if(cursor>.11)line(if(shortVersion)"See the full report for more detail and any original plan." else if(hasProposal)"The full original proposal is in Appendix A. The next pages explain the results." else "The next pages show what we checked and how to read the results.",.84,1,muted)
newPage()
if(synthetic&&(warningExample||shapeExample)){
 tag("02    /    TRY IT YOURSELF")
 if(warningExample){
  line("What if you heard only the first word?",1.54,2)
  line("Imagine a game with two rolling balls. Both are black. Only the striped one can cost you a point. Your partner sees both balls and calls out a clue.",1.05)
  top=cursor-.005
  for(j in 1:2){
   left=.09+(j-1)*.42
   rect(left,top-.306,left+.40,top,border=rule,col=pale)
   text(left+.024,top-.033,paste("FIRST WORD    /   ",c("BLACK","STRIPED")[j]),adj=0,font=2,col=if(j==1)blue else orange,cex=.92)
   for(k in 1:2){
    xc=left+.108+(k-1)*.182;yc=top-.134
    theta=seq(0,2*pi,length.out=121)
    keep=j==1||k==2
    polygon(xc+.068*cos(theta),yc+.048*sin(theta),col="#030713",border=if(keep)cyan else rule,lwd=2)
    if(k==2)for(v in c(-.45,0,.45)){
     yy=seq(v-.105,v+.105,length.out=20)
     polygon(xc+.066*c(sqrt(1-yy^2),-sqrt(1-rev(yy)^2)),yc+.046*c(yy,rev(yy)),border=NA,col=if(j==2)orange else blue)
    }
    text(xc,yc-.075,if(keep)"Could be this" else "Ruled out",font=2,col=if(keep)ink else muted,cex=.79)
   }
   text(left+.20,top-.267,if(j==1)"2 possible targets" else "1 possible target",col=if(j==1)blue else orange,font=2,cex=1.03)
  }
  cursor=top-.34
  card("NOW FLIP IT","Make both balls striped, but give one a different color. Now “black” could be the more helpful first word. The best clue depends on what else you see.",cyan)
  card("THE TWIST","Your partner might shout “Duck!” and skip both words. Count that separately so a shorter warning does not look like a change in word order.",orange)
 }else{
  line("A word can hide two different rules.",1.54,2)
  line("Pretend you and a friend must sort shapes without explaining your rules. A mirror line cuts a shape into two halves that fold exactly onto each other.",1.05)
  top=cursor-.005
  for(i in 1:3){
   x0=.09+(i-1)*.28;xc=x0+.13;yc=top-.09
   rect(x0,top-.165,x0+.26,top,col=pale,border=if(i==2)orange else rule)
   text(xc,top-.024,c("A","B","C")[i],col=ink,font=2,cex=.89)
   if(i==1){
    polygon(xc+c(-.071,0,.071),yc+c(-.04,.048,-.04),col="#1C3B63",border=blue,lwd=2)
    segments(xc,yc-.047,xc,yc+.052,col=orange,lty=2,lwd=2)
   }else if(i==2){
    polygon(xc+c(-.058,.07,-.058),yc+c(-.046,0,.046),col="#1C3B63",border=blue,lwd=2)
    segments(xc-.066,yc,xc+.075,yc,col=orange,lty=2,lwd=2)
   }else polygon(xc+c(-.07,.045,.06),yc+c(-.032,.047,-.043),col="#1C3B63",border=blue,lwd=2)
  }
  for(j in 1:2){
   yy=top-.192-(j-1)*.098
   text(.09,yy,if(j==1)"YOUR RULE   /   Any mirror line" else "YOUR FRIEND’S RULE   /   Only a vertical mirror line",adj=0,font=2,col=ink,cex=.89)
   for(i in 1:3){
    x0=.09+(i-1)*.28
    yes=i==1||(i==2&&j==1)
    rect(x0,yy-.062,x0+.26,yy-.017,border=NA,col=if(yes)blue else pale)
    text(x0+.13,yy-.04,paste(c("A","B","C")[i],if(yes)"   YES" else "   NO"),col=if(yes)paper else muted,font=2,cex=.95)
   }
  }
  cursor=top-.395
  card("WHY B MATTERS","If you only saw A and C, you would think you agreed. Look at B and suddenly your friend says no. The secret was the direction of the fold.",orange)
  card("TRY A NEW ONE","Draw a square. Both rules accept it. Can you draw a four-sided shape that only your rule accepts?",cyan)
 }
}else if(numericStudy){

 tag(if(simulated)"02    /    SOFTWARE CHECK" else "02    /    THE DATA")
 line(if(simulated)"What does a practice run look like?" else "What pattern shows up?",1.54,2)
 if(synthetic){
  line("Imagine picking a random number, then flipping a coin 20 times. The chart pairs that number with the share of flips that came up heads. The number cannot change the flips.",1.03)
 }else if(demo)line("The instrument and the exposure both changed halfway through this example. The graph cannot separate their effects.") else line(trend)
 metrics(c(as.character(length(x)),num(median(y)),num(sd(y))),c(if(simulated)"Simulated rows" else "Rows in the file",if(synthetic)"Middle share of heads" else "Middle Y value",if(synthetic)"Spread in shares (SD)" else "Spread of Y (SD)"))
 line(switch(chart$meta$kind,scatter=if(synthetic)"The dots bounce around because the flips are random. A share of 0.5 means 10 heads out of 20. The orange line shows the overall pattern." else "Follow the orange line from left to right. The blue dots show the individual rows. A steeper line means a larger change in Y per unit of X.",groups="Compare the middle line in each box. Each box covers the middle half of that group. A cross marks an unusual value.",series="Read the line from left to right. A high point marks a larger value at that time. It does not tell us why the value changed.",candles="Each bar shows a time period. Its body runs between the opening and closing values. Its tips mark the full range.","Taller bars mean more rows fall in that range."),.98,1,cyan)
 line("SD means standard deviation. It describes how far values tend to spread out around the average.",.89,1,muted)
 par(fig=c(.065,.95,.082,.53),new=TRUE);draw()
}else if(pooled||hasCurve){
 tag("02    /    THE NUMBERS")
 if(hasCurve){
  line("What does the rule predict?",1.55,2)
  line(sprintf("We tried %d inputs between %s and %s. The lowest answer was %s. The highest was %s.",length(grid),num(min(grid)),num(max(grid)),num(min(values)),num(max(values))))
  card("READ THE LINE","Start with a number on the bottom axis. Move up or down to the blue line, then look left to read the answer.")
 }else{
  line("How closely do the studies agree?",1.55,2)
  line(sprintf("We combined %d studies of %s. If they share one effect, the estimated %s is %s.",nrow(z),shortText(z$outcome[1],80),metric,num(mu)))
  card("READ THE DOTS","Each blue dot is one study's estimate. A longer horizontal line means more uncertainty. The orange diamonds combine all the studies in two ways. The dashed line marks zero.")
 }
 par(fig=c(.065,.95,.082,.60),new=TRUE);drawMethod()
}else{
 tag("02    /    THE SEARCH")
 line("What did the search turn up?",1.55,2)
 line("Each bar counts a different kind of item. One document can contain several quotes. Some search results may never turn into usable evidence.")
 card("WHY THIS MATTERS",if(!matched)"We have no matching passages to show here. A title alone cannot tell us whether a source agrees with the idea." else sprintf("We found the exact words for %d claims. Finding the words is only the first step. We still have to check their meaning.",matched))
 par(fig=c(.06,.95,.105,.57),new=TRUE);coveragePlot()
}
newPage()
tag("03    /    THE REALITY CHECK")
line(if(simulated)"Did we answer the original question?" else "How much can we trust this?",1.49,2)
if(simulated){
 line("The practice numbers cannot answer it. Here is what we have from the source search.",1.08,2,orange)
}else if(numericStudy){
 line(if(descriptiveOnly)"The file gives no reliable range of uncertainty for this line." else sprintf("For every extra unit of X, the line changes by %s units of Y. The data also fit a range of slopes from %s to %s (95%% confidence interval).",num(change),num(ci[2,1]),num(ci[2,2])))
 line("That range assumes independent rows and a roughly even spread around the line. Another factor could explain the pattern.",.97,1,muted)
}else if(hasCurve)line("Testing a few points can reveal a mistake. It cannot prove the rule works everywhere.") else if(pooled)line("The studies might cover different people or settings. Check the question and units for each one before relying on the average.") else if(theory)line("No curve was calculated. To draw one, supply a supported formula and a range of input values.") else line("A matching quotation tells us the words appear in a source. The rest of the passage may change what those words mean.")
metrics(c(as.character(length(leads)),as.character(length(documents)),as.character(matched)),c("Search leads","Documents saved","Claims with matched text"))
if(length(records)){
 tag("A CLOSER LOOK AT THE SOURCES")
 ordered=order(-vapply(records,function(v)as.integer(isTRUE(v$verified))+as.integer(isTRUE(v$machineMatched)),integer(1)))
 for(idx in head(ordered,3)){
  rec=records[[idx]]
  excerpt=if(isTRUE(rec$machineMatched))shortText(rec$quote,265) else ""
  label=if(isTRUE(rec$verified))"Checked by the director" else if(isTRUE(rec$machineMatched))"Words found in the source" else "Still needs checking"
  card(paste(label,shortText(rec$id,24),sep="  /  "),if(nzchar(excerpt))paste0("\u201c",excerpt,"\u201d") else "No matching passage was saved for this claim.",if(isTRUE(rec$verified))cyan else blue)
  if(nzchar(val(rec$source)))line(shortText(rec$source,140),.85,1,muted)
 }
 if(length(records)>3)line("The full list of claims and checks is in the downloadable research files.",.91,1,muted)
}else{
 card("WHAT COUNTS AS A CLUE?",if(length(leads))"We have titles to follow up. We still need a passage or a table that answers the question directly." else "Try finding an original document or a set of measurements. Record exactly where each fact comes from.")
}
if(simulated||!numericStudy){
 card("A QUESTION WORTH ASKING",if(warningExample)"If the speaker uses a shorter warning, did the word order change, or did they skip the description altogether?" else if(shapeExample)"Could two people agree on every familiar example and still use different rules when something new appears?" else if(theory)"Can you find one input where the rule fails?" else "What else could produce the same pattern? Look for an example where those two explanations predict different results.",orange)
}else if(!descriptiveOnly){
 card("ONE MORE CHECK","Try the same comparison on a fresh sample. If the pattern disappears, check whether just a few unusual rows drove the first result.",orange)
}
if(length(hyp)){
 namedHyp=unique(hypIds[hypIds!="Unmapped"])
 if(length(namedHyp))line(sprintf("The plan lists %d numbered predictions. We found matching quotes for %d of them.",length(namedHyp),length(unique(hypIds[hypIds!="Unmapped"&hypTable$LinkedQuotes>0]))),.90,1,muted)
}
if(synthetic&&cursor>.252){
 tag("FROM AN IDEA TO AN ANSWER")
 stages=c("Ask a question","Gather real data","Compare the cases")
 for(i in 1:3){
  left=.09+.286*(i-1);center=left+.124
  rect(left,cursor-.078,left+.248,cursor+.003,col=if(i==1)"#203957" else pale,border=if(i==1)blue else rule)
  text(center,cursor-.018,c("01    /    DONE","02    /    NEEDED","03    /    LATER")[i],col=if(i==2)orange else cyan,font=2,cex=.72)
  text(center,cursor-.052,stages[i],col=ink,cex=.91,font=2)
  if(i!=3)arrows(left+.253,cursor-.036,left+.276,cursor-.036,length=.048,col=blue,lwd=1.25)
 }
 cursor=cursor-.115
}
if(shortVersion){quickPages=page;dev.off();next}
if(synthetic&&(warningExample||shapeExample)){
 newPage();tag("EXTRA    /    HOW WE CHECKED THE SOFTWARE")
 line("Can a coin flip tell us about people?",1.55,2)
 line("No. This chart only checks that the software can do the math. Nothing here measures speech, learning or a real person.",1.06,2,orange)
 line("For each dot, the computer picked a random number and separately simulated 20 fair coin flips. A height of 0.5 means 10 heads. The orange line stays nearly level because the two steps are independent.")
 metrics(c(as.character(length(x)),num(median(y)),num(sd(y))),c("Practice rows","Middle share of heads","Spread in shares (SD)"))
 line("SD means standard deviation. It tells us how much the dots spread out around the average.",.9,1,muted)
 par(fig=c(.065,.95,.082,.53),new=TRUE);draw()
}
if(nrow(bibliography)||length(documents)){
 newPage();tag("READING LIST    /    START WITH THE ORIGINAL SOURCES")
 line("Where can I look next?",1.49,2)
 line("These are places to look. A search result does not mean the authors agree with the idea.",.98,1,muted)
 if(length(documents)){
  section("","Saved documents")
  for(doc in documents){ensure(.09);line(val(doc$title),.98,2);line(val(doc$url),.84,1,cyan)}
 }
 if(nrow(bibliography)){
  byTitle=identical(p$citationStyle,"Title-year")
  if(byTitle)bibliography=bibliography[order(bibliography$Title,bibliography$Year),,drop=FALSE]
  for(i in seq_len(nrow(bibliography))){
   ensure(.085)
   line(paste0(if(byTitle)"" else sprintf("%02d    ",i),bibliography$Title[i]," (",bibliography$Year[i],")"),.93,2,ink,.004)
   if(nzchar(bibliography$DOI[i]))line(paste0("https://doi.org/",bibliography$DOI[i]),.86,1,cyan,.015)
  }
 }
}
if(cursor>.16)line("The R archive contains the inputs and calculations. Run lab.R to repeat the check.",.88,1,muted)
if(hasProposal||exists("rawProposal")){
 inAppendix=TRUE
 newPage()
 section("A","Original research proposal")
 line("The original plan is included for reference. Its wording and predictions belong to the proposal. They are not findings.",.93,1,muted)
 if(hasProposal){
  settings=intersect(c("method","dataSource","template","citationStyle"),proposalFields)
  if(length(settings))line(paste(vapply(settings,function(k)val(original[[k]]),""),collapse="   /   "),.88,1,muted)
  for(k in setdiff(proposalFields,settings)){
   if(k %in% c("protocol","sources","hypotheses","claims")&&cursor<.46)newPage()
   ensure(if(k=="launch").675 else .14);line(proposalLabels[[k]],1.15,2,cyan,.01)
   proposalText(original[[k]])
  }
 }else proposalText(rawProposal)
}

dev.off()
}
write_json(list(pages=page,quickPages=quickPages,renderer="reader-6",evidenceLimited=synthetic||(!numericStudy&&!verified&&method!="Theoretical")),"report-pages.json",auto_unbox=TRUE)

write_json(list(input=digest::digest(file=if(numericStudy)"raw.csv" else "input.json",algo="sha256"),script=digest::digest(file="lab.R",algo="sha256"),project=p$id,revision=p$rev,created=as.character(Sys.time())),"provenance.json",auto_unbox=TRUE)
source("publication.R",local=TRUE)
zip::zipr("reproduce.zip",list.files(pattern="\\.(R|csv|txt|json|pdf|png|qmd|rds|bib|xml|html|md|tex|log)$"))
