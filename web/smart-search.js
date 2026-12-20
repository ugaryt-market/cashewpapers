/*
 * Cashew Papers
 * Predictive paper search: understands subjects, series, years,
 * paper types (with synonyms), exact codes, inserts, source files
 * and grade thresholds. Used by the home page search and the search
 * bar at the top of every other page.
 */
(function () {

    function make(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined && text !== null) node.textContent = text;
        return node;
    }

    /* Relative path from this page back to the site root. */
    function siteRoot() {
        return (document.body && document.body.dataset.searchPrefix) || "";
    }

    const SERIES_LABEL = { m: "feb/march", s: "may/june", w: "oct/nov" };
    const SERIES_ORDER = { w: 3, s: 2, m: 1 };

    /* Set by pages that know the student: their subjects come first, maths shows only their papers. */
    let signedInSubjects = null;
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
            catalogPromise = fetch(siteRoot() + "data/search-catalog.json")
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
    /*
        Question papers and mark schemes have their own page next to
        their session page, e.g. physics/written/2024/may-june/9702-s24-qp-11/.
    */
    function paperPageHref(file, page) {
        const slug = fileName(file).replace(/\.pdf$/i, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
        return page.p + slug + "/";
    }

    /*
        Other files (inserts, grade thresholds) open in the viewer. The
        PDF storage address is written as "~" and slashes are left
        unescaped, which keeps these links short and readable.
    */
    function viewerHref(file, options) {

        const encode = value => {
            const base = catalog && catalog.base;
            const short = base && value.indexOf(base) === 0 ? "~" + value.slice(base.length) : value;
            return encodeURIComponent(short).replace(/%2F/gi, "/");
        };

        const add = (name, value) => value ? "&" + name + "=" + encode(value) : "";

        return "viewer/?file=" + encode(file) +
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
                    qp: paperPageHref(question, page),
                    ms: markScheme ? paperPageHref(markScheme, page) : ""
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

        return { subjects: data.subjects || {}, sessions, byCode, thresholds: data.thresholds || {}, base };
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
                : viewerHref(file, { returnTo: paper.page.p })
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
            href: viewerHref(file, { returnTo: page.p })
        };
    }

    /* Inserts, source files or grade thresholds for whatever else the query names. */
    function resourceSuggestions(q, groups, papersFor) {

        const out = [];
        const seen = {};

        function add(item) {
            /* A shared insert is the same file for every year: list it once. */
            const key = item && item.label;
            if (!item || seen[key]) return;
            seen[key] = true;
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

    /*
        Wire a search box up to the suggestions. The home page and the
        bar at the top of every other page both use this.
    */
    function mount(settings) {

        const box = settings.box;
        const input = settings.input;
        const list = settings.list;
        const status = settings.status;
        const optionId = settings.optionId || "searchOption";
        const emptyText = settings.emptyText ||
            "no matches yet. try a subject, a series like may june, a year, a code like 9709_s23_qp_12, or grade thresholds, inserts and source files";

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
                    const empty = make("li", "cp-search-empty", emptyText);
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
                option.id = optionId + index;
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
            input.setAttribute("aria-activedescendant", optionId + active);
            const current = list.children[active];
            if (current && current.scrollIntoView) current.scrollIntoView({ block: "nearest" });
        }

        function go(index) {
            const item = items[index];
            if (item && item.href) {
                const target = new URL(item.href, new URL(siteRoot() || "./", window.location.href));
                close();
                input.blur();
                window.location.assign(target.href);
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
        if (settings.slashKey) document.addEventListener("keydown", event => {

            if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;

            const target = event.target;
            const typing = target && (target.isContentEditable || /^(input|textarea|select)$/i.test(target.tagName));

            if (typing) return;

            event.preventDefault();
            input.focus();
        });

        /* Load the catalog once the page has settled, so the first keypress is instant. */
        if (settings.preload) {
            window.addEventListener("load", () => {
                window.setTimeout(() => loadCatalog().catch(() => {}), 600);
            });
        }
    }

    window.CashewSearch = {
        mount,
        loadCatalog,
        getCatalog: () => catalog,
        setContext(context) {
            if ("signedInSubjects" in context) signedInSubjects = context.signedInSubjects;
            if ("allowedMaths" in context) allowedMaths = context.allowedMaths;
        }
    };

    /* The bar at the top of every page except the home page, which has its own. */
    document.addEventListener("DOMContentLoaded", () => {

        const box = document.getElementById("navSearch");

        if (!box || document.querySelector(".cp-home")) {
            return;
        }

        mount({
            box,
            input: document.getElementById("navSearchInput"),
            list: document.getElementById("navSearchList"),
            status: document.getElementById("navSearchStatus"),
            optionId: "navSearchOption",
            slashKey: true
        });
    });
})();
