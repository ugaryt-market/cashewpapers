const SUBJECT_ICON_FILES = {
    mathematics: "16.png",
    physics: "17.svg",
    biology: "18.svg",
    chemistry: "19.png",
    economics: "20.svg",
    computerscience: "21.svg",
    psychology: "22.svg",
    business: "23.svg"
};


function normalizeSubjectKey(key) {
    return String(key)
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
}


function getSubjectIconFile(subjectKey) {
    return SUBJECT_ICON_FILES[
        normalizeSubjectKey(subjectKey)
    ] || null;
}


function generateSubjectSelectionPage(subjects) {

    const cards =
        Object.entries(subjects)
            .map(
                ([key, subject]) => {

                    const iconFile =
                        getSubjectIconFile(key);

                    const card = `

                    <button
                        type="button"
                        class="subject-card"
                        data-subject="${key}"
                        onclick="toggleSubject('${key}')"
                    >

                        <div class="subject-icon">
                            ${
                                iconFile
                                    ? `
                                        <img
                                            class="subject-icon-image"
                                            src="../assets/${iconFile}"
                                            alt=""
                                        >
                                    `
                                    : subject.icon
                            }
                        </div>

                        <div class="subject-info">

                            <h2>
                                ${subject.name}
                            </h2>

                            <div class="subject-code">
                                Cambridge ${subject.code}
                            </div>

                            <p>
                                ${subject.description}
                            </p>

                        </div>

                        <div class="checkmark">
                            ✓
                        </div>

                    </button>

                `;

                    /* Maths asks which optional papers are taken, inside its card. */
                    return key === "mathematics"
                        ? `<div class="subject-card-group" data-group="mathematics">${card}<div class="maths-panel" id="mathsPapers" hidden></div></div>`
                        : card;
                }
            )
            .join("");


    return `

<!DOCTYPE html>
<html lang="en">

<head>

    <meta charset="UTF-8">

    <meta
        name="viewport"
        content="width=device-width, initial-scale=1.0"
    >

    <title>
        choose subjects · cashew papers
    </title>

    <link
        rel="stylesheet"
        href="../style.css?v=0.1.97"
    >

    <link
        rel="preconnect"
        href="https://fonts.googleapis.com"
    >

    <link
        rel="preconnect"
        href="https://fonts.gstatic.com"
    >

    <link
        href="https://fonts.googleapis.com/css2?family=Questrial&display=swap"
        rel="stylesheet"
    >

    <script
        src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1"
    ></script>

    <script src="../auth.js?v=0.1.90"></script>

    <script src="../user-data.js?v=0.1.90"></script>

    <script src="../profile.js?v=0.1.90"></script>

    <style>

        * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
        }

        body {
            font-family:
                "Questrial",
                Arial,
                Helvetica,
                sans-serif;
            background: var(--bg);
            color: var(--text);
            min-height: 100vh;
            font-weight: 400;
            text-transform: lowercase;
        }

        button,
        input {
            font: inherit;
            text-transform: lowercase;
        }

        .nav {
            background: var(--card);
            border-bottom: 1px solid var(--border);
        }

        .nav-inner {
            max-width: var(--container-width);
            margin: auto;
            padding: var(--space-4) var(--space-6);
            display: flex;
            align-items: center;
        }

        .logo {
            display: inline-flex;
            align-items: center;
        }

        .brand-logo {
            width: 150px;
            height: 38px;
            display: block;
            object-fit: cover;
            object-position: center;
        }

        main {
            max-width: var(--container-width);
            margin: auto;
            padding: var(--space-12) var(--space-6) var(--space-12);
        }

        .hero {
            text-align: center;
            margin-bottom: var(--space-12);
        }

        .hero h1 {
            font-size: var(--font-display);
            letter-spacing: -2px;
            margin-bottom: var(--space-3);
            color: var(--primary);
            font-weight: 400;
        }

        .hero p {
            color: var(--muted);
            font-size: var(--font-heading);
            line-height: 1.6;
            font-weight: 400;
        }

        .subject-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: var(--space-4);
        }

        .subject-card {
            position: relative;
            background: var(--card);
            color: var(--text);
            border: 1px solid var(--border);
            border-radius: 0;
            padding: var(--space-6);
            box-shadow: var(--shadow);
            cursor: pointer;
            text-align: left;
            transition: 0.2s ease;
            font-weight: 400;
        }

        .subject-card:hover {
            transform: translateY(-3px);
            border-color: var(--subdued);
        }

        .subject-card.selected {
            border: 2px solid var(--primary);
            box-shadow: 0 10px 30px rgba(255, 150, 79, 0.12);
        }

        .subject-icon {
            width: 52px;
            height: 52px;
            border-radius: 0;
            background: #3a3c3f;
            border: 1px solid var(--border);
            display: flex;
            align-items: center;
            justify-content: center;
            margin-bottom: var(--space-4);
        }

        .subject-icon-image {
            width: 38px;
            height: 38px;
            object-fit: cover;
            object-position: center;
            display: block;
        }

        .subject-info h2 {
            font-size: var(--font-heading);
            margin-bottom: var(--space-1);
            color: var(--primary);
            font-weight: 400;
        }

        .subject-code {
            color: var(--muted);
            font-size: var(--font-body);
            margin-bottom: var(--space-2);
            font-weight: 400;
        }

        .subject-info p {
            color: var(--text);
            font-size: var(--font-body);
            line-height: 1.5;
            font-weight: 400;
        }

        .checkmark {
            position: absolute;
            top: 22px;
            right: 22px;
            width: 30px;
            height: 30px;
            border: 1px solid var(--border);
            border-radius: 0;
            background: #3a3c3f;
            color: transparent;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: 400;
        }

        .subject-card.selected .checkmark {
            background: var(--primary);
            border-color: var(--primary);
            color: #333438;
        }

        .setup-step {
            margin-bottom: var(--space-12);
        }

        .setup-step-head {
            display: flex;
            align-items: baseline;
            gap: var(--space-3);
            margin-bottom: var(--space-4);
        }

        .setup-step-number {
            flex: 0 0 32px;
            width: 32px;
            height: 32px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            border-radius: 50% !important;
            background: var(--primary);
            color: #333438;
            font-size: 16px;
            transform: translateY(-2px);
        }

        .setup-step-head h2 {
            color: var(--heading);
            font-size: 24px;
            font-weight: 400;
        }

        .setup-step-head p {
            margin-top: var(--space-1);
            color: var(--muted);
            line-height: 1.5;
        }

        .setup-exams {
            max-width: 720px;
            padding: var(--space-6);
            background: var(--card);
            border: 1px solid var(--border);
            border-radius: var(--radius-card) !important;
        }

        .setup-exams.needs-answer {
            border-color: var(--primary);
        }

        .continue-wrapper {
            margin-top: var(--space-8);
            text-align: center;
        }

        .subject-card-group {
            display: flex;
            flex-direction: column;
        }

        .subject-card-group .subject-card {
            flex: 1;
        }

        .subject-card-group.open .subject-card {
            border-bottom-width: 0;
            transform: none;
            box-shadow: none;
        }

        .maths-panel {
            background: var(--card);
            border: 2px solid var(--primary);
            border-top: 0;
            padding: 0 var(--space-6) var(--space-6);
            cursor: default;
        }

        .maths-panel[hidden] {
            display: none;
        }

        .continue-button {
            border: none;
            background: var(--primary);
            color: #333438;
            padding: var(--space-3) var(--space-6);
            border-radius: 0;
            font-size: var(--font-heading);
            font-weight: 400;
            cursor: pointer;
            transition: 0.15s ease;
        }

        .continue-button:hover {
            transform: translateY(-1px);
            opacity: 0.92;
        }

        .continue-button:disabled {
            opacity: 0.45;
            cursor: not-allowed;
            transform: none;
        }

        .selection-count {
            color: var(--muted);
            margin-top: var(--space-3);
            font-size: var(--font-body);
            font-weight: 400;
        }

        @media (max-width: 700px) {

            main {
                padding: var(--space-8) var(--space-4) var(--space-12);
            }

            .subject-grid {
                grid-template-columns: 1fr;
            }

            .hero h1 {
                font-size: var(--font-display);
            }

        }

    </style>

</head>

<body>

<nav class="nav">

    <div class="nav-inner">

        <a
            href="../"
            class="logo"
            aria-label="cashewpapers"
        >
            <img
                class="brand-logo"
                src="../assets/cashewpapers.svg"
                alt="cashewpapers"
            >
        </a>

    </div>

</nav>

<main>

    <section class="hero">

        <h1>
            Set up your study profile
        </h1>

        <p>
            Two quick steps, then you're in.
        </p>

    </section>

<section class="setup-step" aria-labelledby="stepExamsTitle">

    <div class="setup-step-head">
        <span class="setup-step-number" aria-hidden="true">1</span>
        <div>
            <h2 id="stepExamsTitle">your exams</h2>
            <p>we use this to count down to your next exam and to show the right papers.</p>
        </div>
    </div>

    <div class="setup-exams" id="setupExams"></div>

</section>

<section class="setup-step" aria-labelledby="stepSubjectsTitle">

    <div class="setup-step-head">
        <span class="setup-step-number" aria-hidden="true">2</span>
        <div>
            <h2 id="stepSubjectsTitle">your subjects</h2>
            <p>select all the subjects you want to see on your cashew papers homepage.</p>
        </div>
    </div>

    <div class="subject-grid">
        ${cards}
    </div>

</section>

<div class="continue-wrapper">

    <button
        id="continueButton"
        class="continue-button"
        type="button"
        onclick="saveSubjects()"
        disabled
    >
        Continue
    </button>

    <div
        id="selectionCount"
        class="selection-count"
    >
        Select at least one subject.
    </div>

</div>

</main>

<script>

let selectedSubjects =
    new Set();

let mathsPapers =
    null;

let examFields =
    null;

function examAnswers() {

    if (!examFields) return null;

    const exam = examFields.read();

    if (!exam.level || !exam.country || !exam.zone) return null;

    return exam;
}

async function loadSubjects() {

    try {

        const user =
            typeof getCurrentUser ===
            "function"
                ? await getCurrentUser()
                : null;

        if (!user) {
            window.location.href =
                "../login/";
            return;
        }

        const saved =
            await CashewUserData
                .getSelectedSubjects();

        selectedSubjects =
            new Set(
                saved || []
            );

        updateUI();

        const studyProfile =
            CashewUserData.getExamProfile(user);

        if (!examFields) {

            const examBox =
                document.getElementById("setupExams");

            examFields =
                CashewProfile.mountExamFields(
                    examBox,
                    studyProfile,
                    { prefix: "../", required: true }
                );

            examBox.addEventListener("change", () => {

                examBox.classList.remove("needs-answer");

                const level = examFields.read().level;

                if (mathsPapers && level && mathsPapers.setLevel) {
                    mathsPapers.setLevel(level);
                }

                updateUI();
            });
        }

        mathsPapers =
            CashewProfile.mountMathsPapers(
                document.getElementById("mathsPapers"),
                studyProfile.mathsPapers || [],
                { level: (examFields && examFields.read().level) || studyProfile.level }
            );

        updateUI();

    } catch (error) {

        console.error(
            "cashewpapers: unable to load selected subjects",
            error
        );

        updateUI();

    }

}

function updateUI() {

    document
        .querySelectorAll(
            ".subject-card"
        )
        .forEach(card => {

            const key =
                card.dataset.subject;

            card.classList.toggle(
                "selected",
                selectedSubjects.has(key)
            );

        });

    const mathsGroup =
        document.querySelector(
            '[data-group="mathematics"]'
        );

    if (mathsGroup) {
        const open =
            selectedSubjects.has("mathematics");
        mathsGroup.classList.toggle("open", open);
        document.getElementById("mathsPapers").hidden = !open;
    }

    const count =
        selectedSubjects.size;

    const continueButton =
        document.getElementById(
            "continueButton"
        );

    const selectionCount =
        document.getElementById(
            "selectionCount"
        );

    continueButton.disabled =
        count === 0;

    if (count === 0) {

        selectionCount.textContent =
            "Select at least one subject.";

    } else {

        selectionCount.textContent =
            count === 1
                ? "1 subject selected."
                : count + " subjects selected.";

    }

}

function toggleSubject(key) {

    if (
        selectedSubjects.has(key)
    ) {

        selectedSubjects.delete(
            key
        );

    } else {

        selectedSubjects.add(
            key
        );

    }

    updateUI();

}

async function saveSubjects() {

    if (
        selectedSubjects.size === 0
    ) {
        return;
    }

    const user =
        typeof getCurrentUser === "function"
            ? await getCurrentUser()
            : null;

    if (!user) {

        window.location.href =
            "../login/";

        return;

    }

    const continueButton =
        document.getElementById(
            "continueButton"
        );

    const exam =
        examAnswers();

    if (!exam) {

        const examBox =
            document.getElementById("setupExams");

        examBox.classList.add("needs-answer");

        examBox.scrollIntoView({ behavior: "smooth", block: "center" });

        document.getElementById("selectionCount").textContent =
            "answer the questions in step 1 first.";

        return;
    }

    continueButton.disabled =
        true;

    try {

        await CashewUserData
            .saveSelectedSubjects(
                [...selectedSubjects]
            );

        const profileChanges = {
            level: exam.level,
            country: exam.country,
            zone: exam.zone,
            series: exam.series
        };

        if (
            mathsPapers &&
            selectedSubjects.has("mathematics")
        ) {
            profileChanges.mathsPapers = mathsPapers.read();
        }

        await CashewUserData.saveStudyProfile(profileChanges);

        window.location.href =
            "../";

    } catch (error) {

        console.error(
            "cashewpapers: unable to save selected subjects",
            error
        );

        continueButton.disabled =
            false;

        const selectionCount =
            document.getElementById(
                "selectionCount"
            );

        selectionCount.textContent =
            "Unable to save subjects. Please try again.";

    }

}

window.addEventListener(
    "cashew-auth-change",
    event => {

        const authEvent =
            event &&
            event.detail &&
            event.detail.event;

        if (
            authEvent === "SIGNED_OUT"
        ) {

            window.location.href =
                "../login/";

            return;

        }

        loadSubjects();

    }
);

loadSubjects();

</script>

<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "8b6d9e3617b64ad1885ff1b1ed07da3d"}'></script><!-- End Cloudflare Web Analytics -->
</body>

</html>

    `;
}


module.exports =
    generateSubjectSelectionPage;
