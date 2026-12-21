# Discovery diagnostics are information measures, never measured physical fluxes.
suppressPackageStartupMessages(library(jsonlite))
d <- read_json("snapshot.json", simplifyVector=FALSE)
s <- d$sources
ids <- vapply(s, function(x)x$id,"")
catalogue <- vapply(s,function(x)x$shelf,"")
filled <- vapply(s,function(x)nchar(trimws(x$excerpt))>=80,TRUE)
n <- length(ids)
p <- if(n) as.numeric(table(catalogue))/n else numeric()
H <- -sum(p*log(p))/log(6)
C <- if(n)mean(filled) else 0
last <- d$last
delta <- if(is.null(last)) NULL else H-last$entropy
area <- if(is.null(last))0 else last$area+(C+last$coverage)/2
# For the earlier cohort only, J=k(1-C0) measures recovery of thin descriptions.
thin <- which(!ids %in% unlist(d$alreadyRich) & ids %in% unlist(d$prior))
gain <- sum(filled[thin])
k <- if(length(thin))gain/length(thin) else NULL
J <- if(length(d$prior))gain/length(d$prior) else NULL
tokens <- function(x){
 a <- unique(strsplit(tolower(paste(x$title,x$excerpt)),"[^[:alnum:]]+",perl=TRUE)[[1]])
 setdiff(a[nchar(a)>=4],c("from","that","with","this","have","their","into","were","these","which","than","other","also","using","study","data","results","about","more","been","some","when","between","there","will","they","such","only","based"))
}
words <- lapply(s,tokens)
freq <- table(unlist(words))
features <- function(a,b){
 u <- intersect(words[[a]],words[[b]])
 sim <- length(u)/max(1,length(union(words[[a]],words[[b]])))
 c(sim,mean(filled[c(a,b)]),as.numeric(catalogue[a]!=catalogue[b]))
}
# Test frozen forecasts before fitting new proposals. Incomplete searches are censored.
test <- d$test
leader <- unlist(d$leader)
if(length(leader)!=3)leader <- c(.55,.3,.15)
forecast <- d$forecast
evaluation <- NULL
if(length(forecast) && isTRUE(d$full)){
 seen <- unlist(d$seen)
 y <- vapply(forecast,function(f)as.numeric(f$a %in% seen && f$b %in% seen),0)
 loss <- function(key)mean((vapply(forecast,function(f)f[[key]],0)-y)^2)
 evaluation <- list(count=length(y),hits=sum(y),champion=loss("score"),candidate=loss("trial"),baseline=loss("base"),promoted=FALSE)
 if(length(y)>=5 && sum(y)>0 && sum(y)<length(y) && evaluation$candidate+0.005<min(evaluation$champion,evaluation$baseline)){
  leader <- unlist(d$trial);evaluation$promoted <- TRUE
 }
}
proposal <- unlist(d$proposal)
if(length(proposal)!=3 || !is.numeric(proposal) || any(!is.finite(proposal)) || any(proposal<0) || sum(proposal)<=0){
 proposal <- leader
 j <- 1+(d$round-1)%%3
 proposal[j] <- proposal[j]+.25
}
proposal <- proposal/sum(proposal)
# Compare the newest cohort with older records for rare shared vocabulary.
candidates <- list()
if(n>1){
 for(a in tail(which(ids %in% unlist(d$seen)),24)){
  for(b in setdiff(seq_len(n),a)){
   if(b>a && ids[b] %in% unlist(d$seen))next
   terms <- intersect(words[[a]],words[[b]])
   if(length(terms)<2)next
   weights <- log((n+1)/as.numeric(freq[terms]))
   keep <- order(weights,decreasing=TRUE)
   if(max(weights)<log(2))next
   candidates[[length(candidates)+1]] <- list(a=ids[a],b=ids[b],terms=as.list(head(terms[keep],4)),value=sum(weights)/sqrt(length(words[[a]])*length(words[[b]])))
  }
 }
}
if(length(candidates))candidates <- candidates[head(order(vapply(candidates,function(x)x$value,0),decreasing=TRUE),8)]
pairs <- c(d$links,candidates)
pred <- list()
used <- character()
base <- if(is.null(evaluation)) {if(is.null(d$base))0.5 else d$base} else (evaluation$hits+1)/(evaluation$count+2)
for(l in pairs){
 a <- match(l$a,ids);b <- match(l$b,ids)
 if(is.na(a)||is.na(b))next
 key <- paste(sort(c(a,b)),collapse="/")
 if(key %in% used)next
 used <- c(used,key)
 x <- features(a,b)
 pred[[length(pred)+1]] <- list(a=l$a,b=l$b,score=sum(x*leader),trial=sum(x*proposal),base=base)
}
if(length(pred))pred <- pred[order(vapply(pred,function(f)f$score,0),decreasing=TRUE)]
# Plot latest coverage and entropy with common axes and no extrapolation.
history <- tail(c(d$history,list(list(round=d$round,coverage=C,entropy=H))),40)
png("trend.png",width=1200,height=610,res=115,bg="#101C36")
par(mar=c(6.3,6.3,3.1,1.5),col.main="#F1F5FC",fg="#A5B7D1",col.axis="#F1F5FC",col.lab="#F1F5FC",las=1)
r <- vapply(history,function(h)h$round,0)
plot(r,rep(0,length(r)),xlim=c(min(r),max(min(r)+1,max(r))),ylim=c(0,1),axes=FALSE,type="n",xlab="",ylab="",xaxs="r",yaxs="r")
title(main="Harvest coverage and catalogue diversity",xlab="Research round",ylab="Normalized value (%)")
axis(2,at=(0:4)/4,labels=paste0((0:4)*25,"%"),tck=0)
axis(1,at=unique(round(seq(min(r),max(r),length.out=6))),tck=0)
abline(h=(0:4)/4,col="#293E62")
for(key in c("coverage","entropy")){
 lines(r,vapply(history,function(h)h[[key]],0),type="o",col=if(key=="coverage")"#FFB35C" else "#91BDFF",lwd=2,pch=if(key=="coverage")16 else 17)
}
legend("bottom",inset=c(0,-.34),xpd=NA,bty="n",horiz=TRUE,x.intersp=.8,legend=c("Descriptions with 80+ characters","Normalized Shannon entropy"),col=c("#FFB35C","#91BDFF"),text.col="#F1F5FC",lty=1,pch=c(16,17),lwd=2,cex=.88)
invisible(dev.off())
spread=NULL
if(n>=2){
 source(file.path(dirname(sub("^--file=","",grep("^--file=",commandArgs(),value=TRUE)[1])),"charts.R"))
 records=data.frame(Catalogue=catalogue,Characters=vapply(s,function(x)nchar(x$excerpt),1L))
 names(records)[2]="Description length (characters)"
 plan=chartPlan(records,"Catalogue",names(records)[2],kind="groups")
 spread=plan$meta
 png("spread.png",width=1500,height=850,res=145,bg="#101C36");plan$draw();invisible(dev.off())
}
write_json(list(distribution=spread,round=d$round,coverage=C,entropy=H,delta=delta,area=area,gain=gain,k=k,flux=J,thin=length(thin),leader=as.list(leader),trial=as.list(proposal),evaluation=evaluation,base=base,forecast=pred,candidates=candidates,history=history),"result.json",digits=8,auto_unbox=TRUE,null="null")
