# EPIS-ALE-42

A local Windows research studio for testing questions, organizing evidence, running reproducible R analyses and preparing reviewable PDF drafts. The director sets the scope and budget. Six configurable roles coordinate research and challenge interpretations. A separate social editor prepares images on demand.

## Run locally

1. Download and extract this repository. Install Node.js with built-in SQLite support (tested with Node 22.14) and R (tested with 4.2.1).
2. In R, run `install.packages(c("jsonlite", "digest", "zip", "knitr"))`. Set the Windows environment variable `RSCRIPT` to the path to Rscript.exe if needed.
3. Double-click `start.cmd`. Open http://127.0.0.1:4242/ and select **42 Home** for purpose, diagrams and development history. Use **Quick guide** for launch instructions.
4. Select **New** or import a Study TXT. A Study includes the six-role Wizard roster. To reuse a team on its own, choose its Wizard TXT under **Draft room**. The portable format is described in [chattoresearch](outputs/chattoresearch.txt).
5. Configure an installed Codex CLI signed in with ChatGPT or local Ollama models. Check the project call limit and spending estimates before launching. The local PDF renderer uses R. Optional publishing uses Quarto and XeLaTeX.

## Evidence and privacy

The app listens on the local computer. It creates local research files under projects. Model requests may include study text, source excerpts and results. Internet search sends queries to external providers. Review data and generated output before sharing. Keep credentials in your local provider configuration.

Autonomous numeric searches can fall back to a labelled synthetic scenario. Simulations cannot establish empirical findings. Automatic checks and internal review can miss errors. Verify citations, assumptions, and interpretations before relying on a draft.

## Development

Compiled JavaScript and React runtime files are included. Set TS_PATH to a local TypeScript lib/typescript.js and run `node build.cjs` after editing TypeScript. Run `node verify.cjs` to use temporary storage, simulated providers and real R on ports 44242 and 44243. The tests cover orchestration, imports, budgets, restart and analysis. They do not validate scientific conclusions.

Project by [immenseforest](https://github.com/immenseforest). React and React DOM licenses are included under vendor.

