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

    const KIND_ALIASES = {
        mcq: ["multiple choice", "mcq", "mcqs", "mc"],
        written: ["written"],
        practical: ["practicals", "practical", "prac"],
        theory: ["theory"],
        programming: ["programming", "coding", "prog"],
        pure: ["pure maths", "pure"],
        mechanics: ["mechanics", "mech"],
        statistics: ["probability and statistics", "statistics", "stats", "probability", "prob"]
    };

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

        return { subjects: data.subjects || {}, sessions, byCode };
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
            partial: "",
            unknown: []
        };

        const phrases = [];

        Object.entries(SUBJECT_ALIASES).forEach(([key, list]) => list.forEach(alias => phrases.push({ alias, type: "subject", value: key })));
        Object.entries(SERIES_ALIASES).forEach(([key, list]) => list.forEach(alias => phrases.push({ alias, type: "series", value: key })));
        Object.entries(KIND_ALIASES).forEach(([key, list]) => list.forEach(alias => phrases.push({ alias, type: "kind", value: key })));
        MS_ALIASES.forEach(alias => phrases.push({ alias, type: "ms", value: true }));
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
                    result.partial = token;
                    index += 1;
                    continue;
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

            lastWasSeries = matched.type === "series";
            index += matched.words.length;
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
        return paperKind === wanted;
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

    /*
        Suggestions for a parsed query: the best match first, then
        the next step down (subject → series → paper type → paper).
    */
    function buildSuggestions(raw) {

        const exact = exactCode(raw);

        if (exact && catalog.byCode[exact.code]) {
            const hit = catalog.byCode[exact.code];
            return [
                paperSuggestion(hit.group, hit.paper, exact.ms),
                paperSuggestion(hit.group, hit.paper, !exact.ms),
                { label: sessionLabel(hit.group), detail: "the whole session", href: hit.paper.page.p + "#paper-" + hit.paper.code }
            ].filter(Boolean);
        }

        const q = parseQuery(raw);
        const nothingKnown = !q.subject && !q.series && !q.year && !q.kind && !q.component;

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

        const papersFor = group => group.papers.filter(paper =>
            kindMatches(paper.k, q.kind) &&
            (!q.component || paper.n.charAt(0) === q.component) &&
            (!q.paper || paper.n === q.paper)
        );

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
                    out.push({ label: sessionLabel(group) + (q.kind ? " " + q.kind : ""), detail: papers.length + " papers", href: sessionHref(group, q.kind || q.component ? papers : null) });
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
                    label: sessionLabel(group) + (q.kind ? " " + q.kind : "") + (q.component && !q.paper ? " paper " + q.component : ""),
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

            out.push({ label: sessionLabel(group), detail: group.papers.length + " papers", href: sessionHref(group, null) });

            kindsOf(group.papers).forEach(kind => {
                const ofKind = group.papers.filter(paper => paper.k === kind);
                out.push({ label: sessionLabel(group) + " " + kind, detail: ofKind.length === 1 ? "1 paper" : ofKind.length + " papers", href: sessionHref(group, ofKind) });
            });

        } else {

            out.push({
                label: sessionLabel(group) + (q.kind ? " " + q.kind : "") + (q.component && !q.kind ? " paper " + q.component : ""),
                detail: papers.length === 1 ? "1 paper" : papers.length + " papers",
                href: sessionHref(group, papers)
            });

            papers.forEach(paper => out.push(paperSuggestion(group, paper, q.ms)));
        }

        return filterPartial(out.filter(Boolean), q.partial);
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
                    const empty = make("li", "cp-search-empty", "no matches yet. try a subject, a series like may june, a year, or a code like 9709_s23_qp_12");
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
        return fetch("data/exam-timetable.json")
            .then(response => {
                if (!response.ok) throw new Error("timetable " + response.status);
                return response.json();
            })
            .then(data => { timetable = data; return data; });
    }

    /*
        Components every candidate sits. Maths papers 2, 4, 5 and 6
        depend on the route a school picks, so the countdown only
        uses the papers every maths candidate sits: pure 1 (as) and
        pure 3 (a2).
    */
    function isCompulsory(code, component) {
        if (code === "9709") return component === "1" || component === "3";
        return true;
    }

    function examName(subjectKey, code, component) {

        const name = subjectKey === "mathematics" ? "maths" : subjectName(subjectKey);
        const kind = (window.cashewPaperKinds && window.cashewPaperKinds[subjectKey] && window.cashewPaperKinds[subjectKey][component]) || "written";

        if (subjectKey === "mathematics") return name + " " + kind;
        if (kind === "mcq" || kind === "practical") return name + " " + kind;
        return name + " paper " + component;
    }

    const SESSION_WORDS = { AM: "morning", PM: "afternoon", EV: "evening" };

    /*
        One entry per exam the person sits: the possible dates,
        across zones when their zone isn't set, and across the two
        practical slots some zones have.
    */
    function upcomingExams(subjectKeys, level, zone) {

        const codeToKey = {};
        subjectKeys.forEach(key => {
            if (catalogSubjects[key]) codeToKey[catalogSubjects[key].code] = key;
        });

        const zones = zone && timetable.zones[zone] ? [zone] : Object.keys(timetable.zones);
        const wantLevel = { as: ["AS"], a2: ["AL"], both: ["AS", "AL"] }[level] || ["AS", "AL"];
        const exams = {};

        zones.forEach(z => {
            timetable.zones[z].forEach(row => {

                const subjectKey = codeToKey[row.code];
                const component = String(row.component).charAt(0);

                if (!subjectKey || wantLevel.indexOf(row.level) === -1 || !isCompulsory(row.code, component)) return;

                const key = row.code + "/" + component;

                if (!exams[key]) {
                    exams[key] = { key, subjectKey, code: row.code, component, name: examName(subjectKey, row.code, component), slots: [] };
                }

                if (!exams[key].slots.some(slot => slot.date === row.date && slot.session === row.session)) {
                    exams[key].slots.push({ date: row.date, session: row.session, zone: z });
                }
            });
        });

        const today = todayKey();

        return Object.values(exams)
            .map(exam => {
                exam.slots.sort((a, b) => a.date.localeCompare(b.date));
                exam.future = exam.slots.filter(slot => slot.date >= today);
                exam.next = exam.future[0] || null;
                return exam;
            })
            .filter(exam => exam.next)
            .sort((a, b) => a.next.date.localeCompare(b.next.date) || a.name.localeCompare(b.name));
    }

    function renderExam() {

        const panel = document.getElementById("homeExam");

        if (!panel) return;

        panel.textContent = "";
        panel.appendChild(make("p", "cp-panel-label", "next exam"));

        const level = examProfile && examProfile.level;
        const zone = examProfile && examProfile.zone;

        if (!level) {
            panel.appendChild(make("p", "cp-panel-text", "tell us whether you're sitting as or a2 this may/june, and we'll count down to your first exam."));
            const link = make("a", "cp-panel-button", "set up my exams");
            link.href = "select-subjects/#exam-details";
            panel.appendChild(link);
            return;
        }

        if (!timetable || !signedInSubjects) {
            panel.appendChild(make("p", "cp-panel-text", "loading your timetable..."));
            return;
        }

        const exams = upcomingExams(signedInSubjects, level, zone);

        if (!exams.length) {
            panel.appendChild(make("p", "cp-panel-text", "no more " + timetable.series + " exams for your subjects. well done for getting through them."));
            return;
        }

        const first = exams[0];
        const today = todayKey();
        const days = daysBetween(today, first.next.date);

        const count = make("div", "cp-exam-count");
        count.appendChild(make("span", "cp-exam-days", days === 0 ? "today" : days === 1 ? "1" : String(days)));
        if (days > 0) count.appendChild(make("span", "cp-exam-unit", days === 1 ? "day to go" : "days to go"));
        panel.appendChild(count);

        panel.appendChild(make("p", "cp-exam-name", first.name));

        const when = longDate(first.next.date) + (first.next.session ? " · " + SESSION_WORDS[first.next.session] : " · test window");
        panel.appendChild(make("p", "cp-panel-text", when));

        const otherDates = first.future.slice(1).map(slot => shortDate(slot.date));

        if (otherDates.length) {
            const zoneSet = zone && timetable.zones[zone];
            panel.appendChild(make("p", "cp-panel-note",
                zoneSet
                    ? "or " + otherDates.join(" or ") + ", your school chooses the slot"
                    : "the date depends on your exam zone. set your zone for the exact day."
            ));
        }

        const later = exams.slice(1, 3);

        if (later.length) {
            const listNode = make("ul", "cp-exam-later");
            later.forEach(exam => {
                const item = make("li");
                item.appendChild(make("span", "", exam.name));
                item.appendChild(make("span", "cp-exam-later-date", shortDate(exam.next.date)));
                listNode.appendChild(item);
            });
            panel.appendChild(listNode);
        }

        const footer = make("p", "cp-panel-note");
        const levelWord = { as: "as", a2: "a2", both: "as + a2" }[level];
        footer.textContent = levelWord + " · " + (zone ? "zone " + zone : "zone not set") + " · ";
        const edit = make("a", "", "change");
        edit.href = "select-subjects/#exam-details";
        footer.appendChild(edit);
        panel.appendChild(footer);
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
            [summary.attempts, summary.attempts === 1 ? "score logged" : "scores logged"],
            [plannedThisWeek, "planned this week"]
        ].forEach(pair => {
            const cell = make("div", "cp-number");
            cell.appendChild(make("span", "cp-number-value", String(pair[0])));
            cell.appendChild(make("span", "cp-number-label", pair[1]));
            grid.appendChild(cell);
        });

        panel.appendChild(grid);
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

            const total = Number(card.dataset.total) || 0;
            const prefix = card.dataset.code + "-";
            const done = completedKeys.filter(key => key.indexOf(prefix) === 0).length;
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

    function showSignedOut() {
        root.classList.remove("is-signed-in");
        document.getElementById("homeDashboard").hidden = true;
        document.getElementById("homeResume").hidden = true;
        document.getElementById("homeEditSubjects").hidden = true;
        document.getElementById("homeSubjectsTitle").textContent = "subjects";
        root.querySelectorAll(".cp-card").forEach(card => { card.hidden = false; });
        root.querySelectorAll(".cp-card-progress").forEach(node => { node.hidden = true; });
        signedInSubjects = null;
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
            document.getElementById("homeSubjectsTitle").textContent = "your subjects";
            document.getElementById("homeEditSubjects").hidden = false;
            document.getElementById("homeDashboard").hidden = false;

            grid.classList.remove("cp-loading");

            examProfile = CashewUserData.getExamProfile(user);
            renderExam();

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
