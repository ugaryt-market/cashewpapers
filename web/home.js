/*
 * Cashew Papers
 * Home page: typed headline, predictive paper search, and the
 * signed-in dashboard (next exam, your week, your numbers, pick up
 * where you left off, subject progress).
 */
(function () {

    const root = document.querySelector(".cp-home");

    if (!root) {
        return;
    }

    const reduceMotion =
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* ------------------------------------------------------------
       HEADLINE: one prompt, picked and typed once per visit
       ------------------------------------------------------------ */

    const studyPrompts = [
        "what are we working on today?",
        "ready to make some progress?",
        "one paper at a time. let's go.",
        "let's turn plans into progress.",
        "a little practice goes a long way.",
        "your next breakthrough starts here.",
        "time to get those papers done.",
        "what shall we tackle first?",
        "small steps. solid progress.",
        "let's make this study session count.",
        "another day, another chance to improve.",
        "pick a paper and get started.",
        "your future self will thank you.",
        "focus up. you've got this.",
        "let's get into the books.",
        "today is a good day to learn something.",
        "find your focus and begin.",
        "progress starts with the first question.",
        "make every practice session count.",
        "let's build some exam confidence.",
        "what topic are we conquering today?",
        "time to put your knowledge to work.",
        "start where you are. keep moving.",
        "a fresh session, a fresh start.",
        "let's get one step closer to your goals.",
        "your next study win is waiting.",
        "take a breath, then take on a paper.",
        "let's make revision feel rewarding.",
        "ready when you are. let's begin.",
        "show those past papers what you've got.",
        "today's effort builds tomorrow's confidence.",
        "choose a subject and find your rhythm.",
        "keep curious. keep practising.",
        "let's make this time count.",
        "every question is a chance to improve.",
        "settle in. it's study time.",
        "what are we figuring out today?",
        "make room for a little progress.",
        "let's get those ideas flowing.",
        "one focused session can change a lot.",
        "bring your curiosity. we'll take it from there.",
        "you've got goals. let's work towards them.",
        "turn a spare moment into a study win.",
        "start with one question. build from there.",
        "ready to sharpen your skills?",
        "let's make learning happen.",
        "your study space is ready.",
        "keep going. every paper teaches you something.",
        "what will you learn today?",
        "let's make today a productive one."
    ];

    (function typeHeadline() {

        const target = document.getElementById("heroTyping");
        const cursor = root.querySelector(".typing-cursor");

        if (!target) {
            return;
        }

        const text = studyPrompts[Math.floor(Math.random() * studyPrompts.length)];

        if (reduceMotion) {
            target.textContent = text;
            if (cursor) cursor.style.display = "none";
            return;
        }

        let index = 0;

        function step() {
            target.textContent = text.slice(0, index);
            index += 1;
            if (index <= text.length) {
                window.setTimeout(step, 55);
            } else if (cursor) {
                window.setTimeout(() => { cursor.style.display = "none"; }, 650);
            }
        }

        step();
    })();

    /* ------------------------------------------------------------
       SMALL HELPERS
       ------------------------------------------------------------ */

    function make(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined && text !== null) node.textContent = text;
        return node;
    }

    function todayKey(date) {
        const d = date || new Date();
        return d.getFullYear() + "-" +
            String(d.getMonth() + 1).padStart(2, "0") + "-" +
            String(d.getDate()).padStart(2, "0");
    }

    function dateFromKey(key) {
        const parts = String(key).split("-").map(Number);
        return new Date(parts[0], parts[1] - 1, parts[2]);
    }

    function daysBetween(fromKey, toKey) {
        return Math.round((dateFromKey(toKey) - dateFromKey(fromKey)) / 86400000);
    }

    const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    const MONTH_NAMES = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

    function longDate(key) {
        const d = dateFromKey(key);
        return DAY_NAMES[d.getDay()] + " " + d.getDate() + " " + MONTH_NAMES[d.getMonth()];
    }

    function shortDate(key) {
        const d = dateFromKey(key);
        return d.getDate() + " " + MONTH_NAMES[d.getMonth()].slice(0, 3);
    }

    const SERIES_LABEL = { m: "feb/march", s: "may/june", w: "oct/nov" };
    const SERIES_ORDER = { w: 3, s: 2, m: 1 };

    let signedInSubjects = null;

    /* Maths components the student takes, or null to show every paper. */
    let allowedMaths = null;

    /* ------------------------------------------------------------
       PREDICTIVE SEARCH
       ------------------------------------------------------------ */

    const SUBJECT_ALIASES = {
        mathematics: ["mathematics", "maths", "math", "9709"],
        physics: ["physics", "phys", "phy", "9702"],
        chemistry: ["chemistry", "chem", "9701"],
        biology: ["biology", "bio", "9700"],
        economics: ["economics", "econ", "econs", "eco", "9708"],
        "computer-science": ["computer science", "computer", "comp sci", "compsci", "cs", "9618"],
        psychology: ["psychology", "psych", "psy", "9990"],
        business: ["business studies", "business", "bus", "9609"]
    };

    const SERIES_ALIASES = {
        s: ["may june", "mayjune", "m j", "mj", "may", "june", "jun", "summer"],
        w: ["october november", "oct nov", "o n", "on", "october", "november", "oct", "nov", "winter"],
        m: ["february march", "feb march", "feb mar", "f m", "fm", "february", "feb", "march", "mar"]
    };

    /*
        Words people use for each kind of paper. Each key is a
        family: searching any of its words finds the papers in
        KIND_FAMILIES, so "theory" finds written papers and the
        other way round.
    */
    const KIND_ALIASES = {
        mcq: ["multiple choice questions", "multiple choice", "multi choice", "multiple", "mcq", "mcqs", "mc", "objective", "objective test"],
        written: ["written", "writing", "theory", "theoretical", "structured questions", "structured", "long answer", "short answer", "free response", "extended response", "essay", "essays", "data response", "case study"],
        practical: ["practical skills", "practicals", "practical", "pracs", "prac", "lab", "labs", "experiment", "experiments", "experimental", "planning"],
        programming: ["programming", "coding", "prog", "pseudocode", "algorithms"],
        pure: ["pure maths", "pure math", "pure mathematics", "pure"],
        mechanics: ["mechanics", "mechs", "mech"],
        statistics: ["probability and statistics", "probability and stats", "prob and stats", "stats and probability", "p and s", "pns", "statistics", "stats", "stat", "probability", "prob"]
    };

    /* The paper kinds each search family finds. */
    const KIND_FAMILIES = {
        mcq: ["mcq"],
        written: ["written", "theory"],
        practical: ["practical", "programming"],
        programming: ["programming", "practical"],
        mechanics: ["mechanics"]
    };

    const KIND_DISPLAY = { statistics: "probability & statistics" };

    /* Files that come with a paper or a session, beyond the question paper and mark scheme. */
    const RESOURCE_ALIASES = {
        insert: ["case study insert", "resource booklet", "insert booklet", "pre release material", "pre release", "prerelease", "inserts", "insert"],
        source: ["source code files", "source files", "source file", "source code", "starter files", "starter code", "code files", "data files", "sf", "zip", "zips"],
        thresholds: ["grade thresholds", "grade threshold", "grade boundaries", "grade boundary", "thresholds", "threshold", "boundaries", "boundary", "gt"]
    };

    const RESOURCE_NAMES = { insert: "insert", source: "source files", thresholds: "grade thresholds" };

    const MS_ALIASES = ["mark scheme", "markscheme", "mark", "ms", "answers"];
    const IGNORE_WORDS = ["qp", "question paper", "paper", "past paper", "past papers", "papers", "the", "of", "cambridge", "a level", "as level"];

    const KIND_ORDER = ["mcq", "written", "practical", "theory", "programming", "pure 1", "pure 2", "pure 3", "mechanics", "probability & statistics 1", "probability & statistics 2"];

    let catalog = null;
    let catalogPromise = null;

    function loadCatalog() {
        if (!catalogPromise) {
            catalogPromise = fetch("data/search-catalog.json")
                .then(response => {
                    if (!response.ok) throw new Error("search catalog " + response.status);
                    return response.json();
                })
                .then(data => {
                    catalog = prepareCatalog(data);
                    return catalog;
                })
                .catch(error => {
                    catalogPromise = null;
                    throw error;
                });
        }
        return catalogPromise;
    }

    /*
        Group the per-category session pages into one entry per
        subject + year + series, and index every paper by its code.
    */
    function viewerHref(file, options) {

        const add = (name, value) => value ? "&" + name + "=" + encodeURIComponent(value) : "";

        return "viewer/?file=" + encodeURIComponent(file) +
            add("gradeBoundary", options.gradeBoundary) +
            add("markScheme", options.markScheme) +
            add("questionPaper", options.questionPaper) +
            add("returnTo", options.returnTo) +
            add("returnLabel", options.returnLabel) +
            add("sourceFile", options.sourceFile) +
            add("insertFile", options.insertFile);
    }

    function prepareCatalog(data) {

        const groups = {};
        const byCode = {};
        const base = data.base || "";
        const expand = value => (value && value.charAt(0) === "~" ? base + value.slice(1) : value || "");

        (data.sessions || []).forEach(page => {

            const key = page.s + "|" + page.y + "|" + page.se;

            if (!groups[key]) {
                groups[key] = { subject: page.s, year: page.y, series: page.se, pages: [], papers: [] };
            }

            groups[key].pages.push(page);

            page.papers.forEach(paper => {

                const question = expand(paper.q);
                const markScheme = expand(paper.m);
                const shared = {
                    gradeBoundary: expand(page.g),
                    returnTo: page.p,
                    returnLabel: page.l,
                    insertFile: expand(paper.i)
                };

                const entry = {
                    page,
                    n: paper.n,
                    code: paper.code,
                    k: paper.k,
                    insert: expand(paper.i),
                    source: expand(paper.f),
                    qp: viewerHref(question, Object.assign({ markScheme, sourceFile: expand(paper.f) }, shared)),
                    ms: markScheme ? viewerHref(markScheme, Object.assign({ questionPaper: question }, shared)) : ""
                };

                groups[key].papers.push(entry);
                byCode[paper.code] = { group: groups[key], paper: entry };
            });
        });

        const sessions = Object.values(groups);

        sessions.forEach(group => {
            group.papers.sort((a, b) => a.n.localeCompare(b.n, undefined, { numeric: true }));
        });

        sessions.sort((a, b) =>
            (b.year - a.year) ||
            (SERIES_ORDER[b.series] - SERIES_ORDER[a.series]) ||
            a.subject.localeCompare(b.subject)
        );

        return { subjects: data.subjects || {}, sessions, byCode, thresholds: data.thresholds || {} };
    }

    function normalizeQuery(value) {
        return String(value || "")
            .toLowerCase()
            .replace(/&/g, " and ")
            .replace(/[\/\-_,.]+/g, " ")
            .replace(/\s+/g, " ")
            .trim();
    }

    /*
        Read an exact paper code in either form:
        9709_s23_qp_12 or 9709/12/m/j/23.
    */
    function exactCode(value) {

        const compact = String(value || "").toLowerCase().replace(/\s+/g, "");

        let match = compact.match(/^(\d{4})_([msw])(\d{2})_(qp|ms)_(\d{2})$/);

        if (match) {
            return { code: match[1] + "_" + match[2] + match[3] + "_qp_" + match[5], ms: match[4] === "ms" };
        }

        /* 9618_s24_sf_41 (source files), 9609_m25_in_32 (insert) */
        match = compact.match(/^(\d{4})_([msw])(\d{2})_(sf|in)_(\d{2})$/);

        if (match) {
            return { code: match[1] + "_" + match[2] + match[3] + "_qp_" + match[5], ms: false, resource: match[4] === "sf" ? "source" : "insert" };
        }

        /* 9702_s24_gt (grade thresholds) */
        match = compact.match(/^(\d{4})_([msw]\d{2})_gt$/);

        if (match) {
            return { threshold: match[1] + "_" + match[2] };
        }

        match = compact.match(/^(\d{4})\/(\d{1,2})\/(f\/m|m\/j|o\/n)\/(\d{2}|\d{4})$/);

        if (match) {
            const series = { "f/m": "m", "m/j": "s", "o/n": "w" }[match[3]];
            return { code: match[1] + "_" + series + match[4].slice(-2) + "_qp_" + match[2].padStart(2, "0"), ms: false };
        }

        return null;
    }

    /*
        Turn the words of a query into what the person is asking
        for. Phrases are matched longest first, so "may june" is
        read as one series rather than two.
    */
    function parseQuery(raw) {

        const text = normalizeQuery(raw);
        const endsWithSpace = /\s$/.test(String(raw || ""));
        const tokens = text ? text.split(" ") : [];

        const result = {
            subject: null,
            series: null,
            year: null,
            kind: null,
            component: null,
            paper: null,
            ms: false,
            resource: null,
            partial: "",
            unknown: []
        };

        const phrases = [];

        Object.entries(SUBJECT_ALIASES).forEach(([key, list]) => list.forEach(alias => phrases.push({ alias, type: "subject", value: key })));
        Object.entries(SERIES_ALIASES).forEach(([key, list]) => list.forEach(alias => phrases.push({ alias, type: "series", value: key })));
        Object.entries(KIND_ALIASES).forEach(([key, list]) => list.forEach(alias => phrases.push({ alias, type: "kind", value: key })));
        MS_ALIASES.forEach(alias => phrases.push({ alias, type: "ms", value: true }));
        Object.entries(RESOURCE_ALIASES).forEach(([key, list]) => list.forEach(alias => phrases.push({ alias, type: "resource", value: key })));
        IGNORE_WORDS.forEach(alias => phrases.push({ alias, type: "ignore", value: true }));

        phrases.forEach(phrase => { phrase.words = phrase.alias.split(" "); });
        phrases.sort((a, b) => b.words.length - a.words.length);

        let index = 0;
        let lastWasSeries = false;

        while (index < tokens.length) {

            const token = tokens[index];
            const isLast = index === tokens.length - 1;

            /* Compact series and year: s24, w2023, m22 */
            const seriesYear = token.match(/^([msw])(\d{2}|\d{4})$/);

            if (seriesYear) {
                result.series = seriesYear[1];
                result.year = 2000 + Number(seriesYear[2].slice(-2));
                index += 1;
                lastWasSeries = false;
                continue;
            }

            /* s1, s2 (probability & statistics), m1 (mechanics), ps1, pns2 */
            const mathsToken = token.match(/^(s|ps|pns|m)([12])$/);

            if (mathsToken && !(mathsToken[1] === "m" && mathsToken[2] === "2")) {
                result.kind = mathsToken[1] === "m" ? "mechanics" : "statistics";
                result.component = mathsToken[1] === "m" ? "4" : String(4 + Number(mathsToken[2]));
                index += 1;
                lastWasSeries = false;
                continue;
            }

            /* p12, p1 */
            const paperToken = token.match(/^p(\d{1,2})$/);

            if (paperToken) {
                setPaperNumber(result, paperToken[1]);
                index += 1;
                continue;
            }

            if (/^\d{4}$/.test(token) && Number(token) >= 2000 && Number(token) < 2100) {
                result.year = Number(token);
                index += 1;
                lastWasSeries = false;
                continue;
            }

            if (/^\d{1,2}$/.test(token)) {

                const value = Number(token);

                if (token.length === 2 && lastWasSeries && !result.year) {
                    result.year = 2000 + value;
                } else {
                    setPaperNumber(result, token);
                }

                index += 1;
                lastWasSeries = false;
                continue;
            }

            let matched = null;
            let byPrefix = false;

            for (const phrase of phrases) {

                const slice = tokens.slice(index, index + phrase.words.length);

                if (slice.length === phrase.words.length && slice.join(" ") === phrase.alias) {

                    /* Short subject codes only count as subject codes, not as part of a paper code. */
                    if (phrase.type === "subject" && /^\d{4}$/.test(phrase.alias) && result.subject) {
                        continue;
                    }

                    matched = phrase;
                    break;
                }
            }

            /* The word being typed may be the start of something longer. */
            if (isLast && !endsWithSpace) {

                const startsLonger = phrases.some(phrase =>
                    phrase.alias !== token &&
                    phrase.type !== "ignore" &&
                    phrase.alias.startsWith(token)
                );

                if (!matched || (startsLonger && token.length < 3)) {

                    /*
                        "theo", "multip", "mecha": when every word it
                        could become means the same thing, read it as
                        that already.
                    */
                    const meanings = phrases.filter(phrase =>
                        phrase.type !== "ignore" &&
                        phrase.alias.startsWith(token)
                    );
                    const same = meanings.length && meanings.every(phrase =>
                        phrase.type === meanings[0].type && phrase.value === meanings[0].value
                    );

                    if (!matched && token.length >= 3 && same && meanings[0].type !== "ms") {
                        matched = meanings[0];
                        byPrefix = true;
                    } else {
                        result.partial = token;
                        index += 1;
                        continue;
                    }
                }
            }

            if (!matched) {
                result.unknown.push(token);
                index += 1;
                lastWasSeries = false;
                continue;
            }

            if (matched.type === "subject") result.subject = matched.value;
            if (matched.type === "series") result.series = matched.value;
            if (matched.type === "kind") result.kind = matched.value;
            if (matched.type === "ms") result.ms = true;
            if (matched.type === "resource") result.resource = matched.value;

            lastWasSeries = matched.type === "series";
            index += byPrefix ? 1 : matched.words.length;
        }

        /* "stats 1" is paper 5 and "mechanics 1" is paper 4, not paper 1. */
        if (!result.paper && result.component) {
            if (result.kind === "statistics" && (result.component === "1" || result.component === "2")) {
                result.component = String(4 + Number(result.component));
            } else if (result.kind === "mechanics" && result.component === "1") {
                result.component = "4";
            }
        }

        return result;
    }

    function setPaperNumber(result, value) {
        const text = String(Number(value));
        if (text.length === 2) {
            result.paper = text;
            result.component = text.charAt(0);
        } else {
            result.component = text;
        }
    }

    function kindMatches(paperKind, wanted) {
        if (!wanted) return true;
        if (wanted === "pure") return paperKind.indexOf("pure") === 0;
        if (wanted === "statistics") return paperKind.indexOf("probability") === 0;
        return (KIND_FAMILIES[wanted] || [wanted]).indexOf(paperKind) !== -1;
    }

    /* The kind to show in a suggestion: the papers' own name for it when they share one. */
    function kindLabel(papers, wanted) {
        if (!wanted) return "";
        const kinds = kindsOf(papers);
        return " " + (kinds.length === 1 ? kinds[0] : (KIND_DISPLAY[wanted] || wanted));
    }

    function subjectName(key) {
        return (catalog.subjects[key] && catalog.subjects[key].name) || key;
    }

    function sessionLabel(group) {
        return subjectName(group.subject) + " " + SERIES_LABEL[group.series] + " " + group.year;
    }

    /* The page for a whole session: the category page holding the first paper. */
    function sessionHref(group, papers) {
        const list = papers && papers.length ? papers : group.papers;
        const first = list[0];
        if (!first) return group.pages[0].p;
        return first.page.p + (papers && papers.length ? "#paper-" + first.code : "");
    }

    function subjectOrder(key) {
        if (signedInSubjects && signedInSubjects.indexOf(key) !== -1) return 0;
        return 1;
    }

    function kindsOf(papers) {
        const kinds = [];
        papers.forEach(paper => { if (kinds.indexOf(paper.k) === -1) kinds.push(paper.k); });
        return kinds.sort((a, b) => KIND_ORDER.indexOf(a) - KIND_ORDER.indexOf(b));
    }

    function paperSuggestion(group, paper, ms) {
        const href = ms ? paper.ms : paper.qp;
        if (!href) return null;
        return {
            label: sessionLabel(group) + " paper " + paper.n + (ms ? " mark scheme" : ""),
            detail: paper.code.replace("_qp_", ms ? "_ms_" : "_qp_") + " · opens the pdf",
            href
        };
    }

    function fileName(path) {
        return String(path || "").split("/").pop().replace(/\.(pdf|zip)$/i, "");
    }

    /* An insert or a paper's source files. Shared files (one insert for every year) say so. */
    function resourceSuggestion(group, paper, kind) {

        const file = kind === "insert" ? paper.insert : paper.source;

        if (!file) return null;

        const shared = fileName(file).indexOf(paper.code.slice(0, 8)) === -1 && fileName(file).indexOf(paper.code.slice(5, 8)) === -1;

        return {
            label: shared
                ? subjectName(group.subject) + " paper " + paper.n.charAt(0) + " " + RESOURCE_NAMES[kind] + " (every year)"
                : sessionLabel(group) + " paper " + paper.n + " " + RESOURCE_NAMES[kind],
            detail: fileName(file) + (kind === "source" ? " · downloads the zip" : " · opens the pdf"),
            href: kind === "source"
                ? file
                : viewerHref(file, { returnTo: paper.page.p, returnLabel: paper.page.l })
        };
    }

    function thresholdKey(group) {
        const subject = catalog.subjects[group.subject];
        return subject ? subject.code + "_" + group.series + String(group.year).slice(-2) : "";
    }

    function thresholdSuggestion(group) {
        const file = catalog.thresholds[thresholdKey(group)];
        if (!file) return null;
        const page = group.pages[0];
        return {
            label: sessionLabel(group) + " grade thresholds",
            detail: thresholdKey(group) + "_gt · opens the pdf",
            href: viewerHref(file, { returnTo: page.p, returnLabel: page.l })
        };
    }

    /* Inserts, source files or grade thresholds for whatever else the query names. */
    function resourceSuggestions(q, groups, papersFor) {

        const out = [];
        const seen = {};

        function add(item) {
            if (!item || seen[item.href]) return;
            seen[item.href] = true;
            out.push(item);
        }

        if (q.resource === "thresholds") {
            groups.forEach(group => add(thresholdSuggestion(group)));
        } else {
            groups.forEach(group => papersFor(group).forEach(paper => add(resourceSuggestion(group, paper, q.resource))));
        }

        return filterPartial(out, q.partial);
    }

    /*
        Suggestions for a parsed query: the best match first, then
        the next step down (subject → series → paper type → paper).
    */
    function buildSuggestions(raw) {

        const exact = exactCode(raw);

        if (exact && exact.threshold) {
            const group = catalog.sessions.find(item => thresholdKey(item) === exact.threshold);
            const item = group && thresholdSuggestion(group);
            return item ? [item] : [];
        }

        if (exact && exact.resource && catalog.byCode[exact.code]) {
            const hit = catalog.byCode[exact.code];
            return [
                resourceSuggestion(hit.group, hit.paper, exact.resource),
                paperSuggestion(hit.group, hit.paper, false)
            ].filter(Boolean);
        }

        if (exact && catalog.byCode[exact.code]) {
            const hit = catalog.byCode[exact.code];
            return [
                paperSuggestion(hit.group, hit.paper, exact.ms),
                paperSuggestion(hit.group, hit.paper, !exact.ms),
                { label: sessionLabel(hit.group), detail: "the whole session", href: hit.paper.page.p + "#paper-" + hit.paper.code }
            ].filter(Boolean);
        }

        const q = parseQuery(raw);
        const nothingKnown = !q.subject && !q.series && !q.year && !q.kind && !q.component && !q.resource;

        if (nothingKnown && !q.partial) {
            return [];
        }

        let groups = catalog.sessions.filter(group =>
            (!q.subject || group.subject === q.subject) &&
            (!q.series || group.series === q.series) &&
            (!q.year || group.year === q.year)
        );

        groups = groups.slice().sort((a, b) =>
            (subjectOrder(a.subject) - subjectOrder(b.subject)) ||
            (b.year - a.year) ||
            (SERIES_ORDER[b.series] - SERIES_ORDER[a.series])
        );

        const papersFor = group => visiblePapers(group).filter(paper =>
            kindMatches(paper.k, q.kind) &&
            (!q.component || paper.n.charAt(0) === q.component) &&
            (!q.paper || paper.n === q.paper)
        );

        if (q.resource) {
            return resourceSuggestions(q, groups, papersFor);
        }

        const out = [];

        /* 1. No subject yet: offer subjects, or a series across subjects. */
        if (!q.subject) {

            if (!q.series && !q.year && !q.kind && !q.component) {
                Object.keys(catalog.subjects)
                    .sort((a, b) => subjectOrder(a) - subjectOrder(b))
                    .forEach(key => out.push({ label: subjectName(key), detail: "cambridge " + catalog.subjects[key].code, href: key + "/" }));
            } else {
                groups.forEach(group => {
                    const papers = papersFor(group);
                    if (!papers.length) return;
                    out.push({ label: sessionLabel(group) + kindLabel(papers, q.kind), detail: papers.length + " papers", href: sessionHref(group, q.kind || q.component ? papers : null) });
                });
            }

            return filterPartial(out, q.partial);
        }

        const name = subjectName(q.subject);

        /* 2. Subject but no session: the subject page, then its latest sessions. */
        if (!q.series || !q.year) {

            if (!q.series && !q.year && !q.kind && !q.component) {
                out.push({ label: name, detail: "all " + name + " papers", href: q.subject + "/" });
            }

            groups.forEach(group => {

                const papers = papersFor(group);

                if (!papers.length) return;

                if (q.paper && papers.length === 1) {
                    out.push(paperSuggestion(group, papers[0], q.ms));
                    return;
                }

                out.push({
                    label: sessionLabel(group) + kindLabel(papers, q.kind) + (q.component && !q.paper && !q.kind ? " paper " + q.component : ""),
                    detail: papers.length === 1 ? "1 paper" : papers.length + " papers",
                    href: sessionHref(group, q.kind || q.component ? papers : null)
                });
            });

            return filterPartial(out.filter(Boolean), q.partial);
        }

        /* 3. A whole session. */
        const group = groups[0];

        if (!group) {
            return [];
        }

        const papers = papersFor(group);

        if (!papers.length) {
            return [];
        }

        if (q.paper && papers.length === 1) {
            out.push(paperSuggestion(group, papers[0], q.ms));
            out.push(paperSuggestion(group, papers[0], !q.ms));
            out.push({ label: sessionLabel(group), detail: "the whole session", href: sessionHref(group, papers) });
            return filterPartial(out.filter(Boolean), q.partial);
        }

        if (!q.kind && !q.component) {

            const shown = visiblePapers(group);

            out.push({ label: sessionLabel(group), detail: shown.length + " papers", href: sessionHref(group, shown) });

            kindsOf(shown).forEach(kind => {
                const ofKind = shown.filter(paper => paper.k === kind);
                out.push({ label: sessionLabel(group) + " " + kind, detail: ofKind.length === 1 ? "1 paper" : ofKind.length + " papers", href: sessionHref(group, ofKind) });
            });

        } else {

            out.push({
                label: sessionLabel(group) + kindLabel(papers, q.kind) + (q.component && !q.kind ? " paper " + q.component : ""),
                detail: papers.length === 1 ? "1 paper" : papers.length + " papers",
                href: sessionHref(group, papers)
            });

            papers.forEach(paper => out.push(paperSuggestion(group, paper, q.ms)));
        }

        return filterPartial(out.filter(Boolean), q.partial);
    }

    /* Papers in a session the student would sit: maths only shows their papers. */
    function visiblePapers(group) {
        if (group.subject !== "mathematics" || !allowedMaths) return group.papers;
        return group.papers.filter(paper => allowedMaths.indexOf(paper.n.charAt(0)) !== -1);
    }

    /* Keep suggestions with a word that starts with the word being typed. */
    function filterPartial(list, partial) {

        if (!partial) {
            return list;
        }

        return list.filter(item =>
            normalizeQuery(item.label + " " + item.detail)
                .split(" ")
                .some(word => word.indexOf(partial) === 0)
        );
    }

    (function initSearch() {

        const box = document.getElementById("homeSearch");
        const input = document.getElementById("homeSearchInput");
        const list = document.getElementById("homeSearchList");
        const status = document.getElementById("homeSearchStatus");

        if (!box || !input || !list) {
            return;
        }

        let items = [];
        let active = 0;
        let requestId = 0;

        function close() {
            list.hidden = true;
            input.setAttribute("aria-expanded", "false");
            input.removeAttribute("aria-activedescendant");
        }

        function render() {

            list.textContent = "";

            if (!items.length) {
                const value = input.value.trim();
                if (value) {
                    const empty = make("li", "cp-search-empty", "no matches yet. try a subject, a series like may june, a year, a code like 9709_s23_qp_12, or grade thresholds, inserts and source files");
                    empty.setAttribute("role", "presentation");
                    list.appendChild(empty);
                    list.hidden = false;
                    input.setAttribute("aria-expanded", "true");
                } else {
                    close();
                }
                if (status) status.textContent = value ? "no suggestions" : "";
                return;
            }

            items.forEach((item, index) => {

                const option = make("li", "cp-search-option" + (index === active ? " is-active" : ""));
                option.id = "homeSearchOption" + index;
                option.setAttribute("role", "option");
                option.setAttribute("aria-selected", index === active ? "true" : "false");

                option.appendChild(make("span", "cp-search-label", item.label));
                option.appendChild(make("span", "cp-search-detail", item.detail));

                option.addEventListener("mousedown", event => {
                    event.preventDefault();
                    go(index);
                });

                option.addEventListener("mousemove", () => {
                    if (active !== index) {
                        active = index;
                        highlight();
                    }
                });

                list.appendChild(option);
            });

            list.hidden = false;
            input.setAttribute("aria-expanded", "true");
            highlight();

            if (status) {
                status.textContent = items.length === 1 ? "1 suggestion" : items.length + " suggestions";
            }
        }

        function highlight() {
            Array.from(list.children).forEach((child, index) => {
                child.classList.toggle("is-active", index === active);
                child.setAttribute("aria-selected", index === active ? "true" : "false");
            });
            input.setAttribute("aria-activedescendant", "homeSearchOption" + active);
            const current = list.children[active];
            if (current && current.scrollIntoView) current.scrollIntoView({ block: "nearest" });
        }

        function go(index) {
            const item = items[index];
            if (item && item.href) {
                window.location.assign(item.href);
            }
        }

        async function update() {

            const id = ++requestId;
            const value = input.value;

            box.classList.toggle("has-text", value.trim().length > 0);

            if (!value.trim()) {
                items = [];
                render();
                return;
            }

            try {
                await loadCatalog();
            } catch (error) {
                console.error("cashewpapers: unable to load search", error);
                if (id === requestId) {
                    items = [];
                    list.textContent = "";
                    list.appendChild(make("li", "cp-search-empty", "search couldn't load. check your connection and try again."));
                    list.hidden = false;
                }
                return;
            }

            if (id !== requestId) return;

            items = buildSuggestions(value).slice(0, 7);
            active = 0;
            render();
        }

        input.addEventListener("input", update);

        input.addEventListener("focus", () => {
            loadCatalog().catch(() => {});
            if (input.value.trim()) update();
        });

        input.addEventListener("blur", () => window.setTimeout(close, 120));

        input.addEventListener("keydown", event => {

            if (event.key === "ArrowDown" && items.length) {
                event.preventDefault();
                if (list.hidden) { render(); return; }
                active = (active + 1) % items.length;
                highlight();
            } else if (event.key === "ArrowUp" && items.length) {
                event.preventDefault();
                active = (active - 1 + items.length) % items.length;
                highlight();
            } else if (event.key === "Enter") {
                event.preventDefault();
                if (items.length && !list.hidden) {
                    go(active);
                } else {
                    update().then(() => { if (items.length) go(0); });
                }
            } else if (event.key === "Escape") {
                close();
            }
        });

        /* "/" jumps to the search from anywhere on the page. */
        document.addEventListener("keydown", event => {

            if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;

            const target = event.target;
            const typing = target && (target.isContentEditable || /^(input|textarea|select)$/i.test(target.tagName));

            if (typing) return;

            event.preventDefault();
            input.focus();
        });

        /* Load the catalog once the page has settled, so the first keypress is instant. */
        window.addEventListener("load", () => {
            window.setTimeout(() => loadCatalog().catch(() => {}), 600);
        });
    })();

    /* ------------------------------------------------------------
       SIGNED-IN DASHBOARD
       ------------------------------------------------------------ */

    let timetable = null;
    let examProfile = null;
    let examTimer = null;

    function loadTimetable() {
        if (timetable) return Promise.resolve(timetable);
        return fetch("data/exam-timetables.json")
            .then(response => {
                if (!response.ok) throw new Error("timetable " + response.status);
                return response.json();
            })
            .then(data => { timetable = data; return data; });
    }

    function examName(subjectKey, component) {

        const name = subjectKey === "mathematics" ? "maths" : subjectName(subjectKey);
        const kind = (window.cashewPaperKinds && window.cashewPaperKinds[subjectKey] && window.cashewPaperKinds[subjectKey][component]) || "written";

        if (subjectKey === "mathematics") return name + " " + kind;
        if (kind === "mcq" || kind === "practical") return name + " " + kind;
        return name + " paper " + component;
    }

    const SESSION_WORDS = { AM: "morning", PM: "afternoon", EV: "evening" };
    const SERIES_NAMES = { "03": "feb/march", "06": "may/june", "11": "oct/nov" };

    /*
        The series a student is working towards: the nearest May/June
        (or Feb/March for students in India who sit it). Once this
        year's series has passed, it's next year's.
    */
    function mainSeries(profile) {
        const now = new Date();
        const month = profile.series === "march" ? 3 : 6;
        const year = now.getMonth() + 1 > month ? now.getFullYear() + 1 : now.getFullYear();
        return year + "-" + (month === 3 ? "03" : "06");
    }

    function seriesLabel(key) {
        const parts = key.split("-");
        return SERIES_NAMES[parts[1]] + " " + parts[0];
    }

    /* Maths papers by year: pure 1 or pure 3, plus the optional papers they ticked. */
    function mathsComponentsFor(level, profile) {
        const ticked = profile.mathsPapers || [];
        if (level === "as") return ["1"].concat(ticked.filter(value => ["2", "4", "5"].indexOf(value) !== -1));
        return ["3"].concat(ticked.filter(value => ["4", "5", "6"].indexOf(value) !== -1));
    }

    /*
        Every exam the student sits next: one entry per component,
        with its possible dates (across zones when the zone isn't
        known, and the two slots some zones have, where the school
        chooses). A slot the student picked replaces the others.
    */
    function collectExams(subjectKeys, profile) {

        const exams = {};
        const pending = [];
        const today = todayKey();

        function addRows(seriesKey, filter, retake) {

            const series = timetable.series && timetable.series[seriesKey];

            if (!series) {
                if (pending.indexOf(seriesKey) === -1) pending.push(seriesKey);
                return;
            }

            const zones = profile.zone && series.zones[profile.zone]
                ? [profile.zone]
                : Object.keys(series.zones);

            zones.forEach(zone => {
                series.zones[zone].forEach(row => {

                    const component = String(row.component).charAt(0);
                    const subjectKey = filter(row, component);

                    if (!subjectKey) return;

                    const key = seriesKey + "/" + row.code + "/" + component;

                    if (!exams[key]) {
                        exams[key] = {
                            key,
                            subjectKey,
                            component,
                            retake,
                            name: examName(subjectKey, component) + (retake ? " (retake)" : ""),
                            slots: []
                        };
                    }

                    if (!exams[key].slots.some(slot => slot.date === row.date && slot.session === row.session)) {
                        exams[key].slots.push({ date: row.date, session: row.session, duration: row.duration || "" });
                    }
                });
            });
        }

        const codeToKey = {};
        Object.keys(catalogSubjects).forEach(key => { codeToKey[catalogSubjects[key].code] = key; });

        /* Their next main series */
        const wantLevel = profile.level === "as" ? "AS" : "AL";
        const mathsWanted = mathsComponentsFor(profile.level, profile);

        addRows(mainSeries(profile), (row, component) => {
            const subjectKey = codeToKey[row.code];
            if (!subjectKey || subjectKeys.indexOf(subjectKey) === -1) return null;
            if (subjectKey === "mathematics") return mathsWanted.indexOf(component) !== -1 ? subjectKey : null;
            return row.level === wantLevel ? subjectKey : null;
        }, false);

        /* Retakes */
        (profile.retakes || []).forEach(retake => {
            addRows(retake.year + "-" + retake.series, (row, component) => {
                const subjectKey = codeToKey[row.code];
                return subjectKey === retake.subject && retake.components.indexOf(component) !== -1 ? subjectKey : null;
            }, true);
        });

        const choices = profile.examSlots || {};

        const upcoming = Object.values(exams)
            .map(exam => {
                exam.slots.sort((x, y) => x.date.localeCompare(y.date) || String(x.session).localeCompare(String(y.session)));
                const chosen = exam.slots.length > 1
                    ? exam.slots.find(slot => slot.date === choices[exam.key]) || null
                    : null;
                exam.chosen = chosen;
                exam.future = (chosen ? [chosen] : exam.slots).filter(slot => slot.date >= today);
                exam.next = exam.future[0] || null;
                /* With a zone, two dates mean the school picks; without one, the dates are per zone. */
                exam.choosable = Boolean(profile.zone) && exam.slots.length > 1;
                return exam;
            })
            .filter(exam => exam.next)
            .sort((x, y) => x.next.date.localeCompare(y.next.date) || x.name.localeCompare(y.name));

        return { upcoming, pending };
    }

    function slotText(slot) {
        return DAY_NAMES[dateFromKey(slot.date).getDay()].slice(0, 3) + " " + shortDate(slot.date) +
            " · " + (slot.session ? SESSION_WORDS[slot.session] : "test window");
    }

    function renderExam() {

        const panel = document.getElementById("homeExam");

        if (!panel) return;

        panel.textContent = "";
        panel.appendChild(make("p", "cp-panel-label", "next exam"));

        const profile = examProfile || {};

        if (!profile.level) {
            panel.appendChild(make("p", "cp-panel-text", "add a few quick details and we'll count down to your next exam."));
            const button = make("button", "cp-panel-button", "add my details");
            button.type = "button";
            button.addEventListener("click", () => showExamPrompt(true));
            panel.appendChild(button);
            return;
        }

        if (!timetable || !signedInSubjects) {
            panel.appendChild(make("p", "cp-panel-text", "loading your timetable..."));
            return;
        }

        const result = collectExams(signedInSubjects, profile);
        const exams = result.upcoming;

        if (!exams.length) {
            const main = mainSeries(profile);
            panel.appendChild(make("p", "cp-panel-text",
                result.pending.indexOf(main) !== -1
                    ? "cambridge hasn't published the " + seriesLabel(main) + " timetable yet. your countdown will start as soon as it's out."
                    : "no more exams for your subjects this series. well done for getting through them."
            ));
        } else {

            const first = exams[0];
            const days = daysBetween(todayKey(), first.next.date);

            const count = make("div", "cp-exam-count");
            count.appendChild(make("span", "cp-exam-days", days === 0 ? "today" : String(days)));
            if (days > 0) count.appendChild(make("span", "cp-exam-unit", days === 1 ? "day to go" : "days to go"));
            panel.appendChild(count);

            panel.appendChild(make("p", "cp-exam-name", first.name));
            panel.appendChild(make("p", "cp-panel-text", longDate(first.next.date) + " · " + (first.next.session ? SESSION_WORDS[first.next.session] : "test window")));

            if (first.choosable && !first.chosen) {
                panel.appendChild(make("p", "cp-panel-note", "earliest possible date. your school picks one of " + first.slots.length + "."));
            } else if (!profile.zone && first.slots.length > 1) {
                panel.appendChild(make("p", "cp-panel-note", "add your country in your profile for the exact date."));
            }

            /* Every exam still waiting on a date, not just the next one. */
            const toPick = exams.filter(exam => exam.choosable && !exam.chosen).length;

            if (toPick) {
                const pick = make("button", "cp-exam-pick",
                    "you have " + toPick + (toPick === 1 ? " exam" : " exams") + " to pick dates for");
                pick.type = "button";
                pick.addEventListener("click", () => showExamList({ focusUndecided: true }));
                panel.appendChild(pick);
            }
        }

        const all = make("button", "cp-panel-link cp-exam-all", "see all my exams");
        all.type = "button";
        all.addEventListener("click", () => showExamList());
        panel.appendChild(all);
    }

    /* ------------------------------------------------------------
       ALL UPCOMING EXAMS

       Every exam left this series, and where the school chooses
       between two dates, the student picks the one they sit.
       ------------------------------------------------------------ */

    function showExamList(options) {

        if (document.getElementById("examList")) return;

        const settings = options || {};

        const modal = make("div", "cp-modal");
        modal.id = "examList";
        modal.setAttribute("role", "dialog");
        modal.setAttribute("aria-modal", "true");
        modal.setAttribute("aria-labelledby", "examListTitle");

        const panel = make("div", "cp-modal-panel cp-exam-modal");
        const head = make("div", "cp-exam-modal-head");
        const title = make("h2", "", "your upcoming exams");
        title.id = "examListTitle";
        title.tabIndex = -1;
        const closeButton = make("button", "cp-modal-close", "×");
        closeButton.type = "button";
        closeButton.setAttribute("aria-label", "close");
        head.appendChild(title);
        head.appendChild(closeButton);
        panel.appendChild(head);

        panel.appendChild(make("p", "cp-exam-source",
            "these dates come from cambridge's published timetable for your zone. your school's exam timetable is always your main source, so check it if you're unsure."));

        const body = make("div");
        panel.appendChild(body);

        const status = make("p", "cp-form-status");
        status.setAttribute("role", "status");
        panel.appendChild(status);

        const actions = make("div", "cp-modal-actions");
        const edit = make("a", "cp-link-button", "edit exam details");
        edit.href = "account/#exams";
        const done = make("button", "cp-button", "done");
        done.type = "button";
        actions.appendChild(edit);
        actions.appendChild(done);
        panel.appendChild(actions);

        modal.appendChild(panel);
        document.body.appendChild(modal);

        const previousFocus = document.activeElement;

        function close() {
            modal.remove();
            document.removeEventListener("keydown", onKey);
            if (previousFocus && previousFocus.focus) previousFocus.focus();
        }

        function onKey(event) {
            if (event.key === "Escape") close();
        }

        document.addEventListener("keydown", onKey);
        modal.addEventListener("mousedown", event => { if (event.target === modal) close(); });
        closeButton.addEventListener("click", close);
        done.addEventListener("click", close);

        async function choose(exam, date) {
            status.textContent = "saving...";
            try {
                const slots = Object.assign({}, (examProfile && examProfile.examSlots) || {});
                if (date) {
                    slots[exam.key] = date;
                } else {
                    delete slots[exam.key];
                }
                examProfile = await CashewUserData.saveStudyProfile({ examSlots: slots });
                status.textContent = "saved.";
                fill();
                renderExam();
            } catch (error) {
                console.error("cashewpapers: unable to save your exam date", error);
                status.textContent = "that didn't save. please try again.";
            }
        }

        function fill() {

            body.textContent = "";

            const profile = examProfile || {};
            const result = collectExams(signedInSubjects || [], profile);

            if (!profile.zone) {
                body.appendChild(make("p", "cp-panel-note", "add your country in your profile to see the exact dates for where you sit your exams."));
            }

            if (!result.upcoming.length) {
                body.appendChild(make("p", "cp-panel-text", "no upcoming exams to show yet."));
            }

            const toPick = result.upcoming.filter(exam => exam.choosable && !exam.chosen).length;

            if (toPick) {
                body.appendChild(make("p", "cp-exam-topick",
                    toPick + (toPick === 1 ? " exam needs" : " exams need") + " a date. if you know which date your school is using, pick it below. if not, leave it on \"not sure yet\" and we'll count down to the earliest one."));
            }

            const list = make("ul", "cp-exam-list");

            result.upcoming.forEach(exam => {

                const item = make("li", "cp-exam-row" + (exam.choosable && !exam.chosen ? " is-undecided" : ""));
                const date = make("div", "cp-exam-row-date");
                const day = dateFromKey(exam.next.date);
                date.appendChild(make("span", "cp-exam-row-day", String(day.getDate())));
                date.appendChild(make("span", "cp-exam-row-month", MONTH_NAMES[day.getMonth()].slice(0, 3)));
                item.appendChild(date);

                const main = make("div", "cp-exam-row-main");
                main.appendChild(make("span", "cp-exam-row-name", exam.name));

                const undecided = exam.choosable && !exam.chosen;
                const meta = [undecided ? "date to pick" : DAY_NAMES[day.getDay()], exam.next.session ? SESSION_WORDS[exam.next.session] : "test window"];
                if (exam.next.duration) meta.push(exam.next.duration);
                main.appendChild(make("span", "cp-exam-row-meta", meta.join(" · ")));

                if (exam.choosable) {

                    const group = make("fieldset", "cp-exam-slots");
                    group.appendChild(make("legend", "", exam.chosen
                        ? "your school chooses the date. you picked:"
                        : "your school chooses one of these dates. which one is yours?"));

                    const today = todayKey();

                    exam.slots.forEach(slot => {
                        const label = make("label", "cp-exam-slot");
                        const input = make("input");
                        input.type = "radio";
                        input.name = "slot-" + exam.key;
                        input.value = slot.date;
                        input.checked = Boolean(exam.chosen && exam.chosen.date === slot.date);
                        input.disabled = slot.date < today;
                        input.addEventListener("change", () => choose(exam, slot.date));
                        label.appendChild(input);
                        label.appendChild(make("span", "", slotText(slot)));
                        group.appendChild(label);
                    });

                    /* For students who don't know yet: clears any choice. */
                    const unsure = make("label", "cp-exam-slot cp-exam-slot-unsure");
                    const unsureInput = make("input");
                    unsureInput.type = "radio";
                    unsureInput.name = "slot-" + exam.key;
                    unsureInput.value = "";
                    unsureInput.checked = !exam.chosen;
                    unsureInput.addEventListener("change", () => choose(exam, ""));
                    unsure.appendChild(unsureInput);
                    unsure.appendChild(make("span", "", "not sure yet"));
                    group.appendChild(unsure);

                    main.appendChild(group);
                }

                item.appendChild(main);
                list.appendChild(item);
            });

            body.appendChild(list);

            result.pending
                .filter(key => key !== mainSeries(profile))
                .forEach(key => {
                    body.appendChild(make("p", "cp-panel-note", "your " + seriesLabel(key) + " retakes will be added once cambridge publishes that timetable."));
                });
        }

        fill();
        title.focus();

        if (settings.focusUndecided) {
            const first = body.querySelector(".cp-exam-row.is-undecided");
            if (first) first.scrollIntoView({ block: "center" });
        }
    }

    /* ------------------------------------------------------------
       EXAM DETAILS POP-UP

       Shown once to signed-in students who haven't told us about
       their exams. "no thanks" stops it for good; closing it any
       other way brings it back next visit.
       ------------------------------------------------------------ */

    function showExamPrompt(fromButton) {

        if (document.getElementById("examPrompt")) return;

        const modal = make("div", "cp-modal");
        modal.id = "examPrompt";
        modal.setAttribute("role", "dialog");
        modal.setAttribute("aria-modal", "true");
        modal.setAttribute("aria-labelledby", "examPromptTitle");

        const panel = make("form", "cp-modal-panel");
        const title = make("h2", "", "a few quick details");
        title.id = "examPromptTitle";
        panel.appendChild(title);
        panel.appendChild(make("p", "cp-modal-text", "tell us a bit about your a levels so we can tailor cashewpapers to you, starting with a countdown to your next exam. it's optional, and you can change it any time in your profile."));

        const fieldsHolder = make("div");
        panel.appendChild(fieldsHolder);
        const fields = CashewProfile.mountExamFields(fieldsHolder, examProfile, { required: true });

        const status = make("p", "cp-form-status");
        status.setAttribute("role", "status");
        panel.appendChild(status);

        const actions = make("div", "cp-modal-actions");
        const skip = make("button", "cp-link-button", fromButton ? "cancel" : "no thanks, i'll skip this");
        skip.type = "button";
        const save = make("button", "cp-button", "save");
        save.type = "submit";
        actions.appendChild(skip);
        actions.appendChild(save);
        panel.appendChild(actions);
        modal.appendChild(panel);
        document.body.appendChild(modal);

        const previousFocus = document.activeElement;

        function close() {
            modal.remove();
            document.removeEventListener("keydown", onKey);
            if (previousFocus && previousFocus.focus) previousFocus.focus();
        }

        function onKey(event) {
            if (event.key === "Escape") close();
        }

        document.addEventListener("keydown", onKey);
        modal.addEventListener("mousedown", event => { if (event.target === modal) close(); });

        skip.addEventListener("click", async () => {
            close();
            if (fromButton) return;
            try {
                examProfile = await CashewUserData.saveStudyProfile({ promptDismissed: true });
            } catch (error) {
                console.error("cashewpapers: unable to save your choice", error);
            }
        });

        panel.addEventListener("submit", async event => {
            event.preventDefault();
            save.disabled = true;
            status.textContent = "saving...";
            try {
                examProfile = await CashewUserData.saveStudyProfile(fields.read());
                close();
                await loadTimetable().catch(() => {});
                renderExam();
            } catch (error) {
                console.error("cashewpapers: unable to save exam details", error);
                status.textContent = "that didn't save. please try again.";
                save.disabled = false;
            }
        });

        const firstInput = panel.querySelector("input, select");
        if (firstInput) firstInput.focus();
    }

    function renderWeek(schedule) {

        const panel = document.getElementById("homeWeek");

        if (!panel) return;

        panel.textContent = "";
        panel.appendChild(make("p", "cp-panel-label", "your week"));

        const rows = [];

        for (let offset = 0; offset < 7; offset += 1) {
            const date = new Date();
            date.setDate(date.getDate() + offset);
            const key = todayKey(date);
            (schedule[key] || []).forEach(entry => rows.push({ key, offset, entry }));
        }

        if (!rows.length) {
            panel.appendChild(make("p", "cp-panel-text", "nothing planned for the next 7 days."));
            const link = make("a", "cp-panel-button", "plan a paper");
            link.href = "scheduler/";
            panel.appendChild(link);
            return;
        }

        const listNode = make("ul", "cp-week-list");

        rows.slice(0, 4).forEach(row => {

            const item = make("li");
            const day = row.offset === 0 ? "today" : row.offset === 1 ? "tomorrow" : DAY_NAMES[dateFromKey(row.key).getDay()].slice(0, 3);
            const what = String(row.entry.code || row.entry.subject || "paper").toLowerCase();

            item.appendChild(make("span", "cp-week-day", day));

            if (row.entry.path) {
                const link = make("a", "cp-week-paper", what);
                link.href = row.entry.path;
                item.appendChild(link);
            } else {
                item.appendChild(make("span", "cp-week-paper", what));
            }

            listNode.appendChild(item);
        });

        panel.appendChild(listNode);

        if (rows.length > 4) {
            panel.appendChild(make("p", "cp-panel-note", "+ " + (rows.length - 4) + " more this week"));
        }

        const link = make("a", "cp-panel-link", "open my calendar");
        link.href = "scheduler/";
        panel.appendChild(link);
    }

    function renderNumbers(summary, plannedThisWeek) {

        const panel = document.getElementById("homeNumbers");

        if (!panel) return;

        panel.textContent = "";
        panel.appendChild(make("p", "cp-panel-label", "your numbers"));

        const grid = make("div", "cp-numbers");

        [
            [summary.completed, summary.completed === 1 ? "paper completed" : "papers completed"],
            [plannedThisWeek, "planned this week"]
        ].forEach(pair => {
            const cell = make("div", "cp-number");
            cell.appendChild(make("span", "cp-number-value", String(pair[0])));
            cell.appendChild(make("span", "cp-number-label", pair[1]));
            grid.appendChild(cell);
        });

        panel.appendChild(grid);

        /* A way into the completed papers list, right under the count. */
        const link = make("a", "cp-number-link", "see your completed papers");
        link.href = "scheduler/?tab=completed";
        grid.firstChild.appendChild(link);
    }

    function relativeTime(iso) {
        const then = new Date(iso);
        if (Number.isNaN(then.getTime())) return "";
        const days = daysBetween(todayKey(then), todayKey());
        if (days <= 0) return "opened today";
        if (days === 1) return "opened yesterday";
        if (days < 7) return "opened " + days + " days ago";
        if (days < 14) return "opened last week";
        return "opened " + shortDate(todayKey(then));
    }

    function renderResume(userId, completedKeys) {

        const section = document.getElementById("homeResume");

        if (!section) return;

        let last = null;

        try {
            last = JSON.parse(window.localStorage.getItem("cashewpapers:last-paper:" + userId) || "null");
        } catch (error) {
            last = null;
        }

        if (!last || !last.href || !last.code) {
            section.hidden = true;
            return;
        }

        const title = section.querySelector(".cp-resume-title");
        const meta = section.querySelector(".cp-resume-meta");
        const link = section.querySelector(".cp-resume-button");

        const subjectCode = String(last.code).slice(0, 4);
        const subjectKey = Object.keys(catalogSubjects).find(key => catalogSubjects[key].code === subjectCode);
        const done = last.paperKey && completedKeys.indexOf(last.paperKey) !== -1;

        title.textContent = (subjectKey ? subjectName(subjectKey) + " · " : "") + (last.label ? last.label + " · " : "") + last.code;
        meta.textContent = relativeTime(last.openedAt) + (done ? " · marked as completed" : "");
        link.href = last.href;

        section.hidden = false;
    }

    function renderSubjectProgress(completedKeys) {

        root.querySelectorAll(".cp-card[data-code]").forEach(card => {

            const prefix = card.dataset.code + "-";
            const limit = card.dataset.subject === "mathematics" ? allowedMaths : null;
            let total = Number(card.dataset.total) || 0;

            /* Only the maths papers the student takes. */
            if (limit && card.dataset.components) {
                const perComponent = JSON.parse(card.dataset.components);
                total = limit.reduce((sum, component) => sum + (perComponent[component] || 0), 0);
                card.querySelector(".cp-card-count").textContent = total + " papers";
            }

            const done = completedKeys.filter(key =>
                key.indexOf(prefix) === 0 &&
                (!limit || limit.indexOf(key.split("-").pop().charAt(0)) !== -1)
            ).length;

            const progress = card.querySelector(".cp-card-progress");

            if (!progress || !total) return;

            progress.querySelector(".cp-card-progress-count").textContent = done + " / " + total;
            progress.querySelector(".cp-card-bar span").style.width = Math.min(100, (done / total) * 100).toFixed(1) + "%";
            progress.hidden = false;
        });
    }

    const catalogSubjects = (function () {
        const out = {};
        root.querySelectorAll(".cp-card[data-subject]").forEach(card => {
            out[card.dataset.subject] = { code: card.dataset.code, name: card.dataset.name };
        });
        return out;
    })();

    /* Subject names before the search catalog has loaded. */
    if (!catalog) {
        catalog = { subjects: catalogSubjects, sessions: [], byCode: {} };
    }

    /* "sign up to..." cards in place of the dashboard for visitors. */
    function setTeasers(show) {
        const teasers = document.getElementById("homeTeasers");
        const subjectsTeaser = document.getElementById("homeSubjectsTeaser");
        if (teasers) teasers.hidden = !show;
        if (subjectsTeaser) subjectsTeaser.hidden = !show;
    }

    function showSignedOut() {
        root.classList.remove("is-signed-in");
        document.getElementById("homeDashboard").hidden = true;
        document.getElementById("homeResume").hidden = true;
        document.getElementById("homeEditSubjects").hidden = true;
        document.getElementById("homeSubjectsTitle").textContent = "subjects";
        setTeasers(true);
        root.querySelectorAll(".cp-card").forEach(card => { card.hidden = false; });
        root.querySelectorAll(".cp-card-progress").forEach(node => { node.hidden = true; });
        signedInSubjects = null;
        allowedMaths = null;
        if (examTimer) { window.clearInterval(examTimer); examTimer = null; }
    }

    async function loadDashboard() {

        const grid = root.querySelector(".cp-grid");

        try {

            const user = typeof getCurrentUser === "function" ? await getCurrentUser() : null;

            if (!user) {
                showSignedOut();
                return;
            }

            const selected = await CashewUserData.getSelectedSubjects();

            signedInSubjects = selected && selected.length ? selected : Object.keys(catalogSubjects);

            root.querySelectorAll(".cp-card[data-subject]").forEach(card => {
                card.hidden = signedInSubjects.indexOf(card.dataset.subject) === -1;
            });

            root.classList.add("is-signed-in");
            setTeasers(false);
            document.getElementById("homeSubjectsTitle").textContent = "your subjects";
            document.getElementById("homeEditSubjects").hidden = false;
            document.getElementById("homeDashboard").hidden = false;

            grid.classList.remove("cp-loading");

            examProfile = CashewUserData.getExamProfile(user);
            allowedMaths = examProfile.mathsPapers ? CashewProfile.mathsComponents(examProfile) : null;
            renderExam();

            if (!examProfile.level && !examProfile.promptDismissed) {
                showExamPrompt(false);
            }

            const [summary, schedule] = await Promise.all([
                CashewUserData.getProgressSummary().catch(error => {
                    console.error("cashewpapers: unable to load progress", error);
                    return { completedKeys: [], completed: 0, attempts: 0 };
                }),
                CashewUserData.getCalendarSchedule().catch(error => {
                    console.error("cashewpapers: unable to load calendar", error);
                    return {};
                })
            ]);

            let planned = 0;
            for (let offset = 0; offset < 7; offset += 1) {
                const date = new Date();
                date.setDate(date.getDate() + offset);
                planned += (schedule[todayKey(date)] || []).length;
            }

            renderWeek(schedule);
            renderNumbers(summary, planned);
            renderSubjectProgress(summary.completedKeys);
            renderResume(String(user.id), summary.completedKeys);

            if (examProfile.level) {
                try {
                    await loadTimetable();
                } catch (error) {
                    console.error("cashewpapers: unable to load the exam timetable", error);
                }
                renderExam();

                /* Keep the countdown right if the page stays open past midnight. */
                if (!examTimer) {
                    let shownDay = todayKey();
                    examTimer = window.setInterval(() => {
                        if (todayKey() !== shownDay) {
                            shownDay = todayKey();
                            renderExam();
                        }
                    }, 60000);
                }
            }

        } catch (error) {

            console.error("cashewpapers: unable to load your dashboard", error);

        } finally {

            grid.classList.remove("cp-loading");
        }
    }

    window.addEventListener("cashew-auth-change", loadDashboard);

    loadDashboard();

})();
