/*
 * Cashew Papers
 * Profile page: every setting in one place. Subjects (and maths
 * papers), exam details and retakes, saved together.
 */
(function () {

    const root = document.querySelector(".cp-profile");

    if (!root) {
        return;
    }

    const status = document.getElementById("profileStatus");
    const saveButton = document.getElementById("profileSave");
    const subjectInputs = Array.from(root.querySelectorAll('input[name="profileSubject"]'));
    const mathsHolder = document.getElementById("profileMaths");
    const retakeList = document.getElementById("retakeList");
    const retakeSubject = document.getElementById("retakeSubject");
    const retakeSeries = document.getElementById("retakeSeries");
    const retakePapers = document.getElementById("retakePapers");
    const retakeAdd = document.getElementById("retakeAdd");

    const SERIES_NAMES = { "03": "feb/march", "11": "oct/nov" };
    const components = window.cashewSubjectComponents || {};
    const kinds = window.cashewPaperKinds || {};

    let examFields = null;
    let mathsFields = null;
    let retakes = [];

    function make(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined && text !== null) node.textContent = text;
        return node;
    }

    function subjectName(key) {
        const input = subjectInputs.find(item => item.value === key);
        return input ? input.dataset.name : key;
    }

    function componentLabel(subjectKey, component) {
        const kind = kinds[subjectKey] && kinds[subjectKey][component];
        if (!kind || kind === "written") return "paper " + component;
        return "paper " + component + " · " + kind;
    }

    /* The next sitting of a series: this year's if it hasn't passed, else next year's. */
    function nextYear(series) {
        const now = new Date();
        const month = series === "03" ? 3 : 11;
        return now.getMonth() + 1 > month ? now.getFullYear() + 1 : now.getFullYear();
    }

    function setStatus(text) {
        status.textContent = text || "";
    }

    const retakeStatus = document.getElementById("retakeStatus");

    function setRetakeStatus(text) {
        retakeStatus.textContent = text || "";
    }

    /* Retakes save as soon as they're added or removed. */
    async function saveRetakes(doneText) {
        setRetakeStatus("saving...");
        try {
            const saved = await CashewUserData.saveStudyProfile({ retakes });
            retakes = (saved.retakes || []).map(item => Object.assign({}, item));
            renderRetakeList();
            setRetakeStatus(doneText);
        } catch (error) {
            console.error("cashewpapers: unable to save retakes", error);
            setRetakeStatus("that didn't save. please try again.");
        }
    }

    function updateMathsPanel() {
        const maths = subjectInputs.find(input => input.value === "mathematics");
        mathsHolder.hidden = !(maths && maths.checked);
    }

    /* ---------------- retakes ---------------- */

    function renderRetakeList() {

        retakeList.textContent = "";

        if (!retakes.length) {
            retakeList.appendChild(make("li", "cp-retake-empty", "no retakes added."));
            return;
        }

        retakes.forEach((retake, index) => {

            const item = make("li", "cp-retake");
            const text = make("div", "cp-retake-text");
            text.appendChild(make("span", "cp-retake-title", subjectName(retake.subject) + " · " + SERIES_NAMES[retake.series] + " " + retake.year));
            text.appendChild(make("span", "cp-retake-detail", retake.components.map(component => componentLabel(retake.subject, component)).join(", ")));

            const remove = make("button", "cp-link-button", "remove");
            remove.type = "button";
            remove.setAttribute("aria-label", "remove " + subjectName(retake.subject) + " retake");
            remove.addEventListener("click", () => {
                retakes.splice(index, 1);
                renderRetakeList();
                saveRetakes("retake removed.");
            });

            item.appendChild(text);
            item.appendChild(remove);
            retakeList.appendChild(item);
        });
    }

    function renderRetakePapers() {

        retakePapers.textContent = "";

        const subjectKey = retakeSubject.value;

        (components[subjectKey] || []).forEach(component => {
            const choice = make("label", "cp-check");
            const input = make("input");
            input.type = "checkbox";
            input.value = component;
            input.name = "retakeComponent";
            const text = make("span", "cp-choice-text");
            text.appendChild(make("span", "cp-choice-title", componentLabel(subjectKey, component)));
            choice.appendChild(input);
            choice.appendChild(text);
            retakePapers.appendChild(choice);
        });
    }

    function renderRetakeSeries() {

        const exam = examFields ? examFields.read() : {};
        const keep = retakeSeries.value;

        retakeSeries.textContent = "";
        retakeSeries.appendChild(new Option("oct/nov " + nextYear("11"), "11"));

        /* Feb/March is only run in India. */
        if (exam.country === "IN") {
            retakeSeries.appendChild(new Option("feb/march " + nextYear("03"), "03"));
        }

        retakeSeries.value = Array.from(retakeSeries.options).some(option => option.value === keep) ? keep : "11";
    }

    retakeSubject.addEventListener("change", () => {
        renderRetakePapers();
        setRetakeStatus("");
    });

    retakeAdd.addEventListener("click", () => {

        const picked = Array.from(retakePapers.querySelectorAll("input:checked")).map(input => input.value);

        if (!retakeSubject.value || !picked.length) {
            setRetakeStatus("tick at least one paper you're retaking first.");
            return;
        }

        const series = retakeSeries.value || "11";

        retakes.push({ subject: retakeSubject.value, components: picked, series, year: nextYear(series) });
        renderRetakeList();
        retakePapers.querySelectorAll("input:checked").forEach(input => { input.checked = false; });
        saveRetakes("retake added and saved.");
    });

    /* ---------------- load and save ---------------- */

    async function load() {

        const user = typeof getCurrentUser === "function" ? await getCurrentUser() : null;

        if (!user) {
            window.location.href = "../login/";
            return;
        }

        document.getElementById("profileEmail").textContent = user.email || "your account";

        const profile = CashewUserData.getExamProfile(user);
        let selected = [];

        try {
            selected = await CashewUserData.getSelectedSubjects();
        } catch (error) {
            console.error("cashewpapers: unable to load subjects", error);
        }

        subjectInputs.forEach(input => { input.checked = selected.indexOf(input.value) !== -1; });

        mathsFields = CashewProfile.mountMathsPapers(mathsHolder, profile.mathsPapers || [], { level: profile.level });
        updateMathsPanel();

        examFields = CashewProfile.mountExamFields(document.getElementById("profileExam"), profile, { prefix: "../" });
        examFields.ready.then(renderRetakeSeries);
        document.getElementById("profileExam").addEventListener("change", () => {
            renderRetakeSeries();
            mathsFields.setLevel(examFields.read().level);
        });

        retakes = (profile.retakes || []).map(item => Object.assign({}, item));
        renderRetakeList();
        renderRetakePapers();

        root.classList.remove("is-loading");

        if (window.location.hash) {
            const target = document.getElementById(window.location.hash.slice(1));
            if (target) target.scrollIntoView({ block: "start" });
        }
    }

    subjectInputs.forEach(input => input.addEventListener("change", () => {
        updateMathsPanel();
        setStatus("unsaved changes");
    }));

    root.addEventListener("change", event => {
        if (event.target && !event.target.closest("#retakes")) {
            setStatus("unsaved changes");
        }
    });

    saveButton.addEventListener("click", async () => {

        const subjects = subjectInputs.filter(input => input.checked).map(input => input.value);

        if (!subjects.length) {
            setStatus("pick at least one subject.");
            return;
        }

        saveButton.disabled = true;
        setStatus("saving...");

        try {

            await CashewUserData.saveSelectedSubjects(subjects);

            const changes = Object.assign({}, examFields.read(), { retakes });

            if (subjects.indexOf("mathematics") !== -1) {
                changes.mathsPapers = mathsFields.read();
            }

            await CashewUserData.saveStudyProfile(changes);

            setStatus("saved.");

        } catch (error) {

            console.error("cashewpapers: unable to save your profile", error);
            setStatus("that didn't save. please try again.");

        } finally {

            saveButton.disabled = false;
        }
    });

    document.getElementById("logoutButton").addEventListener("click", async () => {
        try {
            await signOutUser();
            window.location.href = "../";
        } catch (error) {
            setStatus(error.message);
        }
    });

    load();

})();
