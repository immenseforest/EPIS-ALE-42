# EPIS-ALE-42

EPIS-ALE-42 is an experimental Windows app for exploring questions. It opens in **Dotweaver**. The yellow **under construction** notice means the app is still in development.

- **Dotweaver** looks for connections across public records. It has its own search history, progress log, charts, call limits and pause control. A connection is a lead to check.
- **Academic** opens the study workspace. Set a question, bring a proposal or a data file, and let six roles examine the evidence. You can follow each step or launch an autonomous run within the limits you set.
- **Quick read** opens a short illustrated PDF. **Full PDF** adds the reading list and original study plan when available. The R archive contains the underlying files. For an older report, go to **Manuscript studio** and choose **Rebuild PDF from saved data**. This repeats the saved analysis locally and keeps the old version. It makes no model calls.

## Get started

1. Extract the repository. Install Node.js with built-in SQLite support and R with Cairo graphics. The Windows build was tested with Node 22.14 and R 4.2.1.
2. In R, run `install.packages(c("jsonlite", "digest", "zip", "xml2", "knitr"))`. If needed, set the Windows variable `RSCRIPT` to your Rscript.exe path. Quarto and XeLaTeX are optional for the separate publication export.
3. Double-click `start.cmd` and open [the local app](http://127.0.0.1:4242/). Choose **Academic** for the study workspace, then **Quick guide** for the two walkthroughs.
4. Use an installed Codex CLI signed in with ChatGPT for ChatGPT roles, or configure a supported local model for study roles. The Models control shows available choices. Review the call limits before you start a run. Importing a file alone never starts one.

## Three TXT imports

[Portable instructions](outputs/chattoresearch.txt) describe all three files. The **Study** contains a proposal and its six-role team. **Wizard** lets you reuse a team through Draft room. **Dotweaver** supplies a separate discovery question and four search angles.

## What the results mean

A title is a search lead. A matching quotation only confirms the words appeared in the source. Check the surrounding passage before drawing a conclusion. If an autonomous numerical search finds no usable file, the app can simulate practice data. Those numbers test the software and cannot answer the question about real people or events.

The main numerical study fits a line between two selected numeric columns. The separate chart tool also handles groups, time series and open-high-low-close data. Statistical tests depend on the assumptions you select. Model suggestions, example games and automated source checks can all be wrong.

## Privacy and costs

Research history is stored on this computer. Public searches send queries to other services. Model providers may receive study text, excerpts and results. Persistent discovery can make more calls while the app is running. Check its budget and pause it when needed. Keep credentials outside the project and inspect exports before sharing them. The full PDF may include private text from the proposal. The R archive may include more detailed run records.

## Development

Compiled JavaScript and React runtime files are included. Set `TS_PATH` to a local TypeScript `lib/typescript.js` file and run `node build.cjs` after changing TypeScript.

- Run `node verify.cjs` first. It creates the work folder and uses temporary storage, test providers and real R on ports 44242 and 44243.
- Run `Rscript --vanilla verify-methods.R`, `Rscript --vanilla verify-charts.R` and `node verify-coefficients.cjs` for the calculations.
- With Playwright installed, run `node verify-models.cjs` and `node verify-discovery.cjs`. Set `DW_BROWSER` to a Chrome executable to use an existing installation.

These checks exercise app behavior with controlled inputs. They do not establish the accuracy of a live research conclusion.

Project by [immenseforest](https://github.com/immenseforest). React and React DOM licenses are included under vendor.
