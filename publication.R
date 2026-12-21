# Keep both companion formats on the same reader-facing content. Do not expose
# internal agent text, role assignments or the automatic search log.
makeReaderSections <- function(){
  input <- jsonlite::read_json("input.json",simplifyVector=FALSE)
  results <- jsonlite::read_json("results.json",simplifyVector=FALSE)
  brief <- input$readerBrief
  text <- function(x) if(is.character(x)&&length(x)==1L&&!is.na(x))trimws(x) else ""
  one <- function(x,limit=350L){
    x <- gsub("[[:space:]]+"," ",text(x))
    if(nchar(x)<=limit)x else paste0(sub(" +[^ ]*$","",substr(x,1,limit-3L)),"...")
  }
  sections <- list()
  add <- function(type,value){
    value <- text(value)
    if(nzchar(value))sections[[length(sections)+1L]] <<- list(type=type,value=value)
  }
  body <- function(x)add("text",x)
  heading <- function(x)add("heading",x)
  csv <- function(f)if(file.exists(f))read.csv(f,check.names=FALSE,stringsAsFactors=FALSE,fileEncoding="UTF-8",na.strings=character()) else data.frame()
  coverage <- csv("evidence-coverage.csv")
  leads <- csv("literature-leads.csv")
  matched <- function(stage){
    i <- match(stage,coverage$Stage)
    if(is.na(i))0L else as.integer(coverage$Count[i])
  }
  simulated <- isTRUE(results$synthetic)||isTRUE(input$demo)||identical(input$dataOrigin,"Synthetic simulation")
  numbers <- file.exists("estimates.csv")
  theory <- identical(input$method,"Theoretical")
  study <- list()
  legacy <- ""
  if(file.exists("original-study.txt")){
    raw <- paste(readLines("original-study.txt",warn=FALSE,encoding="UTF-8"),collapse="\n")
    raw <- sub("^\ufeff","",raw)
    originalPacket <- tryCatch(jsonlite::fromJSON(raw,simplifyVector=FALSE),error=function(e)NULL)
    if(is.list(originalPacket)&&identical(originalPacket$schema,"epis-study/2")&&is.list(originalPacket$study)){
      study <- originalPacket$study
    }else if(!grepl("^[[:space:]]*[{\\[]",raw))legacy <- raw
  }
  title <- one(input$title,230)
  if(simulated)add("flag","SYNTHETIC DATA  /  The chart uses made-up numbers. It cannot answer the real-world question.")
  heading(title)
  question <- one(brief$question)
  if(!nzchar(question)){
    q <- if(nzchar(text(study$objective)))study$objective else input$objective
    question <- one(sub("(?s)^(.*?\\?).*$","\\1",text(q),perl=TRUE))
  }
  if(nzchar(question)&&question!=title)body(question)
  heading("What did we find?")
  if(simulated){
    body("The question is still open. The app made a practice dataset so you can see how the analysis works. The points do not represent real people or events.")
  }else if(numbers){
    est <- csv("estimates.csv")
    i <- match("Slope",est$Term)
    if(!is.na(i)){
      x <- gsub("_"," ",one(input$x,55),fixed=TRUE)
      y <- gsub("_"," ",one(input$y,55),fixed=TRUE)
      body(sprintf("In this dataset, a one-unit increase in %s went with a change of %.3g in %s on the fitted line. This pattern alone cannot tell us what caused the change.",x,est$Estimate[i],y))
      body(sprintf("The 95%% confidence interval for that change runs from %.3g to %.3g. %s",est$Lower95[i],est$Upper95[i],if(est$Lower95[i]<=0&&est$Upper95[i]>=0)"The range includes zero, so a flat trend fits these data too." else "This range assumes the line fits the data and the observations are independent."))
    }
  }else if(theory){
    body(if(file.exists("theory-grid.csv"))"The app tried the proposed rule at a series of points. This shows what the rule predicts at those points. It cannot prove the rule works everywhere." else "There was no usable rule to test. The question is still open.")
  }else if(file.exists("pooled-effects.csv")){
    eff <- csv("pooled-effects.csv")
    body("The app combined the study estimates supplied for this review. Any answer depends on whether those studies are comparable.")
    for(i in seq_len(nrow(eff)))body(sprintf("%s estimate %.3g, with a 95%% interval from %.3g to %.3g.",eff$Model[i],eff$Estimate[i],eff$Lower[i],eff$Upper[i]))
  }else{
    body(if(matched("Quote-matched claims")>0)"Some quotes match the saved sources. The words are there, but their meaning still needs a context check." else "The search did not produce a checked quote that answers the question. That leaves the question open.")
  }
  if(nzchar(text(brief$example))){heading("Try this example");body(one(brief$example,650))}
  body(one(brief$explanation,650))
  if(numbers&&file.exists("figure.pdf")){
    heading(if(simulated)"How to read the practice chart" else "How to read the chart")
    if(simulated)body(if(isTRUE(input$demo))"This example changes two conditions at the same time. You cannot tell which condition caused the jump." else "The app generated the two columns separately. Any apparent link between them comes from chance. The labels do not turn these values into measurements of the topic.")
    body(switch(text(results$chart$kind),groups="The box holds the middle half of each group. The line inside shows the middle value.",series="Follow the line from left to right to see changes over time.",candles="Each body shows the opening and closing values. The thin lines mark the highest and lowest values.",histogram="Taller bars mean more observations in that range.","Each dot is one row. The straight line shows the overall pattern."))
    add("figure","figure.pdf")
  }
  if(file.exists("method-figure.pdf")){
    heading(if(theory)"What the rule predicts" else "How the studies compare")
    add("figure","method-figure.pdf")
  }
  if(!theory&&nrow(coverage)){
    heading("What the search turned up")
    body(sprintf("Search results: %d. Documents retrieved: %d. Claims with a matching quote: %d. Claims marked checked: %d.",matched("Bibliographic leads"),matched("Source documents"),matched("Quote-matched claims"),matched("Director checked")))
    body("A search result gives you somewhere to look. It does not show that the source supports an idea.")
    if(!numbers&&file.exists("figure.pdf"))add("figure","figure.pdf")
  }
  heading("What would help next?")
  body(one(brief$missing,500))
  nextStep <- one(brief[["next"]],600)
  if(!nzchar(nextStep))nextStep <- if(simulated)"Collect real observations that track the question directly. Compare them with a fair alternative." else if(theory)"Try to find an example that breaks the rule." else if(numbers)"Check whether the same pattern appears in a new group and whether another factor could explain it." else "Read the original documents and look for examples that disagree as well as examples that fit."
  body(nextStep)
  if(nrow(leads)){
    heading("Reading list")
    if(identical(input$citationStyle,"Title-year"))leads <- leads[order(leads$Title,leads$Year),,drop=FALSE]
    for(i in seq_len(nrow(leads))){
      prefix <- if(identical(input$citationStyle,"Title-year"))"" else paste0(i,". ")
      body(paste0(prefix,one(leads$Title[i],300)," (",leads$Year[i],"). ",one(leads$DOI[i],200)))
    }
  }
  body("AI helped prepare this report. It has not been independently reviewed.")
  labels <- c(title="Title",objective="Questions",hypotheses="Ideas to test",protocol="Plan",claims="Possible explanations",sources="Source notes",queries="Search terms",dataQuery="Dataset search",x="Input",y="Outcome",lab="Analysis plan",launch="Before starting",method="Approach",dataSource="Data source",template="Report format",citationStyle="Reference style")
  keys <- names(labels)[vapply(names(labels),function(k)nzchar(text(study[[k]])),logical(1))]
  if(length(keys)||nzchar(legacy)){
    add("appendix","Appendix  /  The original proposal")
    body("This is the original plan, kept for reference. A planned experiment does not mean the experiment took place.")
    for(k in keys){add("subhead",labels[[k]]);body(study[[k]])}
    body(legacy)
  }
  sections
}
# Quarto reads the same fixed list. User text never becomes executable code.
readerLocale <- Sys.getlocale("LC_CTYPE")
if(!isTRUE(l10n_info()[["UTF-8"]])){
  candidates <- if(.Platform$OS.type=="windows")c("English_United States.utf8",".UTF-8") else c("C.UTF-8","en_US.UTF-8")
  for(loc in candidates){
    if(nzchar(suppressWarnings(Sys.setlocale("LC_CTYPE",loc)))&&isTRUE(l10n_info()[["UTF-8"]]))break
  }
}
readerSections <- makeReaderSections()
jsonlite::write_json(readerSections,"reader-sections.json",auto_unbox=TRUE)
publication <- list(knitr="Unavailable",quarto="Unavailable",reason="The regular PDF is ready. Quarto or XeLaTeX is unavailable.")
if(requireNamespace("knitr",quietly=TRUE)){
 tryCatch({
  knitr::knit("manuscript.qmd",output="publication.md",quiet=TRUE,envir=new.env(parent=globalenv()),encoding="UTF-8")
  publication$knitr <- "Rendered"
 },error=function(e){publication$knitr <<- "Failed";publication$reason <<- substr(conditionMessage(e),1,300)})
}
quarto <- Sys.which("quarto");xelatex <- Sys.which("xelatex")
if(nzchar(quarto)&&nzchar(xelatex)&&identical(publication$knitr,"Rendered")){
 publication$quarto <- "Failed"
 tryCatch({
  exit <- system2(quarto,c("render","manuscript.qmd","--to","pdf","--output","publication.pdf"),stdout="publication.log",stderr="publication.log",timeout=90)
  if(identical(exit,0L)&&file.exists("publication.pdf")&&identical(rawToChar(readBin("publication.pdf","raw",4)),"%PDF")){
   publication$quarto <- "Rendered";publication$reason <- "Optional publication PDF generated by Quarto and XeLaTeX."
  }else publication$reason <- "The optional PDF could not be built. See publication.log."
 },error=function(e)publication$reason <<- substr(conditionMessage(e),1,300))
}
jsonlite::write_json(publication,"publication-status.json",auto_unbox=TRUE)
texEscape <- function(x){
 map <- c("\\"="\\textbackslash{}","{"="\\{","}"="\\}","$"="\\$","&"="\\&","%"="\\%","#"="\\#","_"="\\_","~"="\\textasciitilde{}","^"="\\textasciicircum{}","\n"="\n\n")
 chars <- strsplit(enc2utf8(x),"",fixed=TRUE)[[1]]
 idx <- match(chars,names(map));matched <- !is.na(idx)
 chars[matched] <- unname(map[idx[matched]])
 paste(chars,collapse="")
}
asTex <- function(block){
 v <- texEscape(block$value)
 switch(block$type,heading=paste0("\\section*{\\color{sky}",v,"}"),flag=paste0("{\\color{amber}\\bfseries ",v,"}\\par"),subhead=paste0("\\subsection*{\\color{amber}",v,"}"),figure=paste0("\\includegraphics[width=\\linewidth]{",v,"}\\par"),appendix=paste0("\\clearpage\\section*{\\color{sky}",v,"}"),paste0(v,"\\par"))
}
writeLines(c("\\documentclass[11pt]{article}","\\usepackage[margin=24mm]{geometry}","\\usepackage{fontspec,graphicx,xcolor}","\\definecolor{navy}{HTML}{080F23}","\\definecolor{sky}{HTML}{91BDFF}","\\definecolor{amber}{HTML}{FFB35C}","\\pagecolor{navy}","\\begin{document}","\\color[HTML]{F1F5FC}\\raggedright\\setlength{\\parskip}{8pt}\\setlength{\\emergencystretch}{3em}",vapply(readerSections,asTex,""),"\\end{document}"),"publication-source.tex",useBytes=TRUE)

if(!identical(Sys.getlocale("LC_CTYPE"),readerLocale))invisible(Sys.setlocale("LC_CTYPE",readerLocale))
