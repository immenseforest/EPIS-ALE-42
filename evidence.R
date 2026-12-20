# EPIS source processing. Network access is performed by the bounded server adapter.
library(jsonlite)
library(digest)
library(xml2)
args=commandArgs(TRUE)
mode=args[1]
if(mode=="extract"){
 meta=read_json("source-meta.json",simplifyVector=FALSE)
 file=meta$file
 stopifnot(file %in% c("source.xml","source.html"))
 if(file=="source.xml"){
  doc=read_xml(file,options=c("NONET","NOBLANKS"))
  nodes=xml_find_all(doc,"//*[local-name()='body']//*[local-name()='p']")
 }else{
  doc=read_html(file,options=c("NONET","NOERROR","NOWARNING"))
  nodes=xml_find_all(doc,"//p[not(ancestor::table) and not(ancestor::nav)]")
 }
 vals=trimws(gsub("[[:space:]]+"," ",xml_text(nodes)))
 keep=which(nchar(vals)>=70)
 # Sample across the retrieved body, not merely the first paragraph.
 if(length(keep)>5)keep=keep[unique(round(seq(1,length(keep),length.out=5)))]
 passages=lapply(keep,function(i)list(id=paste0("P",i),text=substr(vals[i],1,720),locator=paste("Body paragraph",i),truncated=nchar(vals[i])>720))
 write_json(list(rawHash=digest(file=file,algo="sha256"),paragraphCount=length(vals),passages=passages), "source-extract.json",auto_unbox=TRUE)
}else if(mode=="verify"){
 a=read_json("source-packets.json",simplifyVector=FALSE)
 proposals=read_json("claim-proposals.json",simplifyVector=FALSE)
 hyp=trimws(strsplit(read_json("hypotheses-input.json"),"\n",fixed=TRUE)[[1]])
 known=unique(regmatches(hyp,regexpr("^[Hh][0-9]+",hyp)))
 rows=list();rejected=list();seen=character()
 for(i in seq_along(proposals)){
  v=proposals[[i]]
  matchDoc=Filter(function(d)identical(d$id,v$document),a)
  d=if(length(matchDoc)==1)matchDoc[[1]] else NULL
  matchPara=Filter(function(x)identical(x$id,v$passage),d$passages)
  para=if(length(matchPara)==1)matchPara[[1]] else NULL
  valid=is.character(v$claim)&&length(v$claim)==1&&nzchar(trimws(v$claim))&&is.character(v$quote)&&length(v$quote)==1&&nchar(v$quote)>=25&&nchar(v$quote)<=500&&!is.null(para)&&grepl(v$quote,para$text,fixed=TRUE)
  if(!valid){rejected[[length(rejected)+1]]=list(index=i,reason="Unknown source or passage, malformed claim, or exact quotation not found");next}
  key=digest(paste(d$rawHash,v$passage,v$quote,v$claim,sep="|"),algo="sha256",serialize=FALSE)
  if(key %in% seen){rejected[[length(rejected)+1]]=list(index=i,reason="Duplicate claim");next}
  seen=c(seen,key)
  rows[[length(rows)+1]]=list(id=paste0("auto-",substr(key,1,24)),claim=v$claim,annotation=list(theme=v$theme,rationale=v$rationale,case=if(is.character(v$case)&&grepl(v$case,v$quote,fixed=TRUE))v$case else "",period=if(is.character(v$period)&&grepl(v$period,v$quote,fixed=TRUE))v$period else "",event=if(is.character(v$event)&&grepl(v$event,v$quote,fixed=TRUE))v$event else ""),source=paste(d$title,d$url,para$locator,sep=" | "),relation="Inconclusive",verified=FALSE,machineMatched=TRUE,quote=v$quote,document=d$id,passage=v$passage,sourceHash=d$rawHash,sourceURL=d$url,sourceArtifact=d$artifact,hypothesis=if(is.character(v$hypothesis)&&v$hypothesis %in% known)v$hypothesis else "Unmapped",scope=d$scope,assessment=if(is.character(v$reason))substr(v$reason,1,400) else "",verification="Exact quotation matched by R; claim relevance and interpretation remain provisional.")
 }
 write_json(list(accepted=rows,rejected=rejected),"claim-check.json",auto_unbox=TRUE)
}else stop("Unknown evidence worker mode")
