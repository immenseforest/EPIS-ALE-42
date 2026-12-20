const { useState: S, useEffect: E } = React;
const pages = 'Command centre|Research proposal|Draft room|Agent headquarters|Research timeline|Hypothesis laboratory|Literature observatory|Evidence repository|R laboratory|Statistical results|Inquisitor chamber|Manuscript studio|Thesis defence|Research archive|Performance analytics|Settings|Quick guide|Social visual studio'.split('|');
const positions = ['Safelane', 'Mid', 'Offlane', 'Soft support', 'Hard support', 'Coach'];
const rounds = ['Theory', 'Empirical validity', 'Evidence integrity'];
function pref(key, def) { const [v, set] = S(localStorage[key] || def); return [v, x => { localStorage[key] = x; set(x); }]; }
async function rosterRequest(op, data = {}) {
    const res = await fetch(op ? '/action' : '/teams', op ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, ...data }) } : {});
    const v = await res.json();
    if (!res.ok)
        throw Error(v.error || 'Could not access team library');
    return v;
}
function DraftRoom({ project, locked, onAssign, onImport, lang, wizardImport }) {
    const [lib, setLib] = S(null), [cfg, setCfg] = S(null), [dirty, mark] = S(false), [i, focus] = S(0), [notice, say] = S(''), [pending, working] = S(false);
    const load = async () => { const data = await rosterRequest(''); setLib(data); return data; };
    const open = (v, changed = false) => { setCfg(v); mark(changed); focus(0); say(''); };
    const ready = () => !dirty || confirm('Discard unsaved team edits?');
    async function task(fn) { working(true); say(''); try {
        await fn();
    }
    catch (e) {
        say(e.message);
    }
    finally {
        working(false);
    } }
    E(() => {
        task(async () => {
            const l = await load();
            if (!project)
                open(l.templates[5]);
            else if (project.roster)
                open(await rosterRequest('getTeam', project.roster));
            else
                try {
                    open(await rosterRequest('importTeam', { pack: { name: 'My research team', team: project.team } }));
                }
                catch {
                    open(l.templates[5]);
                    say('Existing roster needs repair. Start with this six-role template.');
                }
        });
    }, []);
    E(() => { const guard = e => { if (dirty) {
        e.preventDefault();
        e.returnValue = '';
    } }; window.addEventListener('beforeunload', guard); return () => window.removeEventListener('beforeunload', guard); }, [dirty]);
    if (!cfg || !lib)
        return React.createElement("p", null, notice || 'Loading team library…');
    const a = cfg.team[i], assigned = cfg.rid && cfg.rid === project?.roster?.rid && cfg.version === project.roster.version;
    const update = v => { setCfg({ ...cfg, ...v }); mark(true); say(''); };
    const edit = v => update({ team: cfg.team.map((t, j) => i === j ? { ...t, ...v } : t) });
    const ver = cfg.rid ? cfg.rid + '#' + cfg.version : '';
    const blank = cfg.team.filter(t => !t.model).length;
    const save = () => task(async () => {
        const v = await rosterRequest('saveTeam', cfg);
        await load();
        setCfg(v);
        mark(false);
        say('Saved ' + v.name + ' · v' + v.version + '. Assign this version when ready.');
    });
    const pack = { schema: 'epis-team/1', name: cfg.name, team: cfg.team };
    async function readFile(f) {
        if (!f || !ready())
            return;
        await task(async () => {
            if (f.size > 250000)
                throw Error('Team files must be smaller than 250 KB.');
            let pack;
            try {
                pack = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await f.arrayBuffer()));
            }
            catch {
                throw Error('Choose a UTF-8 Wizard TXT or team JSON containing valid JSON.');
            }
            if (/\.txt$/i.test(f.name) || pack?.schema === 'epis-wizard/1') {
                if (!wizardImport)
                    throw Error('Restart the app to enable Wizard TXT import.');
                const v = await rosterRequest('applyWizard', { pack, ...(project ? { id: project.id, rev: project.rev } : {}) });
                open(v);
                say('Saved ' + v.name + ' · v' + v.version + (project ? ' and assigned all six roles to this study.' : ' in the team library.'));
                await Promise.all([load(), onImport()]);
            }
            else {
                open(await rosterRequest('importTeam', { pack }), true);
                say('Imported for review. Save as a new team to keep it.');
            }
        });
    }
    const input = (title, k, rows = 0) => React.createElement("label", null,
        title,
        rows ? React.createElement("textarea", { rows: rows, value: a[k], onChange: e => edit({ [k]: e.target.value }) }) : React.createElement("input", { value: a[k], onChange: e => edit({ [k]: e.target.value }) }));
    return React.createElement("fieldset", { className: "draftroom", disabled: pending },
        React.createElement("small", null, project ? 'PROJECT · ' + project.title + ' / ' + (project.roster ? project.roster.name + ' v' + project.roster.version : 'Project roster') : 'TEAM LIBRARY'),
        React.createElement("details", { open: true },
            React.createElement("summary", null, "Transfer a team"),
            React.createElement("p", null,
                "Choose a Wizard TXT to save all six roles",
                project ? ' and assign them to this study immediately. Current results and reviews move to history, and used calls remain counted.' : '. Open a study when you are ready to assign the team.',
                " Team JSON opens as an editable draft."),
            ver && !dirty && React.createElement("a", { download: "epis-team.json", href: 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(pack, null, 2)) }, "Export saved version \u2193"),
            React.createElement("label", null,
                "Import Wizard TXT or team JSON",
                React.createElement("input", { disabled: locked, type: "file", accept: ".json,.txt,text/plain,application/json", onChange: e => { readFile(e.target.files[0]); e.target.value = ''; } }))),
        React.createElement("div", { className: "pair" },
            React.createElement("label", null,
                "Start from a template",
                React.createElement("select", { value: "", onChange: e => { if (e.target.value !== '' && ready())
                        open(structuredClone(lib.templates[+e.target.value]), true); } },
                    React.createElement("option", { disabled: true, value: "" }, "Choose discipline"),
                    lib.templates.map((t, j) => React.createElement("option", { key: j, value: j }, t.name)))),
            React.createElement("label", null,
                "Saved teams and versions",
                React.createElement("select", { value: ver, onChange: e => { const v = lib.versions.find(t => t.rid + '#' + t.version === e.target.value); if (v && ready())
                        task(async () => open(await rosterRequest('getTeam', v))); } },
                    React.createElement("option", { value: "", disabled: true }, "Open a saved team"),
                    lib.versions.map(v => React.createElement("option", { key: v.rid + v.version, value: v.rid + '#' + v.version },
                        v.name,
                        " \u00B7 v",
                        v.version,
                        " / ",
                        v.rid.slice(0, 5)))))),
        React.createElement("label", null,
            "Team name",
            React.createElement("input", { maxLength: 100, value: cfg.name, onChange: e => update({ name: e.target.value }) })),
        React.createElement("div", { className: "links" },
            React.createElement("button", { className: "primary", onClick: save, disabled: !!ver && !dirty }, ver ? 'Save next version' : 'Save team'),
            React.createElement("button", { onClick: () => open({ name: cfg.name + ' copy', team: structuredClone(cfg.team) }, true) }, "Duplicate"),
            project && React.createElement("button", { disabled: locked || !ver || dirty || assigned, onClick: () => { if (confirm('Assign ' + cfg.name + ' v' + cfg.version + ' to ' + project.title + '? Current results and reviews move to history. Used calls remain counted.'))
                    onAssign(cfg); } }, assigned && !dirty ? 'Assigned to this project' : 'Assign to project')),
        React.createElement("small", null,
            dirty ? 'UNSAVED EDITS' : ver ? 'SAVED · V' + cfg.version : 'NEW TEAM',
            " \u00B7 ",
            blank ? blank + ' models unset · team runs blocked' : '6 models selected · access checked at runtime'),
        notice && React.createElement("p", { role: "status", className: "warn" }, notice),
        React.createElement("div", { className: "roster" }, cfg.team.map((t, j) => React.createElement("button", { key: j, "aria-pressed": i === j, className: i === j ? 'active' : '', onClick: () => focus(j) },
            React.createElement("small", null,
                "0",
                j + 1,
                " / ",
                lang === 'Game' ? positions[j] : t.role),
            React.createElement("b", null, t.name || 'Unnamed'),
            React.createElement("small", null, t.specialization)))),
        React.createElement("article", null,
            React.createElement("h2", null,
                "0",
                i + 1,
                " \u00B7 ",
                a.role),
            React.createElement("p", null, lib.duties[i]),
            React.createElement("div", { className: "pair" },
                input('Agent name', 'name'),
                React.createElement("label", null,
                    "Specialization",
                    React.createElement("input", { list: "specialties", value: a.specialization, onChange: e => edit({ specialization: e.target.value }) }),
                    React.createElement("datalist", { id: "specialties" }, lib.templates.map(t => React.createElement("option", { key: t.name, value: t.team[i].specialization }))))),
            input('Persona', 'persona', 2),
            input('System instructions · core duties stay active', 'instruction', 4),
            React.createElement("div", { className: "pair" },
                React.createElement("label", null,
                    "Provider",
                    React.createElement("select", { value: a.model === '@chatgpt' ? 'codex' : 'local', onChange: e => edit(e.target.value === 'codex' ? { model: '@chatgpt', credential: 'codex-session' } : { model: '', credential: 'none' }) },
                        React.createElement("option", { value: "local" }, "Ollama \u00B7 local"),
                        React.createElement("option", { value: "codex" }, "ChatGPT via Codex"))),
                React.createElement("label", null,
                    "Call budget",
                    React.createElement("input", { type: "number", min: [1, 1, 3, 1, 1, 2][i], step: "1", value: a.budget || '', onChange: e => edit({ budget: Number(e.target.value) }) }))),
            a.model === '@chatgpt' ? React.createElement("p", null, "Model selected by Codex \u00B7 codex-session") : React.createElement("div", { className: "pair" },
                input('Local model ID', 'model'),
                React.createElement("label", null,
                    "Credential reference",
                    React.createElement("select", { value: a.credential, onChange: e => edit({ credential: e.target.value }) }, ['none', 'local-primary', 'local-secondary'].map(v => React.createElement("option", { key: v }, v))))),
            React.createElement("button", { onClick: () => update({ team: cfg.team.map(t => ({ ...t, model: a.model, credential: a.credential })) }) }, "Copy provider and model to all"),
            React.createElement("h2", null, "Context permissions"),
            ['sources', 'results', 'notes'].map((k, j) => React.createElement("label", { key: k, className: "permission" },
                React.createElement("input", { type: "checkbox", disabled: j === 2 ? [2, 5].includes(i) : [2, 4, 5].includes(i), checked: a.access[k], onChange: e => edit({ access: { ...a.access, [k]: e.target.checked } }) }),
                ['Sources and evidence', 'R summaries', 'Recent team messages'][j])),
            React.createElement("small", null, "Reviewers receive evidence and results. The adversary cannot read team messages. The Coach receives all three. Restrictions apply to direct context fields. Messages may quote other material.")));
}
function ProposalImport({ locked, apply }) {
    const [preview, show] = S(null), [error, fail] = S(''), [loading, wait] = S(false);
    async function read(e) {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file)
            return;
        fail('');
        show(null);
        wait(true);
        try {
            if (!/\.txt$/i.test(file.name) || file.size > 256000)
                throw Error('Choose a .txt file up to 256 KB.');
            const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
            const parsed = await rosterRequest('previewProposal', { text });
            show(parsed);
        }
        catch (e) {
            fail(e.message);
        }
        finally {
            wait(false);
        }
    }
    const v = preview?.fields;
    return React.createElement("article", { className: "txtImport" },
        React.createElement("b", null, "Import proposal \u00B7 chattoresearch"),
        React.createElement("p", null, "Choose a UTF-8 text file to preview a new study. Your current studies stay unchanged."),
        React.createElement("label", null,
            "Proposal TXT",
            React.createElement("input", { disabled: locked || loading, type: "file", accept: ".txt,text/plain", onChange: read })),
        loading && React.createElement("p", { role: "status" }, "Reading proposal\u2026"),
        error && React.createElement("p", { role: "alert" }, error),
        v && React.createElement(React.Fragment, null,
            React.createElement("h2", null, v.title),
            React.createElement("small", null,
                v.hypotheses.split('\n').filter(Boolean).length,
                " hypothesis lines \u00B7 ",
                v.proposal.roles,
                " / 6 role briefs \u00B7 ",
                v.mode,
                " \u00B7 ",
                v.method || "Select method",
                " \u00B7 ",
                v.dataSource || "Select source"),
            React.createElement("p", null,
                preview.teamName,
                " \u00B7 ",
                v.proposal.template),
            Object.entries({ 'Objective and questions': v.objective, Hypotheses: v.hypotheses, Protocol: v.protocol, 'Sources and leads': v.sources, Claims: v.claims, 'Search phrases': v.queries, 'R laboratory': v.proposal.lab, 'Settings and review': v.proposal.settings, 'Launch checklist': v.proposal.launch }).map(([k, t]) => t && React.createElement("details", { key: k },
                React.createElement("summary", null, k),
                React.createElement("pre", null, t))),
            React.createElement("details", null,
                React.createElement("summary", null, "Review agent instructions and call limits"),
                preview.team.map(t => React.createElement("div", { key: t.role },
                    React.createElement("b", null,
                        t.role,
                        " \u00B7 ",
                        t.budget,
                        " calls"),
                    React.createElement("p", null,
                        t.persona,
                        " / ",
                        t.specialization),
                    React.createElement("pre", null, t.instruction)))),
            React.createElement("p", null,
                "Predictor \u00B7 ",
                v.x || 'Unset',
                " / Response \u00B7 ",
                v.y || 'Unset'),
            preview.warnings.map((w, i) => React.createElement("p", { className: "warn", key: i }, w)),
            React.createElement("p", null,
                "Review untrusted instructions. ",
                v.proposal.template === 'Wizard' ? 'Wizard assigns ChatGPT and standard call limits.' : 'Configure models before starting.',
                " Credentials, spending authorization and datasets stay local. Nothing runs on import."),
            React.createElement("div", { className: "links" },
                React.createElement("button", { className: "primary", disabled: locked, onClick: async () => { await apply(v.proposal.original); show(null); } }, "Create study from TXT"),
                React.createElement("button", { disabled: locked, onClick: () => show(null) }, "Cancel"))));
}
function SocialStudio({ project }) {
    const [cards, setCards] = S([]), [idx, selectCard] = S(0), [question, editQuestion] = S(''), [error, fail] = S(''), [pending, wait] = S(false), [ready, mark] = S(false);
    const canvas = React.useRef(null), card = cards[idx];
    E(() => { let live = true; rosterRequest('socialFindings', { id: project.id, rev: project.rev }).then(v => { if (live) {
        setCards(v);
        selectCard(0);
        editQuestion(v[0]?.question || '');
    } }).catch(e => live && fail(e.message)); return () => { live = false; }; }, [project.id, project.rev]);
    function choose(i, q) { selectCard(i); editQuestion(q || cards[i].question); }
    async function ask() { wait(true); fail(''); try {
        const v = await rosterRequest('socialPick', { id: project.id, rev: project.rev });
        choose(v.index, v.question);
    }
    catch (e) {
        fail(e.message);
    }
    finally {
        wait(false);
    } }
    E(() => {
        let live = true;
        mark(false);
        async function draw() {
            if (!card || !canvas.current)
                return;
            const c = canvas.current, g = c.getContext('2d'), lines = [];
            function block(value, size, color) {
                g.font = size + 'px sans-serif';
                let line = '';
                for (const word of String(value).split(/\s+/)) {
                    if (g.measureText(line + ' ' + word).width > 940 && line) {
                        lines.push({ line, size, color });
                        line = '';
                    }
                    for (const ch of word) {
                        if (g.measureText(line + ch).width > 940) {
                            lines.push({ line, size, color });
                            line = '';
                        }
                        line += ch;
                    }
                    line += ' ';
                }
                lines.push({ line, size, color }, { line: '', size: 12, color });
            }
            block(card.title, 42, '#91BDFF');
            block(card.finding, 48, '#F1F5FC');
            block(card.scope, 29, '#A6E8F9');
            block(question, 37, '#FFB35C');
            block(card.source, 26, '#A5B7D1');
            let img = null;
            if (card.figure) {
                img = new Image();
                img.src = card.figure;
                await img.decode();
            }
            if (!live)
                return;
            const height = img ? Math.min(760, 940 * img.height / img.width) : 0;
            c.width = 1080;
            c.height = Math.max(640, Math.ceil(135 + height + lines.reduce((n, x) => n + x.size * 1.35, 0)));
            g.fillStyle = '#080F23';
            g.fillRect(0, 0, c.width, c.height);
            g.fillStyle = '#FFB35C';
            g.fillRect(65, 38, 80, 6);
            let y = 82;
            if (img) {
                g.drawImage(img, 65, y, height * img.width / img.height, height);
                y += height + 18;
            }
            for (const item of lines) {
                g.font = item.size + 'px sans-serif';
                g.fillStyle = item.color;
                y += item.size * 1.35;
                g.fillText(item.line, 65, y);
            }
            mark(true);
        }
        draw().catch(() => live && fail('Could not render the saved figure. Choose another finding.'));
        return () => { live = false; };
    }, [card, question]);
    return React.createElement(React.Fragment, null,
        React.createElement("p", null, "Build a shareable PNG from saved study results. You choose what to publish."),
        cards.length ? React.createElement(React.Fragment, null,
            React.createElement("label", null,
                "Finding",
                React.createElement("select", { value: idx, onChange: e => choose(Number(e.target.value)) }, cards.map((v, i) => React.createElement("option", { key: i, value: i },
                    v.title,
                    " \u00B7 ",
                    v.finding.slice(0, 65))))),
            React.createElement("button", { disabled: pending, onClick: ask }, pending ? 'Reviewing findings…' : 'Ask the social editor · 1 separate ChatGPT request'),
            React.createElement("small", null, "The editor reviews up to 40 finding excerpts and suggests a question. Check the wording and source before sharing."),
            React.createElement("label", null,
                "Question on the visual",
                React.createElement("textarea", { maxLength: 240, value: question, onChange: e => editQuestion(e.target.value) })),
            React.createElement("canvas", { ref: canvas, style: { width: '100%', maxWidth: 620, display: 'block' }, "aria-label": card?.title + ' · ' + card?.finding }),
            React.createElement("button", { disabled: !ready, onClick: () => { const a = document.createElement('a'); a.download = 'research-finding.png'; a.href = canvas.current.toDataURL('image/png'); a.click(); } }, "Download PNG")) : React.createElement("p", null, "Available after the study has R method results or a sourced, matched or checked quotation."),
        error && React.createElement("p", { role: "alert" }, error));
}
function QuickGuide({ go, hasProject }) {
    const [autonomous, showAutonomous] = S(false);
    const steps = [
        ['Define the study', 'Import a proposal TXT or fill in the title and objective. Choose a research method and save.', 1],
        ['Collect material', 'Quantitative and mixed studies need a CSV. Internet search delegates file and column selection to the agents. For offline data, upload a CSV and enter two different numeric columns. Other modes use sources instead.', 8],
        ['Evidence status', 'Agents find literature leads and assess limitations. R checks exact quotations against retrieved passages. Reviewers assess their meaning. You can inspect the leads after the draft is generated; manual evidence entry is optional.', 7],
        ['Build the team', 'Import a Wizard TXT in Draft room, or customize a built-in template. Saved team versions can be reused across studies.', 2],
        ['Review your settings', 'Manual mode advances one task at a time. Supervised mode pauses at checkpoints. The autonomous launch is covered in the second guide.', 15]
    ];
    const launch = [
        ['Create or import a study', 'Select New, or choose a Proposal TXT and select Create study from TXT. Review the question, hypotheses, protocol and method.', 1],
        ['Set up data and sources', 'For quantitative or mixed methods, choose Internet search or upload a CSV in R laboratory and identify two different numeric columns. For evidence studies, review the scope and public search terms.', 8],
        ['Check the six roles and connection', 'A Study TXT already assigns its Wizard team. To replace it, choose a Wizard TXT in Draft room. Check that the ChatGPT dot is green when any role uses ChatGPT.', 2],
        ['Review your limits', 'Allow nine remaining model calls within Settings. If adaptive review is enabled, the app may use up to two extra calls within your limits. Review the displayed cost before starting.', 15],
        ['Start research', 'Open Command centre, resolve the highlighted setup items and select Start research. Follow Activity for progress or a request for input.', 0],
        ['Read and download the draft', 'When Draft ready appears, select Download PDF in Activity. Review sources, limitations and independent challenges before approving the findings.', 0]
    ];
    return React.createElement(React.Fragment, null,
        React.createElement("nav", { className: "links", "aria-label": "Guide pages" },
            React.createElement("button", { "aria-pressed": !autonomous, onClick: () => showAutonomous(false) }, "Studio basics"),
            React.createElement("button", { "aria-pressed": autonomous, onClick: () => showAutonomous(true) }, "Full autonomous research")),
        React.createElement("section", { "aria-label": autonomous ? 'Full autonomous research' : 'Studio basics' },
            React.createElement("h2", null, autonomous ? 'Launch a full autonomous study' : 'From a research question to a study'),
            !hasProject && React.createElement("button", { onClick: () => go(0) }, "Start an investigation \u2192"),
            (autonomous ? launch : steps).map(([title, body, to], i) => React.createElement("article", { className: "guideStep", key: title },
                React.createElement("small", null, i + 1),
                React.createElement("div", null,
                    React.createElement("b", null, title),
                    React.createElement("p", null, body),
                    (hasProject || to === 2) && React.createElement("button", { onClick: () => go(to) },
                        "Open ",
                        pages[to],
                        " \u2192"))))));
}
const tips = [
    'See what is ready, start the team and follow its decisions.',
    'Define the question, evidence requirements and stopping rules.',
    'Choose specialists, review permissions and import a Wizard team.',
    'Ask one scientist a focused question. Each request uses a call.',
    'Inspect task order, dependencies and decisions after a restart.',
    'Specify competing predictions and what would disprove each one.',
    'Find publication records. A listing alone cannot support a claim.',
    'Inspect exact quotations, source links and independent judgments.',
    'Attach local data and choose the columns R should analyse.',
    'Read estimates, uncertainty, diagnostics and the limits of each result.',
    'Review objections to the theory, methods and evidence.',
    'Choose the paper format, inspect citations and preview the PDF.',
    'Record a final assessment after reviewing the three challenges.',
    'Open earlier revisions or branch from a preserved study.',
    'Check project usage and the calls consumed by each position.',
    'Set spending limits, reading size, display theme and run mode.',
    'Follow the steps from a research idea to a downloadable report.',
    'Explore saved findings with a separate visual editor and export a PNG for sharing.'
];
const hints = { title: 'Name the topic, setting and period without assuming a result.', objective: 'State the main question and define the population or cases.', hypotheses: 'Use one prediction per line starting with H1, H2 and so on. These IDs connect claims to evidence.', protocol: 'Define inclusion criteria, methods, sources of bias and a stopping rule before analysis.', discussion: 'Explain the findings and uncertainty in your own words.', sources: 'List original documents with persistent links and locators.', x: 'Choose the explanatory variable from your CSV.', y: 'Choose the measured outcome from your CSV.' };
function Help({ tip }) {
    return React.createElement("button", { type: "button", className: "explain", "aria-label": tip, title: tip, onClick: e => { e.preventDefault(); e.currentTarget.focus(); } }, "?");
}
function Journey({ p, nav }) {
    const tasks = p.flow?.tasks || [];
    const stages = [['Plan', 1, ['plan']], ['Sources', 7, ['scout', 'theory', 'audit']], ['Analyse', 9, ['analysis', 'fit']], ['Review', 10, ['challenge1', 'challenge2', 'challenge3']], ['Report', 11, ['synthesis', 'report']]];
    return React.createElement("nav", { className: "journey", "aria-label": "Study progress" }, stages.map(([label, to, keys], i) => {
        const group = tasks.filter(t => keys.includes(t.key) || (i === 3 && t.key.startsWith('extra-')));
        const count = group.filter(t => t.status === 'COMPLETED').length;
        const problem = group.some(t => ['BLOCKED', 'FAILED', 'WAITING_FOR_INPUT', 'CANCELLED'].includes(t.status));
        const done = group.length > 0 && count === group.length;
        const live = group.some(t => ['RUNNING', 'READY'].includes(t.status));
        return React.createElement("button", { key: label, title: tips[to], onClick: () => nav(to), className: problem ? 'problem' : done ? 'done' : live ? 'live' : '' },
            React.createElement("b", null, label),
            React.createElement("progress", { max: group.length || 1, value: count }),
            React.createElement("small", null, problem ? 'Inspect' : done ? 'Done' : live ? 'Active' : group.length ? count + ' / ' + group.length : 'Waiting'));
    }));
}
function wizardOf(name, team) {
    return { schema: 'epis-wizard/1', name: name.slice(0, 100), agents: team.map(({ name, persona, specialization, instruction }, i) => ({ position: ['safelane', 'mid', 'offlane', 'soft support', 'support', 'coach'][i], name, persona: persona || name, specialization: specialization || positions[i], instruction })) };
}
function downloadText(name, data) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'text/plain;charset=utf-8' }));
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
function Transfer({ p, method, source, notify }) {
    const wizard = wizardOf(p.roster?.name || p.title + ' team', p.team);
    const study = { method, dataSource: source, template: p.template || 'Research article', citationStyle: p.citationStyle || 'Numbered' };
    for (const k of ['title', 'objective', 'hypotheses', 'protocol', 'dataQuery', 'queries', 'sources', 'claims', 'x', 'y'])
        study[k] = p[k] || '';
    study.lab = p.proposal?.lab || '';
    study.launch = p.proposal?.launch || '';
    async function send(teamOnly) {
        try {
            const data = teamOnly ? wizard : { schema: 'epis-study/2', study, wizard };
            if (teamOnly)
                await rosterRequest('importTeam', { pack: wizard });
            else
                await rosterRequest('previewProposal', { text: JSON.stringify(data, null, 2) });
            downloadText(teamOnly ? 'EPIS-Wizard.txt' : 'EPIS-Study.txt', data);
        }
        catch (e) {
            notify(e.message);
        }
    }
    return React.createElement("div", { className: "links" },
        React.createElement("button", { onClick: () => send(false), title: "Export all proposal fields and the six specialist briefs in one TXT. Offline CSV files stay local." }, "Export study + team \u2193"),
        React.createElement("button", { onClick: () => send(true), title: "Reusable six-role briefs with standard ChatGPT defaults. Model secrets and spending permissions are excluded." }, "Wizard team TXT \u2193"));
}
function SentenceReview({ p, act, busy }) {
    const items = p.flow?.manuscript?.sentences;
    if (!items?.length)
        return null;
    return React.createElement("article", null,
        React.createElement("h2", null, "Sentence review"),
        React.createElement("p", null, "Check cited statements against their sources. Replacing a sentence creates a new PDF revision with the exact quotation and resets director review. No model calls."),
        items.map(s => React.createElement("details", { key: s.number, className: "sentenceRow" },
            React.createElement("summary", null,
                s.number,
                " \u00B7 ",
                s.status,
                " \u00B7 ",
                s.text.slice(0, 65)),
            React.createElement("p", null, s.text),
            s.reason && React.createElement("p", null, s.reason),
            s.ids.map(id => { const v = p.evidence?.find(v => v.id === id && v.machineMatched && v.relation !== 'Withdrawn'); return v ? React.createElement("div", { key: id },
                React.createElement("blockquote", null, v.quote),
                React.createElement("small", null, v.source),
                s.status !== 'Exact excerpt' && React.createElement("button", { disabled: busy || !p.flow.closed || !p.autoLaunch, onClick: () => act('repairSentence', { number: s.number, claim: id, hash: s.hash }) }, "Replace sentence with this quote and rebuild PDF")) : React.createElement("p", { key: id, className: "warn" },
                "Missing source ",
                id); }))));
}
function PaperSettings({ p, change }) {
    return React.createElement("div", { className: "pair" },
        React.createElement("label", { title: "Controls the emphasis and ordering of your R manuscript." },
            "Publication template",
            React.createElement("select", { value: p.template || 'Research article', onChange: e => change({ template: e.target.value }) }, ['Research article', 'Evidence brief', 'Technical report'].map(x => React.createElement("option", { key: x }, x)))),
        React.createElement("label", { title: "Order metadata records numerically or alphabetically by title and year." },
            "Bibliography style",
            React.createElement("select", { value: p.citationStyle || 'Numbered', onChange: e => change({ citationStyle: e.target.value }) },
                React.createElement("option", null, "Numbered"),
                React.createElement("option", null, "Title-year"))));
}
const blueprint = [
    ['00', 'Scientific purpose', 'Give the director a way to test an idea, trace its evidence and expose uncertainty.', 'A local workspace connects the question, protocol, evidence, analysis and review.'],
    ['01', 'Command studio', 'Make a long investigation easy to navigate.', 'Stage indicators, setup checks and a live activity panel show progress.'],
    ['02', 'Draft room', 'Give six specialists distinct duties.', 'Versioned teams carry role instructions, access rules and call allocations.'],
    ['03', 'Orchestration', 'Coordinate dependent work and retain it across interruptions.', 'A local task ledger records attempts, reservations, replies and decisions.'],
    ['04', 'R laboratory', 'Make the numerical work reproducible.', 'R runs twice and the app compares results and report page counts.'],
    ['05', 'Evidence review', 'Test competing explanations against the source material.', 'Passage matching and independent assessments expose gaps and disagreement.'],
    ['06', 'Publication', 'Keep a readable manuscript connected to its inputs.', 'R produces a PDF, an archive and a record of claim dependencies.'],
    ['07', 'Verification', 'Check failures as well as successful runs.', 'Controlled tests exercise imports, spending limits, cancellation, restart and report generation.']
];
const history42 = [
    ['Dec 18', 'Build a personal research studio', 'Set up local storage, six configurable roles, project history, an R worker and a browser interface.'],
    ['Dec 18', 'Connect a model and preserve progress', 'Added account checks, saved teams, task dependencies, bounded retries and revision history.'],
    ['Dec 18–19', 'Import study proposals and launch autonomously', 'Added proposal preview, method selection, automatic data search and an explicit launch action.'],
    ['Dec 18–19', 'Repair incomplete reports', 'Corrected multipage PDF output and reorganized the manuscript around methods, evidence and limitations.'],
    ['Dec 19 · 06:18', 'Audit the engine against the blueprint', 'Added bounded full-text retrieval, source snapshots and exact quotation checks in R.'],
    ['Dec 19 · 14:12', 'Make results and blockers easier to find', 'Moved report downloads into Activity and linked readiness warnings to the relevant controls.'],
    ['Dec 19 · 15:33', 'Extend the analysis and publication pipeline', 'Added method-specific R work, structured judgments, Coach priorities and claim dependencies.'],
    ['Dec 19 · 16:07', 'Expand analysis, review and team transfer', 'Added model comparisons, coding, screening, pooling, citation checks and a reusable Wizard team.'],
    ['Dec 19 · 16:29', 'Prepare a clean start and explain autonomous launch', 'Specified a fresh workspace, one-step team assignment and a second guide page.'],
    ['Dec 19 · 16:30', 'Apply the reset and verify imports', 'Cleared test research, retained built-in templates and checked six-role persistence after restart.'],
    ['Dec 19 · 17:05', 'Preserve the studio palette', 'Recorded the navy canvas, blue navigation and orange emphasis as the visual standard.'],
    ['Dec 19 · 17:41', 'Delete studies and prepare social visuals', 'Added per-study deletion and a separate editor for source-labelled images.'],
    ['Dec 19 · 17:48', 'Bring the portable build up to date', 'Aligned the saved package with the Study and Wizard TXT formats.'],
    ['Dec 19 · 18:02', 'Continue after a public dataset search fails', 'Added a reproducible synthetic illustration with explicit labels in the report.'],
    ['Dec 20 · 00:12', 'Investigate an interrupted review', 'Restored the local service and identified an unresolved provider request.'],
    ['Dec 20 · 00:14', 'Look for the missing reply', 'Checked saved revisions and found no recoverable response. The request stayed unresolved.'],
    ['Dec 20 · 00:19', 'Improve recovery and show available usage', 'Saved replies before processing, added quota waits and displayed account limits. An authorized replacement completed the review.'],
    ['Dec 20 · 00:41', 'Explain the studio and publish its source', 'Added this home page, process diagrams, a development record and a GitHub link.']
];
const mechanisms = [
    ['Research workflow', 'The Coach sets the protocol. Independent work can run in parallel before the final synthesis.', [
            ['Coach plan', 'Scout + theory', 'Evidence audit', 'R analysis'],
            ['R analysis', 'Interpretation + three challenges', 'Synthesis', 'PDF + archive']
        ]],
    ['Six roles', 'The independent reviewer challenges theory, empirical validity and evidence integrity in order.', [
            ['Coach', 'Scout finds sources', 'Curator checks passages'],
            ['Theory proposes alternatives', 'Analyst reads R results', 'Reviewer challenges claims']
        ]],
    ['Study and team transfer', 'A Study file already includes its team. A Wizard file makes that team reusable.', [
            ['Study TXT', 'Preview', 'New study + team'],
            ['Wizard TXT', 'Validate six roles', 'Team library + open study']
        ]],
    ['Data selection', 'The numerical fallback illustrates a null scenario. It cannot answer the empirical question.', [
            ['Public candidates', 'R screens columns', 'Curator selects', 'Observed data'],
            ['No usable candidate', 'Autonomous mode', 'Labelled simulation'],
            ['Local CSV', 'Check numeric columns', 'R analysis']
        ]],
    ['From source to claim', 'An exact text match establishes what the source says. Readers still need to judge its relevance.', [
            ['Search lead', 'Source snapshot', 'Passage', 'Exact match'],
            ['Matched quotation', 'Analyst + reviewer', 'Agreement or dissent', 'Claim record']
        ]],
    ['Analysis and publication', 'The app checks reproducibility and keeps an archive of the inputs and outputs.', [
            ['Inputs', 'R run × 2', 'Compare results', 'Tables + plots'],
            ['Citation check', 'Targeted correction', 'Rebuild PDF', 'Archive']
        ]],
    ['Recovery and spending', 'The app retains uncertain reservations. Automatic retries require confirmed availability and room in the budget.', [
            ['Reserve call', 'Reply received', 'Save immediately', 'Process once'],
            ['Limit rejection', 'Wait for reset', 'Check allowance + budget', 'Resume'],
            ['Unknown outcome', 'Recover reply or authorize replacement', 'Continue'],
            ['Interruption', 'Load checkpoint', 'Verify saved work', 'Resume unfinished steps']
        ]],
    ['Social visual editor', 'The editor runs only on request. The director decides what to share.', [
            ['Saved finding or plot', 'Choose an angle', 'Edit the question', 'Download PNG']
        ]]
];
function Home42({ go, study }) {
    const [section, setSection] = S(0);
    return React.createElement("div", { className: "home42" },
        React.createElement("a", { className: "source42", href: "https://github.com/immenseforest/EPIS-ALE-42", target: "_blank", rel: "noreferrer" }, "Source code \u2197"),
        React.createElement("nav", { "aria-label": "Home sections" }, ['Purpose', 'Process diagrams', 'Documentation'].map((name, i) => React.createElement("button", { key: name, "aria-pressed": section === i, onClick: () => setSection(i) }, name))),
        section === 0 && React.createElement(React.Fragment, null,
            React.createElement("small", null, "PROMPT 00 \u00B7 SCIENTIFIC PURPOSE"),
            React.createElement("h1", null, "EPIS-ALE-42"),
            React.createElement("p", { className: "lead42" }, "A personal research studio for testing an idea against evidence, examining competing explanations and producing a draft you can check."),
            React.createElement("div", { className: "route42" }, ['Plan', 'Sources', 'Analyse', 'Review', 'Report'].map((v, i) => React.createElement("button", { key: v, onClick: () => go(study ? [1, 6, 8, 10, 11][i] : 16) }, v))),
            React.createElement("div", { className: "pair" },
                React.createElement("article", null,
                    React.createElement("b", null, "You direct the investigation"),
                    React.createElement("p", null, "Choose the question, hypotheses, methods and spending limits. Six specialist roles plan the work, seek contrary evidence and challenge the interpretation.")),
                React.createElement("article", null,
                    React.createElement("b", null, "Inspect the evidence"),
                    React.createElement("p", null, "Follow a claim back to a passage, inspect the calculations in R and revisit a saved revision. An inconclusive result is a valid outcome."))),
            React.createElement("article", null,
                React.createElement("b", null, "What a finished draft means"),
                React.createElement("p", null, "Search coverage is limited. A matched quotation can still be misinterpreted. Simulated values illustrate assumptions and cannot establish real-world results. The final judgment belongs to you.")),
            React.createElement("div", { className: "links" },
                React.createElement("button", { className: "primary", onClick: () => go(0) },
                    study ? 'Open command centre' : 'Start an investigation',
                    " \u2192"),
                React.createElement("button", { onClick: () => go(16) }, "Quick guide")),
            React.createElement("small", null, "Purpose reconstructed from the saved blueprint requirements and implementation audit.")),
        section === 1 && React.createElement(React.Fragment, null,
            React.createElement("h1", null, "Process diagrams"),
            mechanisms.map(([title, description, paths]) => React.createElement("article", { key: title },
                React.createElement("h2", null, title),
                paths.map((steps, i) => React.createElement("ol", { className: "flow42", key: i }, steps.map(label => React.createElement("li", { key: label }, label)))),
                React.createElement("p", null, description)))),
        section === 2 && React.createElement(React.Fragment, null,
            React.createElement("h1", null, "Documentation"),
            React.createElement("p", null, "Public summaries of the available development conversations and build records. All times are Toronto time in December 2026. Earlier records preserve dates or ranges only."),
            React.createElement("h2", null, "Blueprint \u00B7 prompts 00\u201307"),
            blueprint.map(([id, name, goal, result]) => React.createElement("details", { key: id },
                React.createElement("summary", null,
                    id,
                    " \u00B7 ",
                    name),
                React.createElement("p", null, goal),
                React.createElement("p", null, result))),
            React.createElement("h2", null, "Development history"),
            React.createElement("div", { className: "history42" }, history42.map(([date, request, outcome]) => React.createElement("article", { key: request },
                React.createElement("time", null, date),
                React.createElement("div", null,
                    React.createElement("b", null, request),
                    React.createElement("p", null, outcome)))))));
}
function Studio() {
    const [db, set] = S({ projects: [], events: [] }), [pid, select] = pref('project', ''), [tab, goto] = S(42), [draft, edit] = S(null), [msg, notify] = S(''), [csv, upload] = S(''), [idx, pick] = S(0), [q, type] = S(''), [theme, toggle] = pref('theme', 'dark'), [size, resize] = pref('size', '14'), [pin, fold] = S(innerWidth > 900), [right, show] = S(innerWidth > 1150), [lang, terms] = pref('roles', 'Game'), [busy, wait] = S(false);
    const [roomOpen, visit] = S(false);
    const [snapshot, inspect] = S(null);
    const [loadedBuild, rememberBuild] = S('');
    const [accountOpen, openAccount] = S(false);
    const [account, setAccount] = S({ state: 'Checking' });
    async function accountAction(op = '') {
        try {
            const response = await fetch(op ? '/action' : '/account', op ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op }) } : {});
            const data = await response.json();
            if (data.error)
                return notify(data.error);
            if (data.stopped) {
                document.body.textContent = 'Preview stopped. Open start.cmd in the extracted EPIS-ALE-42 folder, then refresh this tab.';
                return;
            }
            if (data.version)
                rememberBuild(prev => prev || data.version);
            setAccount(prev => ({ ...prev, ...data }));
        }
        catch {
            setAccount({ state: 'Disconnected' });
            notify('Cannot reach the local account service.');
        }
    }
    E(() => { accountAction(); const t = setInterval(() => accountAction(), 3500); return () => clearInterval(t); }, []);
    const saved = db.projects.find(p => p.id === pid) || db.projects[0], p = draft || saved, running = saved?.status === 'Running';
    async function refresh() { try {
        const res = await fetch('/state');
        const v = await res.json();
        set({ ...v, projects: v.projects.filter(p => !(p.status !== 'Running' && (!p.flow || p.flow.closed) && (p.demo))) });
    }
    catch {
        notify('Local server disconnected. Reopen start.cmd.');
    } }
    E(() => { refresh(); let t = setInterval(refresh, running ? 1000 : 3000); return () => clearInterval(t); }, [running]);
    async function act(op, data = {}) {
        if (draft && op !== 'save')
            return notify('Save or discard edits first.');
        wait(true);
        notify('');
        try {
            const r = await fetch('/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: p?.id, rev: p?.rev, op, ...data }) }), v = await r.json();
            if (v.error)
                throw Error(v.error);
            if (op === 'snapshot') {
                inspect(v);
                return;
            }
            inspect(null);
            await refresh();
            select(v.id);
            edit(null);
            upload('');
            type('');
            if (op === 'deleteEntry') {
                goto(0);
                visit(false);
                notify('Study deleted.');
            }
            if (op === 'importProposal') {
                visit(false);
                goto(1);
                notify('Imported. Start research will save the proposal and launch the autonomous team.');
            }
            if (['create', 'branch'].includes(op))
                goto(op === 'branch' || data.demo ? 0 : 1);
            if (op === 'analyse') {
                goto(9);
                show(true);
            }
        }
        catch (e) {
            notify(e.message);
        }
        finally {
            wait(false);
        }
    }
    const importer = () => React.createElement(ProposalImport, { locked: busy || !!draft, apply: text => act('importProposal', { text }) });
    const excerpt = (label, text) => text ? React.createElement("details", { className: "importNotes" },
        React.createElement("summary", null, label),
        React.createElement("pre", null, text)) : null;
    const change = (v) => edit({ ...p, ...v }), team = (v) => change({ team: p.team.map((a, i) => i === idx ? { ...a, ...v } : a) });
    const field = (label, k, rows = 0) => React.createElement("label", { title: hints[k] || label },
        label,
        " ",
        hints[k] && React.createElement(Help, { tip: hints[k] }),
        rows ? React.createElement("textarea", { rows: rows, value: p[k] || '', onChange: e => change({ [k]: e.target.value }) }) : React.createElement("input", { value: p[k] || '', onChange: e => change({ [k]: e.target.value }) }));
    const nav = (n) => { if (n === 2)
        visit(true); document.querySelector('main')?.scrollTo(0, 0); goto(n); notify(''); if (innerWidth < 900)
        fold(false); };
    const files = (key) => React.createElement("div", { className: "links" }, ['manuscript.pdf', 'reproduce.zip', 'diagnostics.csv', 'estimates.csv', 'results.json', 'lab.R', 'session.txt'].filter(v => (key !== p.output || !['manuscript.pdf', 'reproduce.zip'].includes(v)) && (numeric || !v.endsWith('.csv'))).map(f => React.createElement("a", { key: f, href: '/files/' + key + '/' + f, download: f },
        f,
        " \u2193")));
    const log = db.events.filter(e => e.pid === p?.id), a = p?.team[idx];
    const roster = () => React.createElement("div", { className: "roster" }, p.team.map((t, i) => React.createElement("button", { key: i, className: idx === i ? 'active' : '', onClick: () => { pick(i); if (tab !== 2)
            nav(3); } },
        React.createElement("b", null,
            "0",
            i + 1,
            "\u3000",
            t.name),
        React.createElement("small", null, lang === 'Game' ? positions[i] : t.role))));
    const feed = () => React.createElement(React.Fragment, null,
        p.notes.slice().reverse().map((n, i) => React.createElement("article", { key: i },
            React.createElement("b", null, n.who),
            React.createElement("small", null, new Date(n.time).toLocaleString()),
            React.createElement("p", null, n.text))),
        !p.notes.length && React.createElement("p", null, "Activity appears after your first action."));
    const f = p?.flow, finalTask = f?.tasks.at(-1), draftReady = !!(!running && p?.autoLaunch && p.output && f && f.closed !== 'CANCELLED' && finalTask?.key === 'report' && ['COMPLETED', 'REVIEW_REQUIRED'].includes(finalTask.status) && finalTask.output?.artifact === p.output && f.tasks.slice(0, -1).every(t => t.status === 'COMPLETED')), active = f && !f.closed && !draftReady;
    const control = (op) => act(op, { flowId: f?.id });
    const method = p?.method || 'Quantitative', numeric = ['Quantitative', 'Mixed methods'].includes(method);
    const source = p?.dataSource || (p?.raw ? 'Offline upload' : 'Internet search'), internet = numeric && source === 'Internet search' && !p?.demo;
    const needsData = numeric && !internet && p && !p.demo && (!p.raw || p.dataOrigin === 'Internet search') && !csv;
    const supported = !!db.methods;
    const methodMenu = () => React.createElement("article", { className: "methodMenu" },
        React.createElement("small", null, "STUDY DESIGN"),
        React.createElement("label", null,
            "Research method",
            React.createElement("select", { disabled: !supported || active || running, value: method, onChange: e => { upload(''); change({ method: e.target.value, protocol: p.protocol === 'Exploratory linear regression. Retain all observations and report uncertainty.' && !['Quantitative', 'Mixed methods'].includes(e.target.value) ? db.methods?.[e.target.value] : p.protocol }); } }, Object.keys(db.methods || { 'Quantitative': 1, 'Qualitative': 1, 'Historical-comparative': 1, 'Mixed methods': 1, 'Theoretical': 1, 'Systematic literature review': 1 }).map(m => React.createElement("option", { key: m }, m)))),
        React.createElement("p", null, db.methods?.[method]),
        method === 'Systematic literature review' && React.createElement("details", { open: true },
            React.createElement("summary", null, "Optional meta-analysis"),
            React.createElement("p", null, "Upload an eligibility log with one row per study. Use MD, SMD, logOR or logRR and matching standard errors. Mark eligible as yes, no or unclear. Mark independent as yes only for independent samples."),
            React.createElement("code", null, "study,effect,se,measure,outcome,eligible,reason,independent"),
            React.createElement("label", null,
                "Study effects CSV \u00B7 ",
                csv ? 'Ready to save' : p.effects && !p.clearEffects ? 'Attached' : 'Optional',
                React.createElement("input", { type: "file", accept: ".csv", onChange: e => { const file = e.target.files[0]; if (!file || file.size > 10000000)
                        return notify('Choose a CSV under 10 MB'); const reader = new FileReader(); reader.onload = () => { upload(String(reader.result).split(',')[1]); change({ clearEffects: false }); }; reader.readAsDataURL(file); } })),
            (csv || p.effects) && React.createElement("button", { onClick: () => { upload(''); change({ clearEffects: true }); } }, "Remove effects from next revision")),
        numeric ? React.createElement(React.Fragment, null,
            React.createElement("b", null, "Numerical dataset"),
            React.createElement("div", { className: "links" }, ['Internet search', 'Offline upload'].map(v => React.createElement("button", { type: "button", disabled: running || active, key: v, className: source === v ? 'primary' : '', "aria-pressed": source === v, onClick: () => { upload(''); change({ dataSource: v, demo: false }); } }, v))),
            internet ? React.createElement(React.Fragment, null,
                React.createElement("p", null, "The Coach prepares keywords. The Scout compares public Zenodo CSV files and relevant World Bank indicators. R checks the data and the Curator selects a file and columns. If no usable dataset is found, Autonomous mode continues with a labelled synthetic null scenario. Simulated values cannot establish a real-world finding."),
                React.createElement("label", null,
                    "Optional public search keywords",
                    React.createElement("input", { disabled: running || active, maxLength: 180, placeholder: "Leave blank for Coach selection", value: p.dataQuery || '', onChange: e => change({ dataQuery: e.target.value }) })),
                React.createElement("small", null, "Search terms go to Zenodo; selected indicator codes may go to the World Bank. R processes up to five files locally. Agents receive metadata and summaries.")) : React.createElement("p", null,
                p.demo ? 'Synthetic demo selected.' : csv ? 'CSV ready to save.' : needsData ? 'CSV needed.' : 'CSV attached.',
                " ",
                React.createElement("button", { onClick: () => nav(8) }, "Open R laboratory"))) : React.createElement(React.Fragment, null,
            React.createElement("p", null, "No numerical dataset required. R prepares an evidence register. Without checked sources the output is a provisional draft."),
            React.createElement("div", { className: "links" },
                React.createElement("button", { onClick: () => nav(6) }, "Find literature"),
                React.createElement("button", { onClick: () => nav(7) }, "Add evidence"))));
    const missingFields = p && [(!p.title?.trim() || p.title === 'Untitled investigation') && 'title', !p.objective?.trim() && 'objective'].filter(Boolean).join(' and ');
    const missingColumns = numeric && !internet && p && !p.demo && (!p.x?.trim() || !p.y?.trim() || p.x === p.y);
    const unassigned = p?.team.filter(t => !t.model?.trim()).length;
    const canSpend = n => p.calls + n <= p.cap && (p.spent || 0) + n * (p.rate || 0) <= (p.ceiling || 0);
    const available = (i, n) => (p.callsByRole?.[i] || 0) + n <= p.team[i].budget;
    const offline = t => t.model === '@chatgpt' && account.state !== 'Connected';
    const minima = [1, 1, 3, 1, 1, 2];
    const launchTeam = p?.team.map((t, i) => ({ ...t, ...(!t.model?.trim() && account.state === 'Connected' ? { model: '@chatgpt', credential: 'codex-session' } : {}), budget: Math.max(t.budget, (p.callsByRole?.[i] || 0) + minima[i] + (p.adaptive && [2, 3, 4].includes(i) ? 1 : 0)) }));
    const roleAdjustments = p?.team.filter((t, i) => t.budget !== launchTeam[i].budget).length || 0;
    const extraReview = !!p?.adaptive && method !== 'Quantitative' && method !== 'Theoretical';
    const maxCalls = extraReview ? (canSpend(11) ? 11 : canSpend(10) ? 10 : 9) : 9;
    const startLock = React.useRef(false);
    async function startResearch() {
        if (startLock.current || busy || running || f)
            return;
        startLock.current = true;
        wait(true);
        notify('');
        const request = async (body) => { const r = await fetch('/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const v = await r.json(); if (v.error || !r.ok)
            throw Error(v.error || 'Request failed'); return v; };
        try {
            const value = { ...p, method, dataSource: source, mode: 'Autonomous', team: launchTeam, autoLaunch: true };
            const needsSave = !!draft || !!csv || p.mode !== 'Autonomous' || p.method !== method || p.dataSource !== source || !!unassigned || !!roleAdjustments || !p.autoLaunch;
            let rev = p.rev;
            if (needsSave) {
                const v = await request({ op: 'save', id: p.id, rev, value, csv });
                const state = await (await fetch('/state')).json(), latest = state.projects.find(x => x.id === p.id);
                if (!latest || latest.status !== 'Ready' || latest.objective !== value.objective || latest.title !== value.title || latest.mode !== 'Autonomous' || latest.team.some((t, i) => t.model !== launchTeam[i].model || t.budget !== launchTeam[i].budget) || (v.rev && latest.rev !== v.rev))
                    throw Error('Project changed during setup. Check its current settings before starting.');
                rev = latest.rev;
                edit(null);
                upload('');
                await refresh();
            }
            await request({ op: 'team', id: p.id, rev });
            await refresh();
            select(p.id);
            goto(0);
        }
        catch (e) {
            notify(e.message);
            await refresh();
        }
        finally {
            wait(false);
            startLock.current = false;
        }
    }
    const checkedEvidence = (p?.evidence || []).filter(v => v.verified && v.relation !== 'Withdrawn').length;
    const sourceLeads = f?.literature?.items || p?.matches || [];
    const acquired = f?.acquisition?.documents || [], matched = (p?.evidence || []).filter(v => v.machineMatched && v.relation !== 'Withdrawn');
    const evidenceGap = !!(p?.results?.register && !checkedEvidence && method !== 'Theoretical');
    const reportAvailable = !!(saved?.output && !running);
    const savedReportUrl = reportAvailable ? '/files/' + saved.output + '/manuscript.pdf' : '';
    const reportDownload = () => reportAvailable ? React.createElement("section", { className: "activityReport", "aria-label": "Research report" },
        React.createElement("b", null, saved?.results?.register && !checkedEvidence && saved.method !== 'Theoretical' ? 'Evidence-limited draft' : 'Research report ready'),
        React.createElement("a", { className: "reportDownload", href: savedReportUrl, download: "manuscript.pdf" }, "Download PDF \u2193"),
        React.createElement("div", { className: "reportLinks" },
            React.createElement("a", { href: savedReportUrl, target: "_blank", rel: "noreferrer" }, "Open PDF"),
            React.createElement("a", { href: '/files/' + saved.output + '/reproduce.zip', download: "reproduce.zip" }, "R archive \u2193")),
        saved.results?.methodResults && React.createElement("div", { className: "reportLinks" },
            React.createElement("a", { href: '/files/' + saved.output + '/manuscript-dependencies.json', download: true }, "Claim trace \u2193"),
            React.createElement("a", { href: '/files/' + saved.output + '/method-results.csv', download: true }, "R methods \u2193")),
        saved.publication && React.createElement("small", null,
            saved.publication.knitr === 'Rendered' ? React.createElement("a", { href: '/files/' + saved.output + '/publication.md', download: true }, "Knitr manuscript \u2193") : 'Knitr unavailable',
            "  \u00B7 ",
            React.createElement("a", { href: '/files/' + saved.output + '/publication-source.tex', download: true }, "LaTeX source \u2193"),
            " \u00B7 ",
            saved.publication.quarto === 'Rendered' ? React.createElement("a", { href: '/files/' + saved.output + '/publication.pdf', download: true }, "Quarto PDF \u2193") : 'Quarto / LaTeX not ready'),
        draft && React.createElement("small", null, "Saved revision only \u00B7 unsaved edits are not included.")) : null;
    const reportReady = () => draftReady ? React.createElement("article", { className: "finishedReport" },
        React.createElement("b", null, evidenceGap ? "Evidence-limited report ready" : "Research draft ready"),
        React.createElement("p", null,
            "All workflow tasks finished. ",
            React.createElement("button", { className: "inlineAction", onClick: () => show(true) }, "View report in Activity \u2192")),
        evidenceGap && React.createElement("div", { className: "evidenceNotice" },
            React.createElement("b", null, "Evidence limitation - not a task for you"),
            React.createElement("p", null,
                sourceLeads.length,
                " literature leads, ",
                acquired.length,
                " retrieved source documents, ",
                matched.length,
                " R-matched quotations; no director-checked claims. The document is provisional. No registry entry is required to download it."),
            React.createElement("button", { onClick: () => nav(7) }, "View evidence status"))) : null;
    const sourceAccessIssue = !!p && (internet || (method !== 'Quantitative' && method !== 'Theoretical')) && (p.team[3].access?.sources === false || p.team[4].access?.notes === false || (method !== 'Quantitative' && p.team[0].access?.sources === false));
    const issues = [];
    if (p && !f && !running) {
        if (!supported || !db.autoLaunch || db.engine !== 2)
            issues.push({ tab: 15, text: 'Restart updated engine' });
        if (missingFields)
            issues.push({ tab: 1, text: 'Missing ' + missingFields });
        if (needsData)
            issues.push({ tab: 8, text: 'Attach CSV' });
        if (missingColumns)
            issues.push({ tab: 8, text: 'Choose distinct R columns' });
        if (sourceAccessIssue)
            issues.push({ tab: 2, text: 'Check Scout, Curator and analyst permissions' });
        if ((unassigned && account.state !== 'Connected') || p.team.some(offline))
            issues.push({ tab: 15, text: 'Connect ChatGPT or configure models' });
        if (![p.cap, p.rate || 0, p.ceiling || 0].every(n => Number.isSafeInteger(n) && n >= 0) || !canSpend(9))
            issues.push({ tab: 15, text: 'Check research budget' });
    }
    if (active && !running) {
        const pending = f.tasks.filter(t => ['WAITING_FOR_INPUT', 'FAILED'].includes(t.status));
        if (pending.length)
            issues.push({ tab: 0, text: pending.some(t => t.status === 'WAITING_FOR_INPUT') ? 'Workflow needs input' : 'Workflow task failed' });
        else if (p.status === 'Blocked')
            issues.push({ tab: 0, text: 'Workflow blocked — inspect task history' });
    }
    if (draft && !issues.some(x => x.tab === 1) && f)
        issues.push({ tab: 1, text: 'Save or discard unsaved edits' });
    const firstIssue = issues[0];
    E(() => {
        const annotations = { 'Research log': 'Read timestamped actions, decisions and errors.', 'Method-specific R outputs': 'Inspect calculated measures with their scope and limitations.', 'Adaptive Coach allocation': 'Inspect what ran first, the dependencies and any extra checks.', 'Research team': 'Select a role to inspect its instructions and responsibilities.', 'Review status': 'Three independent challenges inform the optional director assessment.', 'Research objective': 'Read the saved scope and questions.', 'Transfer a team': 'Reuse a Wizard TXT or a complete JSON configuration.', 'STUDY DESIGN': 'Pick the method that determines data collection and the R analysis.' };
        for (const el of document.querySelectorAll('main h2,main h3,main summary,main article>b,main label,main small,.feed h2')) {
            if (el.title)
                continue;
            const name = el.firstChild?.textContent?.trim() || '';
            if (!name || name.length > 90)
                continue;
            el.title = annotations[name] || (/^(COMPLETED|PENDING|RUNNING|READY|FAILED)/.test(name) ? 'Open this task to see dependencies, outputs and decision history.' : tips[tab]);
        }
    });
    E(() => { if (draftReady)
        show(true); }, [draftReady, p?.id]);
    const run = () => {
        const limits = issues.some(x => x.text === 'Check research budget');
        const dataIssue = needsData || missingColumns;
        const access = sourceAccessIssue;
        const setup = issues.length > 0;
        return React.createElement(React.Fragment, null,
            reportReady(),
            !f && React.createElement("article", { className: "launchPanel" },
                React.createElement("button", { className: "primary launchStudy", disabled: busy || running || !!setup, onClick: startResearch }, busy ? 'Preparing research…' : 'START RESEARCH'),
                React.createElement("p", { className: "launchCaption" },
                    "Autonomous \u00B7 6 agents \u00B7 ",
                    maxCalls > 9 ? '9–' + maxCalls : '9',
                    " model calls \u00B7 2 R stages \u00B7 academic PDF"),
                React.createElement("small", null,
                    setup ? 'Complete the items below to start.' : 'One click saves your proposal and runs the entire workflow.',
                    " Up to ",
                    p.calls + maxCalls,
                    " / ",
                    p.cap,
                    " total calls after launch. ",
                    (p.rate || 0) * maxCalls,
                    " cents at configured rate."),
                !!unassigned && account.state === 'Connected' && React.createElement("small", null,
                    "Automatically assign ChatGPT to ",
                    unassigned,
                    " unconfigured roles."),
                !!roleAdjustments && React.createElement("small", null,
                    "Allocate the remaining required calls to ",
                    roleAdjustments,
                    " ",
                    roleAdjustments === 1 ? 'role' : 'roles',
                    " within the existing project cap; no increase to the project spending limit."),
                !db.autoLaunch && React.createElement("p", null, "New engine ready. Double-click start.cmd from Windows, then reload to enable autonomous research with automatic literature discovery."),
                access && React.createElement("p", null,
                    "Enable Scout sources and Curator notes; evidence studies also need analyst source access. ",
                    React.createElement("button", { onClick: () => nav(2) }, "Draft room")),
                missingFields && React.createElement("p", null,
                    "Missing ",
                    missingFields,
                    ". ",
                    React.createElement("button", { onClick: () => nav(1) }, "Complete proposal")),
                dataIssue && React.createElement("p", null,
                    needsData ? 'Offline mode needs a CSV. Switch to Internet search for automatic selection.' : 'Choose distinct predictor and response columns.',
                    " ",
                    React.createElement("button", { onClick: () => nav(8) }, "R laboratory")),
                (!!unassigned && account.state !== 'Connected' || p.team.some(offline)) && React.createElement("p", null,
                    "Connect ChatGPT or configure local models. ",
                    React.createElement("button", { onClick: () => openAccount(true) }, "ChatGPT connection")),
                limits && React.createElement("p", null,
                    "Insufficient remaining call or spending limit. ",
                    React.createElement("button", { onClick: () => nav(15) }, "Settings"))),
            React.createElement("div", { className: "links" },
                p.status === 'Waiting for allowance' && React.createElement("article", { role: "status" },
                    React.createElement("b", null, "Waiting for Codex allowance"),
                    React.createElement("p", null,
                        "Automatic resume after access returns. ",
                        f.tasks.filter(t => t.status === 'QUOTA_WAIT').map(t => t.history.at(-1).reason).join(' ')),
                    React.createElement("button", { onClick: () => control('pause') }, "Pause automatic resume")),
                active && !running && ['Paused', 'Blocked'].includes(p.status) && React.createElement("button", { className: "primary launchStudy", disabled: busy, onClick: () => control('team') }, "Resume workflow"),
                running && React.createElement("button", { disabled: !!f?.pauseRequested, onClick: () => control('pause') }, f?.pauseRequested ? 'Pausing after current work' : 'Pause'),
                active && React.createElement("button", { disabled: busy || f.cancelRequested, onClick: () => confirm('Cancel unfinished tasks? Reservations and checkpoints stay in history.') && control('cancel') }, "Cancel workflow")),
            p.status === 'Blocked' && React.createElement("p", { role: "alert" }, p.notes.at(-1)?.text),
            !f && React.createElement("details", { className: "workflow" },
                React.createElement("summary", null,
                    "Workflow plan \u00B7 ",
                    maxCalls > 9 ? '11–' + (maxCalls + 2) : '11',
                    " tasks \u00B7 ",
                    maxCalls > 9 ? '9–' + maxCalls : '9',
                    " model calls \u00B7 2 R stages"),
                React.createElement("p", null,
                    "Up to two tasks run together. The agents complete independent review and produce a provisional PDF; final scientific approval is not assumed. Estimated reservation \u00B7 ",
                    (p.rate || 0) * maxCalls,
                    " cents at your configured rate."),
                db.graph?.map(([k, i, deps, label]) => React.createElement("div", { key: k, className: "taskRow" },
                    React.createElement("small", null,
                        k,
                        " \u00B7 ",
                        i < 0 ? 'R' : p.team[i].name),
                    " ",
                    !numeric && k === "analysis" ? "Index evidence with R" : !numeric && k === "fit" ? "Assess source coverage" : label,
                    React.createElement("br", null),
                    React.createElement("small", null,
                        "Requires ",
                        deps.join(' + ') || 'objective')))),
            f?.selection && React.createElement("article", null,
                React.createElement("b", null,
                    "Curator selection \u00B7 ",
                    f.selection.file),
                React.createElement("p", null, f.selection.reason),
                React.createElement("p", null,
                    f.selection.x,
                    " \u2192 ",
                    f.selection.y),
                !f.selection.synthetic && React.createElement("a", { href: f.selection.link || 'https://zenodo.org/records/' + f.selection.id, target: "_blank", rel: "noreferrer" }, "View source")),
            f && React.createElement("section", { className: "workflow" },
                React.createElement("h2", null,
                    "Workflow \u00B7 ",
                    draftReady ? 'Finished' : p.status),
                React.createElement("p", { "aria-live": "polite" },
                    f.tasks.filter(t => t.status === 'COMPLETED' || (draftReady && t.key === 'report')).length,
                    " / ",
                    f.tasks.length,
                    " complete \u00B7 ",
                    p.calls,
                    " / ",
                    p.cap,
                    " calls \u00B7 ",
                    p.spent || 0,
                    " / ",
                    p.ceiling || 0,
                    " cents reserved"),
                draftReady ? React.createElement("p", null, "Execution complete. The report is available in Activity; source verification and scientific approval are separate.") : f.closed && React.createElement("p", null, "Save a new project revision to start a new workflow. Earlier records remain in Research timeline."),
                f.allocation?.adaptations?.length > 0 && React.createElement("details", null,
                    React.createElement("summary", null, "Adaptive Coach allocation"),
                    f.allocation.adaptations.map((a, i) => React.createElement("p", { key: i }, a.reason))),
                f.protocol && React.createElement("article", null,
                    React.createElement("b", null, "Coach protocol"),
                    React.createElement("p", null, f.protocol.question),
                    React.createElement("p", null, f.protocol.method),
                    React.createElement("small", null,
                        "Stop when \u00B7 ",
                        f.protocol.stoppingRule)),
                active && !running && React.createElement("details", null,
                    React.createElement("summary", null, "Adjust project limits"),
                    React.createElement("form", { onSubmit: e => { e.preventDefault(); const v = new FormData(e.currentTarget); act('limits', { cap: Number(v.get('cap')), ceiling: Number(v.get('ceiling')) }); } },
                        React.createElement("label", null,
                            "Total calls",
                            React.createElement("input", { name: "cap", type: "number", min: p.calls, defaultValue: p.cap })),
                        React.createElement("label", null,
                            "Total cents",
                            React.createElement("input", { name: "ceiling", type: "number", min: p.spent || 0, defaultValue: p.ceiling || 0 })),
                        React.createElement("button", null, "Update limits"))),
                f.tasks.map((t, i) => React.createElement("div", { className: "taskRow", key: t.id },
                    React.createElement("details", null,
                        React.createElement("summary", null,
                            React.createElement("small", null, draftReady && t.key === 'report' ? 'PDF READY' : t.status),
                            " ",
                            i + 1,
                            " \u00B7 ",
                            t.agent,
                            " / ",
                            draftReady && t.key === 'report' ? 'Academic PDF generated' : t.required),
                        React.createElement("p", null, t.assignment),
                        React.createElement("p", null,
                            "Requires \u00B7 ",
                            t.dependencies.map(k => f.tasks.find(v => v.id === k).key).join(', ') || 'Project objective'),
                        React.createElement("p", null,
                            t.criteria,
                            " \u00B7 ",
                            t.review),
                        t.i < 0 && t.output ? files(t.output.artifact) : React.createElement("p", null, t.output),
                        React.createElement("details", null,
                            React.createElement("summary", null, "Task record and history"),
                            React.createElement("pre", null, JSON.stringify(t, null, 2)))),
                    ['WAITING_FOR_INPUT', 'FAILED'].includes(t.status) && !running && React.createElement(React.Fragment, null,
                        React.createElement("p", { role: "alert" }, t.history.at(-1).reason),
                        t.status === 'WAITING_FOR_INPUT' && React.createElement("form", { onSubmit: e => { e.preventDefault(); act('resolve', { task: t.id, reply: new FormData(e.currentTarget).get('reply') }); } },
                            React.createElement("label", null,
                                t.invalid ? 'Correct the Coach JSON. Include question, method, stoppingRule and assignments keyed 0 through 4.' : 'Paste the original response from provider history. Do not retry a fulfilled call.',
                                React.createElement("textarea", { name: "reply", required: true, defaultValue: t.invalid || '' })),
                            React.createElement("button", { disabled: busy }, "Record response")),
                        t.call?.state === 'UNKNOWN' && !t.invalid && t.attempts < t.budget.attempts && React.createElement("button", { disabled: busy, onClick: () => { if (confirm('The original request may have completed. Authorize one replacement within the project cap and retain the earlier reservation?'))
                                act('resolve', { task: t.id, replaceUnknown: true }); } }, "Authorize replacement"),
                        !t.invalid && t.call?.state !== 'RECEIVED' && t.attempts < t.budget.attempts && React.createElement("button", { disabled: busy, onClick: () => { if (!t.call || confirm('Have you verified the provider did not complete this call? A retry reserves another call.'))
                                act('resolve', { task: t.id, confirmUnfulfilled: true }); } }, "Prepare retry")))),
                !draftReady && ['Review required', 'Draft complete'].includes(p.status) && React.createElement("button", { onClick: () => nav(10) }, "Optional director review"),
                React.createElement("details", null,
                    React.createElement("summary", null,
                        "Message ledger \u00B7 ",
                        f.messages.length),
                    React.createElement("pre", null, JSON.stringify(f.messages, null, 2)))));
    };
    const methodDetail = () => Array.isArray(p.results?.methodResults) && React.createElement("article", null,
        React.createElement("h2", null, "Method-specific R outputs"),
        p.results.methodFigure && React.createElement("img", { src: '/files/' + p.output + '/method-figure.png', alt: "R numerical experiment" }),
        p.results.methodResults.map((r, i) => React.createElement("div", { key: i, className: "taskRow" },
            React.createElement("b", null, r.Metric),
            React.createElement("p", null,
                r.Value,
                " \u00B7 ",
                r.Scope))));
    const result = () => p.output && p.results?.register ? React.createElement(React.Fragment, null,
        React.createElement("article", null,
            React.createElement("b", null, p.method === 'Theoretical' ? 'R theoretical results' : 'R evidence-coverage results'),
            React.createElement("p", null, p.results.summary),
            React.createElement("p", null, p.results.warning),
            p.method !== 'Theoretical' && React.createElement(React.Fragment, null,
                React.createElement("img", { alt: "R-generated evidence collection status", src: '/files/' + p.output + '/figure.png', onError: e => e.currentTarget.style.display = 'none' }),
                React.createElement("small", null, "Evidence coverage is not a historical finding."))),
        methodDetail(),
        files(p.output)) : p.output ? React.createElement(React.Fragment, null,
        React.createElement("article", null,
            React.createElement("b", null, "R \u00B7 matched across two runs"),
            React.createElement("p", null, p.results.summary),
            React.createElement("p", { className: "warn" }, p.results.warning),
            React.createElement("img", { alt: "R scatterplot and fitted line", src: '/files/' + p.output + '/figure.png' }),
            React.createElement("small", null,
                "SHA-256 \u00B7 ",
                p.results.hash)),
        methodDetail(),
        files(p.output)) : React.createElement("article", null, running ? 'Working…' : 'No current report. Run R after saving your inputs.');
    const settings = React.createElement(React.Fragment, null,
        React.createElement("label", null,
            "Reading size",
            React.createElement("select", { value: size, onChange: e => resize(e.target.value) }, [12, 14, 17].map(n => React.createElement("option", { key: n }, n)))),
        React.createElement("label", null,
            "Role names",
            React.createElement("select", { value: lang, onChange: e => terms(e.target.value) },
                React.createElement("option", null, "Game"),
                React.createElement("option", null, "Academic"))),
        React.createElement("button", { onClick: () => toggle(theme === 'dark' ? 'light' : 'dark') }, "Switch theme"));
    const windows = account.usage?.windows || [];
    const duration = w => w.minutes === 10080 ? 'Week' : w.minutes % 60 === 0 ? w.minutes / 60 + 'h' : w.minutes + 'm';
    const resetLabel = w => w.reset ? new Date(w.reset).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'unavailable';
    const connect = () => React.createElement("article", null,
        React.createElement("b", null,
            "ChatGPT via Codex \u00B7 ",
            account.state),
        account.state === 'Connected' && React.createElement("section", { className: "quotaDetail" },
            React.createElement("b", null, "Signed-in Codex allowance"),
            windows.length ? windows.map(w => React.createElement("p", { key: w.minutes },
                duration(w),
                " \u00B7 ",
                w.remaining,
                "% left \u00B7 resets ",
                resetLabel(w))) : React.createElement("p", null, "Allowance unavailable"),
            React.createElement("small", null,
                "Project reservations \u00B7 ",
                p?.calls || 0,
                " / ",
                p?.cap ?? '—')),
        account.managed && account.state !== 'Connected' && React.createElement("p", null, "To use your Windows Codex session, double-click start.cmd in the updated app folder. It will switch the idle preview to your local session. Then choose Check connection."),
        account.detail && React.createElement("p", { className: "warn" }, account.detail),
        account.managed && account.state === 'Network restricted' && React.createElement("button", { onClick: () => accountAction('stopPreview') }, "Stop preview for local restart"),
        React.createElement("p", null, "Uses your signed-in Codex allowance. Requests include study text, source notes and R summaries. Raw CSV files stay local."),
        React.createElement("div", { className: "links" },
            account.state !== 'Connected' && React.createElement("button", { className: "primary", disabled: ['Waiting for sign-in', 'Checking network'].includes(account.state), onClick: () => accountAction('login') }, "Sign in with ChatGPT"),
            account.link && React.createElement("a", { href: account.link, target: "_blank", rel: "noreferrer" }, "Continue sign-in \u2197"),
            React.createElement("button", { onClick: () => accountAction('check') }, "Check connection"),
            account.state === 'Connected' && p && React.createElement(React.Fragment, null,
                React.createElement("button", { disabled: busy || running || !!draft, onClick: () => act('save', { value: { ...p, team: p.team.map(t => ({ ...t, model: '@chatgpt', credential: 'codex-session' })) } }) }, "Use for all six \u00B7 resets reviews"),
                a.model === '@chatgpt' && React.createElement("button", { disabled: running || busy, onClick: () => act('ask', { i: idx, question: 'State your role and one limitation of this research proposal.' }) },
                    "Test ",
                    a.name,
                    " \u00B7 1 call"))));
    function content() {
        switch (tab) {
            case 16: return React.createElement(QuickGuide, { go: nav, hasProject: true });
            case 0: return React.createElement(React.Fragment, null,
                React.createElement("div", { className: "links" },
                    React.createElement("button", { onClick: () => nav(1) },
                        method,
                        " \u00B7 Change method"),
                    React.createElement("button", { onClick: () => nav(16) }, "Quick guide \u2192")),
                React.createElement("small", null,
                    p.demo ? 'SYNTHETIC STUDY · SEED 42' : 'LOCAL PROJECT',
                    " / REV ",
                    p.rev),
                React.createElement("h1", { title: tips[0] }, p.title),
                React.createElement(Journey, { p: p, nav: nav }),
                run(),
                React.createElement("details", { className: "importNotes" },
                    React.createElement("summary", null, "Research objective"),
                    React.createElement("p", null, p.objective || 'Define your research question in Research proposal.')),
                React.createElement("h2", null, "Research team"),
                roster(),
                React.createElement("h2", null, "Review status"),
                React.createElement("div", { className: "row" }, rounds.map((r, i) => React.createElement("button", { key: i, onClick: () => nav(10) },
                    r,
                    React.createElement("small", null, p.reviews[i])))),
                result());
            case 1: return React.createElement(React.Fragment, null,
                methodMenu(),
                method !== 'Quantitative' && method !== 'Theoretical' && React.createElement("article", null,
                    React.createElement("label", { title: "The Coach can assign an additional source check and a sentence-level review using unreserved calls." },
                        React.createElement("input", { type: "checkbox", checked: !!p.adaptive, disabled: running || !!active, onChange: e => change({ adaptive: e.target.checked }) }),
                        " Adaptive review \u00B7 up to two extra calls"),
                    React.createElement("p", null, "Uses spare project and role allowances for evidence gaps, disagreements and cited sentences. Required reviews keep their budget.")),
                React.createElement(Transfer, { p: p, method: method, source: source, notify: notify }),
                importer(),
                excerpt("Imported launch checklist", p.proposal?.launch),
                excerpt("Original TXT · all sections", p.proposal?.original),
                field('Study title', 'title'),
                field('Objective and questions', 'objective', 4),
                field('Hypotheses · one per line', 'hypotheses', 5),
                field('Protocol and stopping rules', 'protocol', 5),
                run());
            case 2: return null;
            case 3: return React.createElement(React.Fragment, null,
                roster(),
                React.createElement("h2", null,
                    a.name,
                    " / ",
                    a.role),
                React.createElement("p", null, a.instruction),
                React.createElement("textarea", { value: q, onChange: e => type(e.target.value), placeholder: "Ask for a challenge, explanation or revised approach" }),
                React.createElement("button", { disabled: !q || running || busy, onClick: () => act('ask', { i: idx, question: q }) },
                    "Ask ",
                    a.name),
                " ",
                React.createElement("button", { disabled: !q, onClick: () => act('note', { text: q }) }, "Record note"),
                run(),
                feed());
            case 17: return React.createElement(SocialStudio, { key: p.id, project: saved });
            case 4:
            case 13: return React.createElement(React.Fragment, null,
                tab === 13 && React.createElement("article", null,
                    React.createElement("h2", null, "Delete this study"),
                    React.createElement("p", null, "Removes this entry, its revision history and its unshared output files. Other studies and library teams are kept."),
                    React.createElement("button", { disabled: !!draft || busy || running || !!active, onClick: () => { if (confirm('Permanently delete “' + p.title + '” and its history?'))
                            act('deleteEntry'); } }, "Delete study\u2026")),
                snapshot && React.createElement("article", null,
                    React.createElement("small", null,
                        "REV ",
                        snapshot.rev,
                        " \u00B7 ",
                        snapshot.status),
                    React.createElement("h2", null, snapshot.title),
                    React.createElement("p", null, snapshot.objective),
                    React.createElement("p", null, snapshot.protocol),
                    React.createElement("p", null, snapshot.results?.summary),
                    snapshot.output && files(snapshot.output),
                    React.createElement("details", null,
                        React.createElement("summary", null, "Full revision"),
                        React.createElement("pre", { style: { whiteSpace: 'pre-wrap' } }, JSON.stringify(snapshot, null, 2)))),
                log.map(e => React.createElement("article", { key: e.rev },
                    React.createElement("small", null,
                        new Date(e.stamp).toLocaleString(),
                        " \u00B7 REV ",
                        e.rev),
                    React.createElement("b", null, e.event),
                    " ",
                    React.createElement("button", { onClick: () => act('snapshot', { from: e.rev }) }, "Inspect"),
                    " ",
                    React.createElement("button", { onClick: () => act('branch', { from: e.rev }) }, "Branch here"))));
            case 5: return React.createElement(React.Fragment, null,
                field('Competing hypotheses', 'hypotheses', 6),
                field('Predictions, falsifiers and decision rules', 'protocol', 6),
                field('Claim IDs, tests, objections and dispositions', 'claims', 6));
            case 6: return React.createElement(React.Fragment, null,
                field('Saved search phrases · one per line', 'queries', 5),
                p.queries?.split('\n').filter(Boolean).map((line, i) => React.createElement("button", { key: i, onClick: () => type(line) }, line)),
                React.createElement("p", null, "Only your search terms go to Crossref. Results are bibliographic leads. Check the original text before citing."),
                React.createElement("input", { placeholder: "Literature keywords", value: q, onChange: e => type(e.target.value) }),
                React.createElement("button", { disabled: running || !q, onClick: () => act('search', { query: q }) }, "Search Crossref"),
                p.matches?.map(m => React.createElement("article", { key: m.doi },
                    m.title,
                    React.createElement("p", null,
                        React.createElement("a", { target: "_blank", rel: "noreferrer", href: 'https://doi.org/' + encodeURI(m.doi) }, m.doi)),
                    React.createElement("button", { onClick: () => change({ sources: p.sources + '\nUnverified · ' + m.title + ' ' + m.doi }) }, "Add lead"))));
            case 7: return React.createElement(React.Fragment, null,
                reportReady(),
                React.createElement("article", null,
                    React.createElement("h2", null, "Evidence and source status"),
                    React.createElement("p", null, "The agents discovered these bibliographic records. They are source leads, not individually verified claims. No registry entry is required to finish a research draft."),
                    React.createElement("b", null,
                        sourceLeads.length,
                        " literature leads \u00B7 ",
                        checkedEvidence,
                        " checked claims"),
                    sourceLeads.map((m, i) => React.createElement("p", { key: m.doi || i },
                        React.createElement("a", { href: 'https://doi.org/' + encodeURI(m.doi), target: "_blank", rel: "noreferrer" }, m.title),
                        " ",
                        React.createElement("small", null, "Metadata only \u2014 not evidence by itself")))),
                React.createElement("article", null,
                    React.createElement("h2", null, "Retrieved documents"),
                    React.createElement("p", null,
                        acquired.length,
                        " public source documents retrieved; ",
                        matched.length,
                        " exact quotations matched by R. Quotation matching is not proof of the claim."),
                    acquired.map(d => React.createElement("details", { key: d.id },
                        React.createElement("summary", null,
                            d.title,
                            " \u00B7 ",
                            d.provider),
                        React.createElement("p", null, d.scope),
                        React.createElement("a", { href: d.url, target: "_blank", rel: "noreferrer" }, "Open recorded source"),
                        React.createElement("p", null,
                            "SHA-256 ",
                            d.rawHash),
                        d.passages.map(x => React.createElement("article", { key: x.id },
                            React.createElement("small", null, x.locator),
                            React.createElement("p", null, x.text))))),
                    matched.map(v => React.createElement("article", { key: v.id },
                        React.createElement("b", null, v.claim),
                        React.createElement("p", null, v.quote),
                        React.createElement("small", null, v.source),
                        React.createElement("p", null, v.verification),
                        ['fit', 'challenge3'].map(k => { const j = f?.adjudications?.[k]?.claims?.find(x => x.id === v.id); return j ? React.createElement("p", { key: k },
                            k === 'fit' ? 'Analyst' : 'Independent reviewer',
                            ": ",
                            j.verdict,
                            " \u2014 ",
                            j.reason) : null; }))),
                    f?.acquisition?.attempts.filter(x => x.status !== 'RETRIEVED').map((x, i) => React.createElement("small", { key: i },
                        x.provider,
                        ": ",
                        x.status,
                        " \u2014 ",
                        x.reason))),
                React.createElement("details", null,
                    React.createElement("summary", null, "Optional manual evidence editing (creates a new revision)"),
                    React.createElement("p", null, "Only edit if you have independently reviewed the source. Saving changes resets the current report; the earlier report remains in history."),
                    React.createElement("button", { onClick: () => change({ evidence: [...(p.evidence || []), { id: crypto.randomUUID(), claim: '', source: '', relation: 'Inconclusive', verified: false }] }) }, "\uFF0B Record evidence"),
                    p.evidence?.map((v, i) => {
                        const update = patch => change({ evidence: p.evidence.map(t => t.id === v.id ? { ...t, ...patch } : t) });
                        return React.createElement("article", { key: v.id },
                            React.createElement("small", null,
                                "C-",
                                v.id.slice(0, 8)),
                            React.createElement("label", null,
                                "Claim and hypothesis",
                                React.createElement("input", { value: v.claim, onChange: e => update({ claim: e.target.value, verified: false }) })),
                            React.createElement("label", null,
                                "Source, page or execution ID",
                                React.createElement("input", { value: v.source, onChange: e => update({ source: e.target.value, verified: false }) })),
                            React.createElement("select", { value: v.relation, onChange: e => update({ relation: e.target.value, verified: false }) }, ['Supports', 'Contradicts', 'Inconclusive', 'Withdrawn'].map(x => React.createElement("option", { key: x }, x))),
                            React.createElement("button", { disabled: !v.claim.trim() || !v.source.trim(), onClick: () => update({ verified: !v.verified }) }, v.verified ? 'Director checked · undo' : 'Confirm I checked the source'));
                    }),
                    field('Sources · citation, page, DOI and verification status', 'sources', 8),
                    field('Claims · link identifiers to supporting and conflicting evidence', 'claims', 8),
                    p.results && React.createElement("small", null,
                        "Input fingerprint \u00B7 ",
                        p.results.hash)));
            case 8: return React.createElement(React.Fragment, null,
                methodMenu(),
                numeric && !internet && React.createElement(React.Fragment, null,
                    excerpt("Imported R laboratory brief", p.proposal?.lab),
                    React.createElement("p", null,
                        p.demo ? 'Synthetic fixture · 120 observations. Columns time, signal, instrument, exposure.' : p.raw ? 'CSV attached' : 'Attach a CSV with column headers.',
                        " The R worker fits one linear model with an intercept. No rows are dropped."),
                    React.createElement("label", null,
                        "Replace input \u00B7 CSV under 10 MB",
                        React.createElement("input", { type: "file", accept: ".csv", onChange: e => { const f = e.target.files[0]; if (!f || f.size > 10000000)
                                return notify('Choose a CSV under 10 MB'); let reader = new FileReader(); reader.onload = () => { upload(String(reader.result).split(',')[1]); change({ demo: false, sources: ((!p.raw || method === 'Mixed methods') ? p.sources + '\n\n' : '') + 'User CSV · ' + f.name, discussion: 'Interpretation pending.' }); }; reader.readAsDataURL(f); } })),
                    field('Predictor column', 'x'),
                    field('Response column', 'y')),
                run(),
                result());
            case 9: return React.createElement(React.Fragment, null,
                run(),
                result(),
                feed());
            case 10:
            case 12: return React.createElement(React.Fragment, null,
                reportReady(),
                React.createElement("article", null,
                    React.createElement("h2", null, "Optional director assessment"),
                    React.createElement("p", null, "Agent reviews are already recorded. This is not a step required to obtain your PDF. Do not mark evidence integrity Pass without checked claims."),
                    evidenceGap && React.createElement("p", { className: "warn" },
                        "Evidence integrity cannot pass yet. Select Insufficient evidence or leave this assessment unfinished. ",
                        React.createElement("button", { onClick: () => nav(7) }, "View discovered sources"))),
                excerpt("Imported review guidance", p.proposal?.settings),
                rounds.map((r, i) => React.createElement("article", { key: i },
                    React.createElement("small", null,
                        "ROUND 0",
                        i + 1,
                        " \u00B7 ",
                        p.reviews[i]),
                    React.createElement("h2", null, r),
                    React.createElement("p", null, ['Which alternative mechanisms remain plausible?', 'Do the assumptions and diagnostics support this inference?', 'Which claims lack a verified primary source?'][i]),
                    React.createElement("form", { onSubmit: e => { e.preventDefault(); const f = new FormData(e.target); act('review', { i, reason: f.get('reason'), verdict: f.get('verdict') }); } },
                        React.createElement("select", { name: "verdict" }, ['Insufficient evidence', 'Critical defect', 'Major revision', 'Pass'].map(v => React.createElement("option", { key: v, disabled: i === 2 && v === 'Pass' && evidenceGap && method !== 'Theoretical' }, v))),
                        React.createElement("textarea", { required: true, name: "reason", placeholder: "Director assessment and evidence" }),
                        React.createElement("button", { disabled: !p.output || running }, "Record assessment")))),
                React.createElement("p", null, "All three rounds must pass only for internal scientific approval. The PDF is available without that approval."),
                feed());
            case 11: return React.createElement(React.Fragment, null,
                React.createElement(PaperSettings, { p: p, change: change }),
                React.createElement(SentenceReview, { p: p, busy: busy || running || !!draft, act: act }),
                field('Discussion and conclusions', 'discussion', 7),
                field('References', 'sources', 5),
                run(),
                p.output && React.createElement(React.Fragment, null,
                    React.createElement("iframe", { title: "Manuscript PDF", src: '/files/' + p.output + '/manuscript.pdf' }),
                    files(p.output)));
            case 14: return React.createElement(React.Fragment, null,
                React.createElement("h1", null,
                    p.calls,
                    " / ",
                    p.cap,
                    " model calls"),
                p.team.map((t, i) => React.createElement("article", { key: i },
                    t.name,
                    " \u00B7 ",
                    p.callsByRole?.[i] || 0,
                    " of ",
                    t.budget,
                    " calls reserved")),
                React.createElement("p", null, "Failures count toward limits. Actual token costs are unavailable."));
            case 15: return React.createElement(React.Fragment, null,
                excerpt("Imported settings and review brief", p.proposal?.settings),
                settings,
                React.createElement("label", null,
                    "Project call limit",
                    React.createElement("input", { type: "number", min: "0", value: p.cap, onChange: e => change({ cap: Number(e.target.value) }) })),
                React.createElement("label", null,
                    "Estimated maximum cents per call",
                    React.createElement("input", { type: "number", min: "0", value: p.rate || 0, onChange: e => change({ rate: Number(e.target.value) }) })),
                React.createElement("label", null,
                    "Project spending ceiling in cents",
                    React.createElement("input", { type: "number", min: "0", value: p.ceiling || 0, onChange: e => change({ ceiling: Number(e.target.value) }) })),
                React.createElement("p", null, "Reservations use your estimate. Zero tracks only calls. Provider billing is unavailable. Failures still consume reservations."),
                React.createElement("label", null,
                    "Team execution",
                    React.createElement("select", { value: p.mode, onChange: e => change({ mode: e.target.value }) }, ['Manual', 'Supervised', 'Autonomous'].map(s => React.createElement("option", { key: s }, s)))),
                React.createElement("p", null, "Manual runs one step. Supervised pauses after planning, evidence audit and R. Autonomous continues to a draft. Review remains with you."));
        }
    }
    return React.createElement("div", { className: theme, style: { fontSize: size + 'px' } },
        React.createElement("header", null,
            React.createElement("button", { "aria-label": "Toggle navigation", onClick: () => fold(!pin) }, "\u2630"),
            React.createElement("strong", { className: "brand42", title: "Build " + loadedBuild },
                "\u2B21 EPIS-ALE-42 ",
                React.createElement("small", null, loadedBuild.slice(0, 8))),
            React.createElement("a", { className: "github42", href: "https://github.com/immenseforest", target: "_blank", rel: "noreferrer" }, "GitHub \u2197"),
            React.createElement("div", { className: "headerStatus" }, firstIssue ? React.createElement("button", { className: "headerIssue", onClick: () => firstIssue.text.startsWith('Connect ChatGPT') ? openAccount(true) : nav(firstIssue.tab), title: issues.map(v => v.text).join(' · '), "aria-label": issues.map(v => v.text).join(' · ') }, issues.map(v => v.text).join(' · ')) : React.createElement("span", null, draftReady ? 'Draft ready' : p?.status)),
            React.createElement("div", { className: "accountDock", onKeyDown: e => { if (e.key === 'Escape')
                    openAccount(false); } },
                React.createElement("button", { className: "accountButton", "aria-expanded": accountOpen, onClick: () => openAccount(!accountOpen), title: "Check the local ChatGPT session or sign in" },
                    React.createElement("i", { className: account.state === 'Connected' ? 'online' : '' }),
                    "ChatGPT ",
                    React.createElement("b", null, account.state === 'Connected' ? 'Connected' : 'Pending'),
                    windows.map(w => React.createElement("span", { key: w.minutes, className: "quotaMeter", title: duration(w) + ' · ' + w.remaining + '% remaining · resets ' + resetLabel(w) },
                        duration(w),
                        " ",
                        w.remaining,
                        "% left",
                        React.createElement("meter", { min: "0", max: "100", value: w.remaining }))),
                    " \u25BE"),
                accountOpen && React.createElement("section", { className: "accountPanel" },
                    React.createElement("button", { className: "dismiss", "aria-label": "Close connection panel", onClick: () => openAccount(false) }, "\u00D7"),
                    connect())),
            React.createElement("button", { "aria-expanded": right, onClick: () => show(!right) }, "Activity \u25EB")),
        React.createElement("div", { className: "shell" },
            pin && React.createElement("aside", null,
                React.createElement("small", null, "RESEARCH STUDIO"),
                React.createElement("select", { "aria-label": "Project", disabled: !!draft, value: p?.id || '', onChange: e => { select(e.target.value); inspect(null); goto(0); } }, db.projects.map(v => React.createElement("option", { key: v.id, value: v.id }, v.title))),
                React.createElement("div", { className: "row" },
                    React.createElement("button", { onClick: () => act('create') }, "\uFF0B New")),
                React.createElement("button", { className: "homeLink42", "aria-current": tab === 42 ? "page" : undefined, onClick: () => nav(42) }, "42 Home"),
                pages.map((v, i) => React.createElement(React.Fragment, { key: i },
                    [0, 5, 10, 13].includes(i) && React.createElement("small", null, ({ 0: 'PROJECT', 5: 'INVESTIGATION', 10: 'PUBLICATION', 13: 'SYSTEM' })[i]),
                    React.createElement("button", { title: tips[i], className: tab === i ? 'active' : '', onClick: () => nav(i) },
                        String(i).padStart(2, '0'),
                        " ",
                        v,
                        issues.some(x => x.tab === i) && React.createElement("span", { className: "navIssue", title: issues.filter(x => x.tab === i).map(x => x.text).join('; '), "aria-label": "Needs attention" }, "!"))))),
            React.createElement("main", null,
                loadedBuild && account.version && loadedBuild !== account.version && React.createElement("article", { role: "status" },
                    "Update ready. Save any edits, then ",
                    React.createElement("button", { disabled: !!draft || running, onClick: () => location.reload() }, "Load new version")),
                msg && React.createElement("p", { role: "alert" }, msg),
                draft && React.createElement("div", { className: "bar" },
                    React.createElement("button", { className: "primary", disabled: busy || running, onClick: () => act('save', { value: draft, csv, rev: draft.rev }) }, "Save revision"),
                    " ",
                    React.createElement("button", { onClick: () => { edit(null); upload(''); notify(''); } }, "Discard"),
                    " \u00B7 Resets current review"),
                !db.wizardImport && db.methods ? React.createElement("article", { role: "alert" }, "The older server is still active. Double-click start.cmd in the app folder to enable Wizard import and the updated engine.") : null,
                tab === 42 ? React.createElement(Home42, { go: nav, study: !!p }) : !p && tab === 16 ? React.createElement(React.Fragment, null,
                    React.createElement("h1", null, "Quick guide"),
                    React.createElement(QuickGuide, { go: nav })) : !p && tab === 2 ? React.createElement(React.Fragment, null,
                    React.createElement("h1", null, "Draft room"),
                    React.createElement(DraftRoom, { lang: lang, onImport: refresh, wizardImport: db.wizardImport })) : !p ? React.createElement(React.Fragment, null,
                    React.createElement("button", { onClick: () => goto(16) }, "Quick guide"),
                    React.createElement("h1", null, "Start an investigation"),
                    importer(),
                    React.createElement("button", { className: "primary launchStudy", onClick: () => act('create') }, "NEW RESEARCH"),
                    " ") : React.createElement(React.Fragment, null,
                    React.createElement("small", null,
                        "EPIS / ",
                        String(tab).padStart(2, '0'),
                        " / ",
                        pages[tab].toUpperCase()),
                    tab !== 0 && React.createElement("h1", { title: tips[tab] },
                        pages[tab],
                        " ",
                        React.createElement(Help, { tip: tips[tab] })),
                    React.createElement("div", { hidden: tab !== 2 }, roomOpen && !draft ? React.createElement(DraftRoom, { key: p.id, project: p, locked: running || busy || !!active, lang: lang, onImport: refresh, wizardImport: db.wizardImport, onAssign: v => act("assignTeam", { rid: v.rid, version: v.version }) }) : React.createElement("p", null, "Save or discard your project edits to open the Draft Room.")),
                    content())),
            right && p && tab !== 42 && React.createElement("aside", { className: "feed" },
                React.createElement("small", null,
                    "ACTIVITY / ",
                    p.mode.toUpperCase()),
                reportDownload(),
                React.createElement("h2", null, "Research log"),
                React.createElement("button", { onClick: () => nav(3) }, "Contact team \u2192"),
                feed())));
}
ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(Studio, null));
