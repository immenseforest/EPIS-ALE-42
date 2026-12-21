source("charts.R")
dir.create("work/chart-check",recursive=TRUE,showWarnings=FALSE)
setwd("work/chart-check")
set.seed(13)
z=data.frame(Group=rep(c("Control","Treatment","Follow-up"),each=30),Response=c(rnorm(29,9),18,rnorm(30,12),rnorm(30,10)))
test=function(data,file,expected,design="unknown"){
 p=chartPlan(data,design=design,synthetic=TRUE)
 stopifnot(p$meta$kind==expected)
 renderChart(p,file)
 cat(file,p$meta$test,"\n")
 p$meta
}
a=test(z,"anova","groups","independent")
stopifnot(grepl("Welch one-way ANOVA",a$test),a$summary$outliers[1]>0)
b=test(head(z,60),"two","groups","equal")
stopifnot(grepl("Student pooled",b$test),grepl("Posterior",b$test))
stopifnot(grepl("Welch",test(head(z,60),"welch","groups","independent")$test))
stopifnot(grepl("Classical",test(z,"classic","groups","equal")$test))
test(data.frame(Height=rnorm(70),Mass=rnorm(70)),"scatter","scatter")
test(z[2],"histogram","histogram")
v=10+cumsum(rnorm(24));op=v+rnorm(24);v[14]=25
d=data.frame(Date=as.character(as.Date("2026-01-01")+1:24),Open=op,High=pmax(v,op)+1,Low=pmin(v,op)-1,Close=v)
test(d,"candles","candles")
test(d[c(1,5)],"series","series")
d$High[3]=0
stopifnot(inherits(try(chartPlan(d),silent=TRUE),"try-error"))
stopifnot(grepl("Descriptive",chartPlan(z)$meta$test))
cat("PASS selector, OHLC validation, descriptive default, two-group and omnibus tests\n")
coded=data.frame(participant_id=1:12,response=seq_len(12)^2,group=rep(1:3,4))
auto=chartPlan(coded)$meta
stopifnot(auto$kind=="groups",auto$x=="group",auto$y=="response")
stopifnot(chartPlan(coded[1:2])$meta$kind=="histogram")
stopifnot(chartPlan(data.frame(id=1:3,measurement=1:3))$meta$y=="measurement")
stopifnot(inherits(try(chartPlan(coded[1]),silent=TRUE),"try-error"))
clock=data.frame(timestamp=c("2026-04-18T09:10:00Z","2026-04-18T09:50:00Z","2026-04-18T10:30:00Z"),value=c(5,8,4))
stopifnot(chartPlan(clock)$meta$kind=="series")
clock$timestamp[1]="2026-04-18oops"
stopifnot(inherits(try(chartPlan(clock),silent=TRUE),"try-error"))
dup=d
dup$open=dup$Open
stopifnot(inherits(try(chartPlan(dup),silent=TRUE),"try-error"))
stopifnot(grepl("interquartile",a$technical),grepl("credible interval",b$technical))
cat("PASS IDs excluded, numeric grouping, strict ISO dates and duplicate OHLC fields.\n")
