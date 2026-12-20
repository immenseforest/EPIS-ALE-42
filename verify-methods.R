# Independent deterministic method checks, run in an isolated directory.
library(jsonlite)
src=normalizePath(".")
sandbox=tempfile("epis-methods-");dir.create(sandbox);setwd(sandbox)
file.copy(file.path(src,c("method-analysis.R","advanced.R","evidence.R")),".")
val=function(x,default="")if(is.null(x)||!length(x)) default else as.character(x[[1]])
numericStudy=FALSE
leads=list()
p=list(method="Historical-comparative")
write_json(p,"input.json")
write_json(list(summary="check"),"results.json")
a=list()
proposals=list()
for(i in 1:2){
 location=c("East port","West port")[i]
 date=c("1811","1834")[i]
 quote=paste("The",location,"register of",date,"documents a shipment of copper.")
 a[[i]]=list(id=paste0("D",i),title=location,url="fixture",rawHash=digest::digest(quote,algo="sha256"),passages=list(list(id="P1",locator="p1",text=quote)))
 proposals[[i]]=list(document=paste0("D",i),passage="P1",claim="Copper shipment",quote=quote,hypothesis="H1",case=location,period=date,event="shipment of copper",theme="Trade",rationale="Recorded shipment")
}
write_json(a,"source-packets.json",auto_unbox=TRUE)
write_json("H1 - Recorded trade","hypotheses-input.json",auto_unbox=TRUE)
testCases=function(proposals,n){
 write_json(proposals,"claim-proposals.json",auto_unbox=TRUE)
 stopifnot(system2(file.path(R.home("bin"),"Rscript"),c("--vanilla","evidence.R","verify"))==0)
 records=read_json("claim-check.json")$accepted
 summaryText="Corpus test";warningText="Provisional"
 source("method-analysis.R",local=TRUE)
 stopifnot(length(records)==2,methodTable$Value[methodTable$Metric=="Candidate case pairs"]==as.character(n))
}
testCases(proposals,1)
proposals[[2]]$period="1918"
testCases(proposals,0)
cat("PASS historical comparison with shared code and exact case, date and event. Unsupported date excluded.\n")
