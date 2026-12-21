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
# A reused work folder must not attach a prior study's plot to another method.
paper="#080F23";paperMuted="#A5B7D1";paperInk="#F1F5FC";paperRule="#293E62"
documents=list();records=list();summaryText="test";warningText="test"
p=list(method="Systematic literature review")
effects=data.frame(study=paste0("Long source name ",1:18),effect=seq_len(18)/20,se=.17,measure="MD",outcome="Test score",eligible="yes",reason="Matches",independent="yes")
write.csv(effects,"effects.csv",row.names=FALSE)
source("method-analysis.R",local=TRUE)
stopifnot(file.exists("method-figure.png"),file.exists("pooled-effects.csv"))
if(nzchar(Sys.getenv("EPIS_R_TEST_PREVIEW")))file.copy("method-figure.pdf",file.path(src,"work","engine-forest.pdf"),overwrite=TRUE)
effects$measure[3]="SMD"
write.csv(effects,"effects.csv",row.names=FALSE)
source("method-analysis.R",local=TRUE)
stopifnot(!file.exists("method-figure.png"),!file.exists("pooled-effects.csv"),!resultPayload$methodFigure)
p=list(method="Theoretical",flow=list(protocol=list(analysis=list(kind="polynomial",coefficients=list(1,0,1),domain=list(-2,2)))))
source("method-analysis.R",local=TRUE)
stopifnot(file.exists("theory-grid.csv"),isTRUE(resultPayload$methodFigure))
if(nzchar(Sys.getenv("EPIS_R_TEST_PREVIEW")))file.copy("method-figure.pdf",file.path(src,"work","engine-model.pdf"),overwrite=TRUE)
numericStudy=TRUE;x=1:12;y=rep(5,12);fit=lm(y~x)
p=list(method="Quantitative",x="Time",y="Result",flow=list(tasks=list(list(key="synthesis",output="Only C10 applies."))))
records=lapply(c("C1","C10"),function(id)list(id=id,machineMatched=TRUE,document="D1",quote="test",hypothesis="H1"))
source("method-analysis.R",local=TRUE)
stopifnot(methodTable$Value[methodTable$Metric=="Spearman rho"]=="Unavailable",!file.exists("theory-grid.csv"),identical(links[[1]]$claimIds,list("C10")))
cat("PASS mismatched studies withhold pooling, stale output removal, constant data, exact claim reference.\n")
