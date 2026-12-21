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
    ['01', 'Local studio', 'Build a proposal, set up a team and keep earlier versions in the research archive.'],
    ['02', 'Research checks', 'Trace quotes to saved sources. Compare them with alternative explanations. Repeat calculations in R.'],
    ['03', 'Keeping work safe', 'Save replies as they arrive. Pause when a request may already have gone through.'],
    ['04', 'Dotweaver', 'Look for links in public records. Each discovery keeps a separate log and call limit.'],
    ['05', 'Reader reports', 'Open a short illustrated explanation or download the longer PDF with the original plan.']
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
            React.createElement("p", null, "See what each part of the studio does and how the features fit together."),
            React.createElement("h2", null, "Blueprint \u00B7 prompts 00\u201307"),
            blueprint.map(([id, name, goal, result]) => React.createElement("details", { key: id },
                React.createElement("summary", null,
                    id,
                    " \u00B7 ",
                    name),
                React.createElement("p", null, goal),
                React.createElement("p", null, result))),
            React.createElement("h2", null, "Feature milestones"),
            React.createElement("div", { className: "history42" }, history42.map(([date, request, outcome]) => React.createElement("article", { key: request },
                React.createElement("time", null, date),
                React.createElement("div", null,
                    React.createElement("b", null, request),
                    React.createElement("p", null, outcome)))))));
}
function ChartSummary({ info }) {
    return React.createElement(React.Fragment, null,
        React.createElement("p", null, info.reason),
        React.createElement("div", { style: { overflowX: 'auto' } },
            React.createElement("table", null,
                React.createElement("thead", null,
                    React.createElement("tr", null, ['Group', 'n', 'Mean', 'SD', 'Median', 'Q1', 'Q3', 'Outliers'].map(s => React.createElement("th", { key: s }, s)))),
                React.createElement("tbody", null, info.summary.map(r => React.createElement("tr", { key: r.group }, ['group', 'n', 'mean', 'sd', 'median', 'q1', 'q3', 'outliers'].map(k => React.createElement("td", { key: k }, r[k] == null ? '—' : typeof r[k] === 'number' ? Number(r[k].toPrecision(5)) : r[k]))))))),
        React.createElement("p", null, info.test),
        info.technical && React.createElement("details", null,
            React.createElement("summary", null, "How R checked this"),
            React.createElement("p", null, info.technical)));
}
function PlotPanel({ project = null }) {
    const [data, load] = S(null), [fields, setFields] = S([]), [csv, store] = S(''), [source, setSource] = S(''), [error, warn] = S(''), [pending, wait] = S(false), [x, setX] = S(''), [y, setY] = S(''), [design, assume] = S('unknown'), [kind, select] = S('auto'), [synthetic, mark] = S(false);
    async function draw(raw = csv, pid = source, fresh = false) {
        wait(true);
        warn('');
        load(null);
        try {
            const v = await rosterRequest('statChart', { csv: raw, project: pid, x: fresh ? '' : x, y: fresh ? '' : y, design: fresh ? 'unknown' : design, kind: fresh ? 'auto' : kind, synthetic });
            load(v);
            setFields(v.fields);
            setX(v.info.x);
            setY(v.info.y);
        }
        catch (e) {
            warn(e.message);
        }
        finally {
            wait(false);
        }
    }
    function open(raw, pid) {
        store(raw);
        setSource(pid);
        setX('');
        setY('');
        select('auto');
        assume('unknown');
        draw(raw, pid, true);
    }
    return React.createElement("article", { className: "chartPanel" },
        React.createElement("h2", null, "Statistical charts"),
        React.createElement("p", null, "Load a CSV for automatic chart selection. Processing stays on this computer and does not start a research run."),
        React.createElement("fieldset", { disabled: pending },
            React.createElement("div", { className: "row" },
                project && React.createElement("button", { onClick: () => open('', project) }, "Chart saved data"),
                React.createElement("label", null,
                    "CSV file",
                    React.createElement("input", { type: "file", accept: ".csv,text/csv", onChange: async (e) => { const f = e.target.files[0]; if (!f)
                            return; e.target.value = ''; if (f.size > 5000000) {
                            warn('Choose a file up to 5 MB.');
                            return;
                        } open(await f.text(), ''); } }))),
            React.createElement("label", null,
                React.createElement("input", { type: "checkbox", checked: synthetic, onChange: e => { mark(e.target.checked); load(null); } }),
                " Label uploaded data as synthetic"),
            (csv || source) && React.createElement(React.Fragment, null,
                React.createElement("div", { className: "dwGrid" },
                    [['Input or group', x, setX], ['Outcome', y, setY]].map(([name, value, setter]) => React.createElement("label", { key: name },
                        name,
                        React.createElement("input", { list: "plotfields", value: value, placeholder: "Automatic", onChange: e => { setter(e.target.value); load(null); } }))),
                    React.createElement("datalist", { id: "plotfields" }, fields.map(f => React.createElement("option", { key: f, value: f }))),
                    React.createElement("label", null,
                        "Chart",
                        React.createElement("select", { value: kind, onChange: e => { select(e.target.value); load(null); } }, Object.entries({ auto: 'Automatic', groups: 'Box and whiskers', candles: 'OHLC candles', series: 'Time series', scatter: 'Scatter + fit', histogram: 'Histogram' }).map(([k, t]) => React.createElement("option", { key: k, value: k }, t)))),
                    React.createElement("label", null,
                        "Group design",
                        React.createElement("select", { value: design, onChange: e => { assume(e.target.value); load(null); } },
                            React.createElement("option", { value: "unknown" }, "Unknown / dependent"),
                            React.createElement("option", { value: "independent" }, "Independent samples"),
                            React.createElement("option", { value: "equal" }, "Independent, equal variance")))),
                React.createElement("button", { className: "primary", onClick: () => draw() }, "Update chart"),
                " ",
                React.createElement("small", null, "Use group tests only for independent observations with approximately normal errors. Keep paired or repeated measurements descriptive."))),
        pending && React.createElement("p", null, "Rendering in R\u2026"),
        error && React.createElement("p", { role: "alert" }, error),
        data && React.createElement(React.Fragment, null,
            React.createElement("img", { style: { width: '100%' }, src: 'data:image/png;base64,' + data.png, alt: data.info.title + ' · ' + data.info.y }),
            React.createElement("div", { className: "links" }, ['png', 'pdf'].map(ext => React.createElement("a", { key: ext, download: 'EPIS-' + data.info.kind + '.' + ext, href: 'data:' + (ext === 'pdf' ? 'application/pdf' : 'image/png') + ';base64,' + data[ext] },
                "Download ",
                ext.toUpperCase(),
                " \u2193"))),
            React.createElement(ChartSummary, { info: data.info })));
}
function DiscoveryReport({ w, byId }) {
    const m = w.lab;
    if (!m)
        return React.createElement("article", null,
            React.createElement("b", null, "First harvest in progress"),
            React.createElement("p", null, "The report updates automatically after each round. You can close this tab and leave the local server running."));
    const pct = x => x == null ? '—' : (100 * x).toFixed(1) + '%', num = x => x == null ? '—' : x.toFixed(3), weights = xs => xs?.map(v => v.toFixed(2)).join(' / ');
    const e = m.evaluation;
    const lead = w.links.filter(l => l.round === m.round).sort((a, b) => (b.score || 0) - (a.score || 0))[0];
    const cite = id => React.createElement("a", { href: byId[id]?.url, target: "_blank", rel: "noreferrer" },
        byId[id]?.title,
        " \u2197");
    return React.createElement("section", { className: "dwReport" },
        React.createElement("article", null,
            React.createElement("small", null,
                "DIRECTOR\u2019S BRIEF\u3000/\u3000ROUND ",
                m.round,
                "\u3000\u00B7\u3000EXPLORATORY"),
            lead ? React.createElement(React.Fragment, null,
                React.createElement("h2", null, lead.why),
                cite(lead.a),
                "\u3000\u2194\u3000",
                cite(lead.b),
                React.createElement("p", null,
                    React.createElement("b", null, "What could overturn it? "),
                    lead.challenge)) : React.createElement("p", null, "No new source pair passed the link checks this round."),
            m.report && React.createElement("p", null, m.report),
            m.candidates.length > 0 && React.createElement(React.Fragment, null,
                React.createElement("small", null, "RARE SHARED TERMS \u00B7 COMPUTED FROM THE HARVEST"),
                m.candidates.slice(0, 2).map(x => React.createElement("p", { key: x.a + x.b },
                    React.createElement("b", null, x.terms.join(' · ')),
                    React.createElement("br", null),
                    cite(x.a),
                    "\u3000\u2194\u3000",
                    cite(x.b))))),
        React.createElement("article", null,
            React.createElement("div", { className: "dwRow" },
                React.createElement("h2", null, "How the harvest is changing"),
                React.createElement("small", null,
                    m.count,
                    " records in this analysis")),
            React.createElement("div", { className: "dwRow" },
                React.createElement("b", null,
                    "\u25CF Description coverage\u3000",
                    pct(m.coverage)),
                React.createElement("span", { style: { color: 'var(--blue)' } },
                    "\u25B2 Catalogue entropy\u3000",
                    pct(m.entropy))),
            React.createElement("img", { alt: "Description coverage and normalized catalogue entropy by round", style: { width: '100%', display: 'block' }, src: 'data:image/png;base64,' + m.chart }),
            React.createElement("small", null, "Round \u00B7 Latest 40 rounds \u00B7 Longer descriptions may still be inaccurate."),
            React.createElement("p", null,
                m.gain,
                " of ",
                m.thin,
                " previously thin descriptions reached 80 characters. ",
                m.delta == null ? 'One more round is needed for a trend.' : 'Catalogue diversity ' + (m.delta < 0 ? 'fell by ' : 'rose by ') + Math.abs(m.delta * 100).toFixed(1) + ' percentage points.'),
            React.createElement("div", { className: "dwGrid" }, [['Recovery k', pct(m.k)], ['Flux J', pct(m.flux)], ['ΔH / round', num(m.delta)], ['∫ C dn', num(m.area)]].map(([a, b]) => React.createElement("div", { key: a },
                React.createElement("small", null, a),
                React.createElement("strong", null, b)))),
            React.createElement("small", null, "Engineering analogy \u00B7 J = k(1 \u2212 C\u2080) per round. C\u2080 is prior description coverage. The reference equilibrium is full coverage. The integral measures coverage in round units. H is Shannon entropy across six catalogues, normalized by log(6).")),
        m.spread && m.distribution && React.createElement("article", null,
            React.createElement("h2", null, "Which catalogues have the thinnest descriptions?"),
            React.createElement("img", { style: { width: '100%' }, alt: "Description lengths by catalogue, with medians, means, sample SD and outliers", src: 'data:image/png;base64,' + m.spread }),
            React.createElement("small", null, "Lengths refer to retrieved excerpts capped at 640 characters. More text does not guarantee accuracy."),
            React.createElement(ChartSummary, { info: m.distribution })),
        React.createElement("article", null,
            React.createElement("small", null, "COEFFICIENT LAB\u3000/\u3000NEXT-ROUND PREDICTIONS"),
            React.createElement("h2", null, "Which pairs will surface together again?"),
            React.createElement("p", null, e ? e.promoted ? 'The challenger beat both comparison scores and was adopted.' : 'The current model was retained.' : m.full ? 'Waiting for a previous forecast to test.' : 'Missing catalogue results. This round is excluded from scoring.'),
            e && React.createElement(React.Fragment, null,
                React.createElement("div", { className: "dwGrid" }, [['Pairs seen again', e.hits + ' / ' + e.count], ['Current model', num(e.champion)], ['Challenger', num(e.candidate)], ['Baseline', num(e.baseline)]].map(([a, b]) => React.createElement("div", { key: a },
                    React.createElement("small", null, a),
                    React.createElement("strong", null, b)))),
                React.createElement("small", null, "Mean squared prediction error \u00B7 lower is better. The baseline uses the previous observed rate with smoothing, initially 0.5.")),
            React.createElement("p", null, "Next round \u00B7 Word overlap / description coverage / different catalogues"),
            React.createElement("div", null,
                "Current\u3000",
                weights(m.leader)),
            React.createElement("div", null,
                "Candidate\u3000",
                weights(m.trial)),
            React.createElement("p", null, m.rationale),
            React.createElement("small", null, "These experimental weights predict rediscovery under this search strategy. They do not measure scientific validity, physical transport or causation.")));
}
function DiscoveryLog({ w, offline }) {
    const [expanded, expand] = S(false);
    const entries = (w.events || []).slice().reverse();
    return React.createElement("article", { className: "dwLog", "aria-label": "Dotweaver progress" },
        React.createElement("div", { className: "dwRow" },
            React.createElement("h2", null, "Live progress"),
            React.createElement("small", null,
                offline ? 'Reconnecting…' : w.busy ? '● Live · updates every 2 seconds' : w.state === 'Scheduled' ? '◷ Waiting for next round' : w.state,
                " \u00B7 Dotweaver only"),
            entries.length > 5 && React.createElement("button", { "aria-expanded": expanded, onClick: () => expand(!expanded) }, expanded ? 'Latest five' : 'Show ' + entries.length + ' events')),
        React.createElement("div", { role: "log", "aria-live": "polite", "aria-relevant": "additions", className: "dwEvents" },
            entries.slice(0, expanded ? 400 : 5).map(e => React.createElement("div", { key: e.seq },
                React.createElement("time", { dateTime: e.at, title: new Date(e.at).toLocaleString() }, new Date(e.at).toLocaleTimeString()),
                React.createElement("b", null,
                    "R",
                    e.round,
                    " \u00B7 ",
                    e.who),
                React.createElement("span", null, e.message))),
            !entries.length && React.createElement("p", null,
                w.phase,
                " \u00B7 Detailed logging begins with the next activity.")),
        w.next && React.createElement("small", null,
            "Next check \u00B7 ",
            new Date(w.next).toLocaleString()));
}
function Discovery({ account, title }) {
    const [brief, prepare] = S(null), [offline, disconnected] = S(false);
    async function importPrompt(file) {
        if (!file)
            return;
        wait(true);
        warn('');
        prepare(null);
        setSeed('');
        try {
            if (file.size > 240000)
                throw Error('Choose a Dotweaver TXT under 240 KB.');
            const b = await rosterRequest('weavePreview', { text: new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()) });
            prepare(b);
            setSeed(b.prompt);
        }
        catch (e) {
            warn(e.message);
        }
        finally {
            wait(false);
        }
    }
    const [loop, continuous] = S(true), [interval, pace] = S(60);
    const [list, setList] = S([]), [key, choose] = S(localStorage.dwLast || ''), [w, setRun] = S(null), [seed, setSeed] = S(''), [rounds, depth] = S(6), [error, warn] = S(''), [pending, wait] = S(false), [focus, zoom] = S(''), [view, show] = S('Connections'), [filter, match] = S(''), [order, sort] = S('Bridges first');
    function select(k) { prepare(null); localStorage.dwLast = k; choose(k); setRun(null); zoom(''); match(''); show('Connections'); warn(''); }
    E(() => {
        let live = true, t;
        async function poll() {
            try {
                const r = await fetch('/discovery');
                if (!r.ok)
                    throw Error();
                const all = await r.json();
                if (!live)
                    return;
                setList(all);
                if (key && !all.some(x => x.id === key)) {
                    select('');
                    return;
                }
                if (key) {
                    const res = await fetch('/discovery/' + key);
                    if (!res.ok)
                        throw Error();
                    const item = await res.json();
                    if (live)
                        setRun(item);
                }
                if (live)
                    disconnected(false);
            }
            catch {
                if (live)
                    disconnected(true);
            }
            if (live)
                t = setTimeout(poll, allRunning() ? 2000 : 5500);
        }
        function allRunning() { return !!key || list.some(v => v.state === 'Running'); }
        poll();
        return () => { live = false; clearTimeout(t); };
    }, [key, pending]);
    async function act(op) {
        wait(true);
        warn('');
        try {
            const x = await rosterRequest(op, { id: key, seed, brief: brief ? { ...brief, prompt: seed } : null, rounds, loop, interval, approve: op === 'weaveStart' });
            if (x.deleted) {
                select('');
                setSeed('');
            }
            else {
                if (key !== x.id)
                    select(x.id);
                setRun(x);
            }
        }
        catch (e) {
            warn(e.message);
        }
        finally {
            wait(false);
        }
    }
    function branch(text) { select(''); setSeed(text.slice(0, 400)); }
    const active = list.find(x => x.state === 'Running' || x.state === 'Scheduled');
    const roles = ['Archivist', 'Pattern hunter', 'Outsider', 'Contrarian'];
    const purposes = ['Find forgotten precursors', 'Spot repeated structures', 'Borrow from distant fields', 'Test rival explanations'];
    const sources = w?.sources || [], links = w?.links || [], byId = Object.fromEntries(sources.map(s => [s.id, s]));
    const counts = {};
    for (const l of links) {
        counts[l.a] = (counts[l.a] || 0) + 1;
        counts[l.b] = (counts[l.b] || 0) + 1;
    }
    const degree = k => counts[k] || 0;
    const nodes = sources.filter(s => degree(s.id)).sort((a, b) => degree(b.id) - degree(a.id)).slice(0, 20);
    const xy = Object.fromEntries(nodes.map((s, i) => { const a = 2 * Math.PI * i / nodes.length; return [s.id, [300 + 226 * Math.cos(a), 144 + 112 * Math.sin(a)]]; }));
    const visible = links.filter(l => (!focus || [l.a, l.b].includes(focus)) && (!filter || [l.why, l.kind, l.challenge, l.by, byId[l.a].title, byId[l.b].title].join(' ').toLowerCase().includes(filter.toLowerCase()))).sort((a, b) => order === 'Newest' ? b.round - a.round : Number(b.cross) - Number(a.cross) || b.round - a.round);
    function source(s) { return React.createElement("a", { href: s.url, target: "_blank", rel: "noreferrer" },
        s.id,
        " \u00B7 ",
        s.title,
        " \u2197"); }
    function download() {
        const body = ['# ' + w.seed, ...(w.lab ? [w.lab.report, 'Round ' + w.lab.round + ' · Description coverage ' + w.lab.coverage + ' · normalized catalogue entropy ' + w.lab.entropy, 'Experimental rediscovery weights (overlap, description coverage, different catalogues) ' + w.lab.leader.join(', '), 'Next candidate ' + w.lab.trial.join(', '), w.lab.rationale, 'Last forecast test ' + JSON.stringify(w.lab.evaluation), ...w.lab.candidates.map(c => c.a + ' ↔ ' + c.b + ' · shared terms ' + c.terms.join(', '))] : []), 'Dotweaver • Exploratory leads from catalogue metadata. Verify against originals.', ...links.map(l => ['## ' + l.kind + ' · ' + l.a + ' ↔ ' + l.b, l.why, 'Challenge — ' + l.challenge, 'Next search — ' + l.next].join('\n\n')), '## Sources', ...sources.map(s => s.id + ' · ' + s.shelf + ' · ' + s.title + '\n' + s.url + '\n' + s.excerpt), '## Assignments', ...w.waves.flatMap(v => v.jobs.map(j => v.n + ' · ' + j.role + ' · ' + j.shelf + ' · ' + j.query + ' · ' + j.state)), '## Discovery progress (latest 400 events)', ...(w.events || []).map(e => e.at + ' · Round ' + e.round + ' · ' + e.who + ' · ' + e.message)].join('\n\n');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([body], { type: 'text/markdown' }));
        a.download = 'Dotweaver-' + w.id.slice(0, 8) + '.md';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }
    return React.createElement("main", { className: "dw" },
        React.createElement("div", null,
            React.createElement("div", { className: "dwRow dwWelcome" },
                React.createElement("div", null,
                    React.createElement("small", null, "DISCOVERY MODE\u3000/\u3000EPIS-ALE-42"),
                    React.createElement("h1", null, "Dotweaver"),
                    React.createElement("p", { className: "dwIntro" }, "Pick two things. Let the team find the missing link.")),
                React.createElement("div", { className: "dwRow" },
                    React.createElement("select", { "aria-label": "Discovery history", value: key, onChange: e => select(e.target.value) },
                        React.createElement("option", { value: "" }, "New discovery"),
                        list.map(x => React.createElement("option", { key: x.id, value: x.id },
                            x.state,
                            " \u00B7 ",
                            x.seed.slice(0, 58)))),
                    key && React.createElement("button", { onClick: () => branch('') }, "\uFF0B New"))),
            error && React.createElement("p", { role: "alert" }, error),
            offline && React.createElement("p", { role: "status" }, "Reconnecting to the local discovery server\u2026"),
            React.createElement("details", null,
                React.createElement("summary", null, "Statistical charts \u00B7 CSV, distributions and candlesticks"),
                React.createElement(PlotPanel, null)),
            !key ? React.createElement(React.Fragment, null,
                React.createElement("p", null, "Start with a question or bring a prompt from a chat."),
                React.createElement("article", null,
                    React.createElement("div", { className: "dwRow dwImport" },
                        React.createElement("div", null,
                            React.createElement("b", null, "chattoresearch \u00B7 Dotweaver TXT"),
                            React.createElement("small", null, "Loads the prompt and four scout briefs. Start once below.")),
                        React.createElement("label", { className: "dwPicker" },
                            "\u2191 Import Dotweaver TXT",
                            React.createElement("input", { "aria-label": "Import Dotweaver TXT", type: "file", disabled: pending, accept: ".txt,text/plain", onChange: e => { const f = e.target.files?.[0]; e.target.value = ''; importPrompt(f); } }))),
                    brief && React.createElement("div", { className: "dwImport" },
                        React.createElement("b", null, "Ready \u00B7 Four scout briefs loaded"),
                        React.createElement("p", null, brief.focus),
                        React.createElement("details", null,
                            React.createElement("summary", null, "Scout assignments"),
                            Object.values(brief.lenses).map((v, i) => React.createElement("p", { key: i },
                                React.createElement("b", null, roles[i]),
                                " \u00B7 ",
                                String(v)))),
                        React.createElement("button", { disabled: pending, onClick: () => { prepare(null); setSeed(''); } }, "Clear import")),
                    React.createElement("div", { className: "row" },
                        React.createElement("button", { "aria-pressed": loop, className: loop ? 'active' : '', onClick: () => continuous(true) }, "\u21BB Continuous"),
                        React.createElement("button", { "aria-pressed": !loop, className: !loop ? 'active' : '', onClick: () => continuous(false) }, "Fixed rounds")),
                    loop && React.createElement("p", null, "The team keeps looking for connections, checks earlier guesses and updates the charts. Close this tab if you like. Leave the local server on. Pause whenever you want."),
                    React.createElement("label", null,
                        "What should the team connect?",
                        React.createElement("textarea", { rows: 3, disabled: pending, maxLength: 400, value: seed, onChange: e => setSeed(e.target.value), placeholder: "What connects railway timetables, bird migration and the invention of time zones?" })),
                    React.createElement("div", { className: "dwRow" },
                        React.createElement("div", { hidden: !!brief || pending },
                            title && React.createElement("button", { onClick: () => setSeed(title.slice(0, 400)) }, "Use study title"),
                            " ",
                            React.createElement("button", { onClick: () => setSeed('What connects medieval water clocks, weaving looms and the first programmable machines?') }, "Try an example")),
                        " ",
                        loop && React.createElement("label", null,
                            "After each round",
                            React.createElement("select", { value: interval, onChange: e => pace(Number(e.target.value)) }, [15, 30, 60, 180, 360].map(t => React.createElement("option", { key: t, value: t },
                                "Wait ",
                                t,
                                " minutes")))),
                        React.createElement("label", null,
                            loop ? 'Sets of 6 calls per day' : 'Search rounds',
                            " ",
                            React.createElement("input", { type: "number", min: "1", max: "30", value: rounds || '', onChange: e => depth(Number(e.target.value)) }))),
                    React.createElement("p", null, "Each round uses a director, up to four scouts and a synthesis call. Search terms go to public sites. ChatGPT receives your topic and the records the team finds. Use public topics only."),
                    React.createElement("div", { className: "dwRow" },
                        React.createElement("button", { className: "primary", disabled: offline || pending || !!active || !seed.trim() || !Number.isInteger(rounds) || rounds < 1 || rounds > 30 || account.state !== 'Connected', onClick: () => act('weaveStart') },
                            loop ? 'Start continuous · up to ' : 'Launch · up to ',
                            rounds * 6,
                            " calls",
                            loop ? ' / 24 h' : '',
                            " \u2192"),
                        React.createElement("small", null,
                            loop ? 'Recurring allowance until paused' : '1–30 rounds',
                            " \u00B7 Account limits apply \u00B7 No academic calls reserved")),
                    account.state !== 'Connected' && React.createElement("p", null, "Connect ChatGPT in the top bar to launch."),
                    active && React.createElement("button", { onClick: () => select(active.id) }, "Open running discovery \u2192")),
                React.createElement("section", { className: "dwFlow" },
                    React.createElement("div", null,
                        React.createElement("b", null, "01\u3000Dotweaver \u00B7 CEO"),
                        React.createElement("p", null, "Chooses four search angles, assigns catalogues and redirects the next round.")),
                    React.createElement("div", { className: "dwGrid" }, roles.map((v, i) => React.createElement("article", { key: v },
                        React.createElement("b", null, v),
                        React.createElement("div", null, purposes[i])))),
                    React.createElement("div", null,
                        React.createElement("b", null, "02\u3000Connect and challenge"),
                        React.createElement("p", null, "Compare records, trace surprising links and ask what might disprove them. Feed the strongest leads into the next round."),
                        loop && React.createElement(React.Fragment, null,
                            React.createElement("b", null, "03\u3000Model and refine"),
                            React.createElement("p", null, "Test transport analogies, entropy and changes over time. Compare new coefficients with the next harvest and automatically update the live report.")))),
                React.createElement("small", null, "OPEN LIBRARY\u3000 /\u3000 CROSSREF\u3000 /\u3000 WIKIPEDIA\u3000 /\u3000 ZENODO\u3000 /\u3000 INTERNET ARCHIVE\u3000 /\u3000 EUROPE PMC")) : !w ? React.createElement("p", null, "Opening discovery\u2026") : React.createElement(React.Fragment, null,
                React.createElement("h2", null, w.seed),
                React.createElement("div", { className: "dwRow" },
                    React.createElement("b", null,
                        w.state,
                        " \u00B7 ",
                        w.phase),
                    React.createElement("div", null,
                        w.busy || w.state === 'Scheduled' ? React.createElement("button", { disabled: pending, onClick: () => act('weavePause') }, w.busy ? 'Pause after batch' : 'Pause loop') : w.state === 'Paused' ? React.createElement("button", { disabled: pending, onClick: () => act('weaveResume') }, "Resume") : null,
                        " ",
                        React.createElement("button", { onClick: download }, "Export notes \u2193"),
                        " ",
                        !w.busy && w.state !== 'Scheduled' && React.createElement("button", { disabled: pending, onClick: () => confirm('Permanently delete this discovery and all its saved records?') && act('weaveDelete') }, "Delete"))),
                React.createElement(DiscoveryLog, { key: w.id, w: w, offline: offline }),
                React.createElement("div", { className: "dwGrid" }, [['Rounds complete', w.loop ? w.done : w.done + ' / ' + w.rounds], ['Records', sources.length], ['Connections', links.length], [w.loop ? 'Calls · rolling 24 h' : 'Call slots', (w.loop ? w.used : w.calls) + ' / ' + w.rounds * 6]].map(([label, v]) => React.createElement("article", { key: label },
                    React.createElement("small", null, label),
                    React.createElement("strong", null, v)))),
                w.loop && React.createElement(React.Fragment, null,
                    w.next && React.createElement("p", null,
                        "Next check \u00B7 ",
                        new Date(w.next).toLocaleString(),
                        " \u00B7 ",
                        w.interval,
                        " min between rounds \u00B7 ",
                        account.state === 'Connected' ? 'Server runs without this tab.' : 'Waiting for ChatGPT sign-in.'),
                    React.createElement(DiscoveryReport, { w: w, byId: byId })),
                React.createElement("p", null, "Exploratory leads from titles, catalogue descriptions and snippets. A link suggests a question, not proof of causation."),
                w.ledger.some(r => ['Uncertain', 'Unreadable', 'Rejected'].includes(r.state)) && React.createElement("p", { role: "alert" }, w.loop ? 'Automatic recovery skips uncertain responses and retries confirmed rejections.' : 'Resume skips uncertain and unreadable calls. Confirmed rejections can be retried.'),
                React.createElement("div", { className: "row" }, ['Connections', 'Records', 'Dispatch'].map(v => React.createElement("button", { key: v, "aria-pressed": v === view, className: v === view ? 'active' : '', onClick: () => show(v) }, v))),
                view === 'Dispatch' ? React.createElement(React.Fragment, null,
                    w.waves.slice().reverse().map(v => React.createElement("article", { key: v.n },
                        React.createElement("h2", null,
                            "Round ",
                            v.n),
                        v.jobs.map(j => React.createElement("p", { key: j.role },
                            React.createElement("b", null,
                                j.role,
                                " \u2192 ",
                                j.shelf),
                            " \u00B7 ",
                            j.state,
                            " ",
                            j.error,
                            " ",
                            j.ids?.join(' '),
                            React.createElement("br", null),
                            j.query,
                            React.createElement("br", null),
                            React.createElement("small", null, j.reason))))),
                    React.createElement("details", null,
                        React.createElement("summary", null, "Call history"),
                        w.ledger.map(r => React.createElement("p", { key: r.key },
                            r.key,
                            " \u00B7 ",
                            r.state,
                            " \u00B7 ",
                            new Date(r.at).toLocaleString())))) : view === 'Records' ? React.createElement(React.Fragment, null,
                    !sources.length && React.createElement("p", null, "No records yet. See Dispatch for searches."),
                    sources.map(s => React.createElement("article", { key: s.id },
                        React.createElement("small", null,
                            s.shelf,
                            " \u00B7 Round ",
                            s.round),
                        source(s),
                        React.createElement("p", null, s.excerpt),
                        degree(s.id) > 0 && React.createElement("button", { onClick: () => { zoom(s.id); show('Connections'); match(''); } },
                            "View ",
                            degree(s.id),
                            " connections")))) : !links.length ? React.createElement("article", null,
                    w.busy ? 'Looking for connections…' : 'No usable links. Inspect the records or try another angle.',
                    " ",
                    React.createElement("button", { onClick: () => show('Dispatch') }, "View dispatch \u2192")) : React.createElement(React.Fragment, null,
                    React.createElement("article", null,
                        React.createElement("small", null,
                            "CONNECTION MAP \u00B7 ",
                            nodes.length,
                            " MOST CONNECTED RECORDS \u00B7 SELECT A DOT TO FILTER"),
                        React.createElement("svg", { viewBox: "0 0 600 290", className: "dwMap", "aria-label": "Record connections" },
                            links.filter(l => xy[l.a] && xy[l.b]).map(l => React.createElement("line", { key: l.pair, x1: xy[l.a][0], y1: xy[l.a][1], x2: xy[l.b][0], y2: xy[l.b][1], stroke: l.cross ? 'var(--orange)' : 'var(--blue)', opacity: focus && !([l.a, l.b].includes(focus)) ? .08 : .65 })),
                            nodes.map(s => React.createElement("g", { key: s.id, role: "button", tabIndex: 0, "aria-label": s.title, transform: 'translate(' + xy[s.id].join(' ') + ')', onClick: () => zoom(focus === s.id ? '' : s.id), onKeyDown: e => { if (e.key === 'Enter')
                                    zoom(focus === s.id ? '' : s.id); } },
                                React.createElement("title", null, s.title),
                                React.createElement("circle", { r: "15", fill: s.id === focus ? 'var(--orange)' : 'var(--panel)', stroke: "var(--blue)" }),
                                React.createElement("text", { textAnchor: "middle", y: "4", fontSize: "11", fill: s.id === focus ? 'var(--bg)' : 'var(--fg)' }, s.id)))),
                        React.createElement("small", null, "Orange connects catalogues \u00B7 Blue stays within one catalogue"),
                        focus && React.createElement("button", { onClick: () => zoom('') },
                            "\u00D7 ",
                            byId[focus]?.title)),
                    React.createElement("div", { className: "dwRow" },
                        React.createElement("input", { "aria-label": "Filter links", placeholder: "Filter links\u2026", value: filter, onChange: e => match(e.target.value) }),
                        React.createElement("small", null,
                            visible.length,
                            " links"),
                        React.createElement("select", { "aria-label": "Order connections", value: order, onChange: e => sort(e.target.value) },
                            React.createElement("option", null, "Bridges first"),
                            React.createElement("option", null, "Newest"))),
                    visible.map(l => React.createElement("article", { key: l.pair },
                        React.createElement("small", null,
                            l.kind,
                            " \u00B7 ",
                            l.by,
                            " \u00B7 Round ",
                            l.round,
                            l.cross ? ' · Cross-catalogue' : ''),
                        React.createElement("h2", null, l.why),
                        React.createElement("div", null,
                            source(byId[l.a]),
                            "\u3000\u2194\u3000",
                            source(byId[l.b])),
                        React.createElement("p", null,
                            React.createElement("b", null, "Challenge\u3000"),
                            l.challenge),
                        l.next && React.createElement("button", { onClick: () => branch(l.next) },
                            "Explore \u2192 ",
                            l.next)))))));
}
function ModelPanel({ connected, closeAccount }) {
    const ref = React.useRef(null), [state, set] = S(null), [draft, edit] = S(null), [busy, wait] = S(false), [error, warn] = S(''), [tab, group] = S('Dotweaver');
    const effort = e => ({ none: 'None', minimal: 'Minimal', low: 'Low', medium: 'Medium', high: 'High', xhigh: 'Extra High', max: 'Max', ultra: 'Ultra' })[e] || e;
    const names = ['Provider default', 'Economy', 'Balanced', 'Deep Research', 'Maximum Intelligence'];
    const descriptions = ['Use the account default without model overrides.', 'Low reasoning when supported.', 'Scale reasoning with the role, from routine lookup to synthesis.', 'Prioritize modelling, strategy and critical review.', 'Highest supported reasoning for each selected model.'];
    async function refresh(force = false) {
        wait(true);
        warn('');
        try {
            const res = await fetch('/models' + (force ? '?refresh=1' : '')), v = await res.json();
            if (!res.ok)
                throw Error(v.error);
            set(v);
            edit(v.policy);
            warn(v.error || '');
        }
        catch (e) {
            warn(e.message);
        }
        finally {
            wait(false);
        }
    }
    E(() => { refresh(); }, [connected]);
    const models = state?.models || [], base = models.find(m => m.default) || models[0], saved = state?.policy;
    const label = saved?.model || base?.id || 'Auto';
    const active = draft && draft.preset !== names[0];
    function pick(preset) {
        edit({ ...draft, preset, model: preset === names[0] ? '' : draft.model || base?.id, overrides: {} });
    }
    function roleRow([id, name]) {
        const specific = draft.overrides[id], model = specific?.model || draft.model;
        const m = models.find(v => v.id === model), choice = specific?.effort || state.suggestions[model]?.[draft.preset]?.[id];
        function change(value) {
            const overrides = { ...draft.overrides };
            if (value)
                overrides[id] = value;
            else
                delete overrides[id];
            edit({ ...draft, overrides });
        }
        return React.createElement("div", { key: id, className: "mpRole" },
            React.createElement("b", null, name),
            React.createElement("select", { "aria-label": name + ' model', value: model, onChange: e => { const model = e.target.value; change({ model, effort: state.suggestions[model][draft.preset][id] }); } },
                !m && React.createElement("option", { value: model }, "Unavailable"),
                models.map(v => React.createElement("option", { key: v.id, value: v.id }, v.name))),
            React.createElement("select", { "aria-label": name + ' reasoning', value: choice || '', onChange: e => change({ model, effort: e.target.value }) },
                !m?.efforts.includes(choice) && React.createElement("option", { value: choice || '' }, "Unavailable"),
                m?.efforts.map(e => React.createElement("option", { key: e, value: e }, effort(e)))),
            React.createElement("button", { disabled: !specific, title: "Restore preset for this role", "aria-label": 'Reset ' + name, onClick: () => change(null) }, "\u21BA"));
    }
    async function save() {
        wait(true);
        warn('');
        try {
            const v = await rosterRequest('setModels', draft);
            set({ ...state, policy: v });
            edit(v);
            ref.current.close();
        }
        catch (e) {
            warn(e.message);
        }
        finally {
            wait(false);
        }
    }
    const custom = Object.keys(saved?.overrides || {}).length;
    return React.createElement(React.Fragment, null,
        React.createElement("button", { className: "mpTrigger", "aria-haspopup": "dialog", title: label + ' · ' + (saved?.preset || 'Models'), onClick: () => { closeAccount(false); ref.current.showModal(); refresh(); } },
            "Models \u25BE ",
            React.createElement("small", null, saved?.model ? (saved.preset === 'Maximum Intelligence' ? 'Maximum' : saved.preset) + (custom ? ' +' + custom : '') : base ? base.name + ' · ' + effort(base.normal) : 'Auto')),
        React.createElement("dialog", { className: "mp", ref: ref, "aria-label": "ChatGPT model settings" },
            React.createElement("div", { className: "mpHead" },
                React.createElement("strong", null, "ChatGPT models"),
                React.createElement("button", { disabled: busy, onClick: () => refresh(true) }, "Refresh list"),
                React.createElement("button", { "aria-label": "Close model settings", onClick: () => ref.current.close() }, "\u00D7")),
            React.createElement("div", { className: "mpBody" },
                error && React.createElement("p", { role: "alert" }, error),
                busy && React.createElement("p", { role: "status" }, "Checking available models\u2026"),
                draft && React.createElement("fieldset", { disabled: busy },
                    React.createElement("small", null,
                        "Account default \u00B7 ",
                        base ? base.name + ' / ' + effort(base.normal) : 'Unavailable'),
                    React.createElement("div", { className: "mpPresets" }, names.map((v, i) => React.createElement("button", { key: v, className: draft.preset === v ? 'active' : '', "aria-pressed": draft.preset === v, disabled: i > 0 && !models.length, onClick: () => pick(v) }, v))),
                    React.createElement("p", null, descriptions[names.indexOf(draft.preset)]),
                    active && React.createElement(React.Fragment, null,
                        React.createElement("label", null,
                            "Team model",
                            React.createElement("select", { "aria-label": "Team model", value: draft.model, onChange: e => edit({ ...draft, model: e.target.value, overrides: {} }) },
                                !models.some(v => v.id === draft.model) && React.createElement("option", { value: draft.model }, "Unavailable"),
                                models.map(v => React.createElement("option", { key: v.id, value: v.id }, v.name)))),
                        React.createElement("small", null, "Changing the preset or team model resets individual overrides."),
                        React.createElement("div", { className: "mpPresets" }, ['Dotweaver', 'Academic', 'Social'].map(v => React.createElement("button", { key: v, className: tab === v ? 'active' : '', onClick: () => group(v) }, v))),
                        state.roles.filter(v => v[2] === tab).map(roleRow)),
                    React.createElement("p", null, "Applies to future ChatGPT calls across this app, including scheduled discoveries. Higher reasoning may use more allowance and take longer. Local models, R and call limits stay unchanged."))),
            React.createElement("div", { className: "mpHead" },
                React.createElement("small", null, "Independent of desktop preferences"),
                React.createElement("button", { className: "primary", disabled: !draft || busy || (active && !models.length), onClick: save }, "Apply settings"))));
}
function Studio() {
    const [workspace, switchMode] = S('Dotweaver'), discovering = workspace === 'Dotweaver';
    const [db, set] = S({ projects: [], events: [] }), [pid, select] = pref('project', ''), [tab, goto] = S(0), [draft, edit] = S(null), [msg, notify] = S(''), [csv, upload] = S(''), [idx, pick] = S(0), [q, type] = S(''), [theme, toggle] = pref('theme', 'dark'), [size, resize] = pref('size', '14'), [pin, fold] = S(innerWidth > 900), [right, show] = S(false), [lang, terms] = pref('roles', 'Game'), [busy, wait] = S(false);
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
            if (op === 'refreshReport') {
                goto(11);
                notify('PDF updated from your saved data. The earlier version is in Research archive.');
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
        p.notes.slice().reverse().map((n, i) => React.createElement("details", { key: i },
            React.createElement("summary", null,
                n.who,
                " \u00B7 ",
                new Date(n.time).toLocaleString()),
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
    const reportAvailable = !!(saved?.output && !running && !active);
    const savedReportUrl = reportAvailable ? '/files/' + saved.output + '/manuscript.pdf' : '';
    const readerUrl = saved?.quickRead ? '/files/' + saved.output + '/quick-read.pdf' : savedReportUrl;
    const fullLabel = saved?.proposal?.original ? 'Full PDF + original plan' : 'Full PDF';
    const reportDownload = () => reportAvailable ? React.createElement("section", { className: "activityReport", "aria-label": "Research report" },
        React.createElement("b", null, saved?.results?.register && !checkedEvidence && saved.method !== 'Theoretical' ? 'Evidence-limited draft' : 'Research report ready'),
        React.createElement("a", { className: "reportDownload", href: readerUrl, download: saved.quickRead ? "quick-read.pdf" : "manuscript.pdf" },
            saved.quickRead ? "Quick read" : "Download PDF",
            " \u2193"),
        React.createElement("div", { className: "reportLinks" },
            React.createElement("a", { href: savedReportUrl, target: "_blank", rel: "noreferrer" },
                fullLabel,
                " \u2197"),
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
    const reportReady = () => reportAvailable ? React.createElement("article", { className: "readerCard" },
        React.createElement("small", null, saved.results?.synthetic ? 'SIMULATED DATA　/　PRACTICE ONLY' : evidenceGap ? 'OPEN QUESTION' : 'YOUR REPORT'),
        React.createElement("h2", null, saved.readerBrief?.question || saved.title),
        React.createElement("p", { className: "readerAnswer" }, saved.results?.synthetic ? 'We still don’t know. The numbers came from a simulation. They can show how the chart works, but they can’t answer this question.' : evidenceGap ? 'There isn’t enough checked evidence to answer this yet.' : saved.readerBrief?.explanation || 'Read the short version first. The details are in the PDF.'),
        saved.readerBrief?.example && React.createElement("div", { className: "readerTry" },
            React.createElement("b", null, "Picture this"),
            React.createElement("p", null, saved.readerBrief.example),
            saved.results?.synthetic && React.createElement("p", null, saved.readerBrief.explanation)),
        React.createElement("div", { className: "readerCounts" },
            React.createElement("div", null,
                React.createElement("strong", null, sourceLeads.length),
                " search results"),
            React.createElement("div", null,
                React.createElement("strong", null, acquired.length),
                " documents retrieved"),
            React.createElement("div", null,
                React.createElement("strong", null, checkedEvidence),
                " claims checked by you")),
        saved.readerBrief?.next && React.createElement("p", null,
            React.createElement("b", null, "What would help?"),
            " ",
            saved.readerBrief.next),
        React.createElement("div", { className: "row" },
            React.createElement("a", { className: "readerOpen", href: readerUrl, target: "_blank", rel: "noreferrer" },
                saved.quickRead ? 'Quick read' : 'Open PDF',
                " \u2197"),
            saved.quickRead && React.createElement("a", { href: readerUrl, download: "quick-read.pdf" }, "Save short PDF \u2193"),
            React.createElement("a", { href: savedReportUrl, download: "report.pdf" },
                fullLabel,
                " \u2193"),
            tab !== 11 && React.createElement("button", { onClick: () => nav(11) }, "Report options"),
            tab !== 7 && React.createElement("button", { onClick: () => nav(7) }, "See the sources")),
        draft && React.createElement("small", null, "Showing the last saved version.")) : null;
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
        show(false); }, [draftReady, p?.id]);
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
                    " model calls \u00B7 2 data checks \u00B7 illustrated PDF"),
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
                    "Up to two tasks run together. The team checks each other\u2019s work. The PDF shows what it found and what\u2019s still unclear. Estimated reservation \u00B7 ",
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
            f?.selection && React.createElement("details", null,
                React.createElement("summary", null, f.selection.synthetic ? "Where the practice numbers came from" : "Which data the team chose"),
                React.createElement("b", null, f.selection.file),
                React.createElement("p", null, f.selection.reason),
                React.createElement("p", null,
                    f.selection.x,
                    " \u2192 ",
                    f.selection.y),
                !f.selection.synthetic && React.createElement("a", { href: f.selection.link || 'https://zenodo.org/records/' + f.selection.id, target: "_blank", rel: "noreferrer" }, "View source")),
            f && React.createElement("details", { className: "workflow", open: !draftReady },
                React.createElement("summary", null, draftReady ? 'Behind the scenes · completed steps' : 'Team progress · ' + p.status),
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
                draftReady ? React.createElement("p", null, "Your PDF is ready above. These notes show the work that went into it.") : f.closed && React.createElement("p", null, "Save a new project revision to start a new workflow. Earlier records remain in Research timeline."),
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
                        "Team messages \u00B7 ",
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
            React.createElement("img", { alt: p.results.chart?.title || "R data plot", src: '/files/' + p.output + '/figure.png' }),
            p.results.chart && React.createElement(ChartSummary, { info: p.results.chart }),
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
                React.createElement("details", null,
                    React.createElement("summary", null, "Meet the team and see their checks"),
                    roster(),
                    React.createElement("h2", null, "Review status"),
                    React.createElement("div", { className: "row" }, rounds.map((r, i) => React.createElement("button", { key: i, onClick: () => nav(10) },
                        r,
                        React.createElement("small", null, p.reviews[i]))))),
                reportAvailable && React.createElement("details", null,
                    React.createElement("summary", null, "Charts, numbers and downloadable files"),
                    result()));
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
                React.createElement("article", null,
                    React.createElement("h2", null, "What would change your mind?"),
                    React.createElement("p", null, "Give each prediction a number like H1. Then write down what you expect to see and what would prove you wrong."),
                    (p.hypotheses || '').split(/\r?\n/).filter(h => /^H[0-9]+\b/i.test(h.trim())).map((h, i) => {
                        const id = h.trim().match(/^H[0-9]+/i)[0].toUpperCase();
                        const quotes = matched.filter(v => v.hypothesis?.toUpperCase() === id);
                        return React.createElement("details", { key: i },
                            React.createElement("summary", null,
                                id,
                                " \u00B7 ",
                                quotes.length ? quotes.length + ' quotes matched · ' + quotes.filter(v => v.verified).length + ' checked' : 'No matching passage yet'),
                            React.createElement("p", null, h),
                            quotes.map(v => React.createElement("blockquote", { key: v.id },
                                v.quote,
                                React.createElement("p", null,
                                    React.createElement("small", null,
                                        v.source,
                                        " \u00B7 ",
                                        v.verified ? 'Checked by you' : 'Needs a closer look')))));
                    }),
                    React.createElement("p", null, "A match means the words appear in the source. Read the surrounding text to see whether it backs up the prediction."),
                    React.createElement("div", { className: "links" },
                        React.createElement("button", { onClick: () => nav(7) }, "See sources"),
                        reportAvailable && React.createElement("a", { href: '/files/' + saved.output + '/hypothesis-status.csv', download: true }, "Save prediction checks \u2193"))),
                field('Predictions, one per line', 'hypotheses', 6),
                field('How will you test them?', 'protocol', 6),
                field('Claims and what could challenge them', 'claims', 6));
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
                    React.createElement("h2", null, "What did the team find?"),
                    f?.acquisition?.attempts?.length > 0 && React.createElement("details", null,
                        React.createElement("summary", null, "Search history"),
                        f.acquisition.attempts.map((a, i) => React.createElement("p", { key: i },
                            a.provider,
                            " \u00B7 ",
                            a.status === 'NO_NEW_DOCUMENTS' ? 'No new documents' : a.status === 'UNAVAILABLE' ? 'Could not reach the site' : a.status === 'RETRIEVED' ? 'Document saved' : 'Could not use this document',
                            " ",
                            a.query || ''))),
                    React.createElement("p", null, "These titles came up in a search. A title alone can\u2019t tell us whether a claim is true."),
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
                React.createElement("p", null,
                    "For a line fit, choose two different number columns. For dates, named groups or candle charts, use ",
                    React.createElement("button", { onClick: () => nav(9) }, "Statistical charts"),
                    "."),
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
                React.createElement(PlotPanel, { key: p.id, project: p.output && !p.results?.register ? p.id : null }),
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
                reportReady(),
                reportAvailable && React.createElement(React.Fragment, null,
                    React.createElement("div", { className: "row" },
                        React.createElement("button", { disabled: busy || !!draft, onClick: () => act('refreshReport') }, busy ? 'Making your PDF…' : 'Rebuild PDF from saved data'),
                        React.createElement("small", null, "Uses R on your computer \u00B7 No model calls")),
                    React.createElement("iframe", { key: saved.output, title: "Research PDF", src: readerUrl }),
                    files(saved.output)),
                React.createElement("details", null,
                    React.createElement("summary", null, "Writing, sources and layout settings"),
                    React.createElement(PaperSettings, { p: p, change: change }),
                    React.createElement(SentenceReview, { p: p, busy: busy || running || !!draft, act: act }),
                    field('Discussion and conclusions', 'discussion', 7),
                    field('References', 'sources', 5)),
                !reportAvailable && run());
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
            !discovering && React.createElement("button", { "aria-label": "Toggle navigation", onClick: () => fold(!pin) }, "\u2630"),
            React.createElement("strong", { className: "brand42", title: "Build " + loadedBuild },
                "\u2B21 EPIS-ALE-42 ",
                React.createElement("small", null, loadedBuild.slice(0, 8))),
            React.createElement("b", { className: "buildSignal" }, "under construction"),
            React.createElement("a", { className: "github42", href: "https://github.com/immenseforest", target: "_blank", rel: "noreferrer" }, "GitHub \u2197"),
            React.createElement("button", { className: "dwSwitch", "aria-pressed": discovering, title: "Switch between academic research and Dotweaver discovery without starting a run", onClick: () => switchMode(discovering ? 'Academic' : 'Dotweaver') }, discovering ? '← Academic' : '✦ Dotweaver'),
            React.createElement("div", { className: "headerStatus" }, discovering ? React.createElement("span", null, "Discovery") : firstIssue ? React.createElement("button", { className: "headerIssue", onClick: () => firstIssue.text.startsWith('Connect ChatGPT') ? openAccount(true) : nav(firstIssue.tab), title: issues.map(v => v.text).join(' · '), "aria-label": issues.map(v => v.text).join(' · ') }, issues.map(v => v.text).join(' · ')) : React.createElement("span", null, draftReady ? 'Draft ready' : p?.status)),
            React.createElement(ModelPanel, { connected: account.state, closeAccount: openAccount }),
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
            !discovering && React.createElement("button", { "aria-expanded": right, onClick: () => show(!right) }, "Activity \u25EB")),
        React.createElement("div", { className: "shell" }, discovering ? React.createElement(Discovery, { account: account, title: p?.title }) : React.createElement(React.Fragment, null,
            pin && React.createElement("aside", null,
                React.createElement("small", null, "RESEARCH STUDIO"),
                React.createElement("select", { "aria-label": "Project", disabled: !!draft, value: p?.id || '', onChange: e => { select(e.target.value); inspect(null); goto(0); } }, db.projects.map(v => React.createElement("option", { key: v.id, value: v.id }, v.title))),
                React.createElement("div", { className: "row" },
                    React.createElement("button", { onClick: () => act('create') }, "\uFF0B New")),
                React.createElement("button", { className: "homeLink42", "aria-current": tab === 42 ? "page" : undefined, onClick: () => nav(42) }, "42 About this app"),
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
                tab === 42 ? React.createElement(Home42, { go: nav, study: !!p }) : !p && tab === 9 ? React.createElement(PlotPanel, null) : !p && tab === 16 ? React.createElement(React.Fragment, null,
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
                feed()))));
}
ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(Studio, null));
