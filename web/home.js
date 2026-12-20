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


    let signedInSubjects = null;

    /* Maths components the student takes, or null to show every paper. */
    let allowedMaths = null;

    /* ------------------------------------------------------------
       PREDICTIVE SEARCH (smart-search.js)
       ------------------------------------------------------------ */

    const search = window.CashewSearch;

    if (search) {
        search.mount({
            box: document.getElementById("homeSearch"),
            input: document.getElementById("homeSearchInput"),
            list: document.getElementById("homeSearchList"),
            status: document.getElementById("homeSearchStatus"),
            optionId: "homeSearchOption",
            slashKey: true,
            preload: true
        });
    }

    /* Tell the search what we know about the student. */
    function updateSearchContext() {
        if (search) search.setContext({ signedInSubjects, allowedMaths });
    }

    function subjectName(key) {
        const loaded = search && search.getCatalog();
        return (loaded && loaded.subjects[key] && loaded.subjects[key].name) ||
            (catalogSubjects[key] && catalogSubjects[key].name) || key;
    }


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
        updateSearchContext();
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
            updateSearchContext();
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
