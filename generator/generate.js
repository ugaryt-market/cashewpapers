const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

// coconut

const generateSubjectSelectionPage =
    require("./subject-selection");

const {
    generateLoginPage,
    generateSignupPage,
    generateEmailConfirmedPage,
} = require("./auth-pages");

const pdfStorage = require("./pdf-storage");
const { GUIDE_FAQ, INSTAGRAM_URL } = require("./seo");

/*
    Cashew Papers Static Site Generator
    Version Alpha 0.1.97
*/

const ROOT = path.resolve(__dirname, "..");
const PAPERS_DIR = path.join(ROOT, "papers");
const DIST_DIR = path.join(ROOT, "dist");
const SUBJECTS_FILE = path.join(ROOT, "subjects.json");
const WEB_DIR = path.join(ROOT, "web");
const ASSETS_DIR = path.join(ROOT, "assets");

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

const CATEGORY_ICON_FILES = {
    pure: "pure.svg",
    statsmech: "stats.svg",
    written: "written.svg",
    practical: "practical.svg",
    theory: "stackofbooks.svg",
    programming: "21.svg",
    mcq: "mcq.svg",
    approaches: "22.svg",
    specialist: "stackofbooks.svg",
    responses: "written.svg",
};

const IMAGE_ASSETS = [
    "cashewpapers.svg",
    "email-logo.png",
    "og-image.jpg",
    "favicon.svg",
    "16.png",
    "17.svg",
    "18.svg",
    "19.png",
    "20.svg",
    "21.svg",
    "22.svg",
    "23.svg",
    "pure.svg",
    "stats.svg",
    "written.svg",
    "practical.svg",
    "calendar.svg",
    "stackofbooks.svg",
    "mcq.svg"
];

/*
    ------------------------------------------------------------
    SUBJECT CATEGORIES

    Some subjects have an extra "component" level between the
    subject and the year (e.g. Mathematics splits into Pure and
    Statistics/Mechanics; the sciences split into Written and
    Practical). Any subject key listed here gets that extra
    level, using exactly the same algorithm.

    Repository layout for a categorized subject:

        papers/<subjectKey>/<categoryKey>/<year>/<session>/file.pdf

    Each entry is: [categoryKey, displayName, fallbackIcon, breadcrumbLabel]

    Subjects deliberately left OUT of this map (e.g. Business) skip
    the category level entirely and go straight from the subject
    page into the year grid.
    ------------------------------------------------------------
*/

const SUBJECT_CATEGORIES = {

    mathematics: [
        ["pure", "Pure", "📐", "pure"],
        ["statsmech", "Statistics / Mechanics", "📊", "stats/mech"]
    ],

    physics: [
        ["written", "Written", "📝", "written"],
        ["practical", "Practical", "🧪", "practical"]
    ],

    chemistry: [
        ["written", "Written", "📝", "written"],
        ["practical", "Practical", "🧪", "practical"]
    ],

    biology: [
        ["written", "Written", "📝", "written"],
        ["practical", "Practical", "🧪", "practical"]
    ],

    /*
        Computer Science (9618): Papers 1 & 3 are the written theory
        papers (Theory Fundamentals / Advanced Theory), Papers 2 & 4
        are the programming/problem-solving papers (Fundamental
        Problem-solving & Programming / Practical on-computer
        programming).
    */
    "computer-science": [
    ["theory", "Theory", "📘", "theory"],
    ["programming", "Programming", "💻", "programming"]
],

    /*
        Psychology (9990): Papers 1 & 2 (Approaches, Issues and
        Debates / Research Methods) form the general "Approaches &
        Research" component, while Papers 3 & 4 are the Specialist
        Options component (Specialist Options: Approaches, Issues
        and Debates / Specialist Options: Application and Research
        Methods).
    */
    psychology: [
        ["approaches", "Approaches / Research Methods", "🧠", "approaches / research methods"],
        ["specialist", "Specialist Options", "🔬", "specialist"]
    ],

    /*
        Economics (9708): Papers 1 & 3 are the Multiple Choice
        papers (AS / A Level), Papers 2 & 4 are the Data Response
        and Essays papers.
    */
    economics: [
        ["mcq", "Multiple Choice", "🔢", "mcq"],
        ["responses", "Data Response & Essays", "📝", "responses"]
    ]

    /*
        Business (9609) is intentionally NOT listed here. All four
        of its papers (Short Answer and Essay, Data Response,
        Business Strategy, Business Strategy Essay) are exposed
        directly under the subject's year grid, with no extra
        category level in between.
    */

};

/*
    Short label used for the subject's own breadcrumb crumb.
    Falls back to the lowercased subject name when not listed.
*/
const SUBJECT_SHORT_LABELS = {
    mathematics: "maths"
};


/* ============================================================
   BASIC HELPERS
   ============================================================ */

function ensureDir(dir) {
    fs.mkdirSync(dir, { recursive: true });
}

function writeFile(file, content) {
    ensureDir(path.dirname(file));
    fs.writeFileSync(file, content, "utf8");
}

function readJSON(file) {
    return JSON.parse(fs.readFileSync(file, "utf8"));
}

function normalizeSubjectKey(key) {
    return String(key)
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
}

function assetPath(filename, depth = 0) {
    return ("../".repeat(depth)) + "assets/" + filename;
}

function getSubjectIconFile(subjectKey) {
    return SUBJECT_ICON_FILES[normalizeSubjectKey(subjectKey)] || null;
}

function getCategoryIconFile(categoryKey) {
    return CATEGORY_ICON_FILES[categoryKey] || null;
}

function copyImageAssets() {

    const targetDir = path.join(DIST_DIR, "assets");
    ensureDir(targetDir);

    for (const filename of IMAGE_ASSETS) {

        const source = path.join(ASSETS_DIR, filename);

        if (!fs.existsSync(source)) {
            throw new Error(`Missing image asset: ${source}`);
        }

        fs.copyFileSync(source, path.join(targetDir, filename));
    }
}


/* ============================================================
   SUBJECT CATEGORY HELPERS
   ============================================================ */

function hasCategories(subjectKey) {
    return Object.prototype.hasOwnProperty.call(SUBJECT_CATEGORIES, subjectKey);
}

function getCategories(subjectKey) {
    return SUBJECT_CATEGORIES[subjectKey] || null;
}

function getCategoryInfo(subjectKey, categoryKey) {

    const categories = getCategories(subjectKey);

    if (!categories) {
        return null;
    }

    return categories.find(entry => entry[0] === categoryKey) || null;
}

function subjectShortLabel(subjectKey, subject) {
    return SUBJECT_SHORT_LABELS[subjectKey] || subject.name.toLowerCase();
}


/* ============================================================
   SESSION HANDLING
   ============================================================ */

function sessionName(code, year) {

    const type = code[0].toLowerCase();

    if (type === "s") {
        return `May / June ${year}`;
    }

    if (type === "w") {
        return `October / November ${year}`;
    }

    if (type === "m") {
        return `February / March ${year}`;
    }

    return code.toUpperCase();
}

function shortSessionName(code) {

    const type = code[0].toLowerCase();

    if (type === "m") {
        return "feb/march";
    }

    if (type === "w") {
        return "oct/nov";
    }

    if (type === "s") {
        return "may/june";
    }

    return code.toLowerCase();
}

function sessionSlug(code) {

    const type = code[0].toLowerCase();

    if (type === "s") {
        return "may-june";
    }

    if (type === "w") {
        return "october-november";
    }

    if (type === "m") {
        return "february-march";
    }

    return code.toLowerCase();
}


/* ============================================================
   FILE PARSING
   ============================================================ */

function parsePaperFilename(filename) {

    const match = filename.match(
        /^(\d+)_([a-z]\d{2})_(qp|ms|er|in|sf)_(\d+)\.(pdf|zip)$/i
    );

    /* Source files are ZIPs; the existing paper resources are PDFs. */
    if (
        !match ||
        (match[3].toLowerCase() === "sf" && match[5].toLowerCase() !== "zip") ||
        (match[3].toLowerCase() !== "sf" && match[5].toLowerCase() !== "pdf")
    ) {
        return null;
    }

    return {
        code: match[1],
        sessionCode: match[2].toLowerCase(),
        type: match[3].toLowerCase(),
        paper: match[4]
    };
}

/* Grade thresholds apply to an entire subject/session, not a component. */
function parseGradeBoundaryFilename(filename) {

    const match = filename.match(
        /^(\d+)_([a-z]\d{2})_gt(?:\.pdf)?$/i
    );

    if (!match) {
        return null;
    }

    return {
        code: match[1],
        sessionCode: match[2].toLowerCase()
    };
}

function isPaperResourceFilename(filename) {
    return Boolean(parsePaperFilename(filename));
}


/* ============================================================
   REPOSITORY SCANNER
   ============================================================ */

/*
    External PDFs (pdf-manifest.json) are not on disk, so discovery merges
    them in here. Every caller of scanFiles() therefore sees the same file
    list it saw when all PDFs were stored locally. External entries have
    absolute: null and external: true. If a manifest file is also still on
    disk (e.g. before the local copies are removed) the external entry wins,
    so the build output does not depend on whether local copies exist.
*/
const EXTERNAL_PDFS = pdfStorage.loadManifest().files;

function isExternalRepositoryPath(absolutePath) {
    return EXTERNAL_PDFS.has(
        pdfStorage.toPosix(path.relative(ROOT, absolutePath))
    );
}

function scanFiles(dir, base = dir) {

    const results = scanLocalFiles(dir, base)
        .filter(file => !isExternalRepositoryPath(file.absolute));

    const dirPrefix =
        pdfStorage.toPosix(path.relative(ROOT, dir)) + "/";

    for (const repositoryPath of EXTERNAL_PDFS.keys()) {

        if (!repositoryPath.startsWith(dirPrefix)) {
            continue;
        }

        const fullPath = path.join(ROOT, ...repositoryPath.split("/"));

        results.push({
            absolute: null,
            relative: path.relative(base, fullPath),
            external: true
        });
    }

    /*
        readdirSync returns sorted entries, so the original scan was a
        depth-first walk in sorted order. Comparing path components
        reproduces exactly that order for the merged list.
    */
    return results.sort((a, b) => {

        const aParts = a.relative.split(path.sep);
        const bParts = b.relative.split(path.sep);

        for (let i = 0; i < Math.min(aParts.length, bParts.length); i += 1) {
            if (aParts[i] !== bParts[i]) {
                return aParts[i] < bParts[i] ? -1 : 1;
            }
        }

        return aParts.length - bParts.length;
    });
}

/* True if a directory exists locally or contains external PDFs. */
function repositoryDirExists(dir) {

    if (fs.existsSync(dir)) {
        return true;
    }

    const dirPrefix =
        pdfStorage.toPosix(path.relative(ROOT, dir)) + "/";

    for (const repositoryPath of EXTERNAL_PDFS.keys()) {
        if (repositoryPath.startsWith(dirPrefix)) {
            return true;
        }
    }

    return false;
}

/*
    The path stored in the paper database for a discovered file:
    - local files keep their site-relative path ("papers/...")
    - external files get their full storage URL
*/
function filePublicPath(subjectKey, file) {

    const repositoryPath =
        path
            .join("papers", subjectKey, file.relative)
            .split(path.sep)
            .join("/");

    return file.external
        ? pdfStorage.externalUrl(repositoryPath)
        : repositoryPath;
}

/*
    Builds an href for a database path from a generated page. Relative
    (local) paths get the page's "../" prefix; absolute storage URLs must
    be used unchanged.
*/
function resourceHref(resourcePath, resourcePrefix) {

    return pdfStorage.isAbsoluteUrl(resourcePath)
        ? resourcePath
        : resourcePrefix + resourcePath;
}

/*
    Browser helper for externally stored PDFs, embedded in every page by
    documentHTML() as window.cashewPdf.

    raw.githubusercontent.com allows cross-origin fetches
    (Access-Control-Allow-Origin: *), but it serves PDFs as
    application/octet-stream with X-Frame-Options: deny. Pointing an
    <iframe> or a link straight at it would download the file instead of
    displaying it. So the PDF is fetched and shown from a same-origin
    blob: URL typed application/pdf, which the browser's built-in PDF
    viewer displays exactly as it displayed the old local files.

    This function is serialized with toString(), so it must not reference
    anything outside its own body.
*/
function cashewPdfClient(storageBase) {

    var blobUrls = {};

    function resourceUrl(resourcePath, base) {
        return new URL(
            resourcePath,
            new URL(base || "../", window.location.href)
        ).href;
    }

    function needsBlob(url) {
        var parsed = new URL(url, window.location.href);
        return (
            url.indexOf(storageBase + "/") === 0 ||
            (
                parsed.origin === window.location.origin &&
                parsed.pathname.indexOf("/papers/") !== -1 &&
                /\.pdf$/i.test(parsed.pathname)
            )
        );
    }

    function blobUrl(url) {

        if (!blobUrls[url]) {

            blobUrls[url] = fetch(url)
                .then(function (response) {
                    if (!response.ok) {
                        throw new Error("PDF request failed: HTTP " + response.status);
                    }
                    return response.blob();
                })
                .then(function (blob) {
                    return URL.createObjectURL(
                        new Blob([blob], { type: "application/pdf" })
                    );
                })
                .catch(function (error) {
                    delete blobUrls[url];
                    throw error;
                });
        }

        return blobUrls[url];
    }

    /*
        Phones and tablets cannot show a PDF inside a frame (Android shows
        nothing, iOS only the first page), so on touch-only devices the
        pages are drawn with PDF.js into a scrolling list that takes the
        frame's place. Desktop browsers keep their built-in PDF viewer.
    */
    var PDFJS_BUILD = "https://cdn.jsdelivr.net/npm/pdfjs-dist@6.3.289/build/";
    var pdfjsPromise = null;

    function inlinePdfUnsupported() {

        if (navigator.pdfViewerEnabled === false) {
            return true;
        }

        return Boolean(
            window.matchMedia &&
            window.matchMedia("(pointer: coarse)").matches &&
            !window.matchMedia("(any-pointer: fine)").matches
        );
    }

    function loadPdfJs() {

        if (!pdfjsPromise) {

            pdfjsPromise = import(PDFJS_BUILD + "pdf.min.mjs").then(
                function (module) {
                    module.GlobalWorkerOptions.workerSrc =
                        PDFJS_BUILD + "pdf.worker.min.mjs";
                    return module;
                },
                function (error) {
                    pdfjsPromise = null;
                    throw error;
                }
            );
        }

        return pdfjsPromise;
    }

    function renderPdfPages(frame, url) {

        var list = frame.nextElementSibling;

        if (!list || !list.classList.contains("cashew-pdf-pages")) {
            list = document.createElement("div");
            list.className = "cashew-pdf-pages";
            list.setAttribute("role", "document");
            list.setAttribute("aria-label", frame.title || "pdf");
            frame.insertAdjacentElement("afterend", list);
        }

        frame.style.display = "none";
        list.innerHTML = '<p class="cashew-pdf-status">loading paper...</p>';

        var source = needsBlob(url) ? blobUrl(url) : Promise.resolve(url);

        return source.then(function (displayUrl) {

            return loadPdfJs()
                .then(function (pdfjs) {
                    return pdfjs.getDocument({ url: displayUrl }).promise;
                })
                .then(function (pdf) {

                    list.innerHTML = "";

                    var pending = [];
                    var drawCount = 0;

                    /* Pages far from the screen are released to keep memory low. */
                    function release(slot) {
                        delete slot.dataset.drawn;
                        slot.innerHTML = "";
                    }

                    function draw(slot) {

                        if (slot.dataset.drawn) {
                            return;
                        }

                        var token = String(++drawCount);
                        slot.dataset.drawn = token;

                        pdf.getPage(Number(slot.dataset.page)).then(function (page) {

                            var base = page.getViewport({ scale: 1 });
                            var ratio = Math.min(window.devicePixelRatio || 1, 2);
                            var width = Math.max(slot.clientWidth, 320) * ratio;
                            var viewport = page.getViewport({ scale: width / base.width });
                            var canvas = document.createElement("canvas");

                            canvas.width = Math.floor(viewport.width);
                            canvas.height = Math.floor(viewport.height);

                            return page.render({
                                canvas: canvas,
                                canvasContext: canvas.getContext("2d"),
                                viewport: viewport
                            }).promise.then(function () {
                                if (slot.dataset.drawn === token) {
                                    slot.innerHTML = "";
                                    slot.appendChild(canvas);
                                }
                            });

                        }).catch(function (error) {
                            if (slot.dataset.drawn === token) release(slot);
                            console.error("cashewpapers: unable to draw page", error);
                        });
                    }

                    for (var number = 1; number <= pdf.numPages; number++) {
                        pending.push(pdf.getPage(number));
                    }

                    return Promise.all(pending).then(function (pages) {

                        pages.forEach(function (page, index) {

                            var base = page.getViewport({ scale: 1 });
                            var slot = document.createElement("div");

                            slot.className = "cashew-pdf-page";
                            slot.dataset.page = String(index + 1);
                            slot.style.aspectRatio = base.width + " / " + base.height;
                            list.appendChild(slot);

                        });

                        var observer = "IntersectionObserver" in window
                            ? new IntersectionObserver(function (entries) {
                                entries.forEach(function (entry) {
                                    if (entry.isIntersecting) draw(entry.target);
                                    else release(entry.target);
                                });
                            }, { root: list, rootMargin: "150% 0px" })
                            : null;

                        Array.prototype.forEach.call(list.children, function (slot) {
                            if (observer) observer.observe(slot);
                            else draw(slot);
                        });

                        return displayUrl;
                    });
                });

        }).catch(function (error) {

            console.error("cashewpapers: unable to show pdf", error);

            list.innerHTML =
                '<p class="cashew-pdf-status">this paper could not be shown here. ' +
                '<a href="' + url.replace(/"/g, "&quot;") + '" target="_blank" rel="noopener">open the pdf</a></p>';

            return url;
        });
    }

    /* Resolves to the URL actually displayed (blob: or the original). */
    function loadIntoFrame(frame, url, hash) {

        if (inlinePdfUnsupported()) {
            return renderPdfPages(frame, url);
        }

        if (!needsBlob(url)) {
            frame.src = url + (hash || "");
            return Promise.resolve(url);
        }

        return blobUrl(url).then(
            function (objectUrl) {
                frame.src = objectUrl + (hash || "");
                return objectUrl;
            },
            function (error) {
                console.error("cashewpapers: unable to load pdf", error);
                frame.src = url + (hash || "");
                return url;
            }
        );
    }

    /* Plain links to external PDFs (examiner reports, inserts, ...). */
    document.addEventListener("click", function (event) {

        var link = event.target && event.target.closest
            ? event.target.closest("a[href]")
            : null;

        if (
            !link ||
            event.defaultPrevented ||
            event.button !== 0 ||
            event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
            link.hasAttribute("download") ||
            link.href.indexOf(storageBase + "/") !== 0
        ) {
            return;
        }

        event.preventDefault();

        var url = link.href;
        var openInNewTab = link.target === "_blank";
        var newTab = openInNewTab ? window.open("about:blank", "_blank") : null;

        document.documentElement.style.cursor = "progress";

        blobUrl(url).then(
            function (objectUrl) {
                if (newTab) newTab.location.href = objectUrl;
                else window.location.href = objectUrl;
            },
            function (error) {
                console.error("cashewpapers: unable to open pdf", error);
                if (newTab) newTab.location.href = url;
                else window.location.href = url;
            }
        ).then(function () {
            document.documentElement.style.cursor = "";
        });
    });

    window.cashewPdf = {
        storageBase: storageBase,
        resourceUrl: resourceUrl,
        loadIntoFrame: loadIntoFrame,
        blobUrl: blobUrl
    };
}

function cashewPdfClientScript() {

    return (
        "<script>\n(" +
        cashewPdfClient.toString() +
        ")(" +
        JSON.stringify(pdfStorage.PDF_STORAGE_BASE) +
        ");\n</script>"
    );
}

function scanLocalFiles(dir, base = dir) {

    const results = [];

    if (!fs.existsSync(dir)) {
        return results;
    }

    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {

        const fullPath = path.join(dir, entry.name);

        if (entry.isDirectory()) {

            results.push(...scanLocalFiles(fullPath, base));

        } else {

            results.push({
                absolute: fullPath,
                relative: path.relative(base, fullPath)
            });

        }
    }

    return results;
}


/* ============================================================
   DATABASE
   ============================================================ */

const FLAT_PAPER_CATEGORY_RULES = {
    mathematics: {
        pure: ["1", "2", "3"],
        statsmech: ["4", "5", "6"]
    },

    physics: {
        written: ["1", "2", "4"],
        practical: ["3", "5"]
    },

    chemistry: {
        written: ["1", "2", "4"],
        practical: ["3", "5"]
    },

    biology: {
        written: ["1", "2", "4"],
        practical: ["3", "5"]
    },

    economics: {
        mcq: ["1", "3"],
        responses: ["2", "4"]
    },

    "computer-science": {
        theory: ["1", "3"],
        programming: ["2", "4"]
    },

    psychology: {
        approaches: ["1", "2"],
        specialist: ["3", "4"]
    }
};

function inferFlatCategory(subjectKey, paperNumber) {

    const rules =
        FLAT_PAPER_CATEGORY_RULES[subjectKey];

    if (!rules) {
        return null;
    }

    /*
        Cambridge paper filenames use components such as:

        11, 12, 13 → Paper 1
        21, 22, 23 → Paper 2
        31, 32, 33 → Paper 3
        41, 42, 43 → Paper 4

        Therefore the first digit identifies the paper.
    */

    const paper =
        String(paperNumber || "")
            .trim()
            .charAt(0);

    if (!paper) {
        return null;
    }

    for (
        const [categoryKey, paperNumbers]
        of Object.entries(rules)
    ) {

        if (paperNumbers.includes(paper)) {
            return categoryKey;
        }

    }

    return null;
}


function resolveSourceFileCollision(existingPath, candidatePath, existingIsFlat, candidateIsFlat) {

    if (!existingPath) {
        return candidatePath;
    }

    const hashFile = relativePath =>
        crypto
            .createHash("sha256")
            .update(fs.readFileSync(path.join(ROOT, relativePath)))
            .digest("hex");

    if (hashFile(existingPath) !== hashFile(candidatePath)) {
        throw new Error(
            `Conflicting Computer Science source-file ZIPs for ${path.basename(candidatePath)}: ` +
            `${existingPath} and ${candidatePath}. Keep one version or make the files identical.`
        );
    }

    // Identical duplicates are safe: prefer the established nested layout over flat uploads.
    if (existingIsFlat && !candidateIsFlat) {
        return candidatePath;
    }

    if (!existingIsFlat && candidateIsFlat) {
        return existingPath;
    }

    // Stable selection when both copies use the same layout.
    return [existingPath, candidatePath].sort()[0];
}

function buildDatabase(subjects) {

    const database = {};

    for (const [subjectKey, subject] of Object.entries(subjects)) {

        const subjectPath =
            path.join(PAPERS_DIR, subjectKey);

        if (!repositoryDirExists(subjectPath)) {
            continue;
        }

        database[subjectKey] = {
            subject,
            years: {},
            gradeBoundaries: {}
        };

        const subjectFiles =
            scanFiles(subjectPath);

        for (const file of subjectFiles) {

            const filenameOnly = path.basename(file.relative);
            const gradeBoundary = parseGradeBoundaryFilename(filenameOnly);

            /* Grade boundaries may be stored anywhere below a subject. */
            if (gradeBoundary) {

                if (gradeBoundary.code === subject.code) {
                    database[subjectKey].gradeBoundaries[
                        gradeBoundary.sessionCode
                    ] = path.join("papers", subjectKey, file.relative)
                        .split(path.sep)
                        .join("/");
                }

                continue;
            }

            if (!isPaperResourceFilename(filenameOnly)) {
                continue;
            }

                        const parts =
                file.relative.split(path.sep);

            let year;
            let sessionFolder;
            let filename;
            let categoryKey = null;
            let isFlatFile = false;

            /*
                Both categorized and uncategorized subjects
                support the flat repository format.

                Categorized subjects:

                Existing:
                <subject>/
                <category>/
                <year>/
                <session>/
                file.pdf

                New flat format:
                <subject>/
                file.pdf

                Uncategorized subjects:

                Existing:
                <subject>/
                <year>/
                <session>/
                file.pdf

                New flat format:
                <subject>/
                file.pdf
            */

            if (hasCategories(subjectKey)) {

                if (parts.length === 1) {

                    isFlatFile = true;
                    filename = parts[0];

                } else {

                    if (parts.length < 4) {
                        continue;
                    }

                    categoryKey = parts[0];
                    year = parts[1];
                    sessionFolder = parts[2];
                    filename = parts[3];

                }

            } else {

                if (parts.length === 1) {

                    isFlatFile = true;
                    filename = parts[0];

                } else {

                    if (parts.length < 3) {
                        continue;
                    }

                    year = parts[0];
                    sessionFolder = parts[1];
                    filename = parts[2];

                }

            }

            const parsed =
                parsePaperFilename(filename);

            if (!parsed) {
                continue;
            }

            if (
                parsed.type === "sf" &&
                subjectKey !== "computer-science"
            ) {
                continue;
            }

            if (parsed.code !== subject.code) {
                continue;
            }

            /*
                Flat files derive their year and session
                directly from the filename.

                Categorized subjects also derive their
                category from the paper number.
            */

            if (isFlatFile) {

                if (hasCategories(subjectKey)) {

                    categoryKey =
                        inferFlatCategory(
                            subjectKey,
                            parsed.paper
                        );

                    if (!categoryKey) {
                        continue;
                    }

                }

                year =
                    "20" +
                    parsed.sessionCode.slice(1);

                sessionFolder =
                    parsed.sessionCode;

            }

            /*
                Make sure the category found in an existing
                manually-organized folder is actually valid.
            */

            if (
                hasCategories(subjectKey) &&
                !getCategoryInfo(
                    subjectKey,
                    categoryKey
                )
            ) {
                continue;
            }

            /*
                Make sure the category found in an existing
                manually-organized folder is actually valid.
            */

            if (
                hasCategories(subjectKey) &&
                !getCategoryInfo(
                    subjectKey,
                    categoryKey
                )
            ) {
                continue;
            }

            if (
                !database[subjectKey]
                    .years[year]
            ) {
                database[subjectKey]
                    .years[year] = {};
            }

            const sessionCode =
                parsed.sessionCode;

            if (
                !database[subjectKey]
                    .years[year][sessionFolder]
            ) {

                database[subjectKey]
                    .years[year][sessionFolder] = {
                        sessionCode,
                        categoryKey,
                        papers: {}
                    };

            }

            const session =
                database[subjectKey]
                    .years[year][sessionFolder];

            /*
                In case an existing nested paper was already
                found, keep its category. This also protects
                against accidental mixing of files.
            */

            if (
                !session.categoryKey &&
                categoryKey
            ) {
                session.categoryKey =
                    categoryKey;
            }

            if (!session.papers[parsed.paper]) {

                session.papers[parsed.paper] = {
                    paper: parsed.paper,
                    question: null,
                    markScheme: null,
                    examinerReport: null,
                    insert: null,
                    sourceFile: null,
                    code: null
                };

            }

            const paper =
                session.papers[parsed.paper];

            const publicPath =
                filePublicPath(
                    subjectKey,
                    file
                );

            /*
                Existing manually-organized files always
                take priority over flat files.

                Therefore:
                - nested file + flat file = nested wins
                - flat file only = flat file is used
            */

            if (parsed.type === "qp") {

                if (
                    !paper.question ||
                    !isFlatFile
                ) {
                    paper.question =
                        publicPath;

                    paper.code =
                        filename.replace(
                            /\.pdf$/i,
                            ""
                        );
                }

            }

            if (parsed.type === "ms") {

                if (
                    !paper.markScheme ||
                    !isFlatFile
                ) {
                    paper.markScheme =
                        publicPath;
                }

            }

            if (parsed.type === "er") {

                if (
                    !paper.examinerReport ||
                    !isFlatFile
                ) {
                    paper.examinerReport =
                        publicPath;
                }

            }

            if (parsed.type === "in") {

                if (
                    !paper.insert ||
                    !isFlatFile
                ) {
                    paper.insert =
                        publicPath;
                }

            }

            /* Source files are deliberately exposed for Computer Science only. */
            if (
                parsed.type === "sf" &&
                subjectKey === "computer-science"
            ) {

                paper.sourceFile = resolveSourceFileCollision(
                    paper.sourceFile,
                    publicPath,
                    Boolean(paper.sourceFile) && paper.sourceFile.split("/").length === 3,
                    isFlatFile
                );

            }

        }

        /* A session inherits its subject/session grade-boundary PDF. */
        for (const sessions of Object.values(database[subjectKey].years)) {
            for (const session of Object.values(sessions)) {
                session.gradeBoundary =
                    database[subjectKey].gradeBoundaries[
                        session.sessionCode
                    ] || null;
            }
        }

    }

    return database;
}


/* ============================================================
   PAPER SEARCH INDEX
   ============================================================ */

let PAPER_SEARCH_INDEX = {};

function buildPaperSearchIndex(database) {

    const index = {};

    for (
        const [subjectKey, data]
        of Object.entries(database)
    ) {

        for (
            const [year, sessions]
            of Object.entries(
                data.years || {}
            )
        ) {

            for (
                const session
                of Object.values(
                    sessions || {}
                )
            ) {

                const slug =
                    sessionSlug(
                        session.sessionCode
                    );

                const categoryKey =
                    session.categoryKey || null;

                for (
                    const paper
                    of Object.values(
                        session.papers || {}
                    )
                ) {

                    if (!paper.code) {
                        continue;
                    }

                    const virtualPath =
                        hasCategories(subjectKey)
                            ? `${subjectKey}/${categoryKey}/${year}/${slug}/#paper-${paper.code}`
                            : `${subjectKey}/${year}/${slug}/#paper-${paper.code}`;

                    index[
                        paper.code.toLowerCase()
                    ] = {
                        path:
                            virtualPath,
                        code:
                            paper.code,
                        subject:
                            data.subject.name,
                        paper:
                            paper.paper,
                        questionPath:
                            paper.question || ""
                    };

                }

            }

        }

    }

    return index;
}


/*
    Populates PAPER_SEARCH_INDEX for categorized subjects.

    Existing nested files are discovered exactly as before.

    Flat files directly inside papers/<subject>/ are also
    discovered and mapped to their generated category/year/
    session page using the filename rules.
*/
function addCategorizedSearchIndex(
    subjectKey,
    subjectName
) {

    const categories =
        getCategories(subjectKey);

    if (!categories) {
        return;
    }

    const subjectPath =
        path.join(
            PAPERS_DIR,
            subjectKey
        );

    /*
        Existing nested category folders.
    */

    for (
        const [categoryKey]
        of categories
    ) {

        const categoryPath =
            path.join(
                subjectPath,
                categoryKey
            );

        for (
            const file
            of scanFiles(categoryPath)
        ) {

            if (
                !file.relative
                    .toLowerCase()
                    .endsWith(".pdf")
            ) {
                continue;
            }

            const parts =
                file.relative.split(path.sep);

            if (parts.length < 3) {
                continue;
            }

            const year =
                parts[0];

            const filename =
                parts[2];

            const parsed =
                parsePaperFilename(filename);

            if (
                !parsed ||
                parsed.type !== "qp"
            ) {
                continue;
            }

            const code =
                filename.replace(
                    /\.pdf$/i,
                    ""
                );

            PAPER_SEARCH_INDEX[
                code.toLowerCase()
            ] = {
                path:
                    `${subjectKey}/${categoryKey}/${year}/${sessionSlug(parsed.sessionCode)}/#paper-${code}`,
                code,
                subject:
                    subjectName ||
                    subjectKey,
                paper:
                    parsed.paper,
                questionPath: ""
            };

        }

    }

    /*
        New flat files directly inside
        papers/<subject>/
    */

    for (
        const file
        of scanFiles(subjectPath)
    ) {

        const relativeParts =
            file.relative.split(path.sep);

        /*
            Only process files immediately inside
            the subject folder. Nested files were handled
            above.
        */

        if (relativeParts.length !== 1) {
            continue;
        }

        if (
            !file.relative
                .toLowerCase()
                .endsWith(".pdf")
        ) {
            continue;
        }

        const filename =
            relativeParts[0];

        const parsed =
            parsePaperFilename(filename);

        if (
            !parsed ||
            parsed.type !== "qp"
        ) {
            continue;
        }

        const categoryKey =
            inferFlatCategory(
                subjectKey,
                parsed.paper
            );

        if (!categoryKey) {
            continue;
        }

        const year =
            "20" +
            parsed.sessionCode.slice(1);

        const code =
            filename.replace(
                /\.pdf$/i,
                ""
            );

        /*
            Existing manually-organized files take
            priority over a flat duplicate.
        */

        if (
            PAPER_SEARCH_INDEX[
                code.toLowerCase()
            ]
        ) {
            continue;
        }

        PAPER_SEARCH_INDEX[
            code.toLowerCase()
        ] = {
            path:
                `${subjectKey}/${categoryKey}/${year}/${sessionSlug(parsed.sessionCode)}/#paper-${code}`,
            code,
            subject:
                subjectName ||
                subjectKey,
            paper:
                parsed.paper,
            questionPath:
                path
                    .join(
                        "papers",
                        subjectKey,
                        filename
                    )
                    .split(path.sep)
                    .join("/")
        };

    }

}

function writeSearchScript() {

    const searchScript = `

let cashewPaperSearchIndex =
    ${JSON.stringify(PAPER_SEARCH_INDEX)};

function normalizePaperSearchCode(value) {

    const compact = String(value || "")
        .trim()
        .toLowerCase()
        .replace(/\\s+/g, "");

    /*
       Also accept Cambridge's printed component format:
       9618/41/M/J/24 -> 9618_s24_qp_41

       F/M = February/March, M/J = May/June,
       O/N = October/November.
    */
    const slashCode = compact.match(
        /^(\\d{4})\\/(\\d{1,2})\\/(f\\/m|m\\/j|o\\/n)\\/(\\d{2}|\\d{4})$/
    );

    if (slashCode) {
        const seriesCodes = {
            "f/m": "m",
            "m/j": "s",
            "o/n": "w"
        };

        const year = slashCode[4].slice(-2);
        const component = slashCode[2].padStart(2, "0");

        return slashCode[1] + "_" +
            seriesCodes[slashCode[3]] + year +
            "_qp_" + component;
    }

    return compact;

}

function showPaperSearchStatus(message) {
    const status = document.getElementById("paperSearchStatus");
    if (!status) return;
    status.textContent = message || "";
    status.hidden = !message;
}

function highlightPaper(code) {

    const normalized = normalizePaperSearchCode(code);

    const target = document.querySelector(
        "[data-paper-code=\\"" + normalized + "\\"]"
    );

    if (!target) {
        return false;
    }

    target.scrollIntoView({ behavior: "smooth", block: "center" });

    target.classList.remove("search-highlight");

    void target.offsetWidth;

    target.classList.add("search-highlight");

    window.setTimeout(() => {
        target.classList.remove("search-highlight");
    }, 1200);

    return true;

}

function runPaperSearch(value) {

    const normalized = normalizePaperSearchCode(value);

    if (!normalized) {
        showPaperSearchStatus("");
        return;
    }

    const result = cashewPaperSearchIndex[normalized];

    if (!result) {

        const input = document.getElementById("paperSearchInput");

        if (input) {

            input.classList.remove("paper-search-error");

            void input.offsetWidth;

            input.classList.add("paper-search-error");

            input.focus();

        }

        showPaperSearchStatus("no results for “" + normalized + "”");
        console.warn("cashewpapers: paper not found:", normalized);

        return;

    }

    showPaperSearchStatus("");

    const prefix = document.body.dataset.searchPrefix || "";

    const currentPath = window.location.pathname;

    const targetPath = prefix + result.path.split("#")[0];

    if (currentPath.endsWith(result.path.split("#")[0])) {

        if (highlightPaper(result.code)) {
            return;
        }

    }

    window.location.assign(
        targetPath +
        "?search=" +
        encodeURIComponent(result.code) +
        "#paper-" +
        encodeURIComponent(result.code)
    );

}

function initializePaperSearch() {

    const form = document.getElementById("paperSearchForm");
    const input = document.getElementById("paperSearchInput");
    const button = document.getElementById("paperSearchButton");

    if (!form || !input || !button) {
        return;
    }

    function updateArrow() {
        form.classList.toggle("has-text", input.value.trim().length > 0);
    }

    input.addEventListener("input", () => {
        updateArrow();
        input.classList.remove("paper-search-error");
        showPaperSearchStatus("");
    });

    input.addEventListener("keydown", event => {

        if (event.key === "Enter") {
            event.preventDefault();
            runPaperSearch(input.value);
        }

    });

    button.addEventListener("click", () => {
        runPaperSearch(input.value);
    });

    updateArrow();

}

window.runPaperSearch = runPaperSearch;
window.cashewPaperSearchIndex = cashewPaperSearchIndex;

document.addEventListener("DOMContentLoaded", initializePaperSearch);

function highlightSearchTargetAfterLoad() {

    const params = new URLSearchParams(window.location.search);
    const queryCode = params.get("search");
    const hash = window.location.hash;

    const hashCode =
        hash.indexOf("#paper-") === 0
            ? decodeURIComponent(hash.slice("#paper-".length))
            : "";

    const code = queryCode || hashCode;

    if (!code) {
        return;
    }

    /*
       Wait until the browser has laid out the paper cards.
       Two animation frames makes this reliable on GitHub Pages
       after navigation.
    */
    window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
            /*
                Once the paper is highlighted, drop ?search= and
                #paper-... so the address bar shows the plain page.
            */
            if (highlightPaper(code) && window.history.replaceState) {
                window.history.replaceState(window.history.state, "", window.location.pathname);
            }
        });
    });

}

window.addEventListener("load", highlightSearchTargetAfterLoad);

/* A search result on the page already open only changes the hash. */
window.addEventListener("hashchange", highlightSearchTargetAfterLoad);

`;

    writeFile(path.join(DIST_DIR, "search.js"), searchScript);

}

/* ============================================================
   CSS
   ============================================================ */

const CSS = `

* {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
}

:root {
    --bg: #333438;
    --card: #2c2e31;
    --surface-raised: #3a3c3f;
    --text: #c5c4ba;
    --heading: #f0eee8;
    --muted: #9a9ca0;
    --primary: #ff964f;
    --button-text: #333438;
    --subdued: #73767a;
    --border: #46484b;
    --shadow: 0 8px 25px rgba(0, 0, 0, 0.18);

    --container-width: 1482px;

    --space-1: 4px;
    --space-2: 8px;
    --space-3: 12px;
    --space-4: 16px;
    --space-6: 24px;
    --space-8: 32px;
    --space-12: 48px;

    --font-small: 14px;
    --font-body: 16px;
    --font-heading: 24px;
    --font-display: 36px;

    --radius-control: 8px;
    --radius-card: 12px;
}

/* ---------------- CUSTOM SCROLLBAR ---------------- */

html {
    scrollbar-width: thin;
    scrollbar-color: #646669 #2c2e31;
}

::-webkit-scrollbar {
    width: 9px;
    height: 9px;
}

::-webkit-scrollbar-track {
    background: #2c2e31;
}

::-webkit-scrollbar-thumb {
    background: #646669;
    border: 2px solid #2c2e31;
    border-radius: 999px;
}

::-webkit-scrollbar-thumb:hover {
    background: #737578;
}

::-webkit-scrollbar-corner {
    background: #2c2e31;
}

body {
    font-family: "Questrial", Arial, Helvetica, sans-serif;
    background: var(--bg);
    color: var(--text);
    min-height: 100vh;
    font-weight: 400;
    text-transform: lowercase;
}

a {
    color: inherit;
    text-decoration: none;
}

button,
input {
    font: inherit;
    text-transform: lowercase;
}

/* ---------------- PAPER SEARCH ---------------- */

nav .nav-inner {
    position: relative;
}

.paper-search {
    width: 100%;
    justify-self: center;
    position: relative;
    display: block;
}

.paper-search-field {
    position: relative;
    width: 100%;
}

.paper-search input {
    width: 100%;
    height: 38px;
    padding: 0 var(--space-8) 0 var(--space-3);
    border: 1px solid var(--border);
    border-radius: 999px;
    background: #3a3c3f;
    color: var(--text);
    outline: none;
    font-size: var(--font-body);
}

.paper-search input::placeholder {
    color: var(--muted);
}

.paper-search input:focus {
    border-color: var(--subdued);
    box-shadow: 0 0 0 2px rgba(147, 107, 60, 0.16);
}

.paper-search button {
    position: absolute;
    top: 50%;
    right: 5px;
    width: 28px;
    height: 28px;
    transform: translateY(-50%);
    border: none;
    border-radius: 50%;
    background: var(--primary);
    color: #333438;
    cursor: pointer;
    font-size: var(--font-body);
    line-height: 1;
    display: none;
    align-items: center;
    justify-content: center;
    padding: 0;
}

.paper-search.has-text button {
    display: flex;
}

.paper-search:has(input:not(:placeholder-shown)) button {
    display: flex;
}

.paper-search button:hover {
    background: #ffa86c;
}

.paper-search-error {
    animation: paperSearchError 0.28s ease;
}

@keyframes paperSearchError {

    0%,
    100% {
        transform: translateX(0);
    }

    25% {
        transform: translateX(-4px);
    }

    75% {
        transform: translateX(4px);
    }
}

.paper-card.search-highlight {
    border-color: var(--primary);
    box-shadow:
        0 0 0 2px rgba(255, 150, 79, 0.24),
        0 12px 30px rgba(255, 150, 79, 0.12);
}

@media (max-width: 900px) {

    .nav-inner {
        grid-template-columns: 1fr;
        gap: var(--space-2);
    }

    .nav-inner .paper-search {
        grid-column: 1;
        grid-row: 2;
    }

    .nav-inner .nav-actions {
        grid-column: 1;
        grid-row: 3;
    }

    .paper-search {
        width: min(100%, 460px);
    }

    .nav-actions {
        justify-self: end;
    }

}

nav {
    background: var(--card);
    border-bottom: 1px solid var(--border);
}

.nav-inner {
    max-width: 1200px;
    margin: auto;
    padding: var(--space-4) var(--space-6);
    display: grid;
    grid-template-columns: 1fr minmax(280px, 460px) 1fr;
    align-items: center;
    gap: var(--space-4);
}

.nav-actions {
    display: flex;
    align-items: center;
    gap: var(--space-3);
}

.nav-inner .logo {
    justify-self: start;
}

.nav-inner .paper-search {
    grid-column: 2;
}

.nav-inner .nav-actions {
    justify-self: end;
    grid-column: 3;
}

.nav-account {
    color: white;
    background: var(--primary);
    padding: var(--space-2) var(--space-3);
    border-radius: 9px;
    font-size: var(--font-body);
    font-weight: 400;
}

.nav-account:hover {
    opacity: 0.9;
}

.nav-calendar-button {
    background: #3a3c3f;
    color: var(--text);
    border: 1px solid var(--border);
}

.nav-calendar-button:hover {
    background: #414346;
    opacity: 1;
    border-color: var(--subdued);
}

.nav-guide-button {
    background: #3a3c3f;
    color: var(--text);
    border: 1px solid var(--border);
}

.nav-guide-button:hover {
    background: #414346;
    color: white;
    opacity: 1;
    border-color: #56595d;
}

.logo {
    display: flex;
    align-items: center;
    text-decoration: none;
}

.logo img {
    height: 40px;
    width: auto;
    display: block;
}

.brand-logo {
    width: 150px;
    height: 38px;
    display: block;
    object-fit: cover;
    object-position: center;
}

main {
    max-width: 1200px;
    margin: auto;
    padding: var(--space-12) var(--space-6) var(--space-12);
}

.hero {
    text-align: center;
    margin-bottom: var(--space-12);
}

.hero h1 {
    font-size: var(--font-display);
    letter-spacing: -3px;
    margin-bottom: var(--space-4);
    font-weight: 400;
    color: var(--text);
    text-align: center;
    white-space: normal;
    line-height: 1.15;
}

.hero h1 span {
    color: var(--text);
    font-weight: 400;
}

.hero p {
    max-width: 650px;
    margin: auto;
    color: var(--muted);
    font-size: var(--font-heading);
    line-height: 1.6;
}

.version {
    margin-top: var(--space-2);
    font-size: var(--font-small);
    color: var(--subdued);
    font-weight: 400;
}

.page-header {
    margin-bottom: var(--space-8);
}

.back {
    color: var(--primary);
    font-weight: 400;
    display: inline-block;
    margin-bottom: var(--space-4);
}

.breadcrumbs {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--space-2);
    width: 100%;
    margin: 0 0 var(--space-4);
    font-size: var(--font-heading);
    line-height: 1.4;
    background: transparent;
    border: none;
}

.breadcrumb-item {
    color: var(--muted);
    transition: color 0.15s ease;
}

.breadcrumb-item:hover {
    color: var(--text);
}

.breadcrumb-item.current {
    color: var(--text);
    cursor: default;
}

.breadcrumb-arrow {
    color: var(--muted);
    font-size: var(--font-heading);
    user-select: none;
}

.page-header h1 {
    font-size: var(--font-display);
    letter-spacing: -1px;
    color: var(--primary);
}

.page-header p {
    color: var(--muted);
    margin-top: var(--space-2);
    line-height: 1.5;
}

.subject-grid,
.category-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: var(--space-4);
}

.subject-card,
.category-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 20px;
    padding: var(--space-6);
    box-shadow: var(--shadow);
    transition: 0.2s ease;
}

.subject-card:hover,
.category-card:hover,
.session-card:hover,
.paper-card:hover,
.year-session-card:hover {
    transform: translateY(-3px);
    border-color: var(--subdued);
}

.subject-card h2,
.category-card h2 {
    margin-top: var(--space-4);
    color: var(--primary);
}

.card-icon {
    width: 50px;
    height: 50px;
    border-radius: 14px;
    background: #3a3c3f;
    border: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: var(--font-heading);
}

.card-icon-image {
    width: 34px;
    height: 34px;
    object-fit: cover;
    object-position: center;
    display: block;
}

.card-description {
    color: var(--muted);
    margin-top: var(--space-2);
    line-height: 1.5;
}

/* ---------------- OVERVIEW PROGRESS ---------------- */

.progress-overview-card {
    overflow: visible;
}

.progress-overview-content {
    width: min(100%, 420px);
    min-width: 0;
}

.progress-overview-title {
    font-size: var(--font-display);
    font-weight: 400;
    text-align: center;
    line-height: 1.15;
}

.progress-overview-bar {
    width: 100%;
    height: 7px;
    margin-top: var(--space-3);
    border-radius: 999px;
    overflow: hidden;
    background: #3a3c3f;
    border: 1px solid var(--border);
}

.progress-overview-fill {
    width: 0%;
    height: 100%;
    border-radius: inherit;
    background: var(--primary);
    transition: width 0.25s ease;
}

.account-data-pending {
    visibility: hidden;
}

.paper-progress-loading {
    position: relative;
    min-width: 170px;
    height: 42px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--muted);
    font-size: var(--font-body);
    white-space: nowrap;
}

.paper-progress-loading::before {
    content: "loading attempts...";
}

.paper-progress-loading.ready {
    display: none;
}

.account-data-placeholder {
    display: inline-block;
    min-width: 96px;
    height: 12px;
    border-radius: 999px;
    background: #3a3c3f;
    vertical-align: middle;
}

.account-progress-pending {
    opacity: 0.65;
    pointer-events: none;
}

.progress-overview-label {
    margin-top: var(--space-2);
    color: var(--muted);
    font-size: var(--font-small);
    line-height: 1.3;
    text-align: center;
}

.year-session-card .progress-overview-content {
    width: min(100%, 360px);
}

.year-session-card .year-session-name {
    font-size: var(--font-heading);
    line-height: 1.4;
}

.year-session-card .progress-overview-bar {
    margin-top: var(--space-2);
    height: 6px;
}

.year-session-card .progress-overview-label {
    margin-top: var(--space-1);
    text-align: left;
}


/* ---------------- YEAR CARDS ---------------- */

.year-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: var(--space-4);
}

.year-link {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 20px;
    padding: var(--space-6);
    box-shadow: var(--shadow);
    transition: 0.2s ease;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 104px;
    font-family: "Questrial", Arial, Helvetica, sans-serif;
    font-size: var(--font-display);
    font-weight: 400;
    text-align: center;
}

.year-link:hover {
    transform: translateY(-3px);
    border-color: var(--subdued);
    box-shadow: 0 14px 35px rgba(30, 35, 60, 0.12);
}

/* ---------------- YEAR SESSION CARDS ---------------- */

.year-session-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: var(--space-4);
}

.year-session-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 20px;
    padding: var(--space-6);
    box-shadow: var(--shadow);
    transition: 0.2s ease;
    display: flex;
    justify-content: space-between;
    align-items: center;
    min-height: 104px;
}

.year-session-left {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    min-width: 0;
}

.year-session-icon {
    width: 52px;
    height: 52px;
    border-radius: 14px;
    background: #3a3c3f;
    border: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: var(--font-display);
    flex-shrink: 0;
}

.year-session-name {
    font-size: var(--font-heading);
    font-weight: 400;
    line-height: 1.4;
}

.year-session-count {
    color: var(--muted);
    font-size: var(--font-body);
    margin-top: var(--space-1);
}

.year-session-arrow {
    color: var(--muted);
    font-size: var(--font-heading);
    margin-left: var(--space-4);
    flex-shrink: 0;
}

/* ---------------- ALL PAPERS PAGE ---------------- */

.all-papers-list {
    display:
        grid;

    gap:
        var(--space-6);
}

.all-papers-session-group {
    display:
        grid;

    gap:
        var(--space-3);
}

.all-papers-session-title {
    font-size:
        var(--font-heading);

    font-weight:
        400;

    color:
        var(--text);

    text-transform:
        lowercase;
}


/* ---------------- SESSION / PAPER LISTS ---------------- */

.session-list,
.paper-list {
    display: grid;
    gap: var(--space-3);
}

.session-card,
.paper-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 15px;
    padding: var(--space-4);
    box-shadow: var(--shadow);
    transition: 0.2s ease;
}

.session-card {
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.session-left {
    display: flex;
    gap: var(--space-3);
    align-items: center;
}

.folder {
    width: 44px;
    height: 44px;
    border-radius: 10px;
    background: #3a3c3f;
    border: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: center;
}

.muted {
    color: var(--muted);
    margin-top: var(--space-1);
    font-size: var(--font-body);
}

/* ---------------- PAPER CARDS ---------------- */

.paper-card {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-4);
}

/*
   Attempt menus must sit above neighbouring paper cards.
   .paper-card:hover uses transform, which creates a stacking context.
   Raising the active card itself prevents later cards from painting
   over its attempt form/history.
*/
.paper-card:has(.attempt-form),
.paper-card:has(.attempt-history.open) {
    position: relative;
    z-index: 200;
}

.paper-card.group-break {
    margin-top: var(--space-4);
}

.paper-code {
    font-family: "JetBrains Mono", monospace;
    color: var(--muted);
    font-size: var(--font-body);
    margin-top: var(--space-2);
    font-weight: 400;
}

.paper-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    align-items: center;
    position: relative;
}

.paper-button {
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: var(--space-2) var(--space-3);
    background: #3a3c3f;
    color: var(--text);
    cursor: pointer;
    position: relative;
    z-index: 1;
}

.paper-button.primary {
    background: var(--primary);
    color: white;
}

/* ---------------- PAPER SCHEDULE BUTTON ---------------- */

.paper-calendar-button {
    width: 42px;
    height: 42px;
    border-radius: 50%;
    border: 1px solid var(--border);
    background: #3a3c3f;
    color: var(--text);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: var(--font-heading);
    cursor: pointer;
    flex-shrink: 0;
    text-decoration: none;
    transition: 0.15s ease;
}

.paper-calendar-button:hover {
    background: var(--primary);
    color: white;
    border-color: var(--primary);
    transform: translateY(-1px);
}

/* ---------------- PAPER PROGRESS ---------------- */

.paper-progress {
    position: relative;
    z-index: 100;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    max-width: 100%;
}

.paper-status {
    height: 42px;
    padding: 0 var(--space-4);
    border: 1px dashed #646669;
    border-radius: 999px;
    background: #2c2e31;
    color: var(--muted);
    font-size: var(--font-body);
    font-weight: 400;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    transition: 0.15s ease;
    flex-shrink: 0;
}

.paper-status:hover {
    transform: translateY(-1px);
    border-color: var(--muted);
    background: #3a3c3f;
}

.paper-status:disabled {
    cursor: wait;
}

.paper-status:disabled:hover {
    transform: none;
}

.paper-status.completed {
    background: #3a3127;
    border: 1px solid var(--subdued);
    color: var(--primary);
}

.paper-status.completed:hover {
    background: #40382e;
}

.paper-status.status-pop {
    animation: paperStatusPop 0.24s ease;
}

@keyframes paperStatusPop {

    0% {
        transform: scale(1);
    }

    45% {
        transform: scale(1.06);
    }

    100% {
        transform: scale(1);
    }
}

/*
   The attempt controls stay in the same row as the completion button.
   Expanded content is positioned out of flow, so the paper card keeps
   the exact same height.
*/
.paper-attempts {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    max-width: 100%;
}

.attempt-button,
.attempt-summary {
    height: 42px;
    padding: 0 var(--space-3);
    border: 1px solid var(--border);
    border-radius: 999px;
    background: #2c2e31;
    color: var(--text);
    font-size: var(--font-body);
    font-weight: 400;
    cursor: pointer;
    flex-shrink: 0;
    white-space: nowrap;
}

.attempt-button:hover,
.attempt-summary:hover {
    background: #3a3c3f;
}

.attempt-summary {
    color: var(--muted);
}

.attempt-history {
    position: absolute;
    top: calc(100% + 8px);
    right: 0;
    z-index: 300;

    width: 320px;
    max-width: min(320px, 84vw);
    max-height: 260px;
    overflow-y: auto;
    overflow-x: hidden;

    padding: var(--space-2) var(--space-3);

    border: 1px solid var(--border);
    border-radius: 12px;

    background: #2c2e31;
    color: var(--text);

    font-size: var(--font-small);
    line-height: 1.35;

    box-shadow:
        0 12px 30px rgba(0, 0, 0, 0.24);

    scrollbar-width: thin;
    scrollbar-color: #646669 #2c2e31;

    display: none;
}

.attempt-history.open {
    display: block;
}

.attempt-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: var(--space-2) 0;
}

.attempt-row + .attempt-row {
    border-top: 1px solid #46484b;
}

.attempt-row-text {
    min-width: 0;
    overflow-wrap: anywhere;
}

.attempt-remove {
    width: 24px;
    height: 24px;
    flex-shrink: 0;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: var(--muted);
    font-size: var(--font-heading);
    line-height: 1;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
}

.attempt-remove:hover {
    background: #3a3c3f;
    color: var(--text);
}

 .attempt-form {
    position: absolute;
    top: calc(100% + 8px);
    right: 0;
    z-index: 1000;
    pointer-events: auto;

    width: 320px;
    max-width: min(320px, 84vw);
    padding: var(--space-3);

    border: 1px solid var(--border);
    border-radius: 12px;

    background: #2c2e31;

    box-shadow:
        0 12px 30px rgba(0, 0, 0, 0.24);

    display: flex;
    flex-direction: column;
    gap: var(--space-2);
}

.attempt-form-title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    color: var(--text);
    font-size: var(--font-body);
}

.attempt-form-close {
    width: 24px;
    height: 24px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: var(--muted);
    font-size: var(--font-heading);
    line-height: 1;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.attempt-form-close:hover {
    background: #3a3c3f;
    color: var(--text);
}

.attempt-input {
    width: 100%;
    height: 40px;
    padding: 0 var(--space-3);
    border: 1px solid var(--border);
    border-radius: 9px;
    background: var(--card);
    color: var(--text);
    font-size: var(--font-body);
    outline: none;
    accent-color: var(--primary);
}

.attempt-input::-webkit-inner-spin-button,
.attempt-input::-webkit-outer-spin-button {
    -webkit-appearance: none;
    appearance: none;
    margin: 0;
}

.attempt-input {
    -moz-appearance: textfield;
}

.attempt-input:focus {
    border-color: var(--subdued);
}

.attempt-form-actions {
    display: flex;
    gap: var(--space-2);
}

.attempt-save,
.attempt-cancel {
    height: 36px;
    padding: 0 var(--space-3);
    border: none;
    border-radius: 8px;
    font-size: var(--font-body);
    font-weight: 400;
    cursor: pointer;
}

.attempt-save {
    background: var(--primary);
    color: white;
}

.attempt-cancel {
    background: #3a3c3f;
    color: var(--text);
}

.paper-login-notice {
    margin-top: var(--space-1);
    font-size: var(--font-body);
    color: var(--muted);
}

.paper-login-notice a {
    color: var(--primary);
    font-weight: 400;
}


/* ---------------- SCHEDULER / CALENDAR ---------------- */

.calendar-scheduling-banner {
    background: #3a3127;
    border: 1px solid var(--subdued);
    color: var(--primary);
    padding: var(--space-3) var(--space-4);
    border-radius: 12px;
    margin-bottom: var(--space-6);
    font-size: var(--font-body);
    line-height: 1.5;
}

.calendar-shell {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-6);
}

.calendar-nav-arrow {
    width: 52px;
    height: 52px;
    border-radius: 50%;
    border: 1px solid var(--border);
    background: var(--card);
    color: var(--muted);
    font-size: var(--font-heading);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
    transition: 0.15s ease;
}

.calendar-nav-arrow:hover {
    background: #3a3c3f;
    color: var(--text);
    border-color: var(--subdued);
}

.calendar-card {
    flex: 1;
    max-width: 900px;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 20px;
    padding: var(--space-6);
    box-shadow: var(--shadow);
}

.calendar-month-title {
    text-align: center;
    font-size: var(--font-display);
    margin-bottom: var(--space-4);
    color: var(--primary);
}

.calendar-grid {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: var(--space-2);
}

.calendar-grid + .calendar-grid {
    margin-top: var(--space-2);
}

.calendar-day-label {
    text-align: center;
    color: var(--muted);
    font-size: var(--font-small);
    padding-bottom: var(--space-1);
}

.calendar-cell {
    min-height: 96px;
    border: 1px solid var(--border);
    border-radius: 12px;
    background: #2f3134;
    padding: var(--space-2);
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    cursor: pointer;
    transition: 0.15s ease;
    overflow: hidden;
}

.calendar-cell:hover {
    border-color: var(--subdued);
    transform: translateY(-1px);
}

.calendar-cell.outside {
    opacity: 0.35;
}

.calendar-cell.today {
    border-color: var(--primary);
}

.calendar-date-num {
    font-size: var(--font-body);
    color: var(--text);
}

.calendar-entry-pill {
    --calendar-entry-color: #3a3c3f;
    font-size: var(--font-small);
    padding: var(--space-1) var(--space-1);
    border-radius: 6px;
    background: var(--calendar-entry-color);
    color: var(--text);
    border: 1px solid transparent;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: "JetBrains Mono", monospace;
    cursor: pointer;
    font-family: "JetBrains Mono", monospace;
    text-align: left;
    transition:
        background 0.15s ease,
        color 0.15s ease,
        border-color 0.15s ease,
        transform 0.15s ease,
        box-shadow 0.15s ease;
}

.calendar-entry-pill[data-calendar-color="orange"] {
    --calendar-entry-color: #8f4e25;
    color: #ffe4cf;
}

.calendar-entry-pill[data-calendar-color="blue"] {
    --calendar-entry-color: #34577c;
    color: #d9eaff;
}

.calendar-entry-pill[data-calendar-color="green"] {
    --calendar-entry-color: #35654d;
    color: #d7f5e5;
}

.calendar-entry-pill[data-calendar-color="purple"] {
    --calendar-entry-color: #5d467c;
    color: #eadfff;
}

.calendar-entry-pill[data-calendar-color="red"] {
    --calendar-entry-color: #7f3f43;
    color: #ffd9dc;
}

.calendar-entry-pill[data-calendar-color="yellow"] {
    --calendar-entry-color: #776027;
    color: #fff0bb;
}

.calendar-entry-pill:hover {
    background: var(--primary);
    color: white;
    border-color: var(--primary);
    transform: translateY(-1px);
    box-shadow:
        0 4px 12px rgba(255, 150, 79, 0.16);
}

.calendar-context-menu {
    position: fixed;
    display: none;
    width: 240px;
    max-width: calc(100vw - 20px);
    padding: var(--space-2);
    background: #27292c;
    border: 1px solid var(--border);
    border-radius: 12px;
    box-shadow: 0 18px 45px rgba(0, 0, 0, 0.35);
    z-index: 900;
}

.calendar-context-menu.open {
    display: block;
}

.calendar-context-title {
    padding: var(--space-1) var(--space-2) var(--space-2);
    color: var(--text);
    font-size: var(--font-small);
    font-weight: 700;
    line-height: 1.35;
    border-bottom: 1px solid var(--border);
    margin-bottom: var(--space-1);
}

.calendar-context-action {
    width: 100%;
    border: 1px solid transparent;
    border-radius: 8px;
    padding: var(--space-2) var(--space-2);
    background: transparent;
    color: var(--text);
    text-align: left;
    cursor: pointer;
    font-size: var(--font-body);
}

.calendar-context-action:hover {
    background: #3a3c3f;
    border-color: var(--border);
}

.calendar-context-delete:hover {
    background: #553234;
    color: #ffd9dc;
    border-color: #704145;
}

.calendar-context-move {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-2) 0;
}

.calendar-context-move label {
    padding: 0 var(--space-2);
    color: var(--muted);
    font-size: var(--font-small);
}

.calendar-context-move-row {
    display: flex;
    gap: var(--space-1);
}

.calendar-context-date {
    min-width: 0;
    flex: 1;
    height: 34px;
    padding: 0 var(--space-2);
    border: 1px solid var(--border);
    border-radius: 8px;
    background: #3a3c3f;
    color: var(--text);
}

.calendar-context-confirm {
    width: auto;
    white-space: nowrap;
    background: var(--primary);
    color: white;
}

.calendar-context-confirm:hover {
    background: #ffa86c;
    color: white;
}

.calendar-context-colours {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: var(--space-1);
    padding: var(--space-2);
}

.calendar-context-colour {
    width: 24px;
    height: 24px;
    padding: 0;
    border-radius: 7px;
    border: 1px solid rgba(255, 255, 255, 0.12);
    cursor: pointer;
}

.calendar-context-colour:hover {
    transform: translateY(-1px);
    border-color: white;
}

.calendar-context-colour.default { background: #3a3c3f; }
.calendar-context-colour.orange { background: #8f4e25; }
.calendar-context-colour.blue { background: #34577c; }
.calendar-context-colour.green { background: #35654d; }
.calendar-context-colour.purple { background: #5d467c; }
.calendar-context-colour.red { background: #7f3f43; }
.calendar-context-colour.yellow { background: #776027; }

.scheduled-paper-link {
    color: var(--text);
}

.scheduled-paper-link:hover {
    color: var(--primary);
}

.calendar-day-modal {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.55);
    display: none;
    align-items: center;
    justify-content: center;
    z-index: 500;
    padding: var(--space-4);
}

.calendar-day-modal.open {
    display: flex;
}

.calendar-day-modal-content {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: var(--space-6);
    width: min(420px, 100%);
    max-height: 80vh;
    overflow-y: auto;
    box-shadow: var(--shadow);
}

.calendar-modal-entries {
    display: grid;
    gap: var(--space-1);
    margin: var(--space-3) 0;
}

.calendar-add-form {
    display: flex;
    gap: var(--space-2);
    margin-top: var(--space-2);
}

.calendar-add-form .attempt-input {
    flex: 1;
}

.calendar-modal-error {
    margin-top: var(--space-2);
    font-size: var(--font-small);
    color: var(--primary);
    min-height: 14px;
}

.calendar-toolbar {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-4);
    margin-bottom: var(--space-4);
}

.calendar-tabs {
    display: flex;
    gap: var(--space-2);
    align-items: center;
}

.calendar-tab {
    height: 38px;
    padding: 0 var(--space-4);
    border: 1px solid var(--border);
    border-radius: 9px;
    background: #3a3c3f;
    color: var(--muted);
    cursor: pointer;
    font-size: var(--font-body);
    transition:
        background 0.15s ease,
        color 0.15s ease,
        border-color 0.15s ease,
        transform 0.15s ease;
}

.calendar-tab:hover {
    background: #414346;
    color: var(--text);
    border-color: var(--subdued);
}

.calendar-tab.active {
    background: var(--primary);
    border-color: var(--primary);
    color: white;
}

.calendar-tab.active:hover {
    background: #ffa86c;
    border-color: #ffa86c;
    color: white;
}

.calendar-help-box {
    position: relative;
    width: min(300px, 100%);
    padding: var(--space-3) var(--space-8) var(--space-3) var(--space-3);
    border: 1px solid var(--border);
    border-radius: 12px;
    background: #2c2e31;
    color: var(--muted);
    font-size: var(--font-small);
    line-height: 1.5;
    box-shadow: var(--shadow);
    transition:
        opacity 0.2s ease,
        transform 0.2s ease;
}

.calendar-help-box.hidden {
    display: none;
}

.calendar-help-title-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
}

.calendar-help-box strong {
    display: block;
    color: var(--text);
    font-size: var(--font-small);
    font-weight: 400;
}

.calendar-help-close {
    position: absolute;
    top: 7px;
    right: 7px;
    width: 22px;
    height: 22px;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: var(--muted);
    cursor: pointer;
    font-size: var(--font-heading);
    line-height: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    opacity: 0;
    transition:
        opacity 0.15s ease,
        background 0.15s ease,
        color 0.15s ease;
}

.calendar-help-box:hover .calendar-help-close,
.calendar-help-close:focus-visible {
    opacity: 1;
}

.calendar-help-close:hover {
    background: #3a3c3f;
    color: var(--text);
}

.calendar-mode-note {
    margin-bottom: var(--space-3);
    color: var(--muted);
    font-size: var(--font-small);
    text-align: center;
}

.calendar-completed-pill {
    --calendar-entry-color: #3a3127;
    border-color: var(--subdued);
    color: var(--primary);
}

.calendar-completed-pill:hover {
    background: var(--primary);
    color: white;
    border-color: var(--primary);
}

.calendar-shell.completed-mode .calendar-cell {
    cursor: default;
}

.calendar-shell.completed-mode .calendar-cell:hover {
    transform: none;
}

.completion-confetti {
    position: fixed;
    inset: 0;
    pointer-events: none;
    overflow: hidden;
    z-index: 2000;
}

.completion-confetti-piece {
    position: absolute;
    top: -24px;
    width: 8px;
    height: 13px;
    border-radius: 2px;
    opacity: 1;
    animation:
        completionConfettiFall 1.45s cubic-bezier(0.16, 0.72, 0.24, 1)
        forwards;
}

@keyframes completionConfettiFall {
    to {
        transform:
            translate3d(var(--confetti-x), 110vh, 0)
            rotate(var(--confetti-rotation));
        opacity: 0;
    }
}

.completion-toast {
    position: fixed;
    left: 50%;
    bottom: 24px;
    z-index: 1900;
    width: min(560px, calc(100vw - 40px));
    padding: var(--space-3) var(--space-3);
    border: 1px solid var(--border);
    border-radius: 13px;
    background: #2c2e31;
    box-shadow:
        0 18px 45px rgba(0, 0, 0, 0.35);
    color: var(--text);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    transform: translate(-50%, 20px);
    opacity: 0;
    animation: completionToastIn 0.28s ease forwards;
}

@keyframes completionToastIn {
    to {
        transform: translate(-50%, 0);
        opacity: 1;
    }
}

.completion-toast-message {
    min-width: 0;
    color: var(--text);
    font-size: var(--font-body);
    line-height: 1.4;
}

.completion-toast-button {
    flex-shrink: 0;
    border: none;
    border-radius: 8px;
    padding: var(--space-2) var(--space-3);
    background: var(--primary);
    color: white;
    cursor: pointer;
    font-size: var(--font-small);
}

.completion-toast-button:hover {
    background: #ffa86c;
}

@media (prefers-reduced-motion: reduce) {

    .completion-confetti {
        display: none;
    }

    .completion-toast {
        animation: none;
        transform: translate(-50%, 0);
        opacity: 1;
    }

}

@media (max-width: 1180px) {

    .calendar-toolbar {
        flex-direction: column;
        align-items: stretch;
    }

    .calendar-help-box {
        width: 100%;
    }

}


/* ---------------- NATIVE PDF VIEWER ---------------- */

body:has(.native-pdf-page) {
    overflow-y: auto;
    overflow-x: hidden;
}

body:has(.native-pdf-page) footer {
    display: none;
}

body:has(.native-pdf-page) main {
    height: 820px;
    min-height: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: var(--space-2) var(--space-6);
    overflow: visible;
}

.native-pdf-page {
    position: relative;
    width: min(900px, 100%);
    min-height: 820px;
    display: flex;
    flex-direction: column;
}

.native-pdf-window {
    position: relative;
    flex: 1 1 auto;
    min-height: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: #242528;
    border: 1px solid var(--border);
    border-radius: 14px;
    box-shadow: var(--shadow);
    aspect-ratio: auto;
    max-height: none;
    margin-bottom: var(--space-12);
}

.native-pdf-window iframe {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    min-width: 100%;
    min-height: 100%;
    border: 0;
    background: #242528;
}

@media (max-width: 700px) {

    body:has(.native-pdf-page) main {
        height: calc(100dvh - 96px);
        padding: var(--space-1) var(--space-2);
        overflow: hidden;
    }

    .native-pdf-page {
        width: 100%;
    }

}

/* ---------------- PDF VIEWER CONTROLS ---------------- */

.native-pdf-controls {
    position: relative;
    display: flex;
    justify-content: space-between;
    align-items: center;
    min-height: 34px;
    flex-shrink: 0;
    margin-bottom: var(--space-3);
    gap: var(--space-4);
}

.native-pdf-return {
    flex: 0 0 auto;
    margin-right: auto;
    background: #303236;
    border-color: #55585d;
    color: var(--text);
    white-space: nowrap;
}

.native-pdf-control-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    flex-wrap: wrap;
    gap: 10px;
    min-width: 0;
}

.native-pdf-mark,
.native-pdf-mark-scheme,
.native-pdf-source-file,
.native-pdf-grade-boundaries {
    box-sizing: border-box;
    flex: 0 0 auto;
    min-height: 34px;
    border-radius: 8px !important;
    appearance: none;
    -webkit-appearance: none;
    white-space: nowrap;
}

.native-pdf-grade-boundaries {
    padding: 0 var(--space-3);
    border: 1px solid var(--border);
    background: #3a3c3f;
    color: var(--text);
    font: inherit;
    font-size: var(--font-body);
    line-height: 1;
    cursor: pointer;
}

.native-pdf-grade-boundaries:hover {
    background: #414346;
    border-color: var(--subdued);
}

.native-pdf-fullscreen {
    flex: 0 0 auto;
    margin-left: 4px;
    white-space: nowrap;
}

@media (max-width: 760px) {
    .native-pdf-controls {
        align-items: flex-start;
        flex-direction: column;
    }

    .native-pdf-return {
        margin-right: 0;
    }

    .native-pdf-control-actions {
        width: 100%;
        justify-content: flex-start;
    }
}

.native-pdf-return {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 32px;
    padding: 0 var(--space-3);
    border: 1px solid var(--border);
    border-radius: 8px;
    background: transparent;
    color: var(--muted);
    font-size: var(--font-body);
    line-height: 1;
    text-decoration: none;
    cursor: pointer;
}

.native-pdf-return:hover {
    background: #3a3c3f;
    color: var(--text);
    border-color: var(--subdued);
}

.native-pdf-fullscreen {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 32px;
    padding: 0 var(--space-3);
    border: 1px solid var(--border);
    border-radius: 8px;
    background: #3a3c3f;
    color: var(--text);
    font-size: var(--font-body);
    line-height: 1;
    text-decoration: none;
    cursor: pointer;
}

.native-pdf-fullscreen:hover {
    background: #414346;
    border-color: var(--subdued);
}

.native-pdf-control-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: var(--space-2);
}

.native-pdf-mark, .native-pdf-mark-scheme, .native-pdf-source-file {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 32px;
    padding: 0 var(--space-3);
    border: 1px solid var(--border);
    border-radius: 8px;
    background: #3a3c3f;
    color: var(--text);
    font-size: var(--font-body);
    line-height: 1;
    text-decoration: none;
    cursor: pointer;
}

.native-pdf-mark:hover, .native-pdf-mark-scheme:hover, .native-pdf-source-file:hover {
    background: #414346;
    border-color: var(--subdued);
}

.native-pdf-grade-boundaries-panel {
    width: 100%;
    flex: 0 0 auto;
    margin-bottom: var(--space-3);
    padding: var(--space-4);
    border: 1px solid var(--border);
    border-radius: 12px;
    background: #303236;
    color: var(--text);
    box-shadow: var(--shadow);
}

.native-pdf-grade-boundaries-panel[hidden] {
    display: none !important;
}

.native-pdf-grade-boundaries-heading {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-3);
    margin-bottom: var(--space-3);
}

.native-pdf-grade-boundaries-session {
    margin: 0 0 4px;
    color: var(--muted);
    font-size: var(--font-small);
}

.native-pdf-grade-boundaries-component {
    margin: 0;
    color: var(--text);
    font-size: var(--font-body);
    font-weight: 600;
}

.native-pdf-grade-boundaries-all {
    display: inline-block;
    margin-top: 10px;
    color: var(--primary);
    font-size: var(--font-small);
    text-decoration: none;
}

.native-pdf-grade-boundaries-all:hover {
    text-decoration: underline;
}

.native-pdf-grade-boundaries-close {
    flex: 0 0 auto;
    padding: 5px 10px;
    border: 1px solid var(--border);
    border-radius: 7px;
    background: transparent;
    color: var(--muted);
    font: inherit;
    font-size: var(--font-small);
    cursor: pointer;
}

.native-pdf-grade-boundaries-close:hover {
    border-color: var(--subdued);
    color: var(--text);
    background: #3a3c3f;
}

.native-pdf-grade-boundaries-table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
}

.native-pdf-grade-boundaries-table th,
.native-pdf-grade-boundaries-table td {
    padding: 9px 6px;
    border: 1px solid var(--border);
    text-align: center;
}

.native-pdf-grade-boundaries-table th {
    color: var(--muted);
    font-size: var(--font-small);
    font-weight: 600;
}

.native-pdf-grade-boundaries-table td {
    color: var(--text);
    font-size: var(--font-body);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
}

.native-pdf-grade-boundaries-message {
    margin: 0;
    color: var(--muted);
    font-size: var(--font-body);
    line-height: 1.5;
}

.native-pdf-controls,
.native-pdf-control-actions {
    flex-wrap: wrap;
}

/* Final toolbar overrides: keep the return link distinct and controls spacious. */
.native-pdf-controls {
    gap: var(--space-4);
    margin-bottom: var(--space-3);
}

.native-pdf-return {
    flex: 0 0 auto;
    margin-right: auto;
    background: #303236;
    border-color: #55585d;
    color: var(--text);
    white-space: nowrap;
}

.native-pdf-control-actions {
    gap: 10px;
    min-width: 0;
}

.native-pdf-mark,
.native-pdf-mark-scheme,
.native-pdf-source-file,
.native-pdf-grade-boundaries {
    box-sizing: border-box;
    flex: 0 0 auto;
    min-height: 34px;
    border-radius: 8px !important;
    appearance: none;
    -webkit-appearance: none;
    white-space: nowrap;
}

.native-pdf-fullscreen {
    flex: 0 0 auto;
    margin-left: 4px;
    white-space: nowrap;
}

@media (max-width: 760px) {
    .native-pdf-controls {
        align-items: flex-start;
        flex-direction: column;
    }

    .native-pdf-return {
        margin-right: 0;
    }

    .native-pdf-control-actions {
        width: 100%;
        justify-content: flex-start;
    }
}


/* ---------------- PDF FULLSCREEN ---------------- */

.native-pdf-page:fullscreen {
    width: 100vw;
    height: 100vh;
    min-height: 0;
    padding: var(--space-3) var(--space-6);
    background: var(--bg);
}

.native-pdf-page:fullscreen .native-pdf-window {
    margin-bottom: 0;
}

.mcq-scan-modal {
    position: fixed;
    inset: 0;
    z-index: 1200;
    display: none;
    align-items: center;
    justify-content: center;
    padding: var(--space-4);
    background: rgba(0, 0, 0, 0.55);
}

.mcq-scan-modal.open {
    display: flex;
}

.mcq-scan-modal-content {
    width: min(680px, 100%);
    max-height: min(80vh, 720px);
    overflow-y: auto;
    padding: var(--space-4);
    border: 1px solid var(--border);
    border-radius: 16px;
    background: var(--card);
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.35);
}

.mcq-scan-modal-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-4);
}

.mcq-scan-title {
    color: var(--primary);
    font-size: var(--font-heading);
}

.mcq-scan-paper {
    margin-top: var(--space-1);
    color: var(--muted);
    font-family: "JetBrains Mono", monospace;
    font-size: var(--font-small);
}

.mcq-scan-close {
    width: 30px;
    height: 30px;
    flex-shrink: 0;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: var(--muted);
    font-size: var(--font-heading);
    line-height: 1;
    cursor: pointer;
}

.mcq-scan-close:hover {
    background: #3a3c3f;
    color: var(--text);
}

.mcq-scan-status {
    margin-top: var(--space-4);
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--border);
    border-radius: 10px;
    background: #3a3c3f;
    color: var(--text);
    font-size: var(--font-body);
}

.mcq-scan-status.success {
    border-color: var(--subdued);
    color: var(--primary);
}

.mcq-scan-status.error {
    border-color: #704145;
    background: #553234;
    color: #ffd9dc;
}

.mcq-scan-answer-preview {
    margin-top: var(--space-3);
    color: var(--text);
    font-family: "JetBrains Mono", monospace;
    font-size: var(--font-small);
    line-height: 1.6;
    word-break: break-word;
}

.mcq-scan-output {
    margin: var(--space-3) 0 0;
    padding: var(--space-3);
    border: 1px solid var(--border);
    border-radius: 10px;
    background: #242528;
    color: var(--muted);
    font-family: "JetBrains Mono", monospace;
    font-size: var(--font-small);
    line-height: 1.5;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
}

/* ---------------- PAPER MARKING PAGE ---------------- */

.mark-page {
    width: min(1400px, 100%);
    margin: calc(var(--space-8) * -1) auto 0;
}

.mark-page-header {
    margin-bottom: var(--space-6);
}

.mark-page-header .native-pdf-return {
    margin-bottom: var(--space-8);
}

.mark-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: var(--space-4);
    align-items: stretch;
    min-height: 650px;
    height: calc(100dvh - 230px);
}

.mark-panel {
    min-width: 0;
    min-height: 0;
}

.mark-controls-panel {
    overflow-y: auto;
    padding-right: var(--space-1);
}

.mark-card,
.mark-pdf-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 18px;
    box-shadow: var(--shadow);
}

.mark-card {
    padding: var(--space-6);
}

.mark-pdf-card {
    height: 100%;
    min-height: 0;
    padding: 0;
    overflow: hidden;
}

.mark-pdf-frame {
    display: block;
    width: 100%;
    height: 100%;
    min-height: 650px;
    border: none;
    background: #242528;
}

.mark-paper-meta {
    color: var(--muted);
    font-family: "JetBrains Mono", monospace;
    font-size: var(--font-small);
    margin-bottom: var(--space-6);
    overflow-wrap: anywhere;
}

.mark-answer-label {
    display: block;
    color: var(--text);
    font-size: var(--font-body);
    margin-bottom: var(--space-2);
}

.mark-answer-entry {
    width: 100%;
}

.mark-answer-entry-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin-bottom: var(--space-3);
}

.mark-answer-mode-toggle {
    display: flex;
    gap: var(--space-1);
    padding: var(--space-1);
    border: 1px solid var(--border);
    border-radius: 10px;
    background: #242528;
}

.mark-answer-mode-button {
    height: 32px;
    padding: 0 var(--space-3);
    border: none;
    border-radius: 7px;
    background: transparent;
    color: var(--muted);
    font-size: var(--font-small);
    cursor: pointer;
}

.mark-answer-mode-button:hover {
    color: var(--text);
    background: #3a3c3f;
}

.mark-answer-mode-button.active {
    background: var(--primary);
    color: white;
}

.mark-question-grid {
    display: grid;
    gap: var(--space-2);
}

.mark-question-grid[hidden],
.mark-paste-panel[hidden] {
    display: none !important;
}

.mark-question {
    display: grid;
    grid-template-columns: 82px minmax(0, 1fr);
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-2);
    border: 1px solid var(--border);
    border-radius: 10px;
    background: #242528;
}

.mark-question-number {
    color: var(--muted);
    font-size: var(--font-small);
    white-space: nowrap;
}

.mark-question-options {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-1);
}

.mark-answer-option {
    height: 36px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: #3a3c3f;
    color: var(--text);
    font-family: "JetBrains Mono", monospace;
    font-size: var(--font-body);
    cursor: pointer;
    transition:
        background 0.15s ease,
        border-color 0.15s ease,
        color 0.15s ease,
        transform 0.15s ease;
}

.mark-answer-option:hover {
    border-color: var(--subdued);
    background: #414346;
}

.mark-answer-option.selected {
    background: var(--primary);
    border-color: var(--primary);
    color: white;
}

.mark-answer-option.selected:hover {
    background: #ffa86c;
    border-color: #ffa86c;
}

.mark-paste-panel {
    width: 100%;
}

.mark-answer-input {
    width: 100%;
    min-height: 170px;
    padding: var(--space-3);
    border: 1px solid var(--border);
    border-radius: 12px;
    background: #242528;
    color: var(--text);
    outline: none;
    resize: vertical;
    font-family: "JetBrains Mono", monospace;
    font-size: var(--font-heading);
    line-height: 1.6;
    text-transform: uppercase;
}

.mark-answer-input:focus {
    border-color: var(--subdued);
    box-shadow: 0 0 0 2px rgba(147, 107, 60, 0.16);
}

.mark-answer-help {
    margin-top: var(--space-2);
    color: var(--muted);
    font-size: var(--font-small);
    line-height: 1.5;
}

.mark-submit {
    width: 100%;
    margin-top: var(--space-4);
    height: 44px;
    border: 1px solid var(--primary);
    border-radius: 10px;
    background: var(--primary);
    color: white;
    font-size: var(--font-body);
    cursor: pointer;
}

.mark-submit:hover {
    background: #ffa86c;
    border-color: #ffa86c;
}

.mark-submit:disabled {
    cursor: wait;
    opacity: 0.65;
}

.mark-status {
    position: relative;
    margin-top: var(--space-3);
    padding: var(--space-8) var(--space-3) var(--space-3);
    border: 1px solid #4b4d50;
    border-radius: 10px;
    background: #242528;
    color: var(--text);
    font-family: "JetBrains Mono", monospace;
    font-size: var(--font-body);
    line-height: 1.4;
    box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.03),
        0 8px 18px rgba(0, 0, 0, 0.12);
}

.mark-status::before {
    content: "output";
    position: absolute;
    top: 9px;
    left: 12px;
    color: var(--muted);
    font-family: "Questrial", Arial, Helvetica, sans-serif;
    font-size: var(--font-small);
    letter-spacing: 0.4px;
    text-transform: lowercase;
}

.mark-status.success {
    border-color: var(--subdued);
    color: var(--primary);
}

.mark-status.error {
    border-color: #704145;
    background: #3b292b;
    color: #ffd9dc;
}

.mark-result {
    position: relative;
    margin-top: var(--space-3);
    padding: var(--space-8) var(--space-4) var(--space-4);
    border: 1px solid var(--subdued);
    border-radius: 14px;
    background: #3a3127;
    text-align: center;
    box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.03),
        0 10px 22px rgba(0, 0, 0, 0.14);
}

.mark-result::before {
    content: "result";
    position: absolute;
    top: 12px;
    left: 14px;
    color: var(--subdued);
    font-size: var(--font-small);
    letter-spacing: 0.4px;
}

.mark-result-score {
    color: var(--primary);
    font-size: var(--font-display);
    line-height: 1.1;
}

.mark-result-detail {
    margin-top: var(--space-2);
    color: var(--muted);
    font-size: var(--font-body);
}

.mark-answer-review {
    margin-top: var(--space-4);
    padding-top: var(--space-4);
    border-top: 1px solid rgba(147, 107, 60, 0.45);
    text-align: left;
}

.mark-answer-review-title {
    margin-bottom: var(--space-2);
    color: var(--text);
    font-size: var(--font-small);
    letter-spacing: 0.2px;
}

.mark-answer-review-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-1);
    max-height: 220px;
    overflow-y: auto;
    padding-right: var(--space-1);
    scrollbar-width: thin;
    scrollbar-color: #646669 #3a3127;
}

.mark-answer-review-grid::-webkit-scrollbar {
    width: 7px;
}

.mark-answer-review-grid::-webkit-scrollbar-track {
    background: #3a3127;
}

.mark-answer-review-grid::-webkit-scrollbar-thumb {
    background: #646669;
    border-radius: 999px;
}

.mark-answer-review-item {
    display: grid;
    grid-template-columns: 38px 1fr;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-2);
    border: 1px solid var(--border);
    border-radius: 9px;
    background: #2c2e31;
    min-width: 0;
}

.mark-answer-review-item.correct {
    border-color: #4d6958;
    background: #2d3a33;
}

.mark-answer-review-item.incorrect {
    border-color: #704145;
    background: #3b292b;
}

.mark-answer-review-number {
    color: var(--muted);
    font-family: "JetBrains Mono", monospace;
    font-size: var(--font-small);
}

.mark-answer-review-answer {
    min-width: 0;
    color: var(--text);
    font-family: "JetBrains Mono", monospace;
    font-size: var(--font-small);
    line-height: 1.35;
}

.mark-answer-review-item.correct .mark-answer-review-answer {
    color: #cfe7d8;
}

.mark-answer-review-item.incorrect .mark-answer-review-answer {
    color: #ffd9dc;
}

@media (max-width: 600px) {

    .mark-answer-review-grid {
        grid-template-columns: 1fr;
    }

}

@media (max-width: 900px) {

    .mark-layout {
        grid-template-columns: 1fr;
        height: auto;
        min-height: 0;
    }

    .mark-controls-panel {
        overflow: visible;
        padding-right: 0;
    }

    .mark-pdf-card {
        height: 70vh;
        min-height: 520px;
    }

    .mark-pdf-frame {
        min-height: 520px;
    }

}

@media (max-width: 700px) {

    .mark-card {
        padding: var(--space-4);
    }

    .mark-answer-input {
        min-height: 140px;
    }

}

/* ---------------- EMPTY ---------------- */

.empty {
    background: var(--card);
    border: 1px dashed var(--border);
    border-radius: 15px;
    padding: var(--space-12) var(--space-4);
    text-align: center;
    color: var(--muted);
}

/* ---------------- FOOTER ---------------- */

footer {
    text-align: center;
    padding: var(--space-8);
    border-top: 1px solid var(--border);
    color: var(--muted);
    font-size: var(--font-body);
}

/* ---------------- HOME PAGE DESKTOP LAYOUT ---------------- */

.home-page {
    min-height: calc(100dvh - 118px);
    padding-top: var(--space-2);
    overflow: hidden;
}

.home-page .home-scalable {
    --home-scale: 1;
    width: 100%;
    margin: 0 auto;
    transform: scale(var(--home-scale));
    transform-origin: top center;
}

.home-page .hero {
    width: 100%;
    margin-bottom: var(--space-8);
    text-align: center;
}

.home-page .hero h1 {
    font-size: var(--font-display);
    letter-spacing: -2px;
    margin-bottom: var(--space-2);
    line-height: 1.12;
    min-height: 1.12em;
}

.home-page .typing-cursor {
    color: var(--text);
    display: inline-block;
    margin-left: var(--space-1);
    animation: typingCursor 0.8s steps(1, end) infinite;
}

@keyframes typingCursor {

    0%,
    49% {
        opacity: 1;
    }

    50%,
    100% {
        opacity: 0;
    }
}

.home-page .hero p {
    font-size: var(--font-body);
    line-height: 1.35;
    margin-top: var(--space-1);
}

.home-page .version {
    margin-top: var(--space-2);
    font-size: var(--font-small);
}

.home-page .subject-grid.subjects-loading {
    position: relative;
}

.home-page .subject-grid.subjects-loading::before {
    content: "loading subjects...";
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--muted);
    font-size: var(--font-body);
    pointer-events: none;
}

.home-page .subject-grid.subjects-loading .subject-card {
    visibility: hidden;
}

.home-page .subject-grid {
    width: min(100%, 1080px);
    margin: 0 auto;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: var(--space-4);
}

.home-page .subject-card {
    width: 100%;
    height: 145px;
    min-height: 145px;
    border-radius: 14px;
    padding: var(--space-4);
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
}

/* ---------------- GUIDE ---------------- */

.guide-page {
    max-width: 1080px;
    margin: 0 auto;
    padding-bottom: var(--space-8);
}

.guide-hero {
    position: relative;
    overflow: hidden;
    min-height: 390px;
    padding: var(--space-12) var(--space-12);
    border: 1px solid #42454a;
    background:
        radial-gradient(circle at 85% 12%, rgba(255, 150, 79, 0.15), transparent 30%),
        linear-gradient(135deg, #1e2024 0%, #15171a 100%);
    box-shadow: var(--shadow);
}

.guide-hero::after {
    content: "";
    position: absolute;
    right: -90px;
    bottom: -130px;
    width: 390px;
    height: 390px;
    border: 1px solid rgba(255, 150, 79, 0.22);
    border-radius: 50%;
    box-shadow: 0 0 0 42px rgba(255, 150, 79, 0.035), 0 0 0 84px rgba(255, 150, 79, 0.02);
}

.guide-eyebrow {
    position: relative;
    z-index: 1;
    color: var(--primary);
    font-family: "JetBrains Mono", monospace;
    font-size: var(--font-small);
    letter-spacing: 1.2px;
}

.guide-hero h1 {
    position: relative;
    z-index: 1;
    max-width: 800px;
    margin-top: var(--space-6);
    color: #f0f0eb;
    font-size: var(--font-display);
    font-weight: 400;
    letter-spacing: -4px;
    line-height: 0.98;
}

.guide-hero h1 span {
    color: #a9aba8;
}

.guide-hero p {
    position: relative;
    z-index: 1;
    max-width: 560px;
    margin-top: var(--space-6);
    color: #aeb0ad;
    font-size: var(--font-heading);
    line-height: 1.55;
}

.guide-jump-links {
    position: relative;
    z-index: 1;
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-8);
}

.guide-jump-links a {
    padding: var(--space-2) var(--space-3);
    border: 1px solid #44474b;
    border-radius: 999px;
    color: var(--text);
    font-size: var(--font-body);
    transition: 0.2s ease;
}

.guide-jump-links a:hover {
    border-color: var(--primary);
    color: var(--primary);
}

.guide-section {
    scroll-margin-top: var(--space-6);
    margin-top: var(--space-4);
    padding: var(--space-8) var(--space-12);
    border: 1px solid var(--border);
    background: #292b2e;
}

.guide-section-heading {
    display: grid;
    grid-template-columns: 86px 1fr;
    gap: var(--space-4);
    align-items: start;
    margin-bottom: var(--space-8);
}

.guide-number {
    color: var(--primary);
    font-family: "JetBrains Mono", monospace;
    font-size: var(--font-body);
    padding-top: var(--space-2);
}

.guide-section h2 {
    color: #f0f0eb;
    font-size: var(--font-display);
    font-weight: 400;
    letter-spacing: -2px;
    line-height: 1;
}

.guide-section-heading p {
    max-width: 650px;
    margin-top: var(--space-3);
    color: #9b9da0;
    line-height: 1.55;
}

.guide-card-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3);
}

.guide-card {
    min-height: 190px;
    padding: var(--space-6);
    border: 1px solid #3f4246;
    background: #1d1f22;
}

.guide-card h3 {
    margin-top: var(--space-4);
}

.guide-example {
    margin-top: var(--space-4);
    padding: var(--space-3);
    border: 1px solid #383b3f;
    background: #191b1e;
}

.guide-example-row,
.guide-example-meta,
.guide-example-attempt {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
}

.guide-example-row {
    font-family: "JetBrains Mono", monospace;
    font-size: var(--font-small);
    color: #aeb0ad;
}

.guide-example-status {
    color: var(--primary);
}

.guide-example-progress {
    height: 6px;
    margin-top: var(--space-3);
    background: #303236;
    border: 1px solid #3b3e42;
}

.guide-example-progress-fill {
    height: 100%;
    background: var(--primary);
}

.guide-example-meta {
    margin-top: var(--space-1);
    color: var(--muted);
    font-size: var(--font-small);
}

.guide-example-attempt {
    margin-top: var(--space-3);
    padding-top: var(--space-2);
    border-top: 1px solid #34373b;
    color: var(--muted);
    font-size: var(--font-small);
}

.guide-example-attempt span {
    color: var(--text);
}


.guide-calendar-head {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: var(--space-1);
    margin-bottom: var(--space-1);
    color: var(--muted);
    font-family: "JetBrains Mono", monospace;
    font-size: var(--font-small);
    text-align: center;
}

.guide-calendar-days {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: var(--space-1);
}

.guide-calendar-day {
    min-height: 63px;
    padding: var(--space-1);
    border: 1px solid #34373b;
    background: #202226;
    overflow: hidden;
}

.guide-calendar-day > span {
    color: var(--text);
    font-family: "JetBrains Mono", monospace;
    font-size: var(--font-small);
}

.guide-calendar-pill {
    margin-top: var(--space-2);
    padding: var(--space-1) var(--space-1);
    border-radius: 4px;
    font-family: "JetBrains Mono", monospace;
    font-size: var(--font-small);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.guide-calendar-pill[data-guide-color="orange"] {
    background: #8f4e25;
    color: #ffe4cf;
}

.guide-calendar-pill[data-guide-color="blue"] {
    background: #34577c;
    color: #d9eaff;
}

.guide-calendar-pill[data-guide-color="green"] {
    background: #35654d;
    color: #d7f5e5;
}


.guide-mcq-question {
    display: grid;
    gap: var(--space-2);
}

.guide-mcq-question > span {
    color: var(--muted);
    font-family: "JetBrains Mono", monospace;
    font-size: var(--font-small);
}

.guide-mcq-options {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: var(--space-1);
}

.guide-mcq-options span {
    padding: var(--space-2) var(--space-1);
    border: 1px solid #3b3e42;
    background: #2b2d30;
    color: var(--muted);
    font-size: var(--font-small);
    text-align: center;
}

.guide-mcq-options span.selected {
    background: var(--primary);
    border-color: var(--primary);
    color: white;
}

.guide-mcq-result {
    display: flex;
    justify-content: space-between;
    margin-top: var(--space-3);
    padding-top: var(--space-2);
    border-top: 1px solid #34373b;
    color: var(--primary);
    font-family: "JetBrains Mono", monospace;
    font-size: var(--font-small);
}


.guide-search-input {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-2);
    border: 1px solid #3b3e42;
    background: #242629;
    color: var(--text);
    font-family: "JetBrains Mono", monospace;
    font-size: var(--font-small);
}

.guide-search-button {
    color: var(--primary);
    font-size: var(--font-body);
}

.guide-search-result {
    display: flex;
    justify-content: space-between;
    gap: var(--space-2);
    margin-top: var(--space-2);
    padding: var(--space-2) var(--space-2);
    border: 1px solid #34373b;
    background: #202226;
    color: var(--muted);
    font-size: var(--font-small);
}

.guide-search-result span:last-child {
    color: var(--primary);
}


.guide-account-example {
    display: grid;
    gap: var(--space-2);
}

.guide-account-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-2);
    border: 1px solid #34373b;
    background: #202226;
    color: var(--muted);
    font-family: "JetBrains Mono", monospace;
    font-size: var(--font-small);
}

.guide-account-item strong {
    color: var(--primary);
    font-weight: 400;
}

.guide-card-icon {
    display: grid;
    width: 34px;
    height: 34px;
    place-items: center;
    border: 1px solid rgba(255, 150, 79, 0.45);
    border-radius: 9px;
    color: var(--primary);
    font-size: var(--font-heading);
}

.guide-card h3 {
    margin-top: var(--space-4);
    color: #ecece7;
    font-size: var(--font-heading);
    font-weight: 400;
    letter-spacing: -0.8px;
}

.guide-card p {
    margin-top: var(--space-2);
    color: #999b9e;
    font-size: var(--font-body);
    line-height: 1.55;
}

.guide-path {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-6) var(--space-6);
    border: 1px solid #45484c;
    background: #202225;
    color: #c2c3bf;
    font-family: "JetBrains Mono", monospace;
    font-size: var(--font-body);
}

.guide-path strong {
    color: var(--primary);
    font-weight: 500;
}

.guide-path-arrow {
    color: #686a6d;
}

.guide-list {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3) var(--space-6);
    margin-top: var(--space-6);
    list-style: none;
}

.guide-list li {
    position: relative;
    padding-left: var(--space-4);
    color: #a7a8a6;
    font-size: var(--font-body);
    line-height: 1.5;
}

.guide-list li::before {
    content: "→";
    position: absolute;
    left: 0;
    color: var(--primary);
}

.guide-callout {
    margin-top: var(--space-4);
    padding: var(--space-4) var(--space-4);
    border-left: 2px solid var(--primary);
    background: #302b27;
    color: #bcbcb6;
    font-size: var(--font-body);
    line-height: 1.55;
}

.guide-start {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-6);
    margin-top: var(--space-4);
    padding: var(--space-8) var(--space-8);
    border: 1px solid var(--subdued);
    background: linear-gradient(110deg, #352d26, #242629);
}

.guide-start h2 {
    color: #f0f0eb;
    font-size: var(--font-display);
    font-weight: 400;
    letter-spacing: -1px;
}

.guide-start p {
    margin-top: var(--space-2);
    color: #a5a49f;
    font-size: var(--font-body);
}

.guide-start a {
    flex: none;
    padding: var(--space-3) var(--space-4);
    border-radius: 9px;
    background: var(--primary);
    color: white;
    font-size: var(--font-body);
}

.guide-start a:hover {
    background: #ffa86c;
}

@media (max-width: 700px) {
    .guide-hero,
    .guide-section {
        padding: var(--space-6) var(--space-6);
    }

    .guide-section-heading,
    .guide-card-grid,
    .guide-list {
        grid-template-columns: 1fr;
    }

    .guide-section-heading {
        gap: var(--space-2);
    }

    .guide-calendar-days,
.guide-calendar-head {
    gap: var(--space-1);
}

.guide-calendar-day {
    min-height: 58px;
    padding: var(--space-1);
}

.guide-calendar-pill {
    font-size: var(--font-small);
}

    .guide-start {
        align-items: flex-start;
        flex-direction: column;
        padding: var(--space-6) var(--space-6);
    }
}

.home-page .subject-card h2 {
    margin-top: var(--space-3);
    font-size: var(--font-heading);
}

.home-page .card-icon {
    width: 46px;
    height: 46px;
    border-radius: 12px;
    font-size: var(--font-heading);
    flex-shrink: 0;
}

.home-page .card-icon-image {
    width: 31px;
    height: 31px;
}

.home-page .subject-card .muted {
    margin-top: var(--space-1);
    font-size: var(--font-small);
}

body:has(.home-page) {
    overflow: hidden;
}

body:has(.home-page) main {
    min-height: calc(100dvh - 118px);
    overflow: hidden;
    padding-bottom: var(--space-2);
}

body:has(.home-page) footer {
    display: block;
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    padding: var(--space-2) var(--space-4);
    height: 40px;
    background: var(--bg);
    border-top: 1px solid var(--border);
    z-index: 10;
}

/* ---------------- MOBILE ---------------- */

@media (max-width: 700px) {

    main {
        padding: var(--space-8) var(--space-4) var(--space-12);
    }

    .subject-grid,
    .category-grid,
    .year-grid,
    .year-session-grid {
        grid-template-columns: 1fr;
    }

    .paper-card,
    .session-card {
        flex-direction: column;
        align-items: flex-start;
    }

    .year-session-card {
        padding: var(--space-4);
    }

    .year-session-name {
        font-size: var(--font-heading);
    }

    .progress-overview-content {
        width: 100%;
    }

    .progress-overview-title {
        font-size: var(--font-display);
    }

    .year-session-card .progress-overview-content {
        width: 100%;
    }

    .paper-actions {
        width: 100%;
    }

    .paper-button {
        flex: 1;
    }

    .paper-calendar-button {
        margin-left: auto;
    }

    .paper-progress {
        width: auto;
        max-width: 100%;
    }

    .paper-status,
    .attempt-button {
        flex-shrink: 0;
    }

    .attempt-history {
        width: 100%;
        min-width: 0;
    }

    .nav-actions {
        gap: var(--space-2);
    }

    .nav-account {
        font-size: var(--font-small);
    }

    .calendar-shell {
        flex-direction: column;
    }

    .calendar-nav-arrow {
        width: 44px;
        height: 44px;
    }

    .calendar-card {
        padding: var(--space-4);
        width: 100%;
    }

    .calendar-cell {
        min-height: 72px;
        padding: var(--space-1);
    }

}


/* ============================================================
   SHARED DESIGN SYSTEM
   Centralized rules applied consistently across generated pages.
   ============================================================ */

html {
    scrollbar-gutter: stable;
}

body {
    color: var(--text);
    font-size: var(--font-body);
    text-transform: none;
}

h1,
h2,
h3,
h4,
h5,
h6 {
    color: var(--heading) !important;
    text-transform: lowercase;
}

h1 {
    font-size: var(--font-display) !important;
}

h2,
h3,
h4,
h5,
h6 {
    font-size: var(--font-heading) !important;
}

small,
.muted,
[class~="muted"],
.subject-code,
.paper-code,
.paper-attempts,
.progress-overview-label,
.paper-status,
.paper-search input::placeholder {
    color: var(--muted);
}

*,
*::before,
*::after {
    border-radius: 0 !important;
}

:where([class*="card"], [class*="panel"], [class*="tile"]) {
    border-radius: var(--radius-card) !important;
}

:where(button, input, select, textarea, [role="button"], [class*="button"], [class*="control"], [class*="tab"], [class*="-btn"]) {
    border-radius: var(--radius-control) !important;
}

:where(.primary, button.primary, a.primary, .paper-button.primary, .auth-submit, [class*="submit"]) {
    color: var(--button-text) !important;
}

:where(.page-header h1, .back, .breadcrumb-item:hover, .subject-card h2, .category-card h2, .progress-overview-title) {
    color: var(--heading) !important;
}

:where(.paper-search input, .auth-field input, input, select, textarea) {
    color: var(--text);
}

:where(button, a, input, select, textarea, [tabindex]):focus-visible {
    outline: 2px solid var(--primary);
    outline-offset: 2px;
}


/* ============================================================
   SHARED LAYOUT AND NAVIGATION
   ============================================================ */

body {
    display: flex;
    flex-direction: column;
    min-height: 100vh;
    min-height: 100dvh;
}

.nav-inner {
    width: 100%;
    max-width: var(--container-width);
    margin: 0 auto;
    padding: var(--space-4) var(--space-6);
    grid-template-columns: minmax(0, 1fr) minmax(280px, 460px) minmax(0, 1fr);
    column-gap: var(--space-6);
}

.nav-inner .logo {
    grid-column: 1;
    justify-self: start;
}

.nav-inner .paper-search {
    grid-column: 2;
    justify-self: stretch;
}

.nav-inner .nav-actions {
    grid-column: 3;
    justify-self: end;
    display: flex;
    align-items: center;
    gap: var(--space-6);
}

.nav-text-link {
    display: inline-flex;
    min-height: 40px;
    align-items: center;
    color: var(--text);
    font-size: var(--font-body);
    text-decoration: none;
    transition: color 0.15s ease;
}

.nav-text-link:hover {
    color: var(--heading);
    text-decoration: underline;
    text-underline-offset: 4px;
}

.nav-profile-button {
    display: inline-flex;
    width: 40px;
    height: 40px;
    flex: 0 0 40px;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: 1px solid var(--border);
    border-radius: var(--radius-control);
    background: var(--surface-raised);
    color: var(--text);
    text-decoration: none;
    transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.nav-profile-button:hover {
    background: var(--card);
    border-color: var(--muted);
    color: var(--heading);
}

main {
    width: 100%;
    max-width: var(--container-width);
    flex: 1 0 auto;
    margin: 0 auto;
    padding: var(--space-8) var(--space-6) var(--space-12);
}

footer {
    width: 100%;
    margin-top: auto;
}

.home-page .subject-grid {
    width: min(100%, 1350px);
    margin-inline: auto;
}

.breadcrumbs {
    gap: var(--space-2);
    font-size: var(--font-small);
}

.breadcrumb-arrow {
    font-size: var(--font-body);
    line-height: 1;
    color: var(--muted);
}

@media (max-width: 900px) {
    .nav-inner {
        grid-template-columns: minmax(0, 1fr) auto;
        grid-template-rows: auto auto;
        row-gap: var(--space-3);
    }

    .nav-inner .logo {
        grid-column: 1;
        grid-row: 1;
    }

    .nav-inner .nav-actions {
        grid-column: 2;
        grid-row: 1;
        gap: var(--space-4);
    }

    .nav-inner .paper-search {
        grid-column: 1 / -1;
        grid-row: 2;
        width: 100%;
        max-width: none;
    }

    main {
        padding-top: var(--space-6);
    }
}


/* ============================================================
   STANDALONE AUTHENTICATION AND PROFILE PAGES
   ============================================================ */

body {
    text-transform: none !important;
    font-size: var(--font-body) !important;
}

button,
input,
select,
textarea {
    text-transform: none !important;
}

h1 {
    font-size: var(--font-display) !important;
}

h2,
h3,
h4,
h5,
h6 {
    font-size: var(--font-heading) !important;
}

small,
.muted,
.auth-subtitle,
.auth-message,
.auth-switch,
.subject-code,
.paper-code,
.paper-attempts,
.progress-overview-label,
.paper-status {
    font-size: var(--font-small) !important;
    color: var(--muted);
}

.auth-page {
    margin: var(--space-12) auto !important;
    padding: 0 var(--space-6);
}

.auth-card {
    padding: var(--space-8) !important;
    border-radius: var(--radius-card) !important;
}

.auth-card h1 {
    margin-bottom: var(--space-3) !important;
}

.auth-subtitle {
    margin-bottom: var(--space-6) !important;
}

.auth-field {
    margin-bottom: var(--space-4) !important;
}

.auth-field label {
    margin-bottom: var(--space-2) !important;
}

.auth-field input {
    padding: var(--space-3) var(--space-4) !important;
}

.auth-submit,
.secondary-button {
    padding: var(--space-3) var(--space-4) !important;
}

.auth-message {
    margin-top: var(--space-4) !important;
}

.auth-switch {
    margin-top: var(--space-6) !important;
}

.auth-switch a {
    color: var(--text) !important;
}

.account-actions {
    gap: var(--space-3) !important;
}

.confirmation-icon {
    width: 48px !important;
    height: 48px !important;
    margin-bottom: var(--space-4) !important;
    background: var(--surface-raised) !important;
    color: var(--text) !important;
}


/* ============================================================
   RESTRAINED ACCENT HIERARCHY
   Orange is reserved for progress and primary actions.
   ============================================================ */

.paper-search button {
    background: var(--surface-raised) !important;
    color: var(--text) !important;
    border: 1px solid var(--border) !important;
}

.paper-card.search-highlight {
    border-color: var(--muted) !important;
    box-shadow: 0 0 0 1px rgba(154, 156, 160, 0.14) !important;
}

.nav-account {
    background: var(--surface-raised) !important;
    color: var(--text) !important;
    border-color: var(--border) !important;
}

.back,
.paper-login-notice a,
.scheduled-paper-link:hover,
.guide-search-button,
.guide-search-result span:last-child {
    color: var(--text) !important;
}

.calendar-month-title,
.mcq-scan-title,
.mark-result-score,
.guide-number,
.guide-account-item strong,
.guide-path strong {
    color: var(--heading) !important;
}

.calendar-scheduling-banner,
.paper-status.completed {
    background: var(--surface-raised) !important;
    border-color: var(--border) !important;
    color: var(--text) !important;
}

.paper-calendar-button:hover,
.calendar-entry-pill:hover,
.calendar-completed-pill:hover,
.calendar-context-colour:hover {
    background: var(--surface-raised) !important;
    border-color: var(--muted) !important;
    color: var(--text) !important;
}

.calendar-cell.today {
    border-color: var(--muted) !important;
}

.calendar-modal-error {
    color: #e08b80 !important;
}

.calendar-tab.active,
.calendar-tab.active:hover,
.mark-answer-mode-button.active,
.mark-answer-option.selected,
.guide-mcq-options span.selected {
    background: var(--surface-raised) !important;
    border-color: var(--muted) !important;
    color: var(--heading) !important;
}

.subject-card.selected {
    border-color: var(--muted) !important;
    box-shadow: 0 0 0 1px rgba(154, 156, 160, 0.14) !important;
}

.subject-card.selected .checkmark {
    background: var(--surface-raised) !important;
    border-color: var(--muted) !important;
    color: var(--heading) !important;
}

.guide-eyebrow,
.guide-example-status,
.guide-mcq-result,
.guide-list li::before,
.mcq-scan-status.success,
.mark-status.success {
    color: var(--muted) !important;
}

.guide-jump-links a:hover,
.guide-card-icon {
    border-color: var(--muted) !important;
}

.guide-jump-links a:hover {
    color: var(--text) !important;
}

.guide-callout {
    border-left-color: var(--border) !important;
}

.paper-button.primary,
.attempt-save,
.calendar-context-confirm,
.mark-submit,
.guide-start a,
.auth-submit,
.continue-button {
    color: var(--button-text) !important;
}


/* Secondary states stay neutral; repeated paper actions are not primary CTAs. */
.paper-button.primary {
    background: var(--surface-raised) !important;
    color: var(--text) !important;
    border: 1px solid var(--border) !important;
}

.paper-button.primary:hover {
    background: var(--card) !important;
    border-color: var(--muted) !important;
    color: var(--heading) !important;
}

.calendar-completed-pill {
    color: var(--text) !important;
    border-color: var(--border) !important;
    background: var(--surface-raised) !important;
}

.completion-toast-button {
    background: var(--surface-raised) !important;
    color: var(--text) !important;
    border: 1px solid var(--border) !important;
}

.guide-card-icon {
    color: var(--text) !important;
    border-color: var(--border) !important;
}


/* Sentence case by default; reserve lowercase styling for the brand and headings. */
body,
body * {
    text-transform: lowercase !important;
}


/* ============================================================
   SCALE AND DENSITY REFINEMENT
   ============================================================ */

.brand-logo {
    width: 176px;
    height: 44px;
}

.nav-inner .logo {
    min-height: 44px;
}

.paper-search input {
    height: 44px;
    padding-left: var(--space-4);
    font-size: var(--font-small);
}

.paper-search button {
    width: 36px;
    height: 36px;
    border-radius: var(--radius-control) !important;
}

.nav-text-link {
    min-height: 44px;
    font-size: var(--font-body);
}

.nav-profile-button {
    width: 44px;
    height: 44px;
    flex-basis: 44px;
}

.home-page .hero {
    margin-bottom: var(--space-8);
}

.home-page .hero h1 {
    font-size: var(--font-display) !important;
    letter-spacing: -1px;
}

.home-page .hero p {
    font-size: var(--font-body);
    line-height: 1.5;
}

.home-page .subject-grid {
    width: min(100%, 1350px);
    gap: var(--space-4);
}

.home-page .subject-card {
    min-height: 160px;
    height: 160px;
    padding: var(--space-6);
}

.home-page .card-icon {
    width: 56px;
    height: 56px;
}

.home-page .card-icon-image {
    width: 40px;
    height: 40px;
}

.page-header {
    margin-bottom: var(--space-8);
}

.page-header h1 {
    font-size: var(--font-display) !important;
}

.page-header p {
    font-size: var(--font-body);
}

@media (max-width: 900px) {
    .nav-inner .nav-actions {
        gap: var(--space-3);
    }

    .nav-text-link {
        font-size: var(--font-small);
    }

    .home-page .subject-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

@media (max-width: 520px) {
    .home-page .subject-grid {
        grid-template-columns: minmax(0, 1fr);
    }

    .home-page .subject-card {
        height: auto;
        min-height: 144px;
    }
}


/* ============================================================
   HEADING HIERARCHY AND SESSION ICONS
   ============================================================ */

/* The four shared type tokens now apply to actual heading hierarchy. */
h1,
.page-header h1,
.hero h1 {
    font-size: var(--font-display) !important;
    color: var(--primary) !important;
}

h2,
h3,
h4,
h5,
h6,
.subject-card h2,
.category-card h2,
.guide-section-heading h2 {
    font-size: var(--font-heading) !important;
    color: var(--primary) !important;
}

/* These are styled heading elements built from divs rather than h-tags. */
.progress-overview-title {
    font-size: var(--font-display) !important;
    color: var(--primary) !important;
    line-height: 1.15;
}

.year-session-name,
.all-papers-session-title,
.attempt-form-title,
.mark-answer-review-title,
.calendar-month-title,
.mcq-scan-title,
.mark-answer-entry-header {
    font-size: var(--font-heading) !important;
    color: var(--primary) !important;
}

/* Smaller heading-like labels stay readable but remain below h1/h2. */
.mark-answer-review-title {
    font-size: var(--font-body) !important;
}

.year-session-icon {
    border-radius: var(--radius-card) !important;
    overflow: hidden;
}

.year-session-icon .card-icon-image {
    border-radius: 0 !important;
}

/* Preserve the same 12px rounded icon treatment as subject cards. */
.card-icon,
.year-session-icon,
.subject-icon {
    border-radius: var(--radius-card) !important;
}


/* ============================================================
   FINAL TYPOGRAPHY AND SURFACE REFINEMENTS
   ============================================================ */

/* Paper labels should be calm, not compete with the session heading. */
.paper-card h3 {
    color: var(--text) !important;
    font-size: var(--font-heading) !important;
}

/* Remove the tile behind the account/profile glyph. */
.nav-profile-button,
.nav-profile-button:hover {
    background: transparent !important;
    border-color: transparent !important;
    color: var(--muted);
    box-shadow: none;
}

.nav-profile-button:hover {
    color: var(--heading);
}

/* Give the rotating homepage prompt more visual weight. */
.home-page .hero h1 {
    font-size: clamp(36px, 3.2vw, 52px) !important;
    letter-spacing: -1.5px;
    line-height: 1.08;
    min-height: 1.08em;
}

/* Make the footer divider and its text feel less compressed. */
body:has(.home-page) footer {
    height: auto;
    min-height: 64px;
    padding: var(--space-4) var(--space-6);
    font-size: var(--font-body);
    line-height: 1.5;
    display: flex;
    align-items: center;
    justify-content: center;
}

/* Use the available width on component-selection pages more effectively. */
.page-header h1 {
    font-size: 44px !important;
    line-height: 1.12;
    letter-spacing: -1.2px;
}

.page-header p {
    font-size: var(--font-heading);
    line-height: 1.5;
    margin-top: var(--space-3);
}

.category-card {
    min-height: 160px;
}

.category-card h2 {
    font-size: 28px !important;
    line-height: 1.2;
}

.category-card .card-description {
    font-size: 18px;
    line-height: 1.5;
    margin-top: var(--space-2);
}

@media (max-width: 700px) {
    .home-page .hero h1 {
        font-size: clamp(32px, 7vw, 40px) !important;
        letter-spacing: -0.8px;
    }

    .page-header h1 {
        font-size: 36px !important;
    }

    .category-card h2 {
        font-size: 24px !important;
    }

    .category-card .card-description {
        font-size: var(--font-body);
    }
}


/* Give the breadcrumb trail enough size to read comfortably. */
.breadcrumbs {
    gap: var(--space-3);
    font-size: var(--font-body) !important;
    line-height: 1.5;
}

.breadcrumb-item {
    font-size: var(--font-body);
}

.breadcrumb-arrow {
    font-size: var(--font-body);
    line-height: 1;
}


/* Footer version and accessible paper search feedback. */
.footer-version {
    margin-left: var(--space-3);
    color: var(--muted);
    font-size: var(--font-small);
}

.search-visually-hidden {
    position: absolute !important;
    width: 1px !important;
    height: 1px !important;
    padding: 0 !important;
    margin: -1px !important;
    overflow: hidden !important;
    clip: rect(0, 0, 0, 0) !important;
    white-space: nowrap !important;
    border: 0 !important;
}

.paper-search-status {
    position: absolute;
    z-index: 100;
    top: calc(100% + var(--space-2));
    left: 0;
    right: 0;
    padding: var(--space-3) var(--space-4);
    border: 1px solid var(--border);
    border-radius: var(--radius-control);
    background: var(--card);
    color: var(--text);
    font-size: var(--font-body);
    line-height: 1.4;
    box-shadow: var(--shadow);
    text-align: left;
}

.paper-search-status[hidden] {
    display: none !important;
}

.native-pdf-return-ready {
    background: var(--surface-raised) !important;
    border-color: var(--border) !important;
    color: var(--text) !important;
    cursor: pointer;
    text-decoration: none;
}

.native-pdf-return-ready:hover {
    background: #414346 !important;
    border-color: var(--subdued) !important;
    color: var(--heading) !important;
}

@media (max-width: 700px) {
    .why-us-page .guide-hero h1 {
        font-size: clamp(38px, 8vw, 48px);
        letter-spacing: 0.6px;
    }

    .footer-version {
        margin-left: var(--space-2);
    }
}


/* ============================================================
   COMPLETION AND SCORE-ENTRY EXPERIENCE
   ============================================================ */

.completion-confetti {
    z-index: 2100;
}

.completion-confetti::before {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: radial-gradient(
        circle at 50% 8%,
        rgba(255, 150, 79, 0.16),
        transparent 48%
    );
    animation: completionCelebrationGlow 1.2s ease-out forwards;
}

@keyframes completionCelebrationGlow {
    0% { opacity: 0; }
    25% { opacity: 1; }
    100% { opacity: 0; }
}

.completion-confetti-piece {
    top: -28px;
    width: 9px;
    height: 15px;
    opacity: 0;
    border-radius: 2px;
    will-change: transform, opacity;
    animation-name: completionConfettiFall;
    animation-timing-function: cubic-bezier(0.18, 0.62, 0.28, 1);
    animation-fill-mode: forwards;
}

.completion-confetti-piece.is-dot {
    width: 8px !important;
    height: 8px !important;
    border-radius: 50% !important;
}

@keyframes completionConfettiFall {
    0% {
        opacity: 0;
        transform: translate3d(0, -18px, 0) rotate(0deg);
    }
    9% {
        opacity: 1;
    }
    100% {
        opacity: 0;
        transform:
            translate3d(var(--confetti-x), 112vh, 0)
            rotate(var(--confetti-rotation));
    }
}

.completion-toast {
    z-index: 2200;
    width: min(680px, calc(100vw - 32px));
    padding: var(--space-6);
    gap: var(--space-6);
    align-items: center;
    border-radius: var(--radius-card) !important;
    border-color: #55585c;
    background: #292b2e;
    box-shadow:
        0 24px 70px rgba(0, 0, 0, 0.48),
        0 0 0 1px rgba(255, 150, 79, 0.08);
}

.completion-toast-content {
    min-width: 0;
    flex: 1 1 auto;
}

.completion-toast-eyebrow {
    margin-bottom: var(--space-1);
    color: var(--primary);
    font-size: var(--font-small);
    font-weight: 600;
    letter-spacing: 0.08em;
}

.completion-toast-heading {
    margin: 0 0 var(--space-2);
    color: var(--heading);
    font-size: 24px;
    line-height: 1.2;
}

.completion-toast-message {
    margin: 0;
    color: var(--text);
    font-size: var(--font-body);
    line-height: 1.55;
}

.completion-toast-next-step {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-3);
    color: var(--muted);
    font-size: var(--font-small);
    line-height: 1.4;
}

.completion-toast-score-pill {
    display: inline-flex;
    min-height: 32px;
    align-items: center;
    padding: 0 var(--space-3);
    border: 1px solid var(--subdued);
    border-radius: var(--radius-control) !important;
    background: #3a3127;
    color: var(--primary);
    font-size: var(--font-body);
    font-weight: 600;
    white-space: nowrap;
}

.completion-toast-actions {
    display: flex;
    align-items: center;
    flex: 0 0 auto;
    gap: var(--space-2);
}

.completion-toast-button {
    min-height: 44px;
    padding: 0 var(--space-4);
    border: 1px solid var(--border);
    border-radius: var(--radius-control);
    background: var(--surface-raised);
    color: var(--text);
    font-size: var(--font-small);
    white-space: nowrap;
}

.completion-toast-button:hover {
    background: #45484c;
    border-color: var(--muted);
    color: var(--heading);
}

.completion-toast-dismiss {
    width: 44px;
    height: 44px;
    flex: 0 0 44px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 1px solid transparent;
    border-radius: var(--radius-control);
    background: transparent;
    color: var(--muted);
    font-size: 24px;
    cursor: pointer;
}

.completion-toast-dismiss:hover {
    background: var(--surface-raised);
    color: var(--heading);
    border-color: var(--border);
}

/* A cleaner, more spacious score-entry popover. */
.attempt-form {
    z-index: 1500;
    width: min(420px, calc(100vw - 32px));
    max-width: min(420px, calc(100vw - 32px));
    padding: var(--space-6);
    gap: var(--space-3);
    border-radius: var(--radius-card) !important;
    border-color: #55585c;
    background: #292b2e;
    box-shadow:
        0 24px 65px rgba(0, 0, 0, 0.48),
        0 0 0 1px rgba(255, 150, 79, 0.06);
}

.attempt-form-title {
    min-height: 32px;
    color: var(--heading);
    font-size: 20px;
    font-weight: 600;
}

.attempt-form-close {
    width: 36px;
    height: 36px;
    border-radius: var(--radius-control);
}

.attempt-form-hint {
    margin: 0;
    color: var(--muted);
    font-size: var(--font-body);
    line-height: 1.5;
}

.attempt-input-label {
    display: block;
    margin-top: var(--space-1);
    color: var(--text);
    font-size: var(--font-body);
    font-weight: 600;
}

.attempt-input {
    height: 48px;
    padding: 0 var(--space-4);
    border-radius: var(--radius-control);
    font-size: var(--font-heading);
}

.attempt-form-actions {
    gap: var(--space-3);
    margin-top: var(--space-2);
}

.attempt-save,
.attempt-cancel {
    min-width: 88px;
    min-height: 44px;
    height: auto;
    padding: 0 var(--space-4);
    border-radius: var(--radius-control);
}

.attempt-save {
    background: var(--primary);
    color: var(--button-text);
    font-weight: 600;
}

.attempt-save:hover {
    background: #ffa86c;
}

.attempt-cancel {
    border: 1px solid var(--border);
    background: var(--surface-raised);
    color: var(--text);
}

.attempt-cancel:hover {
    background: #45484c;
}

/* The score button is gently highlighted immediately after completion. */
.attempt-button {
    min-height: 42px;
    border: 1px solid var(--border);
    border-radius: var(--radius-control);
    background: var(--surface-raised);
    color: var(--text);
    transition:
        background-color 0.18s ease,
        border-color 0.18s ease,
        box-shadow 0.18s ease,
        transform 0.18s ease;
}

.attempt-button:hover {
    background: #45484c;
    border-color: var(--muted);
}

.attempt-button-guided {
    border-color: var(--subdued);
    background: #3a3127;
    color: var(--primary);
    animation: scoreActionPulse 1.8s ease-in-out 3;
}

@keyframes scoreActionPulse {
    0%, 100% {
        box-shadow: 0 0 0 0 rgba(255, 150, 79, 0);
        transform: translateY(0);
    }
    50% {
        box-shadow: 0 0 0 5px rgba(255, 150, 79, 0.13);
        transform: translateY(-1px);
    }
}

@media (max-width: 700px) {
    .completion-toast {
        flex-direction: column;
        align-items: stretch;
        gap: var(--space-4);
        padding: var(--space-4);
    }

    .completion-toast-actions {
        justify-content: space-between;
    }

    .attempt-form {
        right: 0;
        width: min(420px, calc(100vw - 24px));
        max-width: calc(100vw - 24px);
    }
}

@media (prefers-reduced-motion: reduce) {
    .completion-confetti {
        display: none !important;
    }

    .completion-toast {
        animation: none !important;
        transform: translate(-50%, 0);
        opacity: 1;
    }

    .attempt-button-guided {
        animation: none !important;
    }
}


/* Final placement and close-button alignment. */
.completion-toast {
    top: 50%;
    bottom: auto;
    transform: translate(-50%, calc(-50% + 20px));
    animation: completionToastCenteredIn 0.28s ease forwards;
}

@keyframes completionToastCenteredIn {
    to {
        transform: translate(-50%, -50%);
        opacity: 1;
    }
}

.completion-toast-dismiss {
    position: absolute;
    top: var(--space-3);
    right: var(--space-3);
    z-index: 1;
}

.completion-toast-content {
    padding-right: var(--space-6);
}

@media (max-width: 700px) {
    .completion-toast-content {
        padding-right: var(--space-6);
    }
}

@media (prefers-reduced-motion: reduce) {
    .completion-toast {
        top: 50%;
        bottom: auto;
        transform: translate(-50%, -50%);
        animation: none !important;
    }
}


/* ------------------------------------------------------------
   SUBTLE INTERACTION POLISH
   Motion is intentionally limited to opacity, transforms and
   shadows so existing page geometry and component layout stay
   unchanged. Respect reduced-motion preferences.
   ------------------------------------------------------------ */

@keyframes cashewPageEnter {
    from { opacity: 0; }
    to   { opacity: 1; }
}

body {
    animation: cashewPageEnter 180ms ease-out both;
}

.subject-card,
.category-card,
.session-card,
.paper-card,
.year-session-card,
.calendar-card,
.guide-card,
.auth-card {
    transition:
        transform 180ms ease,
        box-shadow 180ms ease,
        border-color 180ms ease;
}

button,
a,
[role="button"] {
    -webkit-tap-highlight-color: transparent;
}

button:focus-visible,
a:focus-visible,
[role="button"]:focus-visible {
    outline: 2px solid var(--primary);
    outline-offset: 3px;
}

@media (hover: hover) and (pointer: fine) {
    .subject-card:hover,
    .category-card:hover,
    .session-card:hover,
    .paper-card:hover,
    .year-session-card:hover,
    .calendar-card:hover,
    .guide-card:hover,
    .auth-card:hover {
        transform: translateY(-2px);
        box-shadow: 0 10px 26px rgba(0, 0, 0, 0.18);
    }

    button:hover,
    a[role="button"]:hover,
    [role="button"]:hover {
        transform: translateY(-1px);
    }

    button:active,
    a[role="button"]:active,
    [role="button"]:active {
        transform: translateY(0);
    }
}

@media (prefers-reduced-motion: reduce) {
    body {
        animation: none !important;
    }

    .subject-card,
    .category-card,
    .session-card,
    .paper-card,
    .year-session-card,
    .calendar-card,
    .guide-card,
    .auth-card,
    button,
    a,
    [role="button"] {
        transition: none !important;
        animation: none !important;
    }

    .subject-card:hover,
    .category-card:hover,
    .session-card:hover,
    .paper-card:hover,
    .year-session-card:hover,
    .calendar-card:hover,
    .guide-card:hover,
    .auth-card:hover,
    button:hover,
    a[role="button"]:hover,
    [role="button"]:hover {
        transform: none !important;
    }
}

/* ============================================================
   PDF VIEWER TOOLBAR — navigation emphasis and single-row layout
   ============================================================ */

@media (min-width: 761px) {
    .native-pdf-controls {
        display: flex;
        flex-wrap: nowrap !important;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
    }

    .native-pdf-return {
        flex: 0 1 auto;
        margin: 0;
        padding-inline: 9px;
        white-space: nowrap;
    }

    .native-pdf-control-actions {
        display: flex;
        flex: 1 1 auto;
        flex-wrap: nowrap !important;
        align-items: center;
        justify-content: flex-end;
        gap: 7px;
        min-width: 0;
    }

    .native-pdf-mark,
    .native-pdf-mark-scheme,
    .native-pdf-source-file,
    .native-pdf-grade-boundaries,
    .native-pdf-fullscreen {
        flex: 0 1 auto;
        min-width: 0;
        padding-inline: 9px;
        font-size: 14px;
        white-space: nowrap;
    }
}

/* Restore the original orange-accented navigation treatment. */
.native-pdf-toolbar-emphasis,
.native-pdf-toolbar-emphasis.native-pdf-return-ready {
    background: transparent !important;
    border: 1px solid var(--primary) !important;
    border-radius: 8px !important;
    color: var(--primary) !important;
    font-weight: 400 !important;
    box-shadow: none !important;
}

.native-pdf-toolbar-emphasis:hover,
.native-pdf-toolbar-emphasis.native-pdf-return-ready:hover {
    background: rgba(255, 150, 79, 0.08) !important;
    border-color: #ffa86c !important;
    color: #ffa86c !important;
}

.native-pdf-toolbar-emphasis:focus-visible {
    outline: 2px solid var(--primary);
    outline-offset: 3px;
}



/* ============================================================
   PDF PAGES ON TOUCH DEVICES
   ------------------------------------------------------------
   Phones and tablets cannot show a PDF in a frame, so
   cashewPdfClient() draws the pages into .cashew-pdf-pages
   instead. These elements never exist on desktop browsers.
   ============================================================ */

.cashew-pdf-pages {
    position: absolute;
    inset: 0;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-2);
    background: #242528;
}

.cashew-pdf-page {
    width: 100%;
    flex-shrink: 0;
    background: #ffffff;
    border-radius: 4px;
    overflow: hidden;
}

.cashew-pdf-page canvas {
    display: block;
    width: 100%;
    height: 100%;
}

.cashew-pdf-status {
    margin: auto;
    padding: var(--space-6);
    text-align: center;
    color: var(--muted);
    font-size: var(--font-body);
}

.cashew-pdf-status a {
    color: var(--primary);
}

/* ---------------- PAPER ACTION BUTTONS ----------------
   Every button in a paper's row shares one size, text size
   and colour; only the wording changes. */

.paper-actions .paper-button,
.paper-actions .paper-status,
.paper-actions .attempt-button,
.paper-actions .attempt-summary {
    height: 38px;
    min-height: 38px;
    padding: 0 var(--space-3);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
    border: 1px solid var(--border) !important;
    border-radius: var(--radius-control) !important;
    background: var(--surface-raised) !important;
    color: var(--text) !important;
    font-family: inherit;
    font-size: var(--font-body) !important;
    font-weight: 400;
    line-height: 1;
    white-space: nowrap;
    text-decoration: none;
    box-shadow: none;
    transform: none;
    transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.paper-actions .paper-button:hover,
.paper-actions .paper-status:hover,
.paper-actions .attempt-button:hover,
.paper-actions .attempt-summary:hover {
    background: var(--card) !important;
    border-color: var(--muted) !important;
    color: var(--heading) !important;
    transform: none;
}

.paper-actions .paper-attempts:empty {
    display: none;
}

.paper-actions .paper-calendar-button {
    width: 38px;
    height: 38px;
    flex: 0 0 38px;
    border: 1px solid var(--border);
    border-radius: var(--radius-control) !important;
    background: var(--surface-raised);
}

.paper-actions .paper-calendar-button:hover {
    background: var(--card) !important;
    border-color: var(--muted) !important;
    transform: none;
}

/* ---------------- CALENDAR ---------------- */

/* A paper keeps its label colour on hover; it just lifts a little. */
.calendar-entry-pill:hover {
    background: var(--calendar-entry-color) !important;
    border-color: rgba(255, 255, 255, 0.35) !important;
    color: var(--text) !important;
    filter: brightness(1.12);
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.28);
}

.calendar-entry-pill[data-calendar-color="orange"]:hover { color: #ffe4cf !important; }
.calendar-entry-pill[data-calendar-color="blue"]:hover { color: #d9eaff !important; }
.calendar-entry-pill[data-calendar-color="green"]:hover { color: #d7f5e5 !important; }
.calendar-entry-pill[data-calendar-color="purple"]:hover { color: #eadfff !important; }
.calendar-entry-pill[data-calendar-color="red"]:hover { color: #ffd9dc !important; }
.calendar-entry-pill[data-calendar-color="yellow"]:hover { color: #fff0bb !important; }

.calendar-completed-pill:hover {
    background: var(--surface-raised) !important;
    border-color: var(--muted) !important;
    filter: none;
}

.calendar-hint {
    margin: var(--space-4) 0 0;
    color: var(--muted);
    font-size: var(--font-small);
    text-align: center;
    text-transform: lowercase;
}

/* right click menu */

#calendarContextMenu {
    width: 264px;
    padding: var(--space-1);
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: var(--radius-card) !important;
    box-shadow: 0 18px 45px rgba(0, 0, 0, 0.4);
    text-transform: lowercase;
    z-index: 950;
}

#calendarContextMenu.open {
    animation: ccmIn 0.12s ease-out;
}

@keyframes ccmIn {
    from { opacity: 0; transform: translateY(-4px) scale(0.98); }
    to { opacity: 1; transform: none; }
}

#calendarContextMenu .ccm-head {
    padding: var(--space-2) var(--space-3) var(--space-2);
}

#calendarContextMenu .ccm-title {
    color: var(--heading);
    font-size: var(--font-body);
    line-height: 1.3;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

#calendarContextMenu.is-empty .ccm-title {
    color: var(--muted);
}

#calendarContextMenu .ccm-sub {
    margin-top: 2px;
    color: var(--muted);
    font-size: var(--font-small);
}

#calendarContextMenu .ccm-sub:empty {
    display: none;
}

#calendarContextMenu .ccm-group {
    padding: var(--space-1) 0;
    border-top: 1px solid var(--border);
}

#calendarContextMenu.is-completed .ccm-schedule-only {
    display: none;
}

#calendarContextMenu .ccm-item {
    width: 100%;
    min-height: 34px;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: 0 var(--space-3);
    border: 0;
    border-radius: var(--radius-control) !important;
    background: transparent;
    color: var(--text);
    font: inherit;
    font-size: var(--font-small);
    text-align: left;
    cursor: pointer;
}

#calendarContextMenu .ccm-item:hover:not(:disabled),
#calendarContextMenu .ccm-item:focus-visible {
    background: var(--surface-raised);
    color: var(--heading);
    outline: none;
}

#calendarContextMenu .ccm-item:disabled,
#calendarContextMenu .calendar-context-date:disabled,
#calendarContextMenu .calendar-context-colour:disabled {
    opacity: 0.4;
    cursor: default;
}

#calendarContextMenu .ccm-icon {
    width: 16px;
    height: 16px;
    flex: 0 0 16px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
    color: var(--muted);
}

#calendarContextMenu .ccm-item:hover:not(:disabled) .ccm-icon {
    color: var(--primary);
}

#calendarContextMenu .ccm-danger:hover:not(:disabled),
#calendarContextMenu .ccm-danger:hover:not(:disabled) .ccm-icon {
    color: #e08b80;
}

#calendarContextMenu .ccm-row-label {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3) var(--space-1);
    color: var(--muted);
    font-size: var(--font-small);
}

#calendarContextMenu .ccm-row-label label {
    margin: 0;
    color: inherit;
    font-size: inherit;
}

#calendarContextMenu .ccm-move-row {
    display: flex;
    gap: var(--space-1);
    padding: 0 var(--space-2) var(--space-1) calc(var(--space-3) + 16px + var(--space-2));
}

#calendarContextMenu .calendar-context-date {
    flex: 1;
    min-width: 0;
    height: 32px;
    padding: 0 var(--space-2);
    border: 1px solid var(--border);
    border-radius: var(--radius-control) !important;
    background: var(--surface-raised);
    color: var(--text);
    font: inherit;
    font-size: var(--font-small);
    color-scheme: dark;
}

#calendarContextMenu .ccm-move-button {
    width: auto;
    min-height: 32px;
    padding: 0 var(--space-3);
    border: 1px solid var(--border);
    background: var(--surface-raised);
}

#calendarContextMenu .calendar-context-colours {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding: var(--space-1) var(--space-2) var(--space-2) calc(var(--space-3) + 16px + var(--space-2));
    border: 0;
}

#calendarContextMenu .calendar-context-colour {
    width: 22px;
    height: 22px;
    padding: 0;
    border: 2px solid transparent !important;
    border-radius: 50% !important;
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.18);
    cursor: pointer;
    transition: transform 0.12s ease;
}

#calendarContextMenu .calendar-context-colour.default { background: #3a3c3f !important; }
#calendarContextMenu .calendar-context-colour.orange { background: #8f4e25 !important; }
#calendarContextMenu .calendar-context-colour.blue { background: #34577c !important; }
#calendarContextMenu .calendar-context-colour.green { background: #35654d !important; }
#calendarContextMenu .calendar-context-colour.purple { background: #5d467c !important; }
#calendarContextMenu .calendar-context-colour.red { background: #7f3f43 !important; }
#calendarContextMenu .calendar-context-colour.yellow { background: #776027 !important; }

#calendarContextMenu .calendar-context-colour:hover:not(:disabled) {
    transform: scale(1.15);
}

#calendarContextMenu .calendar-context-colour.current {
    border-color: var(--heading) !important;
}

#calendarContextMenu .calendar-context-colour:focus-visible {
    outline: 2px solid var(--primary);
    outline-offset: 1px;
}

/* first visit popup */

.calendar-intro {
    position: fixed;
    inset: 0;
    z-index: 1000;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: var(--space-4);
    background: rgba(0, 0, 0, 0.55);
    text-transform: lowercase;
}

.calendar-intro[hidden] {
    display: none;
}

.calendar-intro-panel {
    width: min(380px, 100%);
    padding: var(--space-6);
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: var(--radius-card) !important;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
    text-align: center;
}

.calendar-intro-panel h2 {
    margin: 0 0 var(--space-2);
}

.calendar-intro-panel p {
    margin: 0;
    color: var(--muted);
    line-height: 1.55;
}

.calendar-intro-demo {
    position: relative;
    display: flex;
    justify-content: center;
    margin: var(--space-6) 0;
}

.calendar-intro-pill {
    padding: var(--space-1) var(--space-3);
    border-radius: 6px !important;
    background: #34577c;
    color: #d9eaff;
    font-family: "JetBrains Mono", monospace;
    font-size: var(--font-small);
}

.calendar-intro-cursor {
    position: absolute;
    left: calc(50% + 34px);
    top: 14px;
    width: 14px;
    height: 20px;
    background: var(--heading);
    clip-path: polygon(0 0, 0 80%, 28% 62%, 48% 100%, 62% 94%, 44% 58%, 80% 58%);
    animation: introClick 1.6s ease-in-out infinite;
}

@keyframes introClick {
    0%, 60%, 100% { transform: none; }
    70% { transform: scale(0.85); }
}

@media (prefers-reduced-motion: reduce) {
    .calendar-intro-cursor,
    #calendarContextMenu.open {
        animation: none;
    }
}

.calendar-intro-ok {
    min-width: 120px;
}

/* every completed paper */

.calendar-completed-list {
    max-width: 900px;
    margin: var(--space-8) auto 0;
    text-transform: lowercase;
}

.calendar-completed-list[hidden] {
    display: none;
}

.calendar-completed-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
    margin-bottom: var(--space-3);
}

.calendar-completed-head h2 {
    margin: 0;
}

.calendar-completed-count {
    color: var(--muted);
    font-size: var(--font-small);
}

.calendar-completed-items {
    margin: 0;
    padding: 0;
    list-style: none;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: var(--radius-card) !important;
    overflow: hidden;
}

.calendar-completed-row,
.calendar-completed-empty {
    display: grid;
    grid-template-columns: 120px minmax(0, 1fr) auto auto;
    align-items: center;
    gap: var(--space-4);
    padding: var(--space-3) var(--space-4);
}

.calendar-completed-empty {
    display: block;
    color: var(--muted);
}

.calendar-completed-row + .calendar-completed-row {
    border-top: 1px solid var(--border);
}

.calendar-completed-date {
    color: var(--muted);
    font-size: var(--font-small);
}

.calendar-completed-paper {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.calendar-completed-name {
    color: var(--heading);
}

.calendar-completed-code {
    color: var(--muted);
    font-family: "JetBrains Mono", monospace;
    font-size: var(--font-small);
}

.calendar-completed-score {
    color: var(--text);
    font-size: var(--font-small);
    text-align: right;
}

.calendar-completed-score.none {
    color: var(--muted);
}

.calendar-completed-open {
    height: 36px;
    display: inline-flex;
    align-items: center;
    padding: 0 var(--space-3);
    border: 1px solid var(--border) !important;
    border-radius: var(--radius-control) !important;
    background: var(--surface-raised) !important;
    color: var(--text) !important;
    text-decoration: none;
    white-space: nowrap;
}

.calendar-completed-open:hover {
    border-color: var(--muted) !important;
    color: var(--heading) !important;
}

@media (max-width: 640px) {

    .paper-actions .paper-button,
    .paper-actions .paper-status,
    .paper-actions .attempt-button,
    .paper-actions .attempt-summary {
        height: 44px;
        min-height: 44px;
    }

    .paper-actions .paper-calendar-button {
        width: 44px;
        height: 44px;
        flex-basis: 44px;
    }

    .calendar-completed-row {
        grid-template-columns: minmax(0, 1fr) auto;
        gap: var(--space-1) var(--space-3);
    }

    .calendar-completed-date {
        grid-column: 1 / -1;
    }

    .calendar-completed-score {
        grid-column: 1;
        text-align: left;
    }

    .calendar-completed-open {
        grid-column: 2;
        grid-row: 2 / span 2;
    }
}

/* Calendar tip wording: "right click" on desktop, "press and hold" on touch. */
.calendar-tip-touch {
    display: none;
}

.cp-touch .calendar-tip-mouse {
    display: none;
}

.cp-touch .calendar-tip-touch {
    display: inline;
}

.cp-touch .calendar-intro-cursor {
    display: none;
}

.calendar-grid:not(.is-scheduling) .calendar-cell {
    cursor: default;
}

@media (pointer: coarse) {

    .calendar-tip-mouse {
        display: none;
    }

    .calendar-tip-touch {
        display: inline;
    }

    .calendar-entry-pill {
        -webkit-touch-callout: none;
        -webkit-user-select: none;
        user-select: none;
    }
}


/* ============================================================
   PHONE LAYOUT
   ------------------------------------------------------------
   Everything below applies only to screens 640px wide or
   narrower, so the desktop layout is unaffected.
   ============================================================ */

@media (max-width: 640px) {

    /* ---------- top bar ---------- */

    .nav-inner {
        padding: var(--space-3) var(--space-4);
        column-gap: var(--space-3);
        row-gap: var(--space-3);
    }

    .nav-inner .logo {
        min-height: 40px;
        min-width: 0;
    }

    .nav-inner .logo .brand-logo {
        width: auto;
        height: 30px;
    }

    .nav-inner .nav-actions {
        gap: var(--space-3);
    }

    .nav-text-link {
        min-height: 40px;
        font-size: var(--font-small);
        white-space: nowrap;
    }

    .nav-profile-button {
        width: 40px;
        height: 40px;
        flex-basis: 40px;
    }

    .paper-search input {
        font-size: 16px;
    }

    main {
        padding: var(--space-6) var(--space-4) var(--space-12);
    }

    /* ---------- home page ---------- */

    .home-page {
        min-height: 0;
        overflow: visible;
    }

    .home-page .home-scalable {
        transform: none !important;
    }

    body:has(.home-page) footer {
        position: static;
        height: auto;
    }

    /* ---------- paper cards ---------- */

    .paper-card {
        gap: var(--space-3);
    }

    .paper-actions {
        gap: var(--space-2);
    }

    .paper-progress {
        flex: 1 1 100%;
        order: 0;
    }

    .paper-actions .paper-button {
        order: 2;
        flex: 1 1 35%;
        min-height: 44px;
        display: flex;
        align-items: center;
        justify-content: center;
        text-align: center;
        white-space: nowrap;
    }

    .paper-actions .paper-button.primary {
        order: 1;
    }

    .paper-actions .paper-calendar-button {
        order: 3;
        width: 44px;
        height: 44px;
        flex: 0 0 44px;
    }

    /* ---------- pdf viewer ---------- */

    body:has(.native-pdf-page) main {
        height: auto;
        padding: var(--space-3) var(--space-3) var(--space-6);
        overflow: visible;
    }

    .native-pdf-page {
        min-height: 0;
    }

    .native-pdf-controls,
    .native-pdf-control-actions {
        flex-wrap: wrap !important;
        justify-content: flex-start;
    }

    .native-pdf-window {
        flex: none;
        height: 78dvh;
        margin-bottom: 0;
    }

    /* ---------- mcq marking ---------- */

    .mark-pdf-card {
        height: 78dvh;
        min-height: 0;
    }

    /* ---------- calendar ---------- */

    .calendar-cell {
        min-height: 64px;
    }
}

/* Narrow phones: shrink the top bar so the logo and links share one row. */
@media (max-width: 420px) {

    .nav-inner {
        column-gap: var(--space-2);
    }

    .nav-inner .logo .brand-logo {
        height: 26px;
    }

    .nav-inner .nav-actions {
        gap: 10px;
    }

    .nav-text-link {
        font-size: 13px;
    }
}

@media (max-width: 360px) {

    .nav-inner {
        padding-left: var(--space-3);
        padding-right: var(--space-3);
    }

    .nav-inner .logo .brand-logo {
        height: 22px;
    }

    .nav-inner .nav-actions {
        gap: var(--space-2);
    }

    .nav-profile-button {
        width: 36px;
        height: 36px;
        flex-basis: 36px;
    }

    .paper-actions .paper-button {
        padding-left: var(--space-2);
        padding-right: var(--space-2);
        font-size: 13px;
    }
}

.mark-pdf-card:has(.cashew-pdf-pages) {
    position: relative;
    overflow: hidden;
}
/* ---------------- STUDY PROFILE FIELDS ---------------- */

.cp-exam-fields,
.cp-maths-papers {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    text-transform: lowercase;
}

.cp-field {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
}

.cp-field[hidden] {
    display: none;
}

.cp-field-label {
    display: block;
    margin-bottom: var(--space-2);
    padding: 0;
    color: var(--text);
}

.cp-field-hint,
.cp-field-intro {
    margin: 0 0 var(--space-3);
    color: var(--muted);
    font-size: var(--font-small);
    line-height: 1.5;
}

.cp-choice-row,
.cp-check-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
}

.cp-choice,
.cp-check {
    position: relative;
    display: block;
    cursor: pointer;
}

.cp-choice input,
.cp-check input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
}

.cp-choice-text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-height: 48px;
    justify-content: center;
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--border);
    border-radius: var(--radius-control) !important;
    background: var(--surface-raised);
    transition: border-color 0.15s ease, background-color 0.15s ease;
}

.cp-check .cp-choice-text {
    padding-left: 40px;
}

.cp-check .cp-choice-text::before {
    content: "";
    position: absolute;
    left: var(--space-3);
    top: 50%;
    width: 16px;
    height: 16px;
    margin-top: -8px;
    border: 1px solid var(--subdued);
    border-radius: 4px !important;
    background: var(--card);
}

.cp-check input:checked + .cp-choice-text::before {
    border-color: var(--primary);
    background: var(--primary);
    box-shadow: inset 0 0 0 3px var(--card);
}

.cp-choice-title {
    color: var(--heading);
}

.cp-choice-hint {
    color: var(--muted);
    font-size: 13px;
}

.cp-choice:hover .cp-choice-text,
.cp-check:hover .cp-choice-text {
    border-color: var(--subdued);
}

.cp-choice input:checked + .cp-choice-text,
.cp-check input:checked + .cp-choice-text {
    border-color: var(--primary);
    background: rgba(255, 150, 79, 0.08);
}

.cp-choice input:checked + .cp-choice-text .cp-choice-title {
    color: var(--primary);
}

.cp-choice input:focus-visible + .cp-choice-text,
.cp-check input:focus-visible + .cp-choice-text {
    outline: 2px solid var(--primary);
    outline-offset: 2px;
}

.cp-select {
    width: 100%;
    min-height: 48px;
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--border);
    border-radius: var(--radius-control) !important;
    background: var(--surface-raised);
    color: var(--heading);
    font: inherit;
    text-transform: lowercase;
}

.cp-select:focus {
    outline: 2px solid var(--primary);
    outline-offset: 1px;
}

.cp-signup-exams {
    margin: var(--space-6) 0;
    padding-top: var(--space-4);
    border-top: 1px solid var(--border);
}

/* ---------------- POP-UP ---------------- */

.cp-modal {
    position: fixed;
    inset: 0;
    z-index: 200;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: var(--space-4);
    background: rgba(20, 21, 23, 0.72);
    text-transform: lowercase;
    animation: cpModalFade 0.2s ease;
}

.cp-modal[hidden] {
    display: none;
}

.cp-modal-panel {
    width: min(100%, 520px);
    max-height: calc(100dvh - 32px);
    overflow-y: auto;
    padding: var(--space-8);
    border: 1px solid var(--border);
    border-radius: var(--radius-card) !important;
    background: var(--card);
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
    animation: cpModalRise 0.25s ease;
}

.cp-modal-panel h2 {
    margin: 0 0 var(--space-2);
}

.cp-modal-text {
    margin: 0 0 var(--space-6);
    color: var(--muted);
    line-height: 1.5;
}

.cp-modal-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin-top: var(--space-6);
}

.cp-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 0 var(--space-6);
    border: 1px solid var(--primary);
    border-radius: var(--radius-control) !important;
    background: var(--primary);
    color: var(--button-text);
    font: inherit;
    text-transform: lowercase;
    text-decoration: none;
    cursor: pointer;
}

.cp-button:hover {
    filter: brightness(1.06);
}

.cp-button:disabled {
    opacity: 0.6;
    cursor: default;
}

.cp-button-quiet {
    border-color: var(--border);
    background: transparent;
    color: var(--text);
}

.cp-link-button {
    min-height: 44px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--muted);
    font: inherit;
    font-size: var(--font-small);
    text-transform: lowercase;
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
}

.cp-link-button:hover {
    color: var(--text);
}

.cp-form-status {
    min-height: 1.5em;
    color: var(--muted);
    font-size: var(--font-small);
}

@keyframes cpModalFade {
    from { opacity: 0; }
}

@keyframes cpModalRise {
    from { opacity: 0; transform: translateY(12px); }
}

@media (max-width: 480px) {
    .cp-choice-row,
    .cp-check-grid {
        grid-template-columns: minmax(0, 1fr);
    }

    .cp-modal-panel {
        padding: var(--space-6);
    }
}

@media (prefers-reduced-motion: reduce) {
    .cp-modal,
    .cp-modal-panel {
        animation: none;
    }
}

.maths-filter-note {
    margin: 0 0 var(--space-4);
    color: var(--muted);
    font-size: var(--font-small);
    text-transform: lowercase;
}

.maths-filter-note a {
    color: var(--primary);
}

/* ---------------- PROFILE PAGE ---------------- */

.cp-profile {
    width: min(760px, 100%);
    margin: 0 auto;
    padding: var(--space-6) var(--space-4) var(--space-8);
    text-transform: lowercase;
}

.cp-profile.is-loading .cp-profile-section,
.cp-profile.is-loading .cp-profile-save {
    opacity: 0.45;
    pointer-events: none;
}

.cp-profile-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-4);
    margin-bottom: var(--space-6);
}

.cp-profile-head h1 {
    margin: 0;
}

.cp-profile-email {
    margin: var(--space-1) 0 0;
    color: var(--muted);
    overflow-wrap: anywhere;
}

.cp-profile-section {
    margin-bottom: var(--space-4);
    padding: var(--space-6);
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: var(--radius-card) !important;
    scroll-margin-top: 96px;
}

.cp-profile-section h2 {
    margin: 0 0 var(--space-2);
}

.cp-profile-email {
    font-size: var(--font-small);
}

.cp-subject-picks {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: var(--space-2);
}

.cp-subject-pick {
    position: relative;
    display: block;
    cursor: pointer;
}

.cp-subject-pick input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
}

.cp-subject-pick-box {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 60px;
    padding: var(--space-2) var(--space-3);
    background: var(--surface-raised);
    border: 2px solid var(--border);
    border-radius: var(--radius-control) !important;
    transition: border-color 0.15s ease, background 0.15s ease;
}

.cp-subject-pick-box .card-icon {
    flex: 0 0 auto;
    width: 32px;
    height: 32px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 22px;
}

.cp-subject-pick-box .card-icon-image {
    width: 32px;
    height: 32px;
}

.cp-subject-pick-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.cp-subject-pick-name {
    color: var(--heading);
}

.cp-subject-pick-code {
    color: var(--muted);
    font-size: var(--font-small);
}

.cp-subject-pick:hover .cp-subject-pick-box {
    border-color: var(--subdued);
}

.cp-subject-pick input:checked + .cp-subject-pick-box {
    border-color: var(--primary);
    background: color-mix(in srgb, var(--primary) 10%, var(--surface-raised));
}

.cp-subject-pick input:focus-visible + .cp-subject-pick-box {
    outline: 2px solid var(--primary);
    outline-offset: 2px;
}

.cp-profile-maths {
    margin-top: var(--space-4);
    padding: var(--space-4);
    border: 2px solid var(--primary);
    border-radius: var(--radius-control) !important;
}

.cp-profile-maths[hidden] {
    display: none;
}

.cp-retake-list {
    margin: 0 0 var(--space-4);
    padding: 0;
    list-style: none;
}

.cp-retake,
.cp-retake-empty {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: var(--space-3) 0;
    border-bottom: 1px solid var(--border);
}

.cp-retake-empty {
    color: var(--muted);
}

.cp-retake-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.cp-retake-title {
    color: var(--heading);
}

.cp-retake-detail {
    color: var(--muted);
    font-size: var(--font-small);
}

.cp-retake-form {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-4);
}

.cp-retake-form > .cp-field {
    width: 100%;
}

.cp-retake-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-3);
    width: 100%;
}

.cp-profile-save {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    padding: var(--space-2) 0;
}

.cp-profile-save .cp-form-status {
    margin: 0;
}

@media (max-width: 600px) {

    .cp-profile {
        padding-top: var(--space-4);
    }

    .cp-profile-section {
        padding: var(--space-4);
    }

    .cp-subject-picks,
    .cp-retake-row {
        grid-template-columns: 1fr;
    }
}

/* ---------------- HOME ---------------- */

.cp-home {
    width: min(100%, 1180px);
    margin: 0 auto;
    padding-bottom: var(--space-12);
    text-transform: lowercase;
}

/* The home page has its own, bigger search. */
body:has(.cp-home) .nav-inner .paper-search {
    display: none;
}

.cp-hero {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: var(--space-8) 0 var(--space-8);
}

.cp-hero-logo {
    position: relative;
    width: 132px;
    height: 132px;
    margin-bottom: var(--space-6);
}

.cp-hero-logo img {
    position: relative;
    width: 100%;
    height: 100%;
    animation: cpLogoFloat 6s ease-in-out infinite;
}

.cp-hero-glow {
    position: absolute;
    inset: -34px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(255, 150, 79, 0.42), rgba(255, 150, 79, 0) 65%);
    animation: cpLogoGlow 6s ease-in-out infinite;
}

@keyframes cpLogoFloat {
    0%, 100% { transform: translateY(0) rotate(-4deg); }
    50% { transform: translateY(-12px) rotate(3deg); }
}

@keyframes cpLogoGlow {
    0%, 100% { opacity: 0.4; transform: scale(0.92); }
    50% { opacity: 0.75; transform: scale(1.06); }
}

.cp-hero-eyebrow {
    margin: 0 0 var(--space-3) !important;
    font-size: 14px !important;
    font-weight: 400;
    letter-spacing: 0.06em;
    line-height: 1.4;
    color: var(--primary) !important;
}

.cp-hero-typing {
    color: var(--heading);
    text-transform: lowercase;
    font-size: clamp(34px, 3.4vw, 54px) !important;
    font-weight: 400;
    letter-spacing: -1px;
    line-height: 1.12;
    min-height: 1.12em;
    margin: 0;
}

.cp-hero .typing-cursor {
    color: var(--primary);
    display: inline-block;
    margin-left: var(--space-1);
    animation: typingCursor 0.8s steps(1, end) infinite;
}

.cp-hero-sub {
    max-width: 700px;
    margin-top: var(--space-4);
    color: var(--muted);
    font-size: 18px;
    line-height: 1.5;
}

/* ---- search ---- */

.cp-search {
    position: relative;
    width: min(100%, 700px);
    margin-top: var(--space-8);
    display: flex;
    align-items: center;
    gap: var(--space-3);
    height: 62px;
    padding: 0 var(--space-3) 0 var(--space-6);
    border: 1px solid var(--border);
    border-radius: 18px;
    background: var(--card);
    transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.cp-search:focus-within {
    border-color: var(--primary);
    box-shadow: 0 0 0 4px rgba(255, 150, 79, 0.16);
}

.cp-search-icon {
    color: var(--primary);
    flex-shrink: 0;
}

.cp-search input {
    flex: 1;
    min-width: 0;
    height: 100%;
    border: 0;
    outline: 0;
    background: transparent;
    color: var(--heading);
    font-family: "JetBrains Mono", monospace;
    font-size: 17px;
    text-transform: lowercase;
}

.cp-search input::placeholder {
    color: var(--muted);
}

.cp-search-key {
    flex-shrink: 0;
    min-width: 30px;
    padding: 4px 9px;
    border: 1px solid var(--border);
    border-radius: 8px;
    color: var(--muted);
    font-family: "JetBrains Mono", monospace;
    font-size: 13px;
    text-align: center;
}

.cp-search.has-text .cp-search-key {
    visibility: hidden;
}

.cp-search-list {
    position: absolute;
    z-index: 30;
    top: calc(100% + 8px);
    left: 0;
    right: 0;
    max-height: min(420px, 60vh);
    overflow-y: auto;
    margin: 0;
    padding: var(--space-2);
    list-style: none;
    text-align: left;
    border: 1px solid var(--border);
    border-radius: 16px;
    background: var(--surface-raised);
    box-shadow: 0 18px 40px rgba(0, 0, 0, 0.35);
}

.cp-search-option {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 10px var(--space-3);
    border-radius: 10px;
    cursor: pointer;
}

.cp-search-option.is-active {
    background: var(--card);
    box-shadow: inset 3px 0 0 var(--primary);
}

.cp-search-label {
    color: var(--heading);
    font-size: var(--font-body);
}

.cp-search-option.is-active .cp-search-label {
    color: var(--primary);
}

.cp-search-detail {
    color: var(--muted);
    font-family: "JetBrains Mono", monospace;
    font-size: 13px;
}

.cp-search-empty {
    padding: var(--space-3);
    color: var(--muted);
    font-size: var(--font-small);
    line-height: 1.5;
}

.cp-search-hint {
    max-width: 700px;
    margin-top: var(--space-3);
    color: var(--muted);
    font-size: var(--font-small);
    line-height: 1.5;
}

/* ---- dashboard (signed in) ---- */

.cp-dashboard {
    display: grid;
    grid-template-columns: 1.15fr 1fr 1fr;
    gap: var(--space-4);
    margin-bottom: var(--space-4);
}

.cp-dashboard[hidden],
.cp-resume[hidden] {
    display: none;
}

.cp-panel {
    min-width: 0;
    padding: var(--space-6);
    border: 1px solid var(--border);
    border-radius: 20px;
    background: var(--card);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
}

.cp-panel-label {
    color: var(--muted);
    font-size: var(--font-small);
    margin-bottom: var(--space-1);
}

.cp-panel-text {
    color: var(--text);
    line-height: 1.5;
}

.cp-panel-note {
    color: var(--muted);
    font-size: var(--font-small);
    line-height: 1.5;
}

.cp-panel-note a,
.cp-panel-link,
.cp-subjects-head a {
    color: var(--primary);
}

.cp-panel-link {
    margin-top: auto;
    padding-top: var(--space-2);
    font-size: var(--font-small);
}

.cp-panel-button {
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    margin-top: var(--space-2);
    padding: 0 var(--space-4);
    border-radius: 12px;
    background: var(--primary);
    color: var(--button-text);
    text-decoration: none;
}

.cp-exam-count {
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
}

.cp-exam-days {
    color: var(--primary);
    font-family: "JetBrains Mono", monospace;
    font-size: 44px;
    font-weight: 600;
    line-height: 1;
}

.cp-exam-unit {
    color: var(--muted);
}

.cp-exam-name {
    color: var(--heading);
    font-size: 20px;
}

.cp-exam-later,
.cp-week-list {
    list-style: none;
    margin: var(--space-2) 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
}

.cp-exam-later li,
.cp-week-list li {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
    padding-top: var(--space-2);
    border-top: 1px solid var(--border);
    font-size: var(--font-small);
}

.cp-exam-later-date,
.cp-week-day {
    color: var(--muted);
    flex-shrink: 0;
}

.cp-week-list li {
    justify-content: flex-start;
}

.cp-week-day {
    width: 72px;
}

.cp-week-paper {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--heading);
    font-family: "JetBrains Mono", monospace;
}

a.cp-week-paper:hover {
    color: var(--primary);
}

.cp-numbers {
    display: grid;
    grid-template-columns: 1fr;
    gap: var(--space-3);
}

.cp-number {
    display: flex;
    align-items: baseline;
    gap: var(--space-3);
}

.cp-number-value {
    min-width: 2.2ch;
    color: var(--primary);
    font-family: "JetBrains Mono", monospace;
    font-size: 30px;
    font-weight: 600;
    line-height: 1.1;
}

.cp-number-label {
    color: var(--muted);
}

/* ---- your numbers: link to the completed papers list ---- */

.cp-number {
    display: grid;
    grid-template-columns: minmax(2.2ch, auto) 1fr;
    align-items: baseline;
    column-gap: var(--space-3);
}

.cp-number .cp-number-value {
    min-width: 0;
}

.cp-number-link {
    grid-column: 2;
    color: var(--primary);
    font-size: var(--font-small);
    text-decoration: none;
}

.cp-number-link:hover {
    text-decoration: underline;
}

/* ---- next exam card ---- */

.cp-exam-pick,
.cp-exam-all {
    align-self: flex-start;
    padding: 0;
    border: 0;
    background: none;
    color: var(--primary);
    font: inherit;
    font-size: var(--font-small);
    text-align: left;
    cursor: pointer;
}

.cp-exam-pick {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 36px;
    margin-top: var(--space-1);
    padding: 0 var(--space-3) !important;
    border: 1px solid rgba(255, 150, 79, 0.5) !important;
    border-radius: 999px !important;
    background: rgba(255, 150, 79, 0.1) !important;
    color: var(--primary);
}

.cp-exam-pick::before {
    content: "";
    width: 8px;
    height: 8px;
    border-radius: 50% !important;
    background: var(--primary);
}

.cp-exam-topick {
    margin: 0 0 var(--space-4);
    padding: var(--space-3) var(--space-4);
    border: 1px solid rgba(255, 150, 79, 0.45);
    border-radius: var(--radius-control) !important;
    background: rgba(255, 150, 79, 0.08);
    color: var(--text);
    font-size: var(--font-small);
    line-height: 1.5;
}

.cp-exam-row.is-undecided .cp-exam-row-day {
    color: var(--muted);
}

.cp-exam-slot-unsure span {
    color: var(--muted);
}

.cp-exam-pick:hover,
.cp-exam-all:hover {
    text-decoration: underline;
    color: var(--primary);
}

/* ---- all upcoming exams ---- */

.cp-exam-modal {
    width: min(100%, 600px);
}

.cp-exam-modal-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-3);
}

.cp-exam-modal-head h2:focus {
    outline: none;
}

.cp-modal-close {
    width: 36px;
    height: 36px;
    flex: 0 0 36px;
    border: 1px solid var(--border);
    border-radius: var(--radius-control) !important;
    background: var(--surface-raised);
    color: var(--muted);
    font-size: 20px;
    line-height: 1;
    cursor: pointer;
}

.cp-modal-close:hover {
    color: var(--heading);
    border-color: var(--muted);
}

.cp-exam-source {
    margin: var(--space-2) 0 var(--space-4);
    padding: var(--space-3) var(--space-4);
    border-left: 2px solid var(--primary);
    background: var(--surface-raised);
    color: var(--text);
    font-size: var(--font-small);
    line-height: 1.5;
}

.cp-exam-list {
    margin: 0;
    padding: 0;
    list-style: none;
}

.cp-exam-row {
    display: grid;
    grid-template-columns: 48px minmax(0, 1fr);
    gap: var(--space-4);
    padding: var(--space-3) 0;
    border-top: 1px solid var(--border);
}

.cp-exam-row:first-child {
    border-top: 0;
}

.cp-exam-row-date {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding-top: 2px;
}

.cp-exam-row-day {
    color: var(--primary);
    font-family: "JetBrains Mono", monospace;
    font-size: 22px;
    line-height: 1;
}

.cp-exam-row-month {
    color: var(--muted);
    font-size: var(--font-small);
}

.cp-exam-row-main {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
}

.cp-exam-row-name {
    color: var(--heading);
}

.cp-exam-row-meta {
    color: var(--muted);
    font-size: var(--font-small);
}

.cp-exam-slots {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin: var(--space-2) 0 0;
    padding: 0;
    border: 0;
}

.cp-exam-slots legend {
    width: 100%;
    margin-bottom: var(--space-2);
    padding: 0;
    color: var(--muted);
    font-size: var(--font-small);
}

.cp-exam-slot {
    position: relative;
    cursor: pointer;
}

.cp-exam-slot input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
}

.cp-exam-slot span {
    display: inline-flex;
    align-items: center;
    min-height: 34px;
    padding: 0 var(--space-3);
    border: 1px solid var(--border);
    border-radius: var(--radius-control) !important;
    background: var(--surface-raised);
    color: var(--text);
    font-size: var(--font-small);
}

.cp-exam-slot:hover span {
    border-color: var(--muted);
}

.cp-exam-slot input:checked + span {
    border-color: var(--primary);
    color: var(--primary);
    background: color-mix(in srgb, var(--primary) 10%, var(--surface-raised));
}

.cp-exam-slot input:focus-visible + span {
    outline: 2px solid var(--primary);
    outline-offset: 2px;
}

.cp-exam-slot input:disabled + span {
    opacity: 0.4;
    cursor: default;
}

/* ---- maths papers: always included ---- */

.cp-maths-always {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    margin-bottom: var(--space-3);
}

.cp-maths-always-label {
    width: 100%;
    color: var(--muted);
    font-size: var(--font-small);
}

.cp-maths-locked {
    display: inline-flex;
    align-items: baseline;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    border: 1px dashed var(--subdued);
    border-radius: var(--radius-control) !important;
    color: var(--text);
}

.cp-maths-locked-tick {
    color: var(--primary);
}

.cp-maths-locked .cp-choice-hint {
    color: var(--muted);
    font-size: var(--font-small);
}

.cp-check[hidden] {
    display: none !important;
}

/* ---- profile: retakes ---- */

.cp-retake-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
}

.cp-retake-actions .cp-button {
    margin-top: 0;
}

.cp-retake-actions .cp-form-status {
    margin: 0;
}

/* ============================================================
   PDF VIEWER: the paper fills the screen under one slim toolbar
   ============================================================ */

body:has(.pdf-v2) {
    height: 100dvh;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
}

body:has(.pdf-v2) > nav {
    flex: none;
}

body:has(.pdf-v2) main {
    flex: 1 1 auto;
    width: 100%;
    max-width: none !important;
    height: auto !important;
    min-height: 0 !important;
    display: flex !important;
    flex-direction: row !important;
    justify-content: center;
    align-items: stretch !important;
    margin: 0 !important;
    padding: var(--space-3) var(--space-4) var(--space-4) !important;
    overflow: hidden !important;
}

.native-pdf-page.pdf-v2 {
    width: min(1180px, 100%) !important;
    height: 100%;
    min-height: 0 !important;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border: 1px solid var(--border);
    border-radius: var(--radius-card) !important;
    background: var(--card);
    box-shadow: 0 18px 48px rgba(0, 0, 0, 0.28);
}

.pdf-v2 .native-pdf-window {
    flex: 1 1 auto !important;
    height: auto !important;
    min-height: 0 !important;
    margin: 0 !important;
    border: 0 !important;
    border-top: 1px solid var(--border) !important;
    border-radius: 0 !important;
    box-shadow: none !important;
}

/* ---- footer links ---- */

footer .footer-links {
    display: block;
    margin-top: var(--space-2);
    font-size: 14px;
}

footer .footer-links a {
    color: var(--muted);
    text-decoration: none;
}

footer .footer-links a:hover {
    color: var(--heading);
}

/* ---- links under a subject heading ---- */

.subject-quick-links {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 16px;
    margin: var(--space-8) 0 0;
    font-size: 13px !important;
    color: var(--muted);
}

.subject-quick-links a {
    color: var(--muted);
    text-decoration: none;
}

.subject-quick-links a:hover {
    color: var(--heading);
}

/* ---- grade threshold pages ---- */

.gt-years {
    display: grid;
    gap: var(--space-3);
    width: min(100%, 760px);
}

.gt-year {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    padding: 14px 18px;
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    background: var(--card);
}

.gt-year h2 {
    margin: 0;
    min-width: 56px;
    font-size: 20px !important;
}

.gt-series-links {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
}

.gt-series-links a,
.gt-pager a {
    padding: 6px 12px;
    border: 1px solid var(--border);
    border-radius: 999px;
    color: var(--text);
    text-decoration: none;
    font-size: 14px;
}

.gt-series-links a:hover,
.gt-pager a:hover {
    border-color: var(--primary);
    color: var(--heading);
}

.gt-card {
    width: min(100%, 760px);
    padding: 6px 0 0;
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    background: var(--card);
    overflow: hidden;
}

.gt-table-wrap,
.tt-table-wrap {
    overflow-x: auto;
}

.gt-table,
.tt-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 15px;
}

.gt-table th,
.gt-table td,
.tt-table th,
.tt-table td {
    padding: 10px 14px;
    text-align: left;
    border-bottom: 1px solid var(--border);
    white-space: nowrap;
}

.gt-table thead th,
.tt-table thead th {
    color: var(--muted);
    font-weight: 400;
    font-size: 13px;
}

.gt-table tbody th {
    color: var(--heading);
    font-weight: 600;
}

.gt-table td {
    font-variant-numeric: tabular-nums;
    color: var(--text);
}

.gt-table td.gt-max {
    color: var(--muted);
}

.gt-table tbody th a.gt-paper {
    color: inherit;
    text-decoration: none;
}

.gt-table a,
.tt-table a,
.gt-source a,
.tt-sources a,
.guide-faq-item a {
    color: var(--primary);
    text-decoration: none;
}

.gt-table a:hover,
.tt-table a:hover,
.gt-source a:hover,
.tt-sources a:hover,
.guide-faq-item a:hover {
    text-decoration: underline;
}

.gt-source,
.gt-note,
.tt-sources {
    margin: 0;
    padding: 12px 14px;
    color: var(--muted);
    font-size: 13px;
}

.gt-note {
    padding: var(--space-4) 0 0;
}

.gt-pager {
    display: flex;
    justify-content: space-between;
    width: min(100%, 760px);
    margin-top: var(--space-4);
}

.gt-cta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
    width: min(100%, 760px);
    margin-top: var(--space-6);
    padding: 16px 18px;
    border: 1px solid rgba(255, 150, 79, 0.45);
    border-radius: var(--radius-card);
    background: rgba(255, 150, 79, 0.08);
    color: var(--text);
    text-decoration: none;
}

.gt-cta strong {
    color: var(--primary);
    font-weight: 600;
}

.gt-cta:hover {
    background: rgba(255, 150, 79, 0.14);
}

/* ---- exam timetable page ---- */

.tt-controls {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
    width: min(100%, 760px);
}

.tt-controls label {
    display: grid;
    gap: 4px;
    flex: 1 1 220px;
    color: var(--muted);
    font-size: 13px;
}

.tt-controls label,
.tt-controls select {
    min-width: 0;
}

.tt-controls select {
    width: 100%;
    padding: 10px 12px;
    border: 1px solid var(--border);
    border-radius: 10px;
    background: var(--card);
    color: var(--heading);
    font: inherit;
    font-size: 15px;
}

.tt-zone-note {
    width: min(100%, 760px);
    margin: var(--space-2) 0 0;
    color: var(--muted);
    font-size: 13px;
}

.tt-series {
    width: min(100%, 760px);
    margin-top: var(--space-6);
}

.tt-series > h2 {
    display: flex;
    align-items: baseline;
    gap: 12px;
    margin-bottom: var(--space-3);
}

.tt-only {
    color: var(--muted);
    font-size: 14px;
    font-weight: 400;
}

.tt-subject {
    margin-bottom: var(--space-4);
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    background: var(--card);
    overflow: hidden;
}

.tt-subject h3 {
    margin: 0;
    padding: 12px 14px 6px;
    font-size: 17px !important;
}

.tt-subject h3 a {
    color: inherit;
    text-decoration: none;
}

.tt-table td:first-child {
    color: var(--heading);
}

.tt-level {
    margin-left: 6px;
    color: var(--muted);
    font-size: 12px;
}

.tt-name {
    display: block;
    color: var(--muted);
    font-size: 12.5px;
}

.tt-table tbody tr:last-child td,
.gt-table tbody tr:last-child th,
.gt-table tbody tr:last-child td {
    border-bottom: 0;
}

/* ---- guide: questions students ask ---- */

.guide-faq-list {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-4);
    margin-top: var(--space-4);
}

.guide-faq-item {
    padding: 16px 18px;
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    background: var(--card);
}

.guide-faq-item h3 {
    margin: 0 0 6px;
    font-size: 17px !important;
}

.guide-faq-item p {
    margin: 0;
    color: var(--muted);
    line-height: 1.55;
}

@media (max-width: 700px) {
    .guide-faq-list {
        grid-template-columns: 1fr;
    }

    .gt-year {
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
    }

    .gt-table th,
    .gt-table td,
    .tt-table th,
    .tt-table td {
        padding: 9px 8px;
    }

    .gt-table .gt-open {
        display: none;
    }

    .gt-table tbody th a.gt-paper {
        color: var(--primary);
    }
}

/* ---- about this paper: one slim strip under the paper ---- */

.paper-facts {
    flex: none;
    display: flex;
    align-items: center;
    gap: 6px 22px;
    padding: 7px 14px;
    border-top: 1px solid var(--border);
    overflow-x: auto;
    white-space: nowrap;
    scrollbar-width: none;
    font-size: 12.5px;
    color: var(--muted);
    text-transform: lowercase;
}

.paper-facts::-webkit-scrollbar {
    display: none;
}

.paper-facts .pf-group {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin: 0;
}

.paper-facts .pf-label {
    color: var(--text);
    font-weight: 600;
}

.paper-facts .pf-muted {
    opacity: 0.7;
}

.paper-facts a,
.paper-facts .pf-current {
    color: inherit;
    text-decoration: none;
    padding: 1px 6px;
    border-radius: 6px;
}

.paper-facts a:hover {
    color: var(--text);
    background: rgba(255, 255, 255, 0.06);
}

.paper-facts .pf-current {
    color: var(--text);
    background: rgba(255, 255, 255, 0.08);
}

/* ---- toolbar ---- */

.pdf-bar {
    flex: none;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    align-items: center;
    gap: var(--space-3);
    padding: 8px 10px;
    text-transform: lowercase;
}

.pdf-bar-start,
.pdf-bar-end {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
}

.pdf-bar-end {
    justify-content: flex-end;
}

.pdf-v2 .pdf-back,
.pdf-v2 .pdf-back.native-pdf-return-ready {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex: none;
    height: 36px;
    padding: 0 12px 0 8px;
    border: 1px solid var(--border) !important;
    border-radius: var(--radius-control) !important;
    background: var(--surface-raised) !important;
    color: var(--text) !important;
    font-size: var(--font-small);
    text-decoration: none;
    white-space: nowrap;
}

.pdf-v2 .pdf-back:hover {
    border-color: var(--muted) !important;
    color: var(--heading) !important;
}

.pdf-code {
    min-width: 0;
    overflow: hidden;
    padding-left: 6px;
    color: var(--muted);
    font-family: "JetBrains Mono", monospace;
    font-size: 13px;
    text-overflow: ellipsis;
    white-space: nowrap;
}

/* Read by screen readers and search engines, not shown. */
.sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
}

.pdf-switch {
    display: inline-flex;
    align-items: center;
    padding: 3px;
    border: 1px solid var(--border);
    border-radius: 999px !important;
    background: #26272a;
}

.pdf-switch-option {
    display: inline-flex;
    align-items: center;
    height: 30px;
    padding: 0 14px;
    border-radius: 999px !important;
    color: var(--muted);
    font-size: var(--font-small);
    text-decoration: none;
    white-space: nowrap;
}

#nativePdfQuestionPaperItem { order: 0; }
#nativePdfMarkSchemeItem { order: 3; }

/* A switch option plus its small "open in a new tab" arrow. */
.pdf-switch-item {
    display: inline-flex;
    align-items: center;
    border-radius: 999px !important;
}

.pdf-switch-item[hidden] {
    display: none !important;
}

.pdf-switch-item:hover {
    background: rgba(255, 255, 255, 0.05);
}

.pdf-switch-item:hover .pdf-switch-option {
    color: var(--heading);
}

.pdf-newtab {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: 24px;
    height: 24px;
    margin: 0 4px 0 -10px;
    border-radius: 999px !important;
    color: var(--muted);
    opacity: 0;
    transition: opacity 0.15s ease;
}

.pdf-switch:hover .pdf-newtab,
.pdf-newtab:focus-visible {
    opacity: 1;
}

.pdf-newtab:hover {
    background: rgba(255, 150, 79, 0.16);
    color: var(--primary);
}

/* Phones can't hover, so the arrow is always there. */
@media (hover: none) {
    .pdf-newtab {
        opacity: 1;
    }
}

.pdf-switch-option.is-current {
    background: var(--primary);
    color: var(--button-text);
}

.pdf-tool {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex: none;
    height: 36px;
    padding: 0 12px;
    border: 1px solid transparent;
    border-radius: var(--radius-control) !important;
    background: transparent;
    color: var(--text);
    font: inherit;
    font-size: var(--font-small);
    text-decoration: none;
    text-transform: lowercase;
    white-space: nowrap;
    cursor: pointer;
}

.pdf-tool svg {
    color: var(--primary);
    flex: none;
}

.pdf-tool:hover,
.pdf-tool[aria-expanded="true"] {
    border-color: var(--border);
    background: var(--surface-raised);
    color: var(--heading);
}

.pdf-tool-icon {
    width: 36px;
    padding: 0;
    justify-content: center;
    border-color: var(--border);
}

/* ---- grade boundaries, inside the card ---- */

.pdf-v2 .native-pdf-grade-boundaries-panel {
    flex: none;
    margin: 0 10px 10px !important;
}

@media (max-width: 1000px) {
    .pdf-code {
        display: none;
    }
}

@media (max-width: 820px) {
    body:has(.pdf-v2) main {
        padding: var(--space-2) !important;
    }

    .pdf-bar {
        grid-template-columns: minmax(0, 1fr) auto;
        row-gap: 6px;
    }

    .pdf-bar-end {
        grid-column: 1 / -1;
        justify-content: flex-start;
        overflow-x: auto;
        scrollbar-width: none;
    }

    .pdf-bar-end::-webkit-scrollbar {
        display: none;
    }

    .pdf-bar-end .pdf-tool-icon {
        margin-left: auto;
    }
}

@media (max-width: 420px) {
    .pdf-bar {
        column-gap: 6px;
        padding: 6px;
    }

    .pdf-switch-option {
        height: 28px;
        padding: 0 9px;
        font-size: 13px;
    }

    .pdf-newtab {
        width: 22px;
        height: 22px;
        margin: 0 3px 0 -6px;
    }

    .pdf-v2 .pdf-back,
    .pdf-v2 .pdf-back.native-pdf-return-ready {
        min-width: 0;
        flex: 0 1 auto;
        padding: 0 8px 0 4px;
        font-size: 13px;
    }

    .pdf-back-text {
        overflow: hidden;
        text-overflow: ellipsis;
    }
}

/* ---- search bar at the top of every page ---- */

.nav-search .nav-search-icon {
    position: absolute;
    top: 50%;
    left: 14px;
    transform: translateY(-50%);
    color: var(--muted);
    pointer-events: none;
}

.nav-search input {
    padding-left: 38px !important;
    padding-right: var(--space-3) !important;
}

.nav-search input:focus + .cp-search-list,
.nav-search .cp-search-list {
    z-index: 120;
}

.nav-search .cp-search-label {
    font-size: var(--font-small);
}

.nav-search .cp-search-detail {
    font-size: 12px;
}

/* ---- sign up prompts for visitors ---- */

.cp-teaser {
    position: relative;
    border-color: rgba(255, 150, 79, 0.35);
    background:
        linear-gradient(165deg, rgba(255, 150, 79, 0.09), rgba(255, 150, 79, 0) 55%),
        var(--card);
}

.cp-teaser-preview {
    margin: 0 0 var(--space-2);
    padding: 0;
    list-style: none;
    filter: blur(3px);
    opacity: 0.5;
    user-select: none;
    pointer-events: none;
}

.cp-teaser-week li {
    display: flex;
    gap: var(--space-3);
    padding: var(--space-1) 0;
    color: var(--text);
}

.cp-teaser-week li span {
    width: 34px;
    color: var(--muted);
}

.cp-teaser-title {
    color: var(--heading);
    font-size: 18px;
    line-height: 1.35;
}

.cp-teaser .cp-panel-button {
    margin-top: auto;
}

.cp-teaser .cp-panel-note + .cp-panel-button {
    margin-top: var(--space-2);
}

#homeSubjectsTeaser {
    font-size: var(--font-small);
}

.cp-signup-banner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    margin: 0 0 var(--space-6);
    padding: var(--space-4) var(--space-6);
    border: 1px solid rgba(255, 150, 79, 0.45);
    border-radius: var(--radius-card) !important;
    background:
        linear-gradient(120deg, rgba(255, 150, 79, 0.12), rgba(255, 150, 79, 0.02) 70%),
        var(--card);
    text-transform: lowercase;
}

.cp-signup-banner[hidden] {
    display: none;
}

.cp-signup-banner-text {
    flex: 1 1 320px;
    min-width: 0;
}

.cp-signup-banner-text p {
    margin: 0;
    color: var(--muted);
    font-size: var(--font-small);
    line-height: 1.5;
}

.cp-signup-banner-text .cp-signup-banner-title {
    margin-bottom: var(--space-1);
    color: var(--heading);
    font-size: 18px;
}

.cp-signup-banner-actions {
    display: flex;
    align-items: center;
    gap: var(--space-4);
}

.cp-signup-banner-button {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 0 var(--space-6);
    border-radius: var(--radius-control) !important;
    background: var(--primary);
    color: var(--button-text) !important;
    text-decoration: none;
    white-space: nowrap;
}

.cp-signup-banner-button:hover {
    filter: brightness(1.06);
}

.cp-signup-banner-login {
    color: var(--text);
    font-size: var(--font-small);
}

.nav-signup-button {
    display: inline-flex;
    align-items: center;
    min-height: 40px;
    padding: 0 var(--space-4);
    border-radius: var(--radius-control) !important;
    background: var(--primary);
    color: var(--button-text) !important;
    font-size: var(--font-body);
    text-decoration: none;
    white-space: nowrap;
}

.nav-signup-button[hidden] {
    display: none;
}

.nav-signup-button:hover {
    filter: brightness(1.06);
}

.paper-progress:has(.paper-login-notice) {
    flex-wrap: wrap;
}

.paper-login-notice {
    flex-basis: 100%;
    width: 100%;
    max-width: 420px;
    line-height: 1.5;
}

.paper-login-notice a {
    color: var(--primary) !important;
}

@media (max-width: 700px) {
    .cp-signup-banner {
        padding: var(--space-4);
    }

    /* Short on phones, so the subjects stay close to the top. */
    .cp-teaser .cp-teaser-preview,
    .cp-teaser .cp-panel-note {
        display: none;
    }

    .cp-teaser {
        padding: var(--space-4) var(--space-6);
    }

    .cp-teaser .cp-panel-button {
        margin-top: var(--space-1);
    }

    .nav-signup-button {
        min-height: 36px;
        padding: 0 var(--space-3);
        font-size: 13px;
    }
}

@media (max-width: 480px) {
    /* Room for the sign up button on phones. */
    .nav-actions.has-signup .nav-guide-link {
        display: none;
    }

    .cp-signup-banner-actions {
        width: 100%;
    }

    .cp-signup-banner-button {
        flex: 1;
        justify-content: center;
    }
}

/* ---- pick up where you left off ---- */

.cp-resume {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-4) var(--space-6);
    margin-bottom: var(--space-8);
    padding: var(--space-4) var(--space-6);
    border: 1px solid var(--border);
    border-radius: 20px;
    background: var(--surface-raised);
}

.cp-resume-icon {
    width: 50px;
    height: 50px;
    border-radius: 14px;
    background: var(--card);
    color: var(--primary);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.cp-resume-text {
    flex: 1 1 280px;
    min-width: 0;
}

.cp-resume-label,
.cp-resume-meta {
    color: var(--muted);
    font-size: var(--font-small);
}

.cp-resume-title {
    margin: 2px 0;
    color: var(--heading);
    font-size: 19px;
    overflow-wrap: anywhere;
}

.cp-resume-button {
    display: inline-flex;
    align-items: center;
    min-height: 48px;
    padding: 0 var(--space-6);
    border-radius: 14px;
    background: var(--primary);
    color: var(--button-text);
    text-decoration: none;
}

.cp-resume-button:hover {
    filter: brightness(1.06);
}

/* ---- subjects ---- */

.cp-dashboard:not([hidden]) ~ .cp-resume[hidden] + .cp-subjects {
    margin-top: var(--space-8);
}

.cp-subjects-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
    margin-bottom: var(--space-4);
}

.cp-subjects-head h2 {
    margin: 0;
    letter-spacing: 0.3px;
}

.cp-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-4);
    position: relative;
}

.cp-grid.cp-loading .cp-card {
    visibility: hidden;
}

.cp-grid.cp-loading::before {
    content: "loading subjects...";
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--muted);
}

.cp-card {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
    padding: var(--space-6);
    border: 1px solid var(--border);
    border-radius: 20px;
    background: var(--card);
    color: var(--text);
    text-decoration: none;
    transition: transform 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease;
}

.cp-card[hidden] {
    display: none;
}

.cp-card:hover,
.cp-card:focus-visible {
    transform: translateY(-6px);
    border-color: var(--primary);
    box-shadow: 0 14px 40px rgba(255, 150, 79, 0.16);
}

.cp-card-top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: var(--space-2);
    margin-bottom: var(--space-3);
}

.cp-card .card-icon {
    width: 56px;
    height: 56px;
    flex-shrink: 0;
}

.cp-card .card-icon-image {
    width: 40px;
    height: 40px;
}

.cp-card-count {
    color: var(--muted);
    font-family: "JetBrains Mono", monospace;
    font-size: 13px;
    white-space: nowrap;
}

.cp-card-name {
    color: var(--heading);
    font-size: 21px;
    line-height: 1.25;
}

.cp-card-code {
    color: var(--muted);
    font-size: var(--font-small);
}

.cp-card-progress {
    margin-top: var(--space-4);
}

.cp-card-progress[hidden] {
    display: none;
}

.cp-card-progress-row {
    display: flex;
    justify-content: space-between;
    margin-bottom: 6px;
    color: var(--muted);
    font-size: 13px;
}

.cp-card-bar {
    height: 6px;
    border-radius: 3px;
    background: var(--surface-raised);
    overflow: hidden;
}

.cp-card-bar span {
    display: block;
    width: 0;
    height: 100%;
    border-radius: 3px;
    background: var(--primary);
    transition: width 0.8s ease;
}

/* The site squares every corner except cards, panels and controls. */
.cp-search,
.cp-search-list,
.cp-resume,
.cp-resume-icon {
    border-radius: var(--radius-card) !important;
}

.cp-search-option,
.cp-search-key,
.cp-panel-button,
.cp-resume-button {
    border-radius: var(--radius-control) !important;
}

.cp-card-bar,
.cp-card-bar span {
    border-radius: 3px !important;
}

@media (max-width: 1024px) {
    .cp-dashboard {
        grid-template-columns: 1fr 1fr;
    }

    .cp-panel-exam {
        grid-column: 1 / -1;
    }

    .cp-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

@media (max-width: 640px) {
    .cp-hero {
        padding-top: var(--space-4);
    }

    .cp-hero-logo {
        width: 88px;
        height: 88px;
        margin-bottom: var(--space-4);
    }

    .cp-hero-sub {
        font-size: var(--font-body);
    }

    .cp-search {
        height: 56px;
        padding-left: var(--space-4);
    }

    .cp-search input {
        font-size: 16px;
    }

    .cp-search-key {
        display: none;
    }

    .cp-dashboard,
    .cp-grid {
        grid-template-columns: minmax(0, 1fr);
    }

    .cp-panel,
    .cp-card {
        padding: var(--space-4);
    }

    .cp-resume {
        padding: var(--space-4);
    }

    .cp-resume-button {
        width: 100%;
        justify-content: center;
    }

    .cp-card:hover,
    .cp-card:focus-visible {
        transform: none;
    }
}

@media (prefers-reduced-motion: reduce) {
    .cp-hero-logo img,
    .cp-hero-glow,
    .cp-hero .typing-cursor {
        animation: none;
    }

    .cp-card,
    .cp-card-bar span {
        transition: none;
    }

    .cp-card:hover,
    .cp-card:focus-visible {
        transform: none;
    }
}

`;


/* ============================================================
   HTML HELPERS
   ============================================================ */

/*
    The navigation/account script at the end of every page is identical
    everywhere, so it is written once to site.js (cached by the browser)
    instead of being repeated inside each of the ~3,500 pages.
*/
let siteScript = null;
let siteScriptVersion = "";

function externalSiteScript(html, prefix) {

    const pattern = /<script>\s*\/\* The site root, relative to this page \(set on <body> by documentHTML\)\. \*\/[\s\S]*?<\/script>/;
    const match = html.match(pattern);

    if (!match) {
        throw new Error("site script not found");
    }

    const code = match[0].replace(/^<script>/, "").replace(/<\/script>$/, "");

    if (siteScript === null) {
        siteScript = code;
        siteScriptVersion = crypto.createHash("sha1").update(code).digest("hex").slice(0, 10);
        writeFile(path.join(DIST_DIR, "site.js"), code);
    } else if (code !== siteScript) {
        throw new Error("site script differs between pages");
    }

    return html.replace(
        match[0],
        () => `<script src="${prefix}site.js?v=${siteScriptVersion}"></script>`
    );
}

function documentHTML(title, body, depth = 0) {

    const prefix = "../".repeat(depth);

    return externalSiteScript(documentPageHTML(title, body, prefix, depth), prefix);
}

function documentPageHTML(title, body, prefix, depth) {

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
        ${String(title).toLowerCase()} · cashew papers
    </title>

    <link rel="stylesheet" href="${prefix}style.css?v=0.1.97">

    <link rel="preconnect" href="https://fonts.googleapis.com">

    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>

    <link
        href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Questrial&display=swap"
        rel="stylesheet"
    >

    <link rel="icon" type="image/svg+xml" href="${prefix}assets/favicon.svg">

    <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1"></script>

    <script src="${prefix}auth.js?v=0.1.90"></script>

    <script src="${prefix}user-data.js?v=0.1.90"></script>

    <script src="${prefix}profile.js?v=0.1.90"></script>

    <script src="${prefix}search.js?v=0.1.91"></script>

    <script src="${prefix}smart-search.js?v=0.1.97"></script>

    ${cashewPdfClientScript()}



</head>

<body data-search-prefix="${prefix}">


<nav>

    <div class="nav-inner">

        <a class="logo" href="${prefix || "./"}" aria-label="cashewpapers">
            <img
                class="brand-logo"
                src="${assetPath("cashewpapers.svg", depth)}"
                alt="cashewpapers"
            >
        </a>

        <div class="paper-search nav-search" id="navSearch" role="search">

            <div class="paper-search-field">

                <label class="search-visually-hidden" for="navSearchInput">search papers</label>

                <svg class="nav-search-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false">
                    <circle cx="11" cy="11" r="7"></circle>
                    <path d="M20 20l-4-4"></path>
                </svg>

                <input
                    id="navSearchInput"
                    type="text"
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded="false"
                    aria-controls="navSearchList"
                    autocomplete="off"
                    spellcheck="false"
                    placeholder="search papers, like physics june 2024"
                >

                <ul class="cp-search-list" id="navSearchList" role="listbox" aria-label="suggestions" hidden></ul>

                <span class="search-visually-hidden" id="navSearchStatus" role="status" aria-live="polite"></span>

            </div>

        </div>

        <div class="nav-actions">

            <a
                href="${prefix}scheduler/"
                class="nav-text-link nav-calendar-link"
            >
                My calendar
            </a>

            <a
                href="${prefix}guide/"
                class="nav-text-link nav-guide-link"
            >
                Why us?
            </a>

            <a
                id="navSignup"
                href="${prefix}signup/"
                class="nav-signup-button"
                hidden
            >
                sign up
            </a>

            <a
                id="authNav"
                href="${prefix}login/"
                class="nav-profile-button"
                aria-label="log in or sign up"
                title="log in or sign up"
            >
                <svg
                    viewBox="0 0 24 24"
                    width="20"
                    height="20"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                    focusable="false"
                >
                    <circle cx="12" cy="8" r="4"></circle>
                    <path d="M4 21a8 8 0 0 1 16 0"></path>
                </svg>
            </a>

        </div>

    </div>

</nav>

<main>

${body}

</main>

<footer>

    <span>cashew papers · <span data-current-year>${new Date().getFullYear()}</span> · version beta 0.1.2</span>

    <span class="footer-links"><a href="${prefix}timetable/">exam timetable</a> · <a href="${INSTAGRAM_URL}" target="_blank" rel="noopener">instagram</a></span>

</footer>

<script>document.querySelectorAll("[data-current-year]").forEach(function (node) { node.textContent = new Date().getFullYear(); });</script>

<script>

/* The site root, relative to this page (set on <body> by documentHTML). */
var SITE_PREFIX = document.body.dataset.searchPrefix || "";

async function updateAuthNavigation() {

    const authNav = document.getElementById("authNav");

    if (!authNav || typeof getCurrentUser !== "function") {
        return;
    }

    const user = await getCurrentUser();

    /* Sign up prompts only make sense to students without an account. */
    const navSignup = document.getElementById("navSignup");

    if (navSignup) {
        navSignup.hidden = !!user;
        const actions = navSignup.closest(".nav-actions");
        if (actions) actions.classList.toggle("has-signup", !user);
    }

    document.querySelectorAll("[data-signup-teaser]").forEach(node => {
        node.hidden = !!user;
    });

    document.querySelectorAll("[data-auth-link]").forEach(link => {
        link.href = SITE_PREFIX + link.dataset.authLink + "/";
    });

    if (user) {

        authNav.href = SITE_PREFIX + "account/";
        authNav.setAttribute("aria-label", "profile");
        authNav.title = "profile";

    } else {

        authNav.href = SITE_PREFIX + "login/";
        authNav.setAttribute("aria-label", "log in or sign up");
        authNav.title = "log in or sign up";

    }

}

let renderedAccountUserId =
    null;

document.addEventListener(
    "DOMContentLoaded",
    async () => {

        const user =
            await getCurrentUser();

        renderedAccountUserId =
            user
                ? String(user.id)
                : null;

        updateAuthNavigation();

        applyMathsPaperFilter(user);

        await Promise.all([
            initializePaperProgress(),
            initializeOverviewProgress()
        ]);

    }
);

/*
    Students who picked their maths papers in their profile only
    see those papers (pure 1 and pure 3 are always shown).
*/
function applyMathsPaperFilter(user) {

    const cards =
        document.querySelectorAll('.paper-card[data-paper-code^="9709_"]');

    if (!cards.length) {
        return;
    }

    const profile =
        user && window.CashewUserData && CashewUserData.getExamProfile
            ? CashewUserData.getExamProfile(user)
            : null;

    const allowed =
        profile && profile.mathsPapers && window.CashewProfile
            ? CashewProfile.mathsComponents(profile)
            : null;

    let hidden = 0;

    cards.forEach(card => {
        const component =
            String(card.dataset.paperCode || "").split("_").pop().charAt(0);
        const hide =
            !!allowed && allowed.indexOf(component) === -1;
        card.style.display = hide ? "none" : "";
        if (hide) hidden += 1;
    });

    let note =
        document.getElementById("mathsFilterNote");

    if (!hidden) {
        if (note) note.remove();
        return;
    }

    if (!note) {
        note = document.createElement("p");
        note.id = "mathsFilterNote";
        note.className = "maths-filter-note";
        note.innerHTML =
            'showing only the maths papers you take. <a href="' + SITE_PREFIX + 'account/#subjects">change your papers</a>';
        cards[0].parentNode.insertBefore(note, cards[0]);
    }
}

window.addEventListener(
    "cashew-auth-change",
    async () => {

        const user =
            await getCurrentUser();

        const nextUserId =
            user
                ? String(user.id)
                : null;

        updateAuthNavigation();

        if (
            nextUserId ===
            renderedAccountUserId
        ) {
            return;
        }

        renderedAccountUserId =
            nextUserId;

        await Promise.all([
            initializePaperProgress(),
            initializeOverviewProgress()
        ]);

    }
);


async function getPaperStatus(key) {
    const user = await getCurrentUser();

    return user
        ? await CashewUserData.getPaperStatus(key)
        : "incomplete";
}

async function setPaperStatus(key, status) {
    return await CashewUserData.setPaperStatus(
        key,
        status
    );
}

async function getPaperAttempts(key) {
    const user = await getCurrentUser();

    return user
        ? await CashewUserData.getPaperAttempts(key)
        : [];
}


/* ============================================================
   COMPLETED PAPER LOCAL STORAGE
   ============================================================ */

const COMPLETED_PAPERS_STORAGE_PREFIX =
    "cashewpapers:completed-papers:";

function completedPapersStorageKey(userId) {
    return (
        COMPLETED_PAPERS_STORAGE_PREFIX +
        String(userId || "")
    );
}

function readCompletedPapers(userId) {

    if (!userId) {
        return {};
    }

    try {

        const raw =
            window.localStorage.getItem(
                completedPapersStorageKey(userId)
            );

        if (!raw) {
            return {};
        }

        const parsed =
            JSON.parse(raw);

        return (
            parsed &&
            typeof parsed === "object"
                ? parsed
                : {}
        );

    } catch (error) {

        console.warn(
            "cashewpapers: unable to read completed papers",
            error
        );

        return {};
    }
}

function writeCompletedPapers(
    userId,
    papers
) {

    if (!userId) {
        return;
    }

    try {

        window.localStorage.setItem(
            completedPapersStorageKey(userId),
            JSON.stringify(papers || {})
        );

    } catch (error) {

        console.warn(
            "cashewpapers: unable to save completed paper date",
            error
        );

    }
}

function rememberCompletedPaper(
    userId,
    entry
) {

    const papers =
        readCompletedPapers(userId);

    papers[entry.key] = entry;

    writeCompletedPapers(
        userId,
        papers
    );
}

function forgetCompletedPaper(
    userId,
    key
) {

    const papers =
        readCompletedPapers(userId);

    delete papers[key];

    writeCompletedPapers(
        userId,
        papers
    );
}

function getPaperCompletionReference(
    button,
    key
) {

    const card =
        button.closest(".paper-card");

    const codeElement =
        card
            ? card.querySelector(".paper-code")
            : null;

    const cardCode =
        card
            ? String(
                card.dataset.paperCode || ""
            ).trim()
            : "";

    const displayCode =
        codeElement
            ? String(
                codeElement.textContent || ""
            ).trim()
            : "";

    const code =
        displayCode ||
        cardCode ||
        key;

    const hrefUrl =
        new URL(
            window.location.href
        );

    hrefUrl.hash =
        "paper-" +
        encodeURIComponent(
            cardCode || displayCode || key
        );

    return {
        key,
        code,
        href: hrefUrl.toString(),
        completedAt:
            new Date().toISOString()
    };
}


/* ============================================================
   COMPLETION FEEDBACK
   ============================================================ */

function launchCompletionConfetti() {

    const container =
        document.createElement(
            "div"
        );

    container.className =
        "completion-confetti";

    container.setAttribute("aria-hidden", "true");

    const colours = [
        "var(--primary)",
        "#ffca8a",
        "#9d7a53",
        "#d6c2a8",
        "#7f6a55"
    ];

    for (
        let i = 0;
        i < 72;
        i++
    ) {

        const piece =
            document.createElement(
                "span"
            );

        piece.className =
            "completion-confetti-piece";

        const x =
            (
                Math.random() * 160 -
                80
            ) + "vw";

        const rotation =
            (
                Math.random() * 1800 -
                900
            ) + "deg";

        const left =
            Math.random() * 100;

        const delay =
            Math.random() * 0.9;

        const duration =
            2.7 +
            Math.random() * 1.4;

        piece.style.left =
            left + "%";

        piece.style.width =
            (7 + Math.random() * 5) + "px";

        piece.style.height =
            (10 + Math.random() * 10) + "px";

        if (i % 5 === 0) {
            piece.classList.add("is-dot");
        }

        piece.style.background =
            colours[
                Math.floor(
                    Math.random() *
                    colours.length
                )
            ];

        piece.style.setProperty(
            "--confetti-x",
            x
        );

        piece.style.setProperty(
            "--confetti-rotation",
            rotation
        );

        piece.style.animationDelay =
            delay + "s";

        piece.style.animationDuration =
            duration + "s";

        container.appendChild(
            piece
        );
    }

    document.body.appendChild(
        container
    );

    window.setTimeout(
        () => {
            container.remove();
        },
        5400
    );
}

function showCompletionToast() {

    const existing =
        document.querySelector(
            ".completion-toast"
        );

    if (existing) {
        existing.remove();
    }

    const toast = document.createElement("section");
    toast.className = "completion-toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    toast.setAttribute("aria-atomic", "true");

    const content = document.createElement("div");
    content.className = "completion-toast-content";

    const heading = document.createElement("h2");
    heading.className = "completion-toast-heading";
    heading.textContent = "paper completed!";

    const message = document.createElement("p");
    message.className = "completion-toast-message";
    message.textContent =
        "Your paper is marked complete. Add your score to keep track of your marks over time - it’s optional, and you can do it now or later.";

    const nextStep = document.createElement("div");
    nextStep.className = "completion-toast-next-step";

    const nextStepLabel = document.createElement("span");
    nextStepLabel.textContent = "next step";

    const scorePill = document.createElement("span");
    scorePill.className = "completion-toast-score-pill";
    scorePill.textContent = "+ add score";

    const nextStepText = document.createElement("span");
    nextStepText.textContent =
        "beside the completed status on this paper.";

    nextStep.appendChild(nextStepLabel);
    nextStep.appendChild(scorePill);
    nextStep.appendChild(nextStepText);

    content.appendChild(heading);
    content.appendChild(message);
    content.appendChild(nextStep);

    const actions = document.createElement("div");
    actions.className = "completion-toast-actions";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "completion-toast-button";
    button.textContent = "view completed papers →";
    button.addEventListener("click", () => {
        const prefix =
            document.body.dataset.searchPrefix || "";
        window.location.href =
            prefix + "scheduler/?tab=completed";
    });

    const dismissButton = document.createElement("button");
    dismissButton.type = "button";
    dismissButton.className = "completion-toast-dismiss";
    dismissButton.textContent = "×";
    dismissButton.setAttribute("aria-label", "dismiss completion message");
    dismissButton.addEventListener("click", () => toast.remove());

    actions.appendChild(button);

    toast.appendChild(content);
    toast.appendChild(dismissButton);
    toast.appendChild(actions);
    document.body.appendChild(toast);

    window.setTimeout(() => {
        if (toast.isConnected) {
            toast.remove();
        }
    }, 10000);
}

function showCompletionFeedback() {

    launchCompletionConfetti();

    showCompletionToast();

}

function formatAttemptDate(isoDate) {
    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) {
        return isoDate || "Unknown date";
    }
    return date.toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric"
    });
}

function clearLoginNotice(progress) {
    const existing = progress.querySelector(".paper-login-notice");
    if (existing) {
        existing.remove();
    }
}

function showLoginRequired(anchor) {

    const progress =
        anchor && anchor.closest
            ? anchor.closest(".paper-progress")
            : null;

    if (!progress) {
        window.location.href = SITE_PREFIX + "signup/";
        return;
    }

    clearLoginNotice(progress);

    const notice = document.createElement("p");
    notice.className = "paper-login-notice";
    notice.setAttribute("role", "status");

    const signup = document.createElement("a");
    signup.href = SITE_PREFIX + "signup/";
    signup.textContent = "sign up free";

    const login = document.createElement("a");
    login.href = SITE_PREFIX + "login/";
    login.textContent = "log in";

    notice.append("sign up to tick off papers and log your scores. ", signup, " or ", login, ".");

    progress.appendChild(notice);
}

function renderPaperStatus(
    button,
    status,
    keepHidden = false
) {

    if (!keepHidden) {
        button.classList.remove(
            "account-data-pending"
        );
    }

    button.classList.toggle(
        "completed",
        status === "completed"
    );

    if (status === "completed") {

        button.textContent =
            "✓ completed";

        button.title =
            "Click to mark as incomplete";

        button.setAttribute(
            "aria-label",
            "Mark paper as incomplete"
        );

    } else {

        button.textContent =
            "☐ Mark as completed";

        button.title =
            "Click to mark as completed";

        button.setAttribute(
            "aria-label",
            "Mark paper as completed"
        );

    }

}

async function renderPaperAttempts(
    progress,
    key,
    completed,
    user
) {

    const attemptsContainer =
        progress.querySelector(
            "[data-paper-attempts]"
        );

    if (!attemptsContainer) {
        return;
    }

    attemptsContainer.classList.add(
        "account-data-pending"
    );

    attemptsContainer.innerHTML = "";

    const loader =
        progress.querySelector(
            ".paper-progress-loading"
        );

    if (loader) {
        loader.classList.remove(
            "ready"
        );
    }

    clearLoginNotice(progress);

    if (
        !completed ||
        !user
    ) {

        attemptsContainer.classList.remove(
            "account-data-pending"
        );

        return;
    }

    const attempts =
        await getPaperAttempts(key);

    const addButton =
        document.createElement(
            "button"
        );

    addButton.type =
        "button";

    addButton.className =
        "attempt-button";

    addButton.textContent =
        "+ add score";

    addButton.setAttribute(
        "aria-label",
        "add a score for this completed paper"
    );

    addButton.title =
        "record the marks you earned on this paper";

    addButton.addEventListener(
        "click",
        event => {

            event.preventDefault();
            event.stopPropagation();

            addButton.classList.remove("attempt-button-guided");

            openAttemptForm(
                progress,
                key
            );

        }
    );

    attemptsContainer.appendChild(
        addButton
    );

    if (attempts.length) {

        const previewAttempts =
            attempts.slice(
                0,
                Math.min(
                    6,
                    attempts.length
                )
            );

        const previewScores =
            previewAttempts
                .map(
                    attempt =>
                        String(
                            attempt.score
                        )
                )
                .join(" · ");

        const summaryButton =
            document.createElement(
                "button"
            );

        summaryButton.type =
            "button";

        summaryButton.className =
            "attempt-summary";

        summaryButton.textContent =
            String(
                attempts.length
            ) +
            " " +
            (
                attempts.length === 1
                    ? "attempt"
                    : "attempts"
            ) +
            (
                previewScores
                    ? " · " +
                      previewScores
                    : ""
            ) +
            (
                attempts.length > 6
                    ? " · see more"
                    : ""
            );

        const history =
            document.createElement(
                "div"
            );

        history.className =
            "attempt-history";

        attempts.forEach(
            (
                attempt,
                index
            ) => {

                history.appendChild(
                    createAttemptHistoryRow(
                        progress,
                        key,
                        attempt,
                        index
                    )
                );

            }
        );

        summaryButton.addEventListener(
            "click",
            event => {

                event.preventDefault();
                event.stopPropagation();

                const isOpen =
                    history.classList.toggle(
                        "open"
                    );

                summaryButton.setAttribute(
                    "aria-expanded",
                    isOpen
                        ? "true"
                        : "false"
                );

            }
        );

        attemptsContainer.appendChild(
            summaryButton
        );

        attemptsContainer.appendChild(
            history
        );

    }

    /*
       Reveal the complete attempts UI in one operation after both the
       Supabase/cache read and DOM construction have finished.
    */
    attemptsContainer.classList.remove(
        "account-data-pending"
    );

    if (loader) {
        loader.classList.add(
            "ready"
        );
    }

    if (arguments.length >= 0) {
        const statusButton =
            progress.querySelector(
                ".paper-status"
            );

        if (statusButton) {
            statusButton.classList.remove(
                "account-data-pending"
            );
        }
    }

}
function createAttemptHistoryRow(progress, key, attempt, index) {
    const row = document.createElement("div");
    row.className = "attempt-row";

    const rowText = document.createElement("div");
    rowText.className = "attempt-row-text";
    rowText.textContent =
        "Attempt " +
        String(index + 1) +
        " / " +
        String(attempt.score) +
        " marks / " +
        formatAttemptDate(attempt.date);

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "attempt-remove";
    removeButton.textContent = "×";
    removeButton.setAttribute(
        "aria-label",
        "Remove attempt " + String(index + 1)
    );

    removeButton.addEventListener("click", async event => {
        event.preventDefault();
        event.stopPropagation();

        const currentUser = await getCurrentUser();
        if (!currentUser) {
            showLoginRequired(removeButton);
            return;
        }

        try {
            await CashewUserData.deletePaperAttempt(
                key,
                attempt.id
            );

            await renderPaperAttempts(
                progress,
                key,
                (await getPaperStatus(key)) === "completed",
                currentUser
            );

            const newHistory =
                progress.querySelector(".attempt-history");
            if (newHistory) {
                newHistory.classList.add("open");
            }
        } catch (error) {
            console.error(
                "cashewpapers: unable to delete attempt",
                error
            );
        }
    });

    row.appendChild(rowText);
    row.appendChild(removeButton);
    return row;
}

function openAttemptForm(progress, key) {
    const attemptsContainer =
        progress.querySelector("[data-paper-attempts]");

    if (!attemptsContainer) {
        return;
    }

    const existingForm =
        attemptsContainer.querySelector(".attempt-form");

    if (existingForm) {
        return;
    }

    const form = document.createElement("form");
    form.className = "attempt-form";

    const title = document.createElement("div");
    title.className = "attempt-form-title";

    const titleText = document.createElement("span");
    titleText.textContent = "add score";

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.className = "attempt-form-close";
    closeButton.textContent = "×";
    closeButton.setAttribute("aria-label", "close add score");

    closeButton.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        form.remove();
    });

    title.appendChild(titleText);
    title.appendChild(closeButton);

    const formHint = document.createElement("p");
    formHint.className = "attempt-form-hint";
    formHint.textContent =
        "Record the marks you earned. You can add another score after a future attempt.";

    const inputLabel = document.createElement("label");
    inputLabel.className = "attempt-input-label";
    inputLabel.htmlFor = "attemptScoreInput";
    inputLabel.textContent = "your score (marks)";

    const input = document.createElement("input");
    input.id = "attemptScoreInput";
    input.className = "attempt-input";
    input.type = "number";
    input.step = "1";
    input.min = "0";
    input.max = "100";
    input.inputMode = "numeric";
    input.placeholder = "e.g. 58";
    input.setAttribute("aria-label", "your score in marks");
    input.required = true;

    const saveButton = document.createElement("button");
    saveButton.type = "submit";
    saveButton.className = "attempt-save";
    saveButton.textContent = "save";

    const cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.className = "attempt-cancel";
    cancelButton.textContent = "cancel";
    cancelButton.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        form.remove();
    });

    const actions = document.createElement("div");
    actions.className = "attempt-form-actions";
    actions.appendChild(saveButton);
    actions.appendChild(cancelButton);

    form.appendChild(title);
    form.appendChild(formHint);
    form.appendChild(inputLabel);
    form.appendChild(input);
    form.appendChild(actions);

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const user = await getCurrentUser();
        if (!user) {
            showLoginRequired(form);
            return;
        }

        const numericScore = Number(input.value.trim());
        if (
            !Number.isFinite(numericScore) ||
            numericScore < 0 ||
            numericScore > 100
        ) {
            input.setCustomValidity(
                "Score must be between 0 and 100."
            );
            input.reportValidity();
            input.focus();
            return;
        }

        input.setCustomValidity("");

        try {
            await CashewUserData.addPaperAttempt(
                key,
                numericScore
            );

            form.remove();
            await renderPaperAttempts(
                progress,
                key,
                true,
                user
            );
        } catch (error) {
            console.error(
                "cashewpapers: unable to save attempt",
                error
            );
            input.setCustomValidity(
                error && error.message
                    ? error.message
                    : "Unable to save attempt."
            );
            input.reportValidity();
        }
    });

    attemptsContainer.appendChild(form);
    input.focus();
}

async function refreshPaperProgress(progress) {
    const button = progress.querySelector(".paper-status");
    const key = button.dataset.paperKey;
    const user = await getCurrentUser();
    const status = user
        ? await getPaperStatus(key)
        : "incomplete";

    renderPaperStatus(button, status);
    await renderPaperAttempts(
        progress,
        key,
        status === "completed",
        user
    );
}

async function getOverviewCompletedCount(keys) {
    const user = await getCurrentUser();
    if (!user) {
        return 0;
    }
    return await CashewUserData.getCompletedPaperCount(keys);
}

async function updateOverviewProgressCard(card, user) {
    const rawKeys = card.dataset.progressKeys || "";
    const keys = rawKeys
        ? rawKeys.split("|").filter(Boolean)
        : [];

    const total = Number(
        card.dataset.progressTotal || keys.length
    );

    const fill = card.querySelector(
        "[data-overview-progress-fill]"
    );

    const label = card.querySelector(
        "[data-overview-progress-label]"
    );

    if (!user) {
        if (fill) {
            fill.style.width = "0%";
        }
        if (label) {
            label.textContent =
                "sign up to track your progress";
        }
        return;
    }

    const completed =
        await CashewUserData.getCompletedPaperCount(keys);

    const value = total > 0
        ? Math.round((completed / total) * 100)
        : 0;

    if (fill) {
        fill.style.width = value + "%";
    }

    if (label) {
        label.textContent =
            String(completed) +
            "/" +
            String(total) +
            " papers completed";
    }
}

async function initializeOverviewProgress() {

    const cards =
        Array.from(
            document.querySelectorAll(
                "[data-progress-keys]"
            )
        );

    if (!cards.length) {
        return;
    }

    const user =
        await getCurrentUser();

    if (!user) {

        cards.forEach(card => {

            const fill =
                card.querySelector(
                    "[data-overview-progress-fill]"
                );

            const label =
                card.querySelector(
                    "[data-overview-progress-label]"
                );

            if (fill) {
                fill.style.width =
                    "0%";
                fill.classList.remove(
                    "account-progress-pending"
                );
            }

            if (label) {
                label.textContent =
                    "sign up to track your progress";
                label.classList.remove(
                    "account-progress-pending"
                );
            }

        });

        return;
    }

    const allKeys =
        Array.from(
            new Set(
                cards.flatMap(
                    card =>
                        String(
                            card.dataset
                                .progressKeys ||
                            ""
                        )
                            .split("|")
                            .filter(Boolean)
                )
            )
        );

    const statuses =
        await CashewUserData
            .getPaperStatuses(
                allKeys
            );

    cards.forEach(card => {

        const keys =
            String(
                card.dataset
                    .progressKeys ||
                ""
            )
                .split("|")
                .filter(Boolean);

        const total =
            Number(
                card.dataset
                    .progressTotal ||
                keys.length
            );

        const completed =
            keys.filter(
                key =>
                    statuses[key] ===
                    "completed"
            ).length;

        const value =
            total > 0
                ? Math.round(
                    (
                        completed /
                        total
                    ) * 100
                )
                : 0;

        const fill =
            card.querySelector(
                "[data-overview-progress-fill]"
            );

        const label =
            card.querySelector(
                "[data-overview-progress-label]"
            );

        if (fill) {
            fill.style.width =
                value + "%";
            fill.classList.remove(
                "account-progress-pending"
            );
        }

        if (label) {
            label.textContent =
                String(completed) +
                "/" +
                String(total) +
                " papers completed";
            label.classList.remove(
                "account-progress-pending"
            );
        }

    });

}

let paperProgressInitializationPromise = null;

async function initializePaperProgress() {

    if (paperProgressInitializationPromise) {
        return paperProgressInitializationPromise;
    }

    paperProgressInitializationPromise =
        (async () => {

            const progressElements =
                Array.from(
                    document.querySelectorAll(
                        ".paper-progress"
                    )
                );

            if (!progressElements.length) {
                return;
            }

            const user =
                await getCurrentUser();

            const keys =
                progressElements
                    .map(progress => {

                        const button =
                            progress.querySelector(
                                ".paper-status"
                            );

                        return button
                            ? button.dataset
                                .paperKey
                            : "";

                    })
                    .filter(Boolean);

            const statuses =
                user
                    ? await CashewUserData
                        .getPaperStatuses(
                            keys
                        )
                    : {};

            await Promise.all(
                progressElements.map(
                    async progress => {

                        const button =
                            progress.querySelector(
                                ".paper-status"
                            );

                        const loader =
                            progress.querySelector(
                                ".paper-progress-loading"
                            );

                        if (!button) {
                            return;
                        }

                        const key =
                            button.dataset
                                .paperKey;

                        const status =
                            user
                                ? (
                                    statuses[key] ||
                                    "incomplete"
                                )
                                : "incomplete";

                        /*
                           Do not expose any account state yet.
                           The loader remains visible while the attempt
                           data is fetched and rendered.
                        */
                        renderPaperStatus(
                            button,
                            status,
                            true
                        );

                        await renderPaperAttempts(
                            progress,
                            key,
                            status ===
                                "completed",
                            user
                        );

                        if (loader) {
                            loader.classList.add(
                                "ready"
                            );
                        }

                        button.classList.remove(
                            "account-data-pending"
                        );

                    }
                )
            );

        })();

    try {

        return await
            paperProgressInitializationPromise;

    } finally {

        paperProgressInitializationPromise =
            null;

    }

}

async function togglePaperStatus(button) {

    const key =
        button.dataset.paperKey;

    const progress =
        button.closest(
            ".paper-progress"
        );

    const user =
        await getCurrentUser();

    if (!user) {
        showLoginRequired(button);
        return;
    }

    clearLoginNotice(
        progress
    );

    button.classList.remove(
        "status-pop"
    );

    void button.offsetWidth;

    button.classList.add(
        "status-pop"
    );

    window.setTimeout(
        () => {
            button.classList.remove(
                "status-pop"
            );
        },
        260
    );

    button.disabled = true;

    try {

        const current =
            button.classList.contains(
                "completed"
            )
                ? "completed"
                : (
                    await getPaperStatus(
                        key
                    )
                );

        const next =
            current === "completed"
                ? "incomplete"
                : "completed";

        await setPaperStatus(
            key,
            next
        );

        renderPaperStatus(
            button,
            next
        );

        await renderPaperAttempts(
            progress,
            key,
            next === "completed",
            user
        );

        const loader =
            progress.querySelector(
                ".paper-progress-loading"
            );

        if (loader) {
            loader.classList.add(
                "ready"
            );
        }

        if (
            next ===
            "completed"
        ) {
            const addScoreButton =
                progress.querySelector(".attempt-button");

            if (addScoreButton) {
                addScoreButton.classList.add("attempt-button-guided");
                addScoreButton.title =
                    "next step (optional): add your score in marks";
                addScoreButton.setAttribute(
                    "aria-label",
                    "next step: add your score in marks"
                );
            }

            const completionEntry =
                getPaperCompletionReference(
                    button,
                    key
                );

            rememberCompletedPaper(
                user.id,
                completionEntry
            );

            showCompletionFeedback();

        } else {

            forgetCompletedPaper(
                user.id,
                key
            );

        }

        await initializeOverviewProgress();

    } catch (error) {

        console.error(
            "cashewpapers: unable to update paper progress",
            error
        );

    } finally {

        button.disabled = false;

    }

}

</script>

<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "8b6d9e3617b64ad1885ff1b1ed07da3d"}'></script><!-- End Cloudflare Web Analytics -->
</body>

</html>

    `;
}


/* ============================================================
   PAGE GENERATORS
   ============================================================ */

function generateHome(subjects, searchCatalog) {

    /* Question papers per subject, for the cards and progress bars. */
    const paperTotals = {};
    const componentTotals = {};

    for (const session of searchCatalog.sessions) {
        paperTotals[session.s] = (paperTotals[session.s] || 0) + session.papers.length;
        for (const paper of session.papers) {
            const component = String(paper.n).charAt(0);
            componentTotals[session.s] = componentTotals[session.s] || {};
            componentTotals[session.s][component] = (componentTotals[session.s][component] || 0) + 1;
        }
    }

    const cards = Object.entries(subjects)
        .map(([key, subject]) => {

            const total = paperTotals[key] || 0;
            const name = String(subject.name).toLowerCase();

            return `

            <a
                class="cp-card"
                data-subject="${key}"
                data-code="${subject.code}"
                data-name="${name}"
                data-total="${total}"
                data-components='${JSON.stringify(componentTotals[key] || {})}'
                href="${key}/"
            >

                <div class="cp-card-top">

                    <div class="card-icon">
                        ${
                            getSubjectIconFile(key)
                                ? `<img class="card-icon-image" src="${assetPath(getSubjectIconFile(key), 0)}" alt="">`
                                : subject.icon
                        }
                    </div>

                    <span class="cp-card-count">${total} papers</span>

                </div>

                <span class="cp-card-name">${name}</span>

                <span class="cp-card-code">cambridge ${subject.code}</span>

                <div class="cp-card-progress" hidden>
                    <div class="cp-card-progress-row">
                        <span>completed</span>
                        <span class="cp-card-progress-count"></span>
                    </div>
                    <div class="cp-card-bar"><span></span></div>
                </div>

            </a>

        `;
        })
        .join("");

    return documentHTML(
        "Home",

        `

            <div class="cp-home">

                <section class="cp-hero">

                    <div class="cp-hero-logo" aria-hidden="true">
                        <div class="cp-hero-glow"></div>
                        <img src="${assetPath("favicon.svg", 0)}" alt="">
                    </div>

                    <h1 class="cp-hero-eyebrow">cambridge as &amp; a level past papers</h1>

                    <p class="cp-hero-typing" aria-label="your study prompt for today.">
                        <span id="heroTyping"></span><span class="typing-cursor" aria-hidden="true">|</span>
                    </p>

                    <p class="cp-hero-sub">organized like a study tool, not a filing cabinet. all the papers, with none of the mess.</p>

                    <div class="cp-search" id="homeSearch" role="search">

                        <label class="search-visually-hidden" for="homeSearchInput">search papers</label>

                        <svg class="cp-search-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false">
                            <circle cx="11" cy="11" r="7"></circle>
                            <path d="M20 20l-4-4"></path>
                        </svg>

                        <input
                            id="homeSearchInput"
                            type="text"
                            role="combobox"
                            aria-autocomplete="list"
                            aria-expanded="false"
                            aria-controls="homeSearchList"
                            aria-describedby="homeSearchHint"
                            autocomplete="off"
                            spellcheck="false"
                            placeholder="try physics june 2024"
                        >

                        <kbd class="cp-search-key" aria-hidden="true">/</kbd>

                        <ul class="cp-search-list" id="homeSearchList" role="listbox" aria-label="suggestions" hidden></ul>

                        <span class="search-visually-hidden" id="homeSearchStatus" role="status" aria-live="polite"></span>

                    </div>

                    <p class="cp-search-hint" id="homeSearchHint">search by subject, series, year, paper type or code, like economics may june 2024 mcq or 9709_s23_qp_12</p>

                </section>

                <section class="cp-dashboard" id="homeDashboard" aria-label="your dashboard" hidden>

                    <article class="cp-panel cp-panel-exam" id="homeExam"></article>

                    <article class="cp-panel" id="homeWeek"></article>

                    <article class="cp-panel" id="homeNumbers"></article>

                </section>

                <section class="cp-dashboard cp-teasers" id="homeTeasers" aria-label="what you get with a free account" hidden>

                    <article class="cp-panel cp-teaser cp-panel-exam">
                        <p class="cp-panel-label">next exam</p>
                        <div class="cp-teaser-preview" aria-hidden="true">
                            <div class="cp-exam-count"><span class="cp-exam-days">38</span><span class="cp-exam-unit">days</span></div>
                            <p class="cp-exam-name">physics · paper 4</p>
                        </div>
                        <p class="cp-teaser-title">sign up to count down to your next exam</p>
                        <p class="cp-panel-note">tell us where you sit your exams and we'll find the dates for you.</p>
                        <a class="cp-panel-button" href="signup/">sign up free</a>
                    </article>

                    <article class="cp-panel cp-teaser">
                        <p class="cp-panel-label">your week</p>
                        <ul class="cp-teaser-preview cp-teaser-week" aria-hidden="true">
                            <li><span>mon</span>9702 paper 2</li>
                            <li><span>wed</span>9709 pure 1</li>
                            <li><span>sat</span>9700 paper 4</li>
                        </ul>
                        <p class="cp-teaser-title">sign up to plan papers on your own calendar</p>
                        <a class="cp-panel-button" href="signup/">sign up free</a>
                    </article>

                    <article class="cp-panel cp-teaser">
                        <p class="cp-panel-label">your numbers</p>
                        <div class="cp-teaser-preview cp-numbers" aria-hidden="true">
                            <div class="cp-number"><span class="cp-number-value">24</span><span class="cp-number-label">papers completed</span></div>
                            <div class="cp-number"><span class="cp-number-value">3</span><span class="cp-number-label">planned this week</span></div>
                        </div>
                        <p class="cp-teaser-title">sign up to track every paper and score</p>
                        <a class="cp-panel-button" href="signup/">sign up free</a>
                    </article>

                </section>

                <section class="cp-resume" id="homeResume" aria-label="pick up where you left off" hidden>

                    <div class="cp-resume-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false">
                            <path d="M6 3h9l3 3v15H6z"></path>
                            <path d="M9 11h6M9 15h4"></path>
                        </svg>
                    </div>

                    <div class="cp-resume-text">
                        <p class="cp-resume-label">pick up where you left off</p>
                        <p class="cp-resume-title"></p>
                        <p class="cp-resume-meta"></p>
                    </div>

                    <a class="cp-resume-button" href="viewer/">resume paper</a>

                </section>

                <section class="cp-subjects" aria-labelledby="homeSubjectsTitle">

                    <div class="cp-subjects-head">
                        <h2 id="homeSubjectsTitle">subjects</h2>
                        <a id="homeEditSubjects" href="account/#subjects" hidden>edit subjects</a>
                        <a id="homeSubjectsTeaser" href="signup/" hidden>sign up to only see your subjects</a>
                    </div>

                    <div class="cp-grid cp-loading">
                        ${cards}
                    </div>

                </section>

            </div>

            <script>
window.cashewPaperKinds = ${JSON.stringify(PAPER_KINDS)};
            </script>

            <script src="home.js?v=0.1.93"></script>

        `,

        0
    );
}


/* ============================================================
   PROFILE PAGE

   Every setting lives here: subjects (with maths papers), exam
   details and retakes. web/account.js loads and saves them.
   ============================================================ */

function generateProfilePage(subjects, searchCatalog) {

    const components = {};

    for (const session of searchCatalog.sessions) {
        for (const paper of session.papers) {
            const component = String(paper.n).charAt(0);
            components[session.s] = components[session.s] || [];
            if (!components[session.s].includes(component)) components[session.s].push(component);
        }
    }

    Object.values(components).forEach(list => list.sort());

    const picks = Object.entries(subjects).map(([key, subject]) => {

        const name = String(subject.name).toLowerCase();
        const icon = getSubjectIconFile(key);

        return `
                    <label class="cp-subject-pick">
                        <input type="checkbox" name="profileSubject" value="${key}" data-name="${name}">
                        <span class="cp-subject-pick-box">
                            <span class="card-icon">${icon ? `<img class="card-icon-image" src="${assetPath(icon, 1)}" alt="">` : subject.icon}</span>
                            <span class="cp-subject-pick-text">
                                <span class="cp-subject-pick-name">${name}</span>
                                <span class="cp-subject-pick-code">cambridge ${subject.code}</span>
                            </span>
                        </span>
                    </label>`;
    }).join("");

    const retakeOptions = Object.entries(subjects)
        .map(([key, subject]) => `<option value="${key}">${String(subject.name).toLowerCase()}</option>`)
        .join("");

    return documentHTML(
        "Profile",
        `
            <div class="cp-profile is-loading">

                <header class="cp-profile-head">
                    <div>
                        <h1>profile</h1>
                        <p class="cp-profile-email" id="profileEmail">loading...</p>
                    </div>
                    <button type="button" class="cp-button cp-button-quiet" id="logoutButton">log out</button>
                </header>

                <section class="cp-profile-section" id="subjects" aria-labelledby="subjectsTitle">
                    <h2 id="subjectsTitle">your subjects</h2>
                    <p class="cp-field-hint">the subjects you want on your home page.</p>
                    <div class="cp-subject-picks">${picks}
                    </div>
                    <div class="cp-profile-maths" id="profileMaths" hidden></div>
                </section>

                <section class="cp-profile-section" id="exams" aria-labelledby="examsTitle">
                    <h2 id="examsTitle">your exams</h2>
                    <p class="cp-field-hint">we'll use this to track the countdown to your next exam.</p>
                    <div id="profileExam"></div>
                </section>

                <section class="cp-profile-section" id="retakes" aria-labelledby="retakesTitle">
                    <h2 id="retakesTitle">retakes</h2>
                    <p class="cp-field-hint">retaking a paper after may/june? add it here and it joins your exams once cambridge publishes that timetable. retakes save straight away.</p>
                    <ul class="cp-retake-list" id="retakeList"></ul>
                    <div class="cp-retake-form">
                        <div class="cp-retake-row">
                            <div class="cp-field">
                                <label class="cp-field-label" for="retakeSubject">subject</label>
                                <select class="cp-select" id="retakeSubject">${retakeOptions}</select>
                            </div>
                            <div class="cp-field">
                                <label class="cp-field-label" for="retakeSeries">series</label>
                                <select class="cp-select" id="retakeSeries"></select>
                            </div>
                        </div>
                        <fieldset class="cp-field">
                            <legend class="cp-field-label">papers you're retaking</legend>
                            <div class="cp-check-grid" id="retakePapers"></div>
                        </fieldset>
                        <div class="cp-retake-actions">
                            <button type="button" class="cp-button cp-button-quiet" id="retakeAdd">add retake</button>
                            <p class="cp-form-status" id="retakeStatus" role="status"></p>
                        </div>
                    </div>
                </section>

                <div class="cp-profile-save">
                    <button type="button" class="cp-button" id="profileSave">save changes</button>
                    <p class="cp-form-status" id="profileStatus" role="status"></p>
                </div>

            </div>

            <script>
window.cashewPaperKinds = ${JSON.stringify(PAPER_KINDS)};
window.cashewSubjectComponents = ${JSON.stringify(components)};
            </script>

            <script src="../account.js?v=0.1.90"></script>
        `,
        1
    );
}


/* ============================================================
   GUIDE PAGE

   This is intentionally a first-run orientation rather than a
   replacement for the paper browser. It documents the existing
   site workflows in one place and uses only the shared page shell,
   so search, authentication, and the calendar remain available.
   ============================================================ */

/*
    Real figures for the "Why us?" page, counted from the paper list at
    build time: question papers, mark schemes, subjects, the range of
    exam years, and a spread of paper codes for the scrolling strip.
*/
function guideStats(subjects) {

    const names = scanFiles(PAPERS_DIR).map(file => path.basename(file.relative));
    const questionPapers = names.filter(name => /_qp_\d{2}\.pdf$/i.test(name));
    const markSchemes = names.filter(name => /_ms_\d{2}\.pdf$/i.test(name));

    const years = questionPapers
        .map(name => Number("20" + name.match(/_[msw](\d{2})_/i)[1]))
        .sort((x, y) => x - y);

    const codes = [...new Set(questionPapers.map(name => name.replace(/\.pdf$/i, "")))].sort();
    const step = Math.max(1, Math.floor(codes.length / 24));

    return {
        questionPapers: questionPapers.length,
        markSchemes: markSchemes.length,
        subjects: Object.keys(subjects).length,
        firstYear: years[0],
        lastYear: years[years.length - 1],
        marqueeCodes: codes.filter((code, index) => index % step === 0).slice(0, 24)
    };
}

/*
    "Why us?" page.

    stats comes from generate(): real counts from the paper list, so the
    numbers on this page stay correct as papers are added.

    Each feature card has a small looping demo (data-demo="...") that
    plays while it is on screen. The demos are driven by the script at
    the bottom of the page; with "reduce motion" switched on they show
    their finished state instead.
*/
function generateGuidePage(stats) {

    const formatCount = value => Number(value).toLocaleString("en-GB");
    /* Shown as "1,500+", so round down to the nearest hundred. */
    const roundDown = value => Math.floor(Number(value) / 100) * 100;

    const marqueeRow = codes =>
        codes.concat(codes)
            .map(code => `<span>${code}</span>`)
            .join("");

    const half = Math.ceil(stats.marqueeCodes.length / 2);

    return documentHTML(
        "Why us?",
        `
            <style>
                .why-us-page {
                    --why-reveal-y: 42px;
                    --why-green: #5fbf8a;
                    --why-red: #e0675f;
                }

                /* ---------- hero ---------- */

                .why-us-page .guide-hero {
                    display: grid;
                    grid-template-columns: minmax(0, 1fr) auto;
                    align-items: center;
                    gap: var(--space-8);
                    opacity: 0;
                    transform: translateY(28px);
                    animation: whyUsHeroIn 0.8s cubic-bezier(0.22, 1, 0.36, 1) forwards;
                }

                .why-us-page .guide-hero h1 {
                    opacity: 0;
                    transform: translateY(24px);
                    font-size: clamp(42px, 4.4vw, 64px);
                    letter-spacing: 1.2px;
                    line-height: 1.02;
                    animation: whyUsHeroTextIn 0.75s 0.12s cubic-bezier(0.22, 1, 0.36, 1) forwards;
                }

                .why-us-page .guide-hero p {
                    opacity: 0;
                    transform: translateY(18px);
                    animation: whyUsHeroTextIn 0.7s 0.24s cubic-bezier(0.22, 1, 0.36, 1) forwards;
                }

                .why-hero-logo {
                    position: relative;
                    z-index: 1;
                    width: clamp(150px, 18vw, 230px);
                    aspect-ratio: 1;
                    margin-right: var(--space-6);
                    opacity: 0;
                    animation:
                        whyUsHeroTextIn 0.9s 0.3s cubic-bezier(0.22, 1, 0.36, 1) forwards,
                        whyLogoFloat 6s 1.2s ease-in-out infinite;
                }

                .why-us-page .guide-hero h1 {
                    margin-top: 0;
                }

                /* The rings behind the hero clashed with the cashew, so this page has none. */
                .why-us-page .guide-hero::after {
                    display: none;
                }

                .why-hero-logo::before {
                    content: "";
                    position: absolute;
                    inset: -18%;
                    border-radius: 50%;
                    background: radial-gradient(circle, rgba(255, 150, 79, 0.28), transparent 65%);
                    animation: whyGlow 6s ease-in-out infinite;
                }

                .why-hero-logo img {
                    position: relative;
                    width: 100%;
                    height: 100%;
                    object-fit: contain;
                    filter: drop-shadow(0 18px 30px rgba(0, 0, 0, 0.35));
                }

                .why-stats {
                    position: relative;
                    z-index: 1;
                    display: grid;
                    grid-template-columns: repeat(4, auto);
                    justify-content: start;
                    gap: var(--space-8);
                    margin-top: var(--space-8);
                    opacity: 0;
                    animation: whyUsHeroTextIn 0.7s 0.4s cubic-bezier(0.22, 1, 0.36, 1) forwards;
                }

                .why-stats b {
                    display: block;
                    color: var(--primary);
                    font-size: clamp(26px, 2.6vw, 34px);
                    font-weight: 400;
                    letter-spacing: 0.5px;
                    font-variant-numeric: tabular-nums;
                }

.why-stats b[data-plus]::after {
    content: "+";
}

                .why-stats span {
                    display: block;
                    margin-top: var(--space-1);
                    color: var(--muted);
                    font-size: var(--font-small);
                }

                /* ---------- feature cards ---------- */

                .why-us-page .why-feature {
                    display: grid;
                    grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
                    align-items: center;
                    gap: var(--space-12);
                }

                .why-us-page .why-feature:nth-of-type(odd) .why-feature-text {
                    order: 2;
                }

                .why-us-page .why-feature h2 {
                    font-size: clamp(26px, 2.4vw, 32px) !important;
                    letter-spacing: 0.3px;
                    line-height: 1.15;
                }

                .why-feature-text p {
                    margin-top: var(--space-3);
                    color: #9b9da0;
                    line-height: 1.6;
                }

                .why-us-page .why-feature .guide-example {
                    margin-top: 0;
                    padding: var(--space-4);
                    border-radius: 12px;
                    box-shadow: 0 18px 40px rgba(0, 0, 0, 0.25);
                }

                .why-us-section {
                    opacity: 0;
                    transform: translateY(var(--why-reveal-y));
                    transition:
                        opacity 0.75s ease,
                        transform 0.75s cubic-bezier(0.22, 1, 0.36, 1);
                }

                .why-us-section.why-us-visible {
                    opacity: 1;
                    transform: translateY(0);
                }

                .why-mono {
                    font-family: "JetBrains Mono", monospace;
                    font-size: var(--font-small);
                }

                .why-pressed {
                    animation: whyPress 0.45s ease;
                }

                /* progress tracking */

                .why-check {
                    padding: 2px var(--space-2);
                    border: 1px dashed #646669;
                    border-radius: 999px;
                    color: var(--muted);
                    transition: color 0.3s ease, border-color 0.3s ease, background 0.3s ease;
                }

                .why-check.done {
                    border-style: solid;
                    border-color: var(--primary);
                    background: rgba(255, 150, 79, 0.12);
                    color: var(--primary);
                }

                .why-demo .guide-example-progress-fill {
                    width: 0;
                    transition: width 1.2s cubic-bezier(0.22, 1, 0.36, 1);
                }

                .why-flash {
                    animation: whyFlash 1s ease;
                }

                /* automatic grade thresholds */

                .why-viewer-bar {
                    display: flex;
                    flex-wrap: wrap;
                    gap: var(--space-2);
                }

                .why-chip {
                    padding: var(--space-1) var(--space-3);
                    border: 1px solid #44474b;
                    border-radius: 8px;
                    background: #2b2d30;
                    color: var(--muted);
                    font-size: var(--font-small);
                    transition: border-color 0.25s ease, color 0.25s ease, background 0.25s ease;
                }

                .why-chip.why-chip-accent {
                    border-color: rgba(255, 150, 79, 0.6);
                    color: var(--primary);
                }

                .why-chip.active {
                    border-color: var(--primary);
                    background: rgba(255, 150, 79, 0.14);
                    color: var(--primary);
                }

                .why-mini-page {
                    position: relative;
                    height: 196px;
                    margin-top: var(--space-3);
                    padding: var(--space-4) var(--space-6);
                    border-radius: 6px;
                    background: #f3f1ec;
                    overflow: hidden;
                }

                .why-mini-page i {
                    display: block;
                    height: 7px;
                    margin-bottom: 9px;
                    border-radius: 4px;
                    background: #d6d3cc;
                }

                .why-mini-page i:nth-child(1) { width: 45%; height: 10px; background: #bdb9b1; }
                .why-mini-page i:nth-child(3) { width: 82%; }
                .why-mini-page i:nth-child(4) { width: 64%; }
                .why-mini-page i:nth-child(6) { width: 74%; }

                .why-gb-panel {
                    position: absolute;
                    left: var(--space-3);
                    right: var(--space-3);
                    bottom: var(--space-3);
                    padding: var(--space-3);
                    border: 1px solid #44474b;
                    border-radius: 10px;
                    background: #232528;
                    box-shadow: 0 12px 30px rgba(0, 0, 0, 0.35);
                    opacity: 0;
                    transform: translateY(24px);
                    transition: opacity 0.45s ease, transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
                }

                .why-gb-panel.open {
                    opacity: 1;
                    transform: translateY(0);
                }

                .why-gb-head {
                    color: var(--muted);
                    font-size: var(--font-small);
                }

                .why-gb-head strong {
                    display: block;
                    margin-top: 2px;
                    color: var(--text);
                    font-weight: 400;
                }

                .why-gb-grid {
                    display: grid;
                    grid-template-columns: repeat(5, 1fr);
                    margin-top: var(--space-2);
                    border: 1px solid #383b3f;
                    border-radius: 6px;
                    text-align: center;
                }

                .why-gb-grid div + div {
                    border-left: 1px solid #383b3f;
                }

                .why-gb-grid span,
                .why-gb-grid b {
                    display: block;
                    padding: 4px 0;
                    font-family: "JetBrains Mono", monospace;
                    font-size: var(--font-small);
                    font-weight: 400;
                }

                .why-gb-grid span {
                    color: var(--muted);
                    border-bottom: 1px solid #383b3f;
                }

                .why-gb-grid b {
                    color: var(--heading);
                }

                /* auto mcq marker */

                .why-mcq-rows {
                    display: grid;
                    gap: var(--space-2);
                }

                .why-mcq-row {
                    display: grid;
                    grid-template-columns: 96px repeat(4, minmax(0, 1fr)) 22px;
                    align-items: center;
                    gap: var(--space-1);
                }

                .why-mcq-row > span:first-child {
                    color: var(--muted);
                }

                .why-opt {
                    padding: 5px 0;
                    border: 1px solid #3b3e42;
                    border-radius: 6px;
                    background: #2b2d30;
                    color: var(--muted);
                    font-size: var(--font-small);
                    text-align: center;
                    transition: background 0.25s ease, border-color 0.25s ease, color 0.25s ease;
                }

                .why-opt.picked {
                    border-color: var(--primary);
                    background: rgba(255, 150, 79, 0.16);
                    color: var(--heading);
                }

                .why-opt.right {
                    border-color: var(--why-green);
                    background: rgba(95, 191, 138, 0.18);
                    color: var(--heading);
                }

                .why-opt.wrong {
                    border-color: var(--why-red);
                    background: rgba(224, 103, 95, 0.18);
                    color: var(--heading);
                }

                .why-opt.answer {
                    border-color: var(--why-green);
                    border-style: dashed;
                }

                .why-mark-icon {
                    text-align: center;
                    font-size: var(--font-small);
                    opacity: 0;
                    transform: scale(0.5);
                    transition: opacity 0.3s ease, transform 0.3s ease;
                }

                .why-mark-icon.show {
                    opacity: 1;
                    transform: scale(1);
                }

                .why-mark-icon.ok { color: var(--why-green); }
                .why-mark-icon.no { color: var(--why-red); }

                .why-mcq-footer {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: var(--space-3);
                    margin-top: var(--space-3);
                    padding-top: var(--space-3);
                    border-top: 1px solid #34373b;
                }

                .why-mark-button {
                    padding: var(--space-1) var(--space-4);
                    border-radius: 8px;
                    background: var(--primary);
                    color: var(--button-text);
                    font-size: var(--font-small);
                }

                .why-score {
                    color: var(--heading);
                    font-variant-numeric: tabular-nums;
                }

                /* calendar */

                .why-demo .guide-calendar-pill {
                    transition: background 0.35s ease, color 0.35s ease;
                }

                .why-demo .guide-calendar-pill {
                    white-space: normal;
                    line-height: 1.25;
                }

                .why-drop {
                    animation: whyDrop 0.7s cubic-bezier(0.34, 1.56, 0.64, 1) both;
                }

                .why-calendar-day {
                    position: relative;
                    transition: border-color 0.3s ease, background 0.3s ease;
                }

                .why-calendar-day.target {
                    border-color: var(--primary);
                    background: #2a2622;
                }

                /* search bar */

                .why-typed::after {
                    content: "";
                    display: inline-block;
                    width: 1px;
                    height: 1.1em;
                    margin-left: 2px;
                    vertical-align: -2px;
                    background: var(--text);
                    animation: whyCaret 1s steps(1) infinite;
                }

                .why-demo .guide-search-result {
                    opacity: 0;
                    transform: translateY(8px);
                    transition: opacity 0.4s ease, transform 0.4s ease;
                }

                .why-demo .guide-search-result.show {
                    opacity: 1;
                    transform: translateY(0);
                }

                .why-result-detail {
                    color: var(--muted);
                }

                /* personalisation */

                .why-subjects {
                    display: flex;
                    flex-wrap: wrap;
                    gap: var(--space-2);
                    margin-bottom: var(--space-3);
                }

                .why-subject {
                    padding: var(--space-1) var(--space-3);
                    border: 1px solid #3b3e42;
                    border-radius: 999px;
                    color: var(--muted);
                    font-size: var(--font-small);
                    transition: border-color 0.3s ease, background 0.3s ease, color 0.3s ease;
                }

                .why-subject.on {
                    border-color: var(--primary);
                    background: rgba(255, 150, 79, 0.14);
                    color: var(--heading);
                }

                .why-subject.on::before {
                    content: "✓ ";
                }

                .why-demo .guide-account-item strong {
                    transition: color 0.3s ease;
                }

                .why-demo .guide-account-item strong.pending {
                    color: var(--muted) !important;
                }

                /* works on all devices */

                .why-devices {
                    display: flex;
                    align-items: flex-end;
                    justify-content: center;
                    gap: var(--space-6);
                    padding: var(--space-2) 0;
                }

                .why-laptop {
                    flex: 1 1 auto;
                    max-width: 330px;
                }

                .why-laptop-screen {
                    height: 190px;
                    padding: 8px;
                    border: 6px solid #3a3c40;
                    border-radius: 10px 10px 0 0;
                    background: #2f3034;
                    overflow: hidden;
                }

                .why-laptop-base {
                    height: 10px;
                    margin: 0 -18px;
                    border-radius: 0 0 10px 10px;
                    background: #4a4c51;
                }

                .why-phone {
                    flex: none;
                    width: 96px;
                    height: 196px;
                    padding: 14px 5px;
                    border: 4px solid #3a3c40;
                    border-radius: 18px;
                    background: #2f3034;
                    overflow: hidden;
                }

                .why-screen-bar {
                    display: flex;
                    align-items: center;
                    gap: 4px;
                    margin-bottom: 6px;
                }

                .why-screen-bar img {
                    width: 12px;
                    height: 12px;
                }

                .why-screen-bar i {
                    flex: 1;
                    height: 6px;
                    border-radius: 3px;
                    background: #45474b;
                }

                .why-screen-title {
                    margin-bottom: 6px;
                    color: var(--primary);
                    font-size: 10px;
                }

                .why-screen-cards {
                    display: grid;
                    grid-template-columns: repeat(3, 1fr);
                    gap: 5px;
                }

                .why-phone .why-screen-cards {
                    grid-template-columns: 1fr;
                }

                .why-screen-card {
                    padding: 5px;
                    border: 1px solid #45474b;
                    border-radius: 4px;
                    background: #27292c;
                }

                .why-screen-card i {
                    display: block;
                    height: 4px;
                    margin-bottom: 3px;
                    border-radius: 2px;
                    background: #5a5c60;
                }

                .why-screen-card i:first-child { width: 55%; background: #8a8c90; }
                .why-screen-card i:last-child { height: 8px; margin: 5px 0 0; background: #4a4c51; }

                .why-phone-scroll {
                    animation: whyPhoneScroll 7s ease-in-out infinite;
                    animation-play-state: paused;
                }

                .why-playing .why-phone-scroll {
                    animation-play-state: running;
                }

                /* ---------- ready when you are ---------- */

                .why-us-page .guide-start {
                    position: relative;
                    overflow: hidden;
                    opacity: 0;
                    transform: translateY(22px);
                    transition:
                        opacity 0.7s ease,
                        transform 0.7s cubic-bezier(0.22, 1, 0.36, 1);
                }

                .why-us-page .guide-start.why-us-visible {
                    opacity: 1;
                    transform: translateY(0);
                }

                .why-us-page .guide-start {
                    padding-top: var(--space-12);
                    padding-bottom: var(--space-12);
                }

                .why-us-page .guide-start > * {
                    position: relative;
                    z-index: 1;
                }

                .why-us-page .guide-start h2 {
                    letter-spacing: 0.3px;
                }

                .why-us-page .guide-start > .why-marquee {
                    position: absolute;
                    inset: 0;
                    z-index: 0;
                    display: flex;
                    flex-direction: column;
                    justify-content: space-between;
                    padding: var(--space-2) 0;
                    opacity: 0.22;
                    pointer-events: none;
                    -webkit-mask-image: linear-gradient(90deg, transparent, #000 15%, #000 85%, transparent);
                    mask-image: linear-gradient(90deg, transparent, #000 15%, #000 85%, transparent);
                }

                .why-marquee-row {
                    display: flex;
                    gap: var(--space-6);
                    width: max-content;
                    color: var(--primary);
                    font-family: "JetBrains Mono", monospace;
                    font-size: var(--font-small);
                    white-space: nowrap;
                    animation: whyMarquee 60s linear infinite;
                }

                .why-marquee-row + .why-marquee-row {
                    animation-direction: reverse;
                    animation-duration: 75s;
                }

                /* ---------- keyframes ---------- */

                @keyframes whyUsHeroIn {
                    from { opacity: 0; transform: translateY(28px); }
                    to { opacity: 1; transform: translateY(0); }
                }

                @keyframes whyUsHeroTextIn {
                    from { opacity: 0; transform: translateY(24px); }
                    to { opacity: 1; transform: translateY(0); }
                }

                @keyframes whyLogoFloat {
                    0%, 100% { transform: translateY(0) rotate(0deg); }
                    50% { transform: translateY(-12px) rotate(-4deg); }
                }

                @keyframes whyGlow {
                    0%, 100% { opacity: 0.75; transform: scale(1); }
                    50% { opacity: 1; transform: scale(1.08); }
                }

                @keyframes whyPress {
                    0% { transform: scale(1); }
                    40% { transform: scale(0.92); }
                    100% { transform: scale(1); }
                }

                @keyframes whyFlash {
                    0% { color: var(--primary); }
                    100% { color: inherit; }
                }

                @keyframes whyDrop {
                    from { opacity: 0; transform: translateY(-36px) scale(1.06); }
                    to { opacity: 1; transform: translateY(0) scale(1); }
                }

                @keyframes whyCaret {
                    50% { opacity: 0; }
                }

                @keyframes whyPhoneScroll {
                    0%, 15% { transform: translateY(0); }
                    50%, 65% { transform: translateY(-110px); }
                    100% { transform: translateY(0); }
                }

                @keyframes whyMarquee {
                    from { transform: translateX(0); }
                    to { transform: translateX(-50%); }
                }

                /* ---------- phones and narrow windows ---------- */

                @media (max-width: 860px) {

                    .why-us-page .guide-hero {
                        grid-template-columns: 1fr;
                    }

                    .why-us-page .guide-hero {
                        gap: var(--space-4);
                    }

                    .why-hero-logo {
                        order: -1;
                        width: 76px;
                        margin: 0;
                    }

                    .why-stats {
                        grid-template-columns: repeat(2, auto);
                        gap: var(--space-4) var(--space-8);
                    }

                    .why-us-page .why-feature {
                        grid-template-columns: 1fr;
                        gap: var(--space-6);
                    }

                    .why-us-page .why-feature:nth-of-type(odd) .why-feature-text {
                        order: 0;
                    }
                }

                @media (max-width: 480px) {

                    .why-mcq-row {
                        grid-template-columns: 34px repeat(4, minmax(0, 1fr)) 18px;
                    }

                    .why-q-word {
                        display: none;
                    }

                    .why-mcq-row > span:first-child::before {
                        content: "q";
                    }

                    .why-result-detail {
                        display: none;
                    }

                    .why-devices {
                        gap: var(--space-3);
                    }

                    .why-laptop-screen {
                        height: 150px;
                    }

                    .why-screen-cards {
                        grid-template-columns: repeat(2, 1fr);
                    }

                    .why-phone {
                        width: 78px;
                        height: 160px;
                    }
                }

                @media (prefers-reduced-motion: reduce) {

                    .why-us-page .guide-hero,
                    .why-us-page .guide-hero h1,
                    .why-us-page .guide-hero p,
                    .why-hero-logo,
                    .why-hero-logo::before,
                    .why-stats,
                    .why-us-section,
                    .why-us-page .guide-start,
                    .why-marquee-row,
                    .why-phone-scroll,
                    .why-typed::after {
                        opacity: 1 !important;
                        transform: none !important;
                        transition: none !important;
                        animation: none !important;
                    }
                }
            </style>

            <div class="guide-page why-us-page">

                <section class="guide-hero">

                    <div>

                        <h1>
                            by students,<br>
                            <span>for students.</span>
                        </h1>

                        <p>
                            everything you need to practise, organise,
                            and keep track of your revision, all in one place.
                        </p>

                        <div class="why-stats">
                            <div>
                                <b data-count="${roundDown(stats.questionPapers)}" data-plus>${formatCount(roundDown(stats.questionPapers))}</b>
                                <span>question papers</span>
                            </div>
                            <div>
                                <b data-count="${roundDown(stats.markSchemes)}" data-plus>${formatCount(roundDown(stats.markSchemes))}</b>
                                <span>mark schemes</span>
                            </div>
                            <div>
                                <b data-count="${stats.subjects}">${stats.subjects}</b>
                                <span>subjects</span>
                            </div>
                            <div>
                                <b>${stats.firstYear}–${stats.lastYear}</b>
                                <span>exam years</span>
                            </div>
                        </div>

                    </div>

                    <div class="why-hero-logo" aria-hidden="true">
                        <img src="${assetPath("favicon.svg", 1)}" alt="">
                    </div>

                </section>

                <section class="guide-section why-us-section why-feature" id="progress">

                    <div class="why-feature-text">
                        <h2>progress tracking</h2>
                        <p>
                            mark papers as complete and record your
                            attempts as you work. everything stays
                            with the paper, so there is no need for
                            another app or separate spreadsheet.
                        </p>
                    </div>

                    <div class="guide-example why-demo" data-demo="progress" aria-hidden="true">
                        <div class="guide-example-row">
                            <span>9700_s25_qp_11</span>
                            <span class="why-check" data-check>☐ mark as completed</span>
                        </div>
                        <div class="guide-example-progress">
                            <div class="guide-example-progress-fill" data-bar></div>
                        </div>
                        <div class="guide-example-meta">
                            <span>progress</span>
                            <span data-percent>0%</span>
                        </div>
                        <div class="guide-example-attempt">
                            <span>attempt <span data-attempt>1</span></span>
                            <span data-score>64.0%</span>
                        </div>
                    </div>

                </section>

                <section class="guide-section why-us-section why-feature" id="grade-thresholds">

                    <div class="why-feature-text">
                        <h2>automatic grade thresholds</h2>
                        <p>
                            cashewpapers fetches the grade thresholds for
                            every paper of every subject and shows them
                            right in the pdf viewer. no more searching
                            online and hunting for your component — one
                            click shows the exact raw mark boundaries,
                            without any clutter.
                        </p>
                    </div>

                    <div class="guide-example why-demo" data-demo="thresholds" aria-hidden="true">
                        <div class="why-viewer-bar">
                            <span class="why-chip why-chip-accent">← back to may/june 2026</span>
                            <span class="why-chip">mark scheme</span>
                            <span class="why-chip" data-button>grade boundaries</span>
                        </div>
                        <div class="why-mini-page">
                            <i></i><i></i><i></i><i></i><i></i><i></i><i></i>
                            <div class="why-gb-panel" data-panel>
                                <div class="why-gb-head">
                                    chemistry · june 2026
                                    <strong>component 12 · maximum raw mark 40</strong>
                                </div>
                                <div class="why-gb-grid">
                                    <div><span>a</span><b data-to="25">25</b></div>
                                    <div><span>b</span><b data-to="22">22</b></div>
                                    <div><span>c</span><b data-to="18">18</b></div>
                                    <div><span>d</span><b data-to="14">14</b></div>
                                    <div><span>e</span><b data-to="11">11</b></div>
                                </div>
                            </div>
                        </div>
                    </div>

                </section>

                <section class="guide-section why-us-section why-feature" id="mcq">

                    <div class="why-feature-text">
                        <h2>auto mcq marker</h2>
                        <p>
                            answer supported multiple-choice papers
                            directly in cashewpapers. choose answers
                            question by question or enter them as text,
                            then receive your score and review your
                            answers.
                        </p>
                    </div>

                    <div class="guide-example why-demo why-mono" data-demo="mcq" aria-hidden="true">
                        <div class="why-mcq-rows">
                            <div class="why-mcq-row" data-pick="c" data-answer="c">
                                <span><span class="why-q-word">question </span>9</span>
                                <span class="why-opt">a</span><span class="why-opt">b</span><span class="why-opt">c</span><span class="why-opt">d</span>
                                <span class="why-mark-icon"></span>
                            </div>
                            <div class="why-mcq-row" data-pick="a" data-answer="a">
                                <span><span class="why-q-word">question </span>10</span>
                                <span class="why-opt">a</span><span class="why-opt">b</span><span class="why-opt">c</span><span class="why-opt">d</span>
                                <span class="why-mark-icon"></span>
                            </div>
                            <div class="why-mcq-row" data-pick="d" data-answer="b">
                                <span><span class="why-q-word">question </span>11</span>
                                <span class="why-opt">a</span><span class="why-opt">b</span><span class="why-opt">c</span><span class="why-opt">d</span>
                                <span class="why-mark-icon"></span>
                            </div>
                            <div class="why-mcq-row" data-pick="b" data-answer="b">
                                <span><span class="why-q-word">question </span>12</span>
                                <span class="why-opt">a</span><span class="why-opt">b</span><span class="why-opt">c</span><span class="why-opt">d</span>
                                <span class="why-mark-icon"></span>
                            </div>
                        </div>
                        <div class="why-mcq-footer">
                            <span class="why-mark-button" data-button>mark paper</span>
                            <span class="why-score"><span data-score>– / 40</span> · <span data-percent>–</span></span>
                        </div>
                    </div>

                </section>

                <section class="guide-section why-us-section why-feature" id="calendar">

                    <div class="why-feature-text">
                        <h2>calendar</h2>
                        <p>
                            add papers directly to your calendar,
                            move them when your plans change, and
                            colour code them so your revision stays
                            easy to organise.
                        </p>
                    </div>

                    <div class="guide-example guide-calendar-example why-demo" data-demo="calendar" aria-hidden="true">
                        <div class="guide-calendar-head">
                            <span>mon</span><span>tue</span><span>wed</span><span>thu</span><span>fri</span>
                        </div>
                        <div class="guide-calendar-days">
                            <div class="guide-calendar-day why-calendar-day">
                                <span>12</span>
                                <div class="guide-calendar-pill" data-guide-color="orange">9709 qp12</div>
                            </div>
                            <div class="guide-calendar-day why-calendar-day">
                                <span>13</span>
                                <div class="guide-calendar-pill" data-guide-color="blue">9702 qp22</div>
                            </div>
                            <div class="guide-calendar-day why-calendar-day" data-target>
                                <span>14</span>
                            </div>
                            <div class="guide-calendar-day why-calendar-day">
                                <span>15</span>
                                <div class="guide-calendar-pill" data-guide-color="green">9700 qp11</div>
                            </div>
                            <div class="guide-calendar-day why-calendar-day">
                                <span>16</span>
                            </div>
                        </div>
                    </div>

                </section>

                <section class="guide-section why-us-section why-feature" id="search">

                    <div class="why-feature-text">
                        <h2>search bar</h2>
                        <p>
                            already know the paper you need? enter its
                            paper code in the search bar and jump
                            straight to it instead of browsing through
                            subjects, years, and sessions.
                        </p>
                    </div>

                    <div class="guide-example guide-search-example why-demo" data-demo="search" aria-hidden="true">
                        <div class="guide-search-input">
                            <span class="why-typed" data-typed>9709_s23_qp_12</span>
                            <span class="guide-search-button" data-button>→</span>
                        </div>
                        <div class="guide-search-result show" data-result>
                            <span>
                                <span data-code>9709_s23_qp_12</span>
                                <span class="why-result-detail" data-detail>· maths · may/june 2023</span>
                            </span>
                            <span>open paper →</span>
                        </div>
                    </div>

                </section>

                <section class="guide-section why-us-section why-feature" id="account">

                    <div class="why-feature-text">
                        <h2>personalisation</h2>
                        <p>
                            pick your subjects and create an account to
                            keep your subject selection, paper progress,
                            attempts, and calendar synced together. your
                            revision stays organised wherever you return to it.
                        </p>
                    </div>

                    <div class="guide-example guide-account-example why-demo" data-demo="personal" aria-hidden="true">
                        <div class="why-subjects">
                            <span class="why-subject on" data-subject>maths</span>
                            <span class="why-subject" >physics</span>
                            <span class="why-subject on" data-subject>chemistry</span>
                            <span class="why-subject">biology</span>
                            <span class="why-subject on" data-subject>computer science</span>
                            <span class="why-subject">economics</span>
                        </div>
                        <div class="guide-account-item"><span>subjects</span><strong data-sync>synced</strong></div>
                        <div class="guide-account-item"><span>paper progress</span><strong data-sync>synced</strong></div>
                        <div class="guide-account-item"><span>attempts</span><strong data-sync>synced</strong></div>
                        <div class="guide-account-item"><span>calendar</span><strong data-sync>synced</strong></div>
                    </div>

                </section>

                <section class="guide-section why-us-section why-feature" id="devices">

                    <div class="why-feature-text">
                        <h2>works on all devices</h2>
                        <p>
                            revise wherever you are. cashewpapers works on
                            computers, tablets, and phones, and papers open
                            right on your screen — your progress and
                            calendar follow you from one device to the next.
                        </p>
                    </div>

                    <div class="guide-example why-demo" data-demo="devices" aria-hidden="true">
                        <div class="why-devices">
                            <div class="why-laptop">
                                <div class="why-laptop-screen">
                                    <div class="why-screen-bar"><img src="${assetPath("favicon.svg", 1)}" alt=""><i></i></div>
                                    <div class="why-screen-title">may / june 2024</div>
                                    <div class="why-screen-cards">
                                        ${'<div class="why-screen-card"><i></i><i></i><i></i></div>'.repeat(6)}
                                    </div>
                                </div>
                                <div class="why-laptop-base"></div>
                            </div>
                            <div class="why-phone">
                                <div class="why-phone-scroll">
                                    <div class="why-screen-bar"><img src="${assetPath("favicon.svg", 1)}" alt=""><i></i></div>
                                    <div class="why-screen-title">may / june 2024</div>
                                    <div class="why-screen-cards">
                                        ${'<div class="why-screen-card"><i></i><i></i><i></i></div>'.repeat(6)}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                </section>

                <section class="guide-start">

                    <div class="why-marquee" aria-hidden="true">
                        <div class="why-marquee-row">${marqueeRow(stats.marqueeCodes.slice(0, half))}</div>
                        <div class="why-marquee-row">${marqueeRow(stats.marqueeCodes.slice(half))}</div>
                    </div>

                    <div>
                        <h2>ready when you are</h2>
                        <p>
                            pick a subject and start with the paper in front of you.
                        </p>
                    </div>

                    <a href="../">
                        browse subjects →
                    </a>

                </section>

            </div>

            <script>
            (function () {

                var reduceMotion =
                    window.matchMedia &&
                    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

                function sleep(ms) {
                    return new Promise(function (resolve) {
                        setTimeout(resolve, ms);
                    });
                }

                function press(element) {
                    if (!element) return;
                    element.classList.remove("why-pressed");
                    void element.offsetWidth;
                    element.classList.add("why-pressed");
                }

                function countUp(element, to, ms, format) {
                    var start = performance.now();
                    format = format || function (value) {
                        return Math.round(value).toLocaleString("en-GB");
                    };
                    return new Promise(function (resolve) {
                        function frame(now) {
                            var t = Math.min(1, (now - start) / ms);
                            var eased = 1 - Math.pow(1 - t, 3);
                            element.textContent = format(to * eased);
                            if (t < 1) requestAnimationFrame(frame);
                            else resolve();
                        }
                        requestAnimationFrame(frame);
                    });
                }

                function options(row) {
                    return Array.prototype.slice.call(row.querySelectorAll(".why-opt"));
                }

                function optionFor(row, letter) {
                    return options(row)["abcd".indexOf(letter)];
                }

                /*
                    Each demo: reset(el) shows the starting state, play(el, alive)
                    runs one pass of the animation (stopping early once alive()
                    is false), and done(el) shows the finished state for
                    reduce-motion users.
                */
                var demos = {

                    progress: {
                        reset: function (el) {
                            var check = el.querySelector("[data-check]");
                            check.classList.remove("done");
                            check.textContent = "☐ mark as completed";
                            el.querySelector("[data-bar]").style.width = "0%";
                            el.querySelector("[data-percent]").textContent = "0%";
                            el.querySelector("[data-attempt]").textContent = "1";
                            el.querySelector("[data-score]").textContent = "64.0%";
                        },
                        play: async function (el, alive) {
                            await sleep(700); if (!alive()) return;
                            var check = el.querySelector("[data-check]");
                            press(check);
                            check.classList.add("done");
                            check.textContent = "☑ completed";
                            await sleep(400); if (!alive()) return;
                            el.querySelector("[data-bar]").style.width = "82%";
                            await countUp(el.querySelector("[data-percent]"), 82, 1200, function (v) {
                                return Math.round(v) + "%";
                            });
                            if (!alive()) return;
                            await sleep(300);
                            var attempt = el.querySelector("[data-attempt]");
                            var score = el.querySelector("[data-score]");
                            attempt.textContent = "2";
                            attempt.parentNode.classList.remove("why-flash");
                            void attempt.offsetWidth;
                            attempt.parentNode.classList.add("why-flash");
                            await countUp(score, 82.5, 900, function (v) {
                                return v.toFixed(1) + "%";
                            });
                            await sleep(2600);
                        },
                        done: function (el) {
                            var check = el.querySelector("[data-check]");
                            check.classList.add("done");
                            check.textContent = "☑ completed";
                            el.querySelector("[data-bar]").style.width = "82%";
                            el.querySelector("[data-percent]").textContent = "82%";
                            el.querySelector("[data-attempt]").textContent = "2";
                            el.querySelector("[data-score]").textContent = "82.5%";
                        }
                    },

                    thresholds: {
                        reset: function (el) {
                            el.querySelector("[data-button]").classList.remove("active");
                            el.querySelector("[data-panel]").classList.remove("open");
                            el.querySelectorAll("[data-to]").forEach(function (b) {
                                b.textContent = "0";
                            });
                        },
                        play: async function (el, alive) {
                            await sleep(900); if (!alive()) return;
                            var button = el.querySelector("[data-button]");
                            press(button);
                            button.classList.add("active");
                            await sleep(250); if (!alive()) return;
                            el.querySelector("[data-panel]").classList.add("open");
                            await sleep(250);
                            await Promise.all(
                                Array.prototype.map.call(el.querySelectorAll("[data-to]"), function (b, i) {
                                    return sleep(i * 90).then(function () {
                                        return countUp(b, Number(b.dataset.to), 700);
                                    });
                                })
                            );
                            await sleep(3200); if (!alive()) return;
                            el.querySelector("[data-panel]").classList.remove("open");
                            button.classList.remove("active");
                            await sleep(700);
                        },
                        done: function (el) {
                            el.querySelector("[data-button]").classList.add("active");
                            el.querySelector("[data-panel]").classList.add("open");
                            el.querySelectorAll("[data-to]").forEach(function (b) {
                                b.textContent = b.dataset.to;
                            });
                        }
                    },

                    mcq: {
                        reset: function (el) {
                            el.querySelectorAll(".why-opt").forEach(function (o) {
                                o.className = "why-opt";
                            });
                            el.querySelectorAll(".why-mark-icon").forEach(function (m) {
                                m.className = "why-mark-icon";
                                m.textContent = "";
                            });
                            el.querySelector("[data-score]").textContent = "– / 40";
                            el.querySelector("[data-percent]").textContent = "–";
                        },
                        play: async function (el, alive) {
                            var rows = el.querySelectorAll(".why-mcq-row");
                            await sleep(600);
                            for (var i = 0; i < rows.length; i++) {
                                if (!alive()) return;
                                var pick = optionFor(rows[i], rows[i].dataset.pick);
                                press(pick);
                                pick.classList.add("picked");
                                await sleep(520);
                            }
                            if (!alive()) return;
                            press(el.querySelector("[data-button]"));
                            await sleep(450);
                            this.mark(el, true);
                            await Promise.all([
                                countUp(el.querySelector("[data-score]"), 38, 900, function (v) {
                                    return Math.round(v) + " / 40";
                                }),
                                countUp(el.querySelector("[data-percent]"), 95, 900, function (v) {
                                    return Math.round(v) + "%";
                                })
                            ]);
                            await sleep(2800);
                        },
                        mark: function (el, animate) {
                            el.querySelectorAll(".why-mcq-row").forEach(function (row, i) {
                                var show = function () {
                                    var pick = optionFor(row, row.dataset.pick);
                                    var correct = row.dataset.pick === row.dataset.answer;
                                    var icon = row.querySelector(".why-mark-icon");
                                    pick.classList.remove("picked");
                                    pick.classList.add(correct ? "right" : "wrong");
                                    if (!correct) optionFor(row, row.dataset.answer).classList.add("answer");
                                    icon.textContent = correct ? "✓" : "✗";
                                    icon.className = "why-mark-icon show " + (correct ? "ok" : "no");
                                };
                                if (animate) setTimeout(show, i * 140); else show();
                            });
                        },
                        done: function (el) {
                            el.querySelectorAll(".why-mcq-row").forEach(function (row) {
                                optionFor(row, row.dataset.pick).classList.add("picked");
                            });
                            this.mark(el, false);
                            el.querySelector("[data-score]").textContent = "38 / 40";
                            el.querySelector("[data-percent]").textContent = "95%";
                        }
                    },

                    calendar: {
                        reset: function (el) {
                            var target = el.querySelector("[data-target]");
                            var added = target.querySelector(".guide-calendar-pill");
                            if (added) added.remove();
                            target.classList.remove("target");
                        },
                        play: async function (el, alive) {
                            await sleep(800); if (!alive()) return;
                            var target = el.querySelector("[data-target]");
                            target.classList.add("target");
                            await sleep(350); if (!alive()) return;
                            var pill = document.createElement("div");
                            pill.className = "guide-calendar-pill why-drop";
                            pill.dataset.guideColor = "orange";
                            pill.textContent = "9701 qp42";
                            target.appendChild(pill);
                            await sleep(900); if (!alive()) return;
                            target.classList.remove("target");
                            var colours = ["blue", "green"];
                            for (var i = 0; i < colours.length; i++) {
                                await sleep(800); if (!alive()) return;
                                pill.dataset.guideColor = colours[i];
                            }
                            await sleep(2400);
                        },
                        done: function (el) {
                            var target = el.querySelector("[data-target]");
                            var pill = document.createElement("div");
                            pill.className = "guide-calendar-pill";
                            pill.dataset.guideColor = "green";
                            pill.textContent = "9701 qp42";
                            target.appendChild(pill);
                        }
                    },

                    search: {
                        papers: [
                            ["9709_s23_qp_12", "· maths · may/june 2023"],
                            ["9702_w24_qp_22", "· physics · oct/nov 2024"],
                            ["9618_s25_qp_41", "· computer science · may/june 2025"]
                        ],
                        turn: 0,
                        reset: function (el) {
                            el.querySelector("[data-typed]").textContent = "";
                            el.querySelector("[data-result]").classList.remove("show");
                        },
                        play: async function (el, alive) {
                            var paper = this.papers[this.turn++ % this.papers.length];
                            var typed = el.querySelector("[data-typed]");
                            await sleep(500);
                            for (var i = 1; i <= paper[0].length; i++) {
                                if (!alive()) return;
                                typed.textContent = paper[0].slice(0, i);
                                await sleep(75);
                            }
                            await sleep(300); if (!alive()) return;
                            press(el.querySelector("[data-button]"));
                            el.querySelector("[data-code]").textContent = paper[0];
                            el.querySelector("[data-detail]").textContent = paper[1];
                            el.querySelector("[data-result]").classList.add("show");
                            await sleep(2600);
                        },
                        done: function (el) {}
                    },

                    personal: {
                        reset: function (el) {
                            el.querySelectorAll("[data-subject]").forEach(function (s) {
                                s.classList.remove("on");
                            });
                            el.querySelectorAll("[data-sync]").forEach(function (s) {
                                s.textContent = "–";
                                s.classList.add("pending");
                            });
                        },
                        play: async function (el, alive) {
                            await sleep(600);
                            var subjects = el.querySelectorAll("[data-subject]");
                            for (var i = 0; i < subjects.length; i++) {
                                if (!alive()) return;
                                press(subjects[i]);
                                subjects[i].classList.add("on");
                                await sleep(450);
                            }
                            var rows = el.querySelectorAll("[data-sync]");
                            for (var j = 0; j < rows.length; j++) {
                                if (!alive()) return;
                                rows[j].textContent = "syncing…";
                                await sleep(380);
                                rows[j].textContent = "synced ✓";
                                rows[j].classList.remove("pending");
                            }
                            await sleep(2600);
                        },
                        done: function (el) {}
                    },

                    devices: {
                        reset: function () {},
                        play: async function (el, alive) {
                            while (alive()) await sleep(500);
                        },
                        done: function () {}
                    }
                };

                function start(el) {

                    var demo = demos[el.dataset.demo];
                    var run = (Number(el.dataset.run) || 0) + 1;

                    el.dataset.run = String(run);
                    el.classList.add("why-playing");

                    function alive() {
                        return (
                            el.dataset.run === String(run) &&
                            el.dataset.visible === "1" &&
                            !document.hidden
                        );
                    }

                    (async function loop() {
                        while (alive()) {
                            demo.reset(el);
                            await demo.play(el, alive);
                        }
                        if (el.dataset.run === String(run)) {
                            el.classList.remove("why-playing");
                        }
                    })();
                }

                document.addEventListener("DOMContentLoaded", function () {

                    var sections = document.querySelectorAll(
                        ".why-us-section, .why-us-page .guide-start"
                    );
                    var demoElements = document.querySelectorAll("[data-demo]");
                    var counters = document.querySelectorAll(".why-stats [data-count]");

                    if (reduceMotion || !("IntersectionObserver" in window)) {
                        sections.forEach(function (section) {
                            section.classList.add("why-us-visible");
                        });
                        demoElements.forEach(function (el) {
                            demos[el.dataset.demo].done(el);
                        });
                        return;
                    }

                    counters.forEach(function (counter) {
                        var to = Number(counter.dataset.count);
                        counter.textContent = "0";
                        setTimeout(function () {
                            countUp(counter, to, 1400);
                        }, 500);
                    });

                    var revealObserver = new IntersectionObserver(function (entries) {
                        entries.forEach(function (entry) {
                            if (!entry.isIntersecting) return;
                            entry.target.classList.add("why-us-visible");
                            revealObserver.unobserve(entry.target);
                        });
                    }, {
                        threshold: 0.18,
                        rootMargin: "0px 0px -8% 0px"
                    });

                    sections.forEach(function (section) {
                        revealObserver.observe(section);
                    });

                    /* Demos play only while on screen, and restart when scrolled back to. */
                    var demoObserver = new IntersectionObserver(function (entries) {
                        entries.forEach(function (entry) {
                            var el = entry.target;
                            var visible = entry.isIntersecting ? "1" : "0";
                            if (el.dataset.visible === visible) return;
                            el.dataset.visible = visible;
                            if (visible === "1") start(el);
                        });
                    }, {
                        threshold: 0.35
                    });

                    demoElements.forEach(function (el) {
                        el.dataset.visible = "0";
                        demoObserver.observe(el);
                    });

                    document.addEventListener("visibilitychange", function () {
                        if (document.hidden) return;
                        demoElements.forEach(function (el) {
                            if (el.dataset.visible === "1") start(el);
                        });
                    });
                });

            })();
            </script>
        `,
        1
    );
}

/* ============================================================
   SUBJECT PAGE

   Any subject listed in SUBJECT_CATEGORIES (mathematics,
   physics, chemistry, biology, computer science, psychology,
   economics, ...) gets a component-choice page here, generated
   the exact same way regardless of which subject it is or what
   its categories are called. Subjects NOT listed there (e.g.
   business) skip straight to the year grid.
   ============================================================ */

/* Links under a subject page's heading (the pages sit one level below the subject). */
function subjectQuickLinks() {
    return `
        <p class="subject-quick-links">
            <a href="grade-thresholds/">grade thresholds</a>
            <a href="../timetable/">exam dates</a>
        </p>
    `;
}

function generateSubjectPage(subjectKey, data) {

    const subject = data.subject;

    if (hasCategories(subjectKey)) {

        const categories = getCategories(subjectKey);

        const cards = categories
            .map(([key, name, icon]) => `

                <a class="category-card" href="${key}/">

                    <div class="card-icon">
                        ${
                            getCategoryIconFile(key)
                                ? `
                                    <img
                                        class="card-icon-image"
                                        src="${assetPath(getCategoryIconFile(key), 1)}"
                                        alt=""
                                    >
                                `
                                : icon
                        }
                    </div>

                    <h2>${name}</h2>

                    <div class="card-description">
                        Browse ${name.toLowerCase()} papers.
                    </div>

                </a>

            `)
            .join("");

        return documentHTML(
            subject.name,

            `

                <div class="page-header">

                    ${breadcrumbHTML([
                        { label: "subjects", href: "../" },
                        { label: subjectShortLabel(subjectKey, subject), current: true }
                    ])}

                    <h1>${subject.name} ${subject.code}</h1>

                    <p>Choose a ${subject.name} component.</p>

                </div>

                <div class="category-grid">

                    ${cards}

                </div>

                ${subjectQuickLinks()}

            `,

            1
        );

    }

    const years = Object.keys(data.years).sort((a, b) => Number(b) - Number(a));

    const links = years
        .map(year => {

            const yearSessions =
                data.years[year] || {};

            const yearPaperKeys = [];

            for (const session of Object.values(yearSessions)) {

                for (const paper of Object.values(session.papers || {})) {

                    yearPaperKeys.push(
                        [
                            subject.code,
                            "",
                            year,
                            session.sessionCode,
                            paper.paper
                        ].join("-")
                    );

                }

            }

            return `

                <a
                    class="year-link progress-overview-card"
                    href="${year}/"
                    data-progress-keys="${yearPaperKeys.join("|")}"
                    data-progress-total="${yearPaperKeys.length}"
                >

                    <div class="progress-overview-content">

                        <div class="progress-overview-title">
                            ${year}
                        </div>

                        <div
                            class="progress-overview-bar"
                        >

                            <div
                                class="progress-overview-fill account-progress-pending"
                                data-overview-progress-fill
                            ></div>

                        </div>

                        <div
                            class="progress-overview-label"
                            data-overview-progress-label
                            class="account-progress-pending"
                        >
                            0/${yearPaperKeys.length} papers completed
                        </div>

                    </div>

                </a>

            `;

        })
        .join("");

    return documentHTML(
        subject.name,

        `

            <div class="page-header">

                ${breadcrumbHTML([
                    { label: "subjects", href: "../" },
                    { label: subjectShortLabel(subjectKey, subject), current: true }
                ])}

                <h1>${subject.name} ${subject.code}</h1>

                <p>${subject.description}</p>

            </div>

            <div class="year-grid">

                ${links}

            </div>

            ${subjectQuickLinks()}

        `,

        1
    );
}


/* ============================================================
   BREADCRUMBS
   ============================================================ */

/*
    A sign up prompt for students without an account. Hidden until the
    shared script knows nobody is signed in, so members never see it.
*/
function signupTeaserHTML(title, text) {

    return `
            <aside class="cp-signup-banner" data-signup-teaser hidden>
                <div class="cp-signup-banner-text">
                    <p class="cp-signup-banner-title">${title}</p>
                    <p>${text}</p>
                </div>
                <div class="cp-signup-banner-actions">
                    <a class="cp-signup-banner-button" data-auth-link="signup" href="#">sign up free</a>
                    <a class="cp-signup-banner-login" data-auth-link="login" href="#">log in</a>
                </div>
            </aside>
    `;
}

function breadcrumbHTML(items) {

    return `
        <nav class="breadcrumbs" aria-label="breadcrumb">
            ${items
                .map((item, index) => `
                    ${
                        index > 0
                            ? `
                                <span class="breadcrumb-arrow" aria-hidden="true">
                                    ›
                                </span>
                            `
                            : ""
                    }

                    ${
                        item.current
                            ? `
                                <span class="breadcrumb-item current" aria-current="page">
                                    ${item.label}
                                </span>
                            `
                            : `
                                <a class="breadcrumb-item" href="${item.href}">
                                    ${item.label}
                                </a>
                            `
                    }
                `)
                .join("")}
        </nav>
    `;
}


/* ============================================================
   CATEGORY PAGE

   Generic for any categorized subject: renders the year grid
   for one component (e.g. mathematics/pure, physics/practical,
   computerscience/theory, psychology/specialist, economics/mcq).
   ============================================================ */

function generateCategoryPage(subjectKey, subject, categoryKey, years) {

    const categoryInfo = getCategoryInfo(subjectKey, categoryKey);
    const categoryName = categoryInfo ? categoryInfo[1] : categoryKey;
    const breadcrumbLabel =
        categoryInfo && categoryInfo[3] ? categoryInfo[3] : categoryKey;

    const links = Object.keys(years)
        .sort((a, b) => Number(b) - Number(a))
        .map(year => {

            const yearSessions =
                years[year] || {};

            const yearPaperKeys = [];

            for (const session of Object.values(yearSessions)) {

                for (const paper of Object.values(session.papers || {})) {

                    yearPaperKeys.push(
                        [
                            subject.code,
                            categoryKey || "",
                            year,
                            session.sessionCode,
                            paper.paper
                        ].join("-")
                    );

                }

            }

            return `

                <a
                    class="year-link progress-overview-card"
                    href="${year}/"
                    data-progress-keys="${yearPaperKeys.join("|")}"
                    data-progress-total="${yearPaperKeys.length}"
                >

                    <div class="progress-overview-content">

                        <div class="progress-overview-title">
                            ${year}
                        </div>

                        <div
                            class="progress-overview-bar"
                        >

                            <div
                                class="progress-overview-fill account-progress-pending"
                                data-overview-progress-fill
                            ></div>

                        </div>

                        <div
                            class="progress-overview-label"
                            data-overview-progress-label
                            class="account-progress-pending"
                        >
                            0/${yearPaperKeys.length} papers completed
                        </div>

                    </div>

                </a>

            `;

        })
        .join("");

    return documentHTML(
        categoryName,

        `

            <div class="page-header">

                ${breadcrumbHTML([
                    { label: "subjects", href: "../../" },
                    { label: subjectShortLabel(subjectKey, subject), href: "../" },
                    { label: breadcrumbLabel, current: true }
                ])}

                <h1>${categoryName}</h1>

                <p>${subject.name} ${subject.code}</p>

            </div>

            <div class="year-grid">

                ${links}

            </div>

        `,

        2
    );
}


/* ============================================================
   YEAR PAGE
   ============================================================ */

function generateYearPage(
    subjectKey,
    subject,
    categoryKey,
    year,
    sessions
) {

    const categoryInfo =
        categoryKey
            ? getCategoryInfo(
                subjectKey,
                categoryKey
            )
            : null;

    const categoryBreadcrumbLabel =
        categoryInfo &&
        categoryInfo[3]
            ? categoryInfo[3]
            : categoryKey;

    /*
        Categorized pages sit at:

        subject/category/year/
        depth = 3

        Uncategorized pages sit at:

        subject/year/
        depth = 2
    */
    const pageDepth =
        categoryKey
            ? 3
            : 2;

    const sessionCards =
        Object.entries(sessions)
            .map(
                (
                    [
                        folder,
                        session
                    ]
                ) => {

                    const slug =
                        sessionSlug(
                            session.sessionCode
                        );

                    const count =
                        Object.keys(
                            session.papers
                        ).length;

                    const sessionPaperKeys =
                        Object.values(
                            session.papers || {}
                        )
                            .map(
                                paper =>
                                    [
                                        subject.code,
                                        categoryKey || "",
                                        year,
                                        session.sessionCode,
                                        paper.paper
                                    ].join("-")
                            );

                    return `

                <a
                    class="year-session-card progress-overview-card"
                    href="${slug}/"
                    data-progress-keys="${sessionPaperKeys.join("|")}"
                    data-progress-total="${count}"
                >

                    <div class="year-session-left">

                        <div class="year-session-icon">

                            <img
                                class="card-icon-image"
                                src="${assetPath(
                                    "calendar.svg",
                                    pageDepth
                                )}"
                                alt=""
                            >

                        </div>

                        <div class="progress-overview-content">

                            <div class="year-session-name">
                                ${sessionName(
                                    session.sessionCode,
                                    year
                                )}
                            </div>

                            <div class="progress-overview-bar">

                                <div
                                    class="progress-overview-fill account-progress-pending"
                                    data-overview-progress-fill
                                ></div>

                            </div>

                            <div
                                class="progress-overview-label"
                                data-overview-progress-label
                            >
                                0/${count} papers completed
                            </div>

                        </div>

                    </div>

                    <div class="year-session-arrow">→</div>

                </a>

            `;

                }
            )
            .join("");

    return documentHTML(
        `${subject.name} ${year}`,

        `

            <div class="page-header">

                ${
                    categoryKey
                        ? breadcrumbHTML([
                            {
                                label: "subjects",
                                href: "../../../"
                            },
                            {
                                label:
                                    subjectShortLabel(
                                        subjectKey,
                                        subject
                                    ),
                                href: "../../"
                            },
                            {
                                label:
                                    categoryBreadcrumbLabel,
                                href: "../"
                            },
                            {
                                label:
                                    String(year),
                                current: true
                            }
                        ])
                        : breadcrumbHTML([
                            {
                                label: "subjects",
                                href: "../../"
                            },
                            {
                                label:
                                    subjectShortLabel(
                                        subjectKey,
                                        subject
                                    ),
                                href: "../"
                            },
                            {
                                label:
                                    String(year),
                                current: true
                            }
                        ])
                }

                <h1>
                    ${subject.name} ${year}
                </h1>

                <p>
                    ${subject.code}
                    · Choose a session to browse past papers.
                </p>

            </div>

            <div class="year-session-grid">

                ${sessionCards}

                <a
                    class="year-session-card"
                    href="all/"
                >

                    <div class="year-session-left">

                        <div class="year-session-icon">

                            <img
                                class="card-icon-image"
                                src="${assetPath(
                                    "stackofbooks.svg",
                                    pageDepth
                                )}"
                                alt=""
                            >

                        </div>

                        <div>

                            <div class="year-session-name">
                                See all
                            </div>

                            <div class="year-session-count">
                                ${
                                    Object.values(
                                        sessions
                                    ).reduce(
                                        (
                                            total,
                                            session
                                        ) =>
                                            total +
                                            Object.keys(
                                                session.papers
                                            ).length,
                                        0
                                    )
                                } papers
                            </div>

                        </div>

                    </div>

                    <div class="year-session-arrow">
                        →
                    </div>

                </a>

            </div>

        `,

        pageDepth
    );
}


/* ============================================================
   ALL PAPERS PAGE
   ============================================================ */

function sharedPaperInsertHref(
    subjectKey,
    paper,
    resourcePrefix
) {

    if (
        subjectKey !==
        "computer-science"
    ) {
        return null;
    }

    /*
        Computer Science Paper 2 uses
        one shared insert across all
        years and examination series.

        21, 22, 23 are all Paper 2
        variants, so the first digit
        identifies the paper.
    */
    const paperNumber =
        String(
            paper.paper || ""
        )
            .trim()
            .charAt(0);

    if (
        paperNumber !==
        "2"
    ) {
        return null;
    }

    return (
        resourcePrefix +
        "papers/computer-science/resources/9618_paper2_insert.pdf"
    );

}

/*
    Paper pages
    -----------

    Every question paper and mark scheme linked from a session page also
    gets its own viewer page at a clean address, e.g.
    physics/written/2024/may-june/9702-s24-qp-11/, which search engines
    can index (viewer/?file=... addresses all look like one page to them).
    paperViewerHref() records each one here as the session pages are
    built; writePaperPages() writes them at the end of the build.
*/
const PAPER_PAGES = new Map();

/*
    Paper details by code (9702_s24_qp_11), written to data/papers.json.
    The calendar button and "mark paper" link carry only the code
    (scheduler/?add=9702_s24_qp_11, mark/?paper=9702_s24_qp_11) and the
    page looks the rest up here, instead of packing every detail and
    the full PDF address into the link.
*/
const PAPER_DETAILS = {};

function schedulerHrefFor(resourcePrefix, details) {

    const code = String(details.code || "").toLowerCase();

    if (/^\d{4}_[msw]\d{2}_qp_\d+$/.test(code) && details.file) {

        if (!PAPER_DETAILS[code]) {
            PAPER_DETAILS[code] = {
                k: details.key,
                c: details.code,
                s: details.subject,
                n: String(details.paper),
                p: details.path,
                f: details.file
            };
        }

        return resourcePrefix + "scheduler/?add=" + code;
    }

    /* Anything without a standard code keeps the full link. */
    return resourcePrefix + "scheduler/?" + new URLSearchParams({
        key: details.key,
        code: details.code,
        subject: details.subject,
        paper: details.paper,
        path: details.path,
        file: details.file
    }).toString();
}

function paperPageSlug(file) {
    return String(file || "")
        .split("/").pop()
        .replace(/\.pdf$/i, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

function writePaperPages() {

    const redirects = {};

    for (const [file, entry] of PAPER_PAGES) {

        const depth = entry.path.split("/").filter(Boolean).length;
        const toRoot = "../".repeat(depth);
        const linkTo = other =>
            other && PAPER_PAGES.has(other)
                ? toRoot + PAPER_PAGES.get(other).path
                : null;

        const code = paperPageSlug(file).replace(/-/g, "_");
        const kind = /_ms_/i.test(code) ? "mark scheme" : "question paper";

        writeFile(
            path.join(DIST_DIR, ...entry.path.split("/").filter(Boolean), "index.html"),
            generatePdfReaderPage({
                depth,
                path: entry.path,
                params: entry.params,
                links: {
                    markScheme: linkTo(entry.params.markScheme),
                    questionPaper: linkTo(entry.params.questionPaper)
                },
                heading: `${code} ${kind}${entry.params.returnLabel ? " · " + entry.params.returnLabel : ""}`
            })
        );

        redirects[code] = entry.path;
    }

    /* Paper details for scheduler/?add= and mark/?paper= (see PAPER_DETAILS). */
    const base = pdfStorage.PDF_STORAGE_BASE + "/";
    const details = {};

    for (const [code, entry] of Object.entries(PAPER_DETAILS)) {
        const page = PAPER_PAGES.get(entry.f);
        /* Kept small: the session path, page and code are rebuilt from the key. */
        details[code] = {
            k: entry.k,
            s: entry.s,
            n: entry.n,
            p: entry.p.split("#")[0],
            f: entry.f.indexOf(base) === 0 ? "~" + entry.f.slice(base.length) : entry.f
        };
        if (entry.c !== code) details[code].c = entry.c;
        if (!page || page.path !== details[code].p + paperPageSlug(code) + "/") details[code].page = page ? page.path : "";
    }

    writeFile(
        path.join(DIST_DIR, "data", "papers.json"),
        JSON.stringify({ base, papers: details })
    );

    /* Lets server.js send old viewer/?file=... links to the paper's page. */
    writeFile(
        path.join(DIST_DIR, "data", "paper-pages.json"),
        JSON.stringify(redirects)
    );

    console.log(`Paper pages: ${PAPER_PAGES.size}`);
}

function paperViewerHref(
    file,
    gradeBoundary,
    pageDepth = 4,
    sourceFile = null,
    markScheme = null,
    questionPaper = null,
    returnTo = null,
    returnLabel = null,
    insertFile = null
) {

    const slug = paperPageSlug(file);
    const sessionPath = String(returnTo || "").split("#")[0];

    if (slug && /^[a-z0-9-]+(\/[a-z0-9-]+)*\/$/.test(sessionPath)) {

        const pagePath = sessionPath + slug + "/";

        if (!PAPER_PAGES.has(file)) {
            PAPER_PAGES.set(file, {
                path: pagePath,
                params: {
                    file,
                    gradeBoundary,
                    markScheme,
                    questionPaper,
                    returnTo: sessionPath,
                    returnLabel,
                    sourceFile,
                    insertFile
                }
            });
        }

        return "../".repeat(pageDepth) + PAPER_PAGES.get(file).path;
    }

    let href =
        "../".repeat(pageDepth) +
        "viewer/?file=" +
        encodeURIComponent(file);

    if (gradeBoundary) {

        href +=
            "&gradeBoundary=" +
            encodeURIComponent(
                gradeBoundary
            );

    }

    if (markScheme) {

        href +=
            "&markScheme=" +
            encodeURIComponent(
                markScheme
            );

    }

    if (questionPaper) {

        href +=
            "&questionPaper=" +
            encodeURIComponent(
                questionPaper
            );

    }

    if (returnTo) {
        href += "&returnTo=" + encodeURIComponent(returnTo);
    }

    if (returnLabel) {
        href += "&returnLabel=" + encodeURIComponent(returnLabel);
    }

    if (sourceFile) {

        href +=
            "&sourceFile=" +
            encodeURIComponent(sourceFile);

    }

    if (insertFile) {
        href += "&insertFile=" + encodeURIComponent(insertFile);
    }

    return href;
}


function sourceFileCardHTML(
    subjectKey,
    paper,
    resourcePrefix = "../../../../"
) {

    if (
        subjectKey !== "computer-science" ||
        !paper.sourceFile
    ) {
        return "";
    }

    const filename =
        paper.sourceFile
            .split("/")
            .pop();

    return `
        <div class="paper-card paper-source-card">

            <div>

                <h3>
                    Paper ${paper.paper} Source File
                </h3>

                <div class="paper-code">
                    ${filename}
                </div>

            </div>

            <div class="paper-actions">

                <a
                    class="paper-button"
                    href="${resourceHref(paper.sourceFile, resourcePrefix)}"
                    download
                >
                    download
                </a>

            </div>

        </div>
    `;
}


function generateAllPapersPage(
    subjectKey,
    subject,
    categoryKey,
    year,
    sessions
) {

    const categoryInfo =
        categoryKey
            ? getCategoryInfo(
                subjectKey,
                categoryKey
            )
            : null;

    const categoryBreadcrumbLabel =
        categoryInfo &&
        categoryInfo[3]
            ? categoryInfo[3]
            : categoryKey;

    const categoryDisplayName =
        categoryInfo
            ? categoryInfo[1]
            : categoryKey;

    /*
        Categorized:
            subject/category/year/all/
            depth = 4

        Uncategorized:
            subject/year/all/
            depth = 3
    */
    const pageDepth =
        categoryKey
            ? 4
            : 3;

    const resourcePrefix =
        "../".repeat(pageDepth);

    const groups =
        Object.entries(sessions)
            .sort(
                (a, b) =>
                    a[1].sessionCode.localeCompare(
                        b[1].sessionCode
                    )
            );

    const totalCount =
        groups.reduce(
            (
                total,
                [, session]
            ) =>
                total +
                Object.keys(
                    session.papers
                ).length,
            0
        );

    const groupHTML =
        groups
            .map(
                (
                    [
                        folder,
                        session
                    ]
                ) => {

                    const slug =
                        sessionSlug(
                            session.sessionCode
                        );

                    const papers =
                        Object.values(
                            session.papers
                        ).sort(
                            (
                                a,
                                b
                            ) =>
                                a.paper.localeCompare(
                                    b.paper,
                                    undefined,
                                    {
                                        numeric:
                                            true
                                    }
                                )
                        );

                    const cards =
                        papers
                            .map(
                                (
                                    paper,
                                    index
                                ) => {

                                    const paperStatusKey =
                                        [
                                            subject.code,
                                            categoryKey || "",
                                            year,
                                            session.sessionCode,
                                            paper.paper
                                        ].join("-");

const paperDisplayCode =
                                        paper.code ||
                                        `Paper ${paper.paper}`;

                                    const insertFile =
                                        paper.insert ||
                                        sharedPaperInsertHref(subjectKey, paper, "");

                                    const schedulerHref = schedulerHrefFor(resourcePrefix, {
                                        key: paperStatusKey,
                                        code: paperDisplayCode,
                                        subject: subject.name,
                                        paper: paper.paper,
                                        path: `${subjectKey}/${categoryKey ? categoryKey + "/" : ""}${year}/${slug}/#paper-${paper.code}`,
                                        file: paper.question || ""
                                    });

                                    return `

                                <div
                                    class="paper-card"
                                    id="paper-${paper.code}"
                                    data-paper-code="${String(
                                        paper.code || ""
                                    ).toLowerCase()}"
                                >

                                    <div>

                                        <h3>
                                            Paper ${paper.paper}
                                        </h3>

                                        <div class="paper-code">
                                            ${paperDisplayCode}
                                        </div>

                                    </div>

                                    <div class="paper-actions">

                                        <div
                                            class="paper-progress"
                                            data-paper-progress
                                        >

                                            <div class="paper-progress-loading"></div>

                                            <button
                                                type="button"
                                                class="paper-status account-data-pending"
                                                data-paper-key="${paperStatusKey}"
                                                onclick="
                                                    event.preventDefault();
                                                    event.stopPropagation();
                                                    togglePaperStatus(this);
                                                "
                                            >
                                                ☐ Mark as completed
                                            </button>

                                            <div
                                                class="paper-attempts account-data-pending"
                                                data-paper-attempts
                                            ></div>

                                        </div>

                                        ${
                                            paper.insert
                                                ? `
                                                    <a
                                                        class="paper-button"
                                                        href="${resourceHref(paper.insert, resourcePrefix)}"
                                                    >
                                                        Insert
                                                    </a>
                                                `
                                                : ""
                                        }

                                        ${
                                            sharedPaperInsertHref(
                                                subjectKey,
                                                paper,
                                                resourcePrefix
                                            )
                                                ? `
                                                    <a
                                                        class="paper-button"
                                                        href="${sharedPaperInsertHref(
                                                            subjectKey,
                                                            paper,
                                                            resourcePrefix
                                                        )}"
                                                    >
                                                        Insert
                                                    </a>
                                                `
                                                : ""
                                        }

                                                                                ${
                                            paper.question
                                                ? `
                                                    <a
                                                        class="paper-button primary"
                                                        href="${paperViewerHref(
                                                            paper.question,
                                                            session.gradeBoundary,
                                                            pageDepth,
                                                            paper.sourceFile,
                                                            paper.markScheme,
                                                            null,
                                                            `${subjectKey}/${categoryKey ? categoryKey + "/" : ""}${year}/${slug}/`,
                                                            sessionName(session.sessionCode, year).replace(" / ", "/"),
                                            insertFile
                                                            )}"
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                    >
                                                        Question Paper
                                                    </a>
                                                `
                                                : ""
                                        }
                                                                                ${
                                            paper.markScheme
                                                ? `
                                                    <a
                                                        class="paper-button"
                                                        href="${paperViewerHref(
                                                            paper.markScheme,
                                                            session.gradeBoundary,
                                                            pageDepth,
                                                            null,
                                                            null,
                                                            paper.question,
                                                            `${subjectKey}/${categoryKey ? categoryKey + "/" : ""}${year}/${slug}/`,
                                                            sessionName(session.sessionCode, year).replace(" / ", "/"),
                                            insertFile
                                                            )}"
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                    >
                                                        Mark Scheme
                                                    </a>
                                                `
                                                : ""
                                        }

                                        ${
                                            paper.examinerReport
                                                ? `
                                                    <a
                                                        class="paper-button"
                                                        href="${resourceHref(paper.examinerReport, resourcePrefix)}"
                                                    >
                                                        Examiner Report
                                                    </a>
                                                `
                                                : ""
                                        }

                                        <a
                                            class="paper-calendar-button"
                                            href="${schedulerHref}" rel="nofollow"
                                            title="schedule this paper"
                                            aria-label="schedule this paper"
                                        >
                                            <img
                                                src="${assetPath("calendar.svg", pageDepth)}"
                                                alt=""
                                                width="20"
                                                height="20"
                                            >
                                        </a>

                                    </div>

                                </div>

                            `;

                                }
                            )
                            .join("");

                    const sourceCards =
                        papers
                            .filter(
                                paper =>
                                    paper.sourceFile
                            )
                            .map(
                                paper =>
                                    sourceFileCardHTML(
                                        subjectKey,
                                        paper,
                                        resourcePrefix
                                    )
                            )
                            .join("");

                    return `

                    <div class="all-papers-session-group">

                        <h2 class="all-papers-session-title">
                            ${shortSessionName(
                                session.sessionCode
                            )}
                        </h2>

                        <div class="paper-list">
                            ${cards}
                        </div>

                        ${
                            sourceCards
                                ? `
                                    <div
                                        class="paper-list"
                                        style="margin-top: var(--space-3);"
                                    >
                                        ${sourceCards}
                                    </div>
                                `
                                : ""
                        }

                    </div>

                `;

                }
            )
            .join("");

    return documentHTML(
        `${subject.name} ${year} · All Papers`,

        `
            <div class="page-header">

                ${
                    categoryKey
                        ? breadcrumbHTML([
                            {
                                label: "subjects",
                                href: "../../../../"
                            },
                            {
                                label:
                                    subjectShortLabel(
                                        subjectKey,
                                        subject
                                    ),
                                href: "../../../"
                            },
                            {
                                label:
                                    categoryBreadcrumbLabel,
                                href: "../../"
                            },
                            {
                                label:
                                    String(year),
                                href: "../"
                            },
                            {
                                label: "all",
                                current: true
                            }
                        ])
                        : breadcrumbHTML([
                            {
                                label: "subjects",
                                href: "../../../"
                            },
                            {
                                label:
                                    subjectShortLabel(
                                        subjectKey,
                                        subject
                                    ),
                                href: "../../"
                            },
                            {
                                label:
                                    String(year),
                                href: "../"
                            },
                            {
                                label: "all",
                                current: true
                            }
                        ])
                }

                <h1>
                    all papers ${year}
                </h1>

                <p>
                    ${subject.name} ${subject.code}
                    ${
                        categoryKey
                            ? ` · ${categoryDisplayName}`
                            : ""
                    }
                    · ${totalCount} papers
                </p>

            </div>

            <div class="all-papers-list">
                ${groupHTML}
            </div>
        `,

        pageDepth
    );

}


/* ============================================================
   SESSION PAGE
   ============================================================ */

/* ============================================================
   HOME PAGE SEARCH CATALOG

   Every session page records its papers here while it is being
   generated. The home page search reads the result from
   data/search-catalog.json to suggest subjects, series, paper
   types and single papers, and to link straight to a session
   page or to a paper in the viewer.
   ============================================================ */

const HOME_SEARCH_SESSIONS = [];

/*
    What kind of paper a component is, from its paper number
    (the first digit of e.g. "12"). These are the words the
    search understands: "economics may june 2024 mcq".
*/
const PAPER_KINDS = {
    mathematics: { 1: "pure 1", 2: "pure 2", 3: "pure 3", 4: "mechanics", 5: "probability & statistics 1", 6: "probability & statistics 2" },
    physics: { 1: "mcq", 2: "written", 3: "practical", 4: "written", 5: "practical" },
    chemistry: { 1: "mcq", 2: "written", 3: "practical", 4: "written", 5: "practical" },
    biology: { 1: "mcq", 2: "written", 3: "practical", 4: "written", 5: "practical" },
    economics: { 1: "mcq", 2: "written", 3: "mcq", 4: "written" },
    "computer-science": { 1: "theory", 2: "programming", 3: "theory", 4: "programming" }
};

function paperKind(subjectKey, paperNumber) {

    const component = String(paperNumber || "").charAt(0);

    return (PAPER_KINDS[subjectKey] && PAPER_KINDS[subjectKey][component]) || "written";
}

function recordSearchSession(subjectKey, subject, categoryKey, year, session, papers) {

    const slug = sessionSlug(session.sessionCode);
    const sessionPath = `${subjectKey}/${categoryKey ? categoryKey + "/" : ""}${year}/${slug}/`;

    /*
        Only the viewer's parameters are stored; home.js rebuilds the
        viewer link from them in the same order as paperViewerHref.
    */
    HOME_SEARCH_SESSIONS.push({
        s: subjectKey,
        y: Number(year),
        se: session.sessionCode.charAt(0).toLowerCase(),
        p: sessionPath,
        l: sessionName(session.sessionCode, year).replace(" / ", "/"),
        g: session.gradeBoundary || "",
        papers: papers
            .filter(paper => paper.question)
            .map(paper => {
                const entry = {
                    n: String(paper.paper),
                    code: String(paper.code || "").toLowerCase(),
                    k: paperKind(subjectKey, paper.paper),
                    q: paper.question
                };
                const insertFile = paper.insert || sharedPaperInsertHref(subjectKey, paper, "");
                if (paper.markScheme) entry.m = paper.markScheme;
                if (paper.sourceFile) entry.f = paper.sourceFile;
                if (insertFile) entry.i = insertFile;
                return entry;
            })
    });
}

function writeSearchCatalog(subjects) {

    /* Shorten the shared start of every PDF address to "~". */
    const base = pdfStorage.PDF_STORAGE_BASE + "/";
    const shorten = value => (typeof value === "string" && value.indexOf(base) === 0 ? "~" + value.slice(base.length) : value);

    for (const session of HOME_SEARCH_SESSIONS) {
        session.g = shorten(session.g);
        for (const paper of session.papers) {
            for (const field of ["q", "m", "f", "i"]) {
                if (paper[field]) paper[field] = shorten(paper[field]);
            }
        }
    }

    /* Grade threshold PDFs by session, e.g. "9702_s24": "papers/gradethresholds/9702_s24_gt.pdf". */
    const thresholds = {};

    (function findThresholds(dir) {
        if (!fs.existsSync(dir)) return;
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                findThresholds(full);
                continue;
            }
            const match = entry.name.match(/^(\d{4})_([msw]\d{2})_gt\.pdf$/i);
            if (match) {
                thresholds[(match[1] + "_" + match[2]).toLowerCase()] = path.relative(ROOT, full).split(path.sep).join("/");
            }
        }
    })(PAPERS_DIR);

    const catalog = {
        base,
        thresholds,
        subjects: Object.fromEntries(
            Object.entries(subjects).map(([key, subject]) => [
                key,
                { name: String(subject.name).toLowerCase(), code: String(subject.code) }
            ])
        ),
        sessions: HOME_SEARCH_SESSIONS
    };

    writeFile(
        path.join(DIST_DIR, "data", "search-catalog.json"),
        JSON.stringify(catalog)
    );

    return catalog;
}

function generateSessionPage(
    subjectKey,
    subject,
    categoryKey,
    year,
    session
) {

    const title =
        sessionName(
            session.sessionCode,
            year
        );

    const categoryInfo =
        categoryKey
            ? getCategoryInfo(
                subjectKey,
                categoryKey
            )
            : null;

    const categoryBreadcrumbLabel =
        categoryInfo &&
        categoryInfo[3]
            ? categoryInfo[3]
            : categoryKey;

    const categoryDisplayName =
        categoryInfo
            ? categoryInfo[1]
            : categoryKey;

    /*
        Categorized:
            subject/category/year/session/
            depth = 4

        Uncategorized:
            subject/year/session/
            depth = 3
    */
    const pageDepth =
        categoryKey
            ? 4
            : 3;

    const resourcePrefix =
        "../".repeat(pageDepth);

    const slug =
        sessionSlug(
            session.sessionCode
        );

    const papers =
        Object.values(
            session.papers
        ).sort(
            (a, b) =>
                a.paper.localeCompare(
                    b.paper,
                    undefined,
                    {
                        numeric:
                            true
                    }
                )
        );

    recordSearchSession(subjectKey, subject, categoryKey, year, session, papers);

    const cards =
        papers
            .map(
                (
                    paper,
                    index
                ) => {

                    const currentGroup =
                        String(
                            paper.paper
                        ).charAt(0);

                    const previousGroup =
                        index > 0
                            ? String(
                                papers[
                                    index - 1
                                ].paper
                            ).charAt(0)
                            : null;

                    const groupBreak =
                        index > 0 &&
                        currentGroup !==
                            previousGroup;

                    const paperStatusKey =
                        [
                            subject.code,
                            categoryKey || "",
                            year,
                            session.sessionCode,
                            paper.paper
                        ].join("-");

const paperDisplayCode =
                        paper.code ||
                        `Paper ${paper.paper}`;

                    const insertFile =
                        paper.insert ||
                        sharedPaperInsertHref(subjectKey, paper, "");

                    const schedulerHref = schedulerHrefFor(resourcePrefix, {
                                        key: paperStatusKey,
                                        code: paperDisplayCode,
                                        subject: subject.name,
                                        paper: paper.paper,
                                        path: `${subjectKey}/${categoryKey ? categoryKey + "/" : ""}${year}/${slug}/#paper-${paper.code}`,
                                        file: paper.question || ""
                                    });

                    return `

                <div
                    class="paper-card ${
                        groupBreak
                            ? "group-break"
                            : ""
                    }"
                    id="paper-${paper.code}"
                    data-paper-code="${String(
                        paper.code || ""
                    ).toLowerCase()}"
                >

                    <div>

                        <h3>
                            Paper ${paper.paper}
                        </h3>

                        <div class="paper-code">
                            ${paperDisplayCode}
                        </div>

                    </div>

                    <div class="paper-actions">

                        <div
                            class="paper-progress"
                            data-paper-progress
                        >

                            <div class="paper-progress-loading"></div>

                            <button
                                type="button"
                                class="paper-status account-data-pending"
                                data-paper-key="${paperStatusKey}"
                                onclick="
                                    event.preventDefault();
                                    event.stopPropagation();
                                    togglePaperStatus(this);
                                "
                            >
                                ☐ Mark as completed
                            </button>

                            <div
                                class="paper-attempts account-data-pending"
                                data-paper-attempts
                            ></div>

                        </div>

                        ${
                            paper.insert
                                ? `
                                    <a
                                        class="paper-button"
                                        href="${resourceHref(paper.insert, resourcePrefix)}"
                                    >
                                        Insert
                                    </a>
                                `
                                : ""
                        }

                        ${
                            sharedPaperInsertHref(
                                subjectKey,
                                paper,
                                resourcePrefix
                            )
                                ? `
                                    <a
                                        class="paper-button"
                                        href="${sharedPaperInsertHref(
                                            subjectKey,
                                            paper,
                                            resourcePrefix
                                        )}"
                                    >
                                        Insert
                                    </a>
                                `
                                : ""
                        }

                                                ${
                            paper.question
                                ? `
                                    <a
                                        class="paper-button primary"
                                        href="${paperViewerHref(
                                            paper.question,
                                            session.gradeBoundary,
                                            pageDepth,
                                            paper.sourceFile,
                                            paper.markScheme,
                                            null,
                                            `${subjectKey}/${categoryKey ? categoryKey + "/" : ""}${year}/${slug}/`,
                                            sessionName(session.sessionCode, year).replace(" / ", "/"),
                            insertFile
                                            )}"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        Question Paper
                                    </a>
                                `
                                : ""
                        }
                                                ${
                            paper.markScheme
                                ? `
                                    <a
                                        class="paper-button"
                                        href="${paperViewerHref(
                                            paper.markScheme,
                                            session.gradeBoundary,
                                            pageDepth,
                                            null,
                                            null,
                                            paper.question,
                                            `${subjectKey}/${categoryKey ? categoryKey + "/" : ""}${year}/${slug}/`,
                                            sessionName(session.sessionCode, year).replace(" / ", "/"),
                            insertFile
                                            )}"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        Mark Scheme
                                    </a>
                                `
                                : ""
                        }

                        ${
                            paper.sourceFile
                                ? `
                                    <a
                                        class="paper-button"
                                        href="${resourceHref(paper.sourceFile, resourcePrefix)}"
                                        download
                                    >
                                        Source Files
                                    </a>
                                `
                                : ""
                        }

                        ${
                            paper.examinerReport
                                ? `
                                    <a
                                        class="paper-button"
                                        href="${resourceHref(paper.examinerReport, resourcePrefix)}"
                                    >
                                        Examiner Report
                                    </a>
                                `
                                : ""
                        }

                        <a
    class="paper-calendar-button"
    href="${schedulerHref}" rel="nofollow"
    title="schedule this paper"
    aria-label="schedule this paper"
>
    <img
        src="${assetPath("calendar.svg", pageDepth)}"
        alt=""
        width="20"
        height="20"
    >
</a>

                    </div>

                </div>

            `;

                }
            )
            .join("");

    return documentHTML(
        title,

        `

            <div class="page-header">

                ${
                    categoryKey
                        ? breadcrumbHTML([
                            {
                                label: "subjects",
                                href: "../../../../"
                            },
                            {
                                label:
                                    subjectShortLabel(
                                        subjectKey,
                                        subject
                                    ),
                                href: "../../../"
                            },
                            {
                                label:
                                    categoryBreadcrumbLabel,
                                href: "../../"
                            },
                            {
                                label:
                                    String(year),
                                href: "../"
                            },
                            {
                                label:
                                    shortSessionName(
                                        session.sessionCode
                                    ),
                                current: true
                            }
                        ])
                        : breadcrumbHTML([
                            {
                                label: "subjects",
                                href: "../../../"
                            },
                            {
                                label:
                                    subjectShortLabel(
                                        subjectKey,
                                        subject
                                    ),
                                href: "../../"
                            },
                            {
                                label:
                                    String(year),
                                href: "../"
                            },
                            {
                                label:
                                    shortSessionName(
                                        session.sessionCode
                                    ),
                                current: true
                            }
                        ])
                }

                <h1>
                    ${title}
                </h1>

                <p>
                    ${subject.name}
                    ${subject.code}
                    ${
                        categoryKey
                            ? ` · ${categoryDisplayName}`
                            : ""
                    }
                </p>

            </div>

            ${signupTeaserHTML(
                "sign up to track your past papers",
                "tick off papers as you finish them, log your scores and plan the rest on your own calendar. it's free."
            )}

            <div class="paper-list">

                ${cards}

            </div>

        `,

        pageDepth
    );
}


/* ============================================================
   NATIVE PDF VIEWER PAGE
   ============================================================ */


/* ============================================================
   NATIVE PDF VIEWER PAGE
   ============================================================ */

function generatePdfReaderPage(paperPage = null) {

    /*
        paperPage (for a clean paper address): { depth, path, params,
        links, heading }. Its settings are handed to the viewer script
        in window.CASHEW_VIEWER instead of the address's ?query.
    */
    const viewerConfig = paperPage
        ? `<script>window.CASHEW_VIEWER = ${JSON.stringify({
            params: new URLSearchParams(
                Object.entries(paperPage.params).filter(([, value]) => value)
            ).toString(),
            path: paperPage.path,
            links: paperPage.links
        }).replace(/</g, "\\u003c")};</script>`
        : "";

    /*
        Real links in the HTML for crawlers and no-JS readers; the viewer
        script still sets them again (and hides what doesn't apply).
    */
    const toRoot = paperPage ? "../".repeat(paperPage.depth) : "";
    const attr = value => String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;");
    const sessionNames = { "february-march": "feb/mar", "may-june": "may/june", "october-november": "oct/nov" };
    const backParts = paperPage ? String(paperPage.params.returnTo || "").split("/").filter(Boolean) : [];
    const backLabel = backParts.length >= 2 && sessionNames[backParts[backParts.length - 1]]
        ? sessionNames[backParts[backParts.length - 1]] + " " + backParts[backParts.length - 2]
        : "back";
    const backHref = paperPage && paperPage.params.returnTo ? toRoot + paperPage.params.returnTo : "#";
    const resourceHref = value =>
        !value ? "#" : /^https?:\/\//.test(value) ? value : toRoot + value;
    const markSchemeHref = paperPage && paperPage.links.markScheme ? paperPage.links.markScheme : "#";
    const questionPaperHref = paperPage && paperPage.links.questionPaper ? paperPage.links.questionPaper : "#";
    const insertHref = paperPage ? resourceHref(paperPage.params.insertFile) : "#";
    const sourceHref = paperPage ? resourceHref(paperPage.params.sourceFile) : "#";

    const html = documentHTML(
        "PDF Viewer",
        `
            ${viewerConfig}
            <div class="native-pdf-page pdf-v2">
            ${paperPage ? `<h1 class="sr-only">${paperPage.heading}</h1>` : ""}

                <div class="pdf-bar">

                    <div class="pdf-bar-start">

                        <a class="pdf-back" id="nativePdfReturn" href="${attr(backHref)}">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M15 18l-6-6 6-6"/></svg>
                            <span class="pdf-back-text">${backLabel}</span>
                        </a>

                        <span class="pdf-code" id="nativePdfCode">${paperPage ? paperPageSlug(paperPage.params.file).replace(/-/g, "_") : ""}</span>

                    </div>

                    <div class="pdf-switch" id="nativePdfSwitch" role="group" aria-label="document">

                        <span class="pdf-switch-item" id="nativePdfQuestionPaperItem">
                            <a class="pdf-switch-option" id="nativePdfQuestionPaper" href="${attr(questionPaperHref)}">question paper</a>
                            <a class="pdf-newtab" id="nativePdfQuestionPaperNewTab" href="${attr(questionPaperHref)}" target="_blank" rel="noopener noreferrer" title="open question paper in a new tab" aria-label="open question paper in a new tab"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 4h6v6"/><path d="M20 4l-8 8"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg></a>
                        </span>

                        <span class="pdf-switch-option is-current" id="nativePdfCurrent" aria-current="page">question paper</span>

                        <span class="pdf-switch-item" id="nativePdfMarkSchemeItem">
                            <a class="pdf-switch-option" id="nativePdfMarkScheme" href="${attr(markSchemeHref)}">mark scheme</a>
                            <a class="pdf-newtab" id="nativePdfMarkSchemeNewTab" href="${attr(markSchemeHref)}" target="_blank" rel="noopener noreferrer" title="open mark scheme in a new tab" aria-label="open mark scheme in a new tab"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 4h6v6"/><path d="M20 4l-8 8"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg></a>
                        </span>

                    </div>

                    <div class="pdf-bar-end">

                        <a class="pdf-tool" id="nativePdfInsert" href="${attr(insertHref)}">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/><path d="M10 12h5M10 16h5"/></svg>
                            <span>insert</span>
                        </a>

                        <a class="pdf-tool" id="nativePdfSourceFile" href="${attr(sourceHref)}" download>
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/></svg>
                            <span>source files</span>
                        </a>

                        <button type="button" class="pdf-tool" id="nativePdfMark">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12l4 4 10-10"/></svg>
                            <span>mark paper</span>
                        </button>

                        <button type="button" class="pdf-tool" id="nativePdfGradeBoundaries" aria-controls="nativePdfGradeBoundariesPanel" aria-expanded="false">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 20V10M12 20V4M19 20v-7"/></svg>
                            <span>grade boundaries</span>
                        </button>

                        <a class="pdf-tool pdf-tool-icon" id="nativePdfFullscreen" href="#" target="_blank" rel="noopener noreferrer" aria-label="open the pdf in a new tab" title="open the pdf in a new tab">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 4h6v6"/><path d="M20 4l-8 8"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>
                        </a>

                    </div>

                </div>

                <section
                    class="native-pdf-grade-boundaries-panel"
                    id="nativePdfGradeBoundariesPanel"
                    aria-live="polite"
                    hidden
                >
                    <div class="native-pdf-grade-boundaries-heading">
                        <div>
                            <p
                                class="native-pdf-grade-boundaries-session"
                                id="nativePdfGradeBoundariesSession"
                            ></p>
                            <p
                                class="native-pdf-grade-boundaries-component"
                                id="nativePdfGradeBoundariesComponent"
                            >Component thresholds</p>
                        </div>

                        <button
                            type="button"
                            class="native-pdf-grade-boundaries-close"
                            id="nativePdfGradeBoundariesClose"
                        >
                            close
                        </button>
                    </div>

                    <div id="nativePdfGradeBoundariesContent"></div>
                    ${paperPage ? "<!--threshold-series-link-->" : ""}
                </section>

                <div class="native-pdf-window">

                    <iframe
                        id="nativePdfFrame"
                        title="pdf viewer"
                        src="about:blank"
                    ></iframe>

                </div>
                ${paperPage ? "<!--paper-facts-->" : ""}

            </div>

            <script>
(function () {

    /* Set on clean paper pages; absent on viewer/?file=... */
    const paperPage = window.CASHEW_VIEWER || null;

    const params =
        new URLSearchParams(
            paperPage ? paperPage.params : window.location.search
        );

    /* The site root, relative to this page ("../" on viewer/). */
    const siteRoot = document.body.dataset.searchPrefix || "../";

    /*
        Short links write the PDF storage address as "~"
        (viewer/?file=~papers/...pdf); expand it back here.
    */
    ["file", "markScheme", "questionPaper", "insertFile", "sourceFile", "gradeBoundary"].forEach(name => {
        const value = params.get(name);
        if (value && value.charAt(0) === "~" && window.cashewPdf && window.cashewPdf.storageBase) {
            params.set(name, window.cashewPdf.storageBase + "/" + value.slice(1));
        }
    });

    const fileParam =
        params.get("file");

    const gradeBoundaryParam =
        params.get("gradeBoundary");

    const sourceFileParam =
        params.get("sourceFile");

    const insertFileParam =
        params.get("insertFile");

    const markSchemeParam =
        params.get("markScheme");

    const questionPaperParam =
    params.get("questionPaper");

    const returnToParam =
        params.get("returnTo");

    const returnLabelParam =
        params.get("returnLabel");

    /*
        Remember the last question paper opened, for the home page's
        "pick up where you left off" card. Stored on this device,
        per account.
    */
    (async function rememberLastPaper() {

        try {

            if (!fileParam || questionPaperParam || typeof getCurrentUser !== "function") {
                return;
            }

            const name = decodeURIComponent(String(fileParam).split("/").pop() || "");
            const match = name.match(/^(\\d{4})_([msw]\\d{2})_qp_(\\d{2})\\.pdf$/i);

            if (!match) {
                return;
            }

            const user = await getCurrentUser();

            if (!user) {
                return;
            }

            const parts = String(returnToParam || "").split("/").filter(Boolean);
            const category = parts.length >= 4 ? parts[1] : "";
            const year = "20" + match[2].slice(1);

            window.localStorage.setItem(
                "cashewpapers:last-paper:" + user.id,
                JSON.stringify({
                    code: name.replace(/\\.pdf$/i, "").toLowerCase(),
                    label: String(returnLabelParam || "").toLowerCase(),
                    paperKey: [match[1], category, year, match[2].toLowerCase(), match[3]].join("-"),
                    href: paperPage ? paperPage.path : "viewer/" + window.location.search,
                    openedAt: new Date().toISOString()
                })
            );

        } catch (error) {

            console.warn("cashewpapers: unable to remember the last paper", error);

        }

    })();

    const frame =
        document.getElementById(
            "nativePdfFrame"
        );

    const fullscreen =
        document.getElementById(
            "nativePdfFullscreen"
        );

    /*
        Browsers ignore "fit to width" hints unevenly (Chrome shows the
        whole page, small). An exact zoom works everywhere: the frame's
        width over an A4 page's width (794px at 100%), less room for
        the scrollbar and margins.
    */
    function fitWidthHash() {
        const width = frame ? frame.clientWidth : 0;
        if (!width) return "#page=1&view=FitH";
        const zoom = Math.max(50, Math.min(250, Math.floor(((width - 48) / 794) * 100)));
        return "#page=1&zoom=" + zoom;
    }

    /* The paper's code and what kind of document is showing. */
    (function labelDocument() {

        const name = decodeURIComponent(String(fileParam || "").split("/").pop() || "").replace(/\.(pdf)$/i, "");
        const code = document.getElementById("nativePdfCode");
        const current = document.getElementById("nativePdfCurrent");

        if (code) code.textContent = name.toLowerCase();

        let kind = "pdf";
        if (/_qp_/i.test(name)) kind = "question paper";
        else if (/_ms_/i.test(name)) kind = "mark scheme";
        else if (/_in_|insert/i.test(name)) kind = "insert";
        else if (/_gt$/i.test(name)) kind = "grade thresholds";
        else if (/_er$/i.test(name)) kind = "examiner report";

        if (current) {
            current.textContent = kind;
            /* Mark schemes sit to the right of the question paper. */
            current.style.order = kind === "mark scheme" ? "2" : "1";
        }

        /* Paper pages keep their descriptive title for search engines. */
        if (name && !window.CASHEW_VIEWER) document.title = name.toLowerCase() + " · cashew papers";
    })();

    const pdfPage =
        document.querySelector(
            ".native-pdf-page"
        );

    const returnButton =
        document.getElementById(
            "nativePdfReturn"
        );

    const markButton =
        document.getElementById(
            "nativePdfMark"
        );

    const markSchemeButton =
        document.getElementById(
            "nativePdfMarkScheme"
        );

    const questionPaperButton =
    document.getElementById(
        "nativePdfQuestionPaper"
    );

    const sourceFileButton =
        document.getElementById(
            "nativePdfSourceFile"
        );

    const insertButton =
        document.getElementById(
            "nativePdfInsert"
        );

    const gradeBoundariesButton =
        document.getElementById(
            "nativePdfGradeBoundaries"
        );

    const gradeBoundariesPanel =
        document.getElementById(
            "nativePdfGradeBoundariesPanel"
        );

    const gradeBoundariesSession =
        document.getElementById(
            "nativePdfGradeBoundariesSession"
        );

    const gradeBoundariesComponent =
        document.getElementById(
            "nativePdfGradeBoundariesComponent"
        );

    const gradeBoundariesContent =
        document.getElementById(
            "nativePdfGradeBoundariesContent"
        );

    const gradeBoundariesClose =
        document.getElementById(
            "nativePdfGradeBoundariesClose"
        );

    let gradeBoundaryDatabasePromise = null;


    function hideMarkButton() {

        if (markButton) {
            markButton.style.display =
                "none";
        }

    }


    function hideMarkSchemeButton() {

        if (markSchemeButton) {
            markSchemeButton.style.display =
                "none";
            markSchemeButton.parentElement.hidden = true;
        }

    }

    function hideQuestionPaperButton() {

    if (questionPaperButton) {
        questionPaperButton.style.display =
            "none";
        questionPaperButton.parentElement.hidden = true;
    }

}


    function hideInsertButton() {
        if (insertButton) insertButton.style.display = "none";
    }

    function hideSourceFileButton() {

        if (sourceFileButton) {
            sourceFileButton.style.display =
                "none";
        }

    }

    function hideGradeBoundariesButton() {

        if (gradeBoundariesButton) {
            gradeBoundariesButton.style.display =
                "none";
        }

    }


    if (!fileParam) {

        hideMarkButton();
        hideMarkSchemeButton();
        hideSourceFileButton();
        hideInsertButton();
        hideGradeBoundariesButton();

        return;

    }


    let decodedFile = "";
    let questionPaperUrl = "";


    try {

        decodedFile =
            decodeURIComponent(
                fileParam
            );

        /* Local paths resolve from the site root; storage URLs are absolute. */
        questionPaperUrl =
            window.cashewPdf.resourceUrl(
                decodedFile,
                siteRoot
            );

        if (fullscreen) {
            fullscreen.href = questionPaperUrl;
        }

        if (frame) {

            window.cashewPdf
                .loadIntoFrame(
                    frame,
                    questionPaperUrl,
                    fitWidthHash()
                )
                .then(displayedUrl => {
                    if (fullscreen) {
                        fullscreen.href = displayedUrl;
                    }
                });

        }

        if (returnButton && returnToParam) {
            returnButton.href = new URL(
                siteRoot + decodeURIComponent(returnToParam),
                window.location.href
            ).href;
            /* Short links leave out returnLabel; work it out from the path. */
            const derivedLabel = (function () {
                const parts = decodeURIComponent(returnToParam).split("/").filter(Boolean);
                const names = { "february-march": "feb/mar", "may-june": "may/june", "october-november": "oct/nov" };
                const session = parts[parts.length - 1];
                const year = parts[parts.length - 2];
                return names[session] && /^\\d{4}$/.test(year) ? names[session] + " " + year : "";
            })();
            const seriesLabel = String(returnLabelParam || derivedLabel || "paper list")
                .replace(/\\s*\\/\\s*/g, "/")
                .replace(/^February\\/March/i, "feb/mar")
                .replace(/^May\\/June/i, "may/june")
                .replace(/^October\\/November/i, "oct/nov")
                .toLowerCase();

            const backText = returnButton.querySelector(".pdf-back-text");
            if (backText) {
                backText.textContent = seriesLabel;
            } else {
                returnButton.textContent = "← back to " + seriesLabel;
            }
            returnButton.setAttribute(
                "aria-label",
                "back to " + seriesLabel
            );
            returnButton.classList.add("native-pdf-return-ready");
        }

    } catch (error) {

        console.error(
            "cashewpapers: unable to load question paper",
            error
        );

        hideMarkButton();
        hideMarkSchemeButton();
        hideSourceFileButton();
        hideGradeBoundariesButton();

        return;

    }


    /*
       Mark scheme button.

       The question-paper viewer receives the mark-scheme
       path through the markScheme query parameter.
    */

    function preserveViewerReturnContext(target) {
    const url = new URL(target, window.location.href);
    if (returnToParam) url.searchParams.set("returnTo", returnToParam);
    if (returnLabelParam) url.searchParams.set("returnLabel", returnLabelParam);
    return url.pathname + url.search + url.hash;
}

/*
   Mark scheme button.

   This appears when the current document is a
   question paper and a matching mark scheme exists.
*/

if (
    markSchemeButton &&
    markSchemeParam
) {

    try {

        const markSchemeUrl =
            "./?file=" +
            encodeURIComponent(
                markSchemeParam
            ) +
            "&questionPaper=" +
            encodeURIComponent(
                decodedFile
            ) +
            (insertFileParam ? "&insertFile=" + encodeURIComponent(insertFileParam) : "");

        markSchemeButton.href =
            paperPage && paperPage.links && paperPage.links.markScheme
                ? paperPage.links.markScheme
                : preserveViewerReturnContext(markSchemeUrl);
        document.getElementById("nativePdfMarkSchemeNewTab").href = markSchemeButton.href;

    } catch (error) {

        console.error(
            "cashewpapers: unable to load mark scheme",
            error
        );

        hideMarkSchemeButton();

    }

} else {

    hideMarkSchemeButton();

}


/*
   Question paper button.

   This appears when the current document is a
   mark scheme and the matching question paper exists.
*/

if (questionPaperButton) {

    try {

        /*
           Older viewer tabs may open a mark scheme without
           the questionPaper query parameter. Cambridge paper
           filenames use the same identifier for both files,
           so infer the matching question paper as a fallback.
        */
        const matchingQuestionPaper =
            questionPaperParam ||
            decodedFile.replace(
                /_ms_(?=[^/]+\.pdf$)/i,
                "_qp_"
            );

        if (
            !matchingQuestionPaper ||
            matchingQuestionPaper === decodedFile
        ) {

            hideQuestionPaperButton();

        } else {

            const questionPaperTarget =
                "./?file=" +
                encodeURIComponent(matchingQuestionPaper) +
                "&markScheme=" +
                encodeURIComponent(decodedFile) +
                (insertFileParam ? "&insertFile=" + encodeURIComponent(insertFileParam) : "");

            questionPaperButton.href =
                paperPage && paperPage.links && paperPage.links.questionPaper
                    ? paperPage.links.questionPaper
                    : preserveViewerReturnContext(questionPaperTarget);
            document.getElementById("nativePdfQuestionPaperNewTab").href = questionPaperButton.href;

            questionPaperButton.style.display =
                "inline-flex";

        }

    } catch (error) {

        console.error(
            "cashewpapers: unable to load question paper",
            error
        );

        hideQuestionPaperButton();

    }

} else {

    hideQuestionPaperButton();

}


    /*
       Source files are supplied only by matching
       Computer Science question-paper links.
    */

    if (
        sourceFileButton &&
        sourceFileParam
    ) {

        try {

            sourceFileButton.href =
                window.cashewPdf.resourceUrl(
                    decodeURIComponent(
                        sourceFileParam
                    ),
                    siteRoot
                );

        } catch (error) {

            console.error(
                "cashewpapers: unable to load source file",
                error
            );

            hideSourceFileButton();

        }

    } else {

        hideSourceFileButton();

    }


    /*
       Insert button. Only shown when this paper has a matching insert.
    */
    if (insertButton && insertFileParam) {
        try {
            insertButton.href = window.cashewPdf.resourceUrl(decodeURIComponent(insertFileParam), siteRoot);
        } catch (error) {
            console.error("cashewpapers: unable to load insert", error);
            hideInsertButton();
        }
    } else {
        hideInsertButton();
    }

    /*
       Grade boundaries.

       The PDF filename identifies the syllabus, session and component.
       The generated JSON contains the validated component thresholds
       extracted during the website build.
    */

    function getGradeBoundaryPaperInfo(file) {

        const filename =
            String(file || "").split("/").pop() || "";

        const match =
            filename.match(
                /^(\\d{4})_([msw]\\d{2})_(?:qp|ms)_(\\d+)\\.pdf$/i
            );

        if (!match) {
            return null;
        }

        return {
            syllabusCode: match[1],
            sessionCode: match[2].toLowerCase(),
            componentNumber: match[3]
        };

    }

    async function loadGradeBoundaryDatabase() {

        if (!gradeBoundaryDatabasePromise) {

            gradeBoundaryDatabasePromise =
                fetch(siteRoot + "data/grade-boundaries.json")
                    .then(response => {

                        if (!response.ok) {
                            throw new Error(
                                "Grade boundary data could not be loaded."
                            );
                        }

                        return response.json();

                    })
                    .catch(error => {

                        gradeBoundaryDatabasePromise = null;
                        throw error;

                    });

        }

        return await gradeBoundaryDatabasePromise;

    }

    function showGradeBoundaryMessage(message) {

        if (!gradeBoundariesContent) {
            return;
        }

        const paragraph =
            document.createElement("p");

        paragraph.className =
            "native-pdf-grade-boundaries-message";

        paragraph.textContent =
            message;

        gradeBoundariesContent.replaceChildren(
            paragraph
        );

    }

    function renderGradeBoundaryTable(record, componentNumber, component) {

        if (gradeBoundariesSession) {
            gradeBoundariesSession.textContent =
                record.subjectName + " · " + record.session;
        }

        if (gradeBoundariesComponent) {
            gradeBoundariesComponent.textContent =
                "Component " + componentNumber +
                " · Maximum raw mark: " + component.maximumMark;
        }

        const table =
            document.createElement("table");

        table.className =
            "native-pdf-grade-boundaries-table";

        const head =
            document.createElement("thead");

        const headRow =
            document.createElement("tr");

        const body =
            document.createElement("tbody");

        const markRow =
            document.createElement("tr");

        ["A", "B", "C", "D", "E"].forEach(grade => {

            const cell =
                document.createElement("th");

            cell.scope = "col";
            cell.textContent = grade;
            headRow.appendChild(cell);

            const markCell =
                document.createElement("td");

            markCell.textContent =
                String(component.grades[grade]);

            markRow.appendChild(markCell);

        });

        head.appendChild(headRow);
        body.appendChild(markRow);
        table.appendChild(head);
        table.appendChild(body);

        if (gradeBoundariesContent) {
            gradeBoundariesContent.replaceChildren(table);
        }

    }

    async function openGradeBoundaries() {

        if (
            !gradeBoundariesPanel ||
            !gradeBoundariesContent
        ) {
            return;
        }

        gradeBoundariesPanel.hidden = false;

        if (gradeBoundariesButton) {
            gradeBoundariesButton.setAttribute(
                "aria-expanded",
                "true"
            );
        }

        if (gradeBoundariesContent.dataset.loaded === "true") {
            return;
        }

        showGradeBoundaryMessage("Loading grade boundaries...");

        const paperInfo =
            getGradeBoundaryPaperInfo(decodedFile);

        if (!paperInfo) {

            showGradeBoundaryMessage(
                "Grade boundaries are not available for this paper format."
            );

            gradeBoundariesContent.dataset.loaded = "true";
            return;

        }

        try {

            const database =
                await loadGradeBoundaryDatabase();

            const key =
                paperInfo.syllabusCode + "_" +
                paperInfo.sessionCode;

            const record =
                database.gradeBoundaries &&
                database.gradeBoundaries[key];

            if (!record) {

                showGradeBoundaryMessage(
                    "Grade boundaries are not available for this examination session yet."
                );

                gradeBoundariesContent.dataset.loaded = "true";
                return;

            }

            const component =
                record.components &&
                record.components[paperInfo.componentNumber];

            if (!component) {

                showGradeBoundaryMessage(
                    "No threshold row was found for Component " +
                    paperInfo.componentNumber + "."
                );

                gradeBoundariesContent.dataset.loaded = "true";
                return;

            }

            renderGradeBoundaryTable(
                record,
                paperInfo.componentNumber,
                component
            );

            gradeBoundariesContent.dataset.loaded = "true";

        } catch (error) {

            console.error(
                "cashewpapers: unable to load grade boundaries",
                error
            );

            showGradeBoundaryMessage(
                "Unable to load grade boundaries. Please refresh the page and try again."
            );

        }

    }

    function closeGradeBoundaries() {

        if (gradeBoundariesPanel) {
            gradeBoundariesPanel.hidden = true;
        }

        if (gradeBoundariesButton) {
            gradeBoundariesButton.setAttribute(
                "aria-expanded",
                "false"
            );
        }

    }

    if (gradeBoundariesButton) {

        gradeBoundariesButton.addEventListener(
            "click",
            () => {

                if (gradeBoundariesPanel && !gradeBoundariesPanel.hidden) {
                    closeGradeBoundaries();
                } else {
                    openGradeBoundaries();
                }

            }
        );

    }

    if (gradeBoundariesClose) {
        gradeBoundariesClose.addEventListener(
            "click",
            closeGradeBoundaries
        );
    }


    /*
       MCQ marking.
    */

    function isSupportedMcqPaper(file) {

        const filename =
            String(file)
                .split("/")
                .pop() || "";

        return (
            /^(9700|9701|9702)_[a-z]\\d{2}_qp_1[1-3]\\.pdf$/i
                .test(filename)
            ||
            /^9708_[a-z]\\d{2}_qp_[13][1-3]\\.pdf$/i
                .test(filename)
        );

    }


    if (
        markButton &&
        isSupportedMcqPaper(decodedFile)
    ) {

        markButton.style.display =
            "inline-flex";

        /* Short link when the paper has a standard code (see PAPER_DETAILS). */
        const paperCode = (decodedFile.split("/").pop() || "").replace(/\\.pdf$/i, "").toLowerCase();

        const markPageUrl =
            /^\\d{4}_[msw]\\d{2}_qp_\\d+$/.test(paperCode)
                ? siteRoot + "mark/?paper=" + paperCode
                : siteRoot + "mark/?file=" + encodeURIComponent(decodedFile);

        markButton.addEventListener(
            "click",
            event => {

                event.preventDefault();

                window.open(
                    markPageUrl,
                    "_blank",
                    "noopener,noreferrer"
                );

            }
        );

    } else {

        hideMarkButton();

    }


    /*
       Return button.
    */

    if (returnButton) {

        returnButton.addEventListener(
            "click",
            event => {

                event.preventDefault();

                if (returnToParam && returnButton.href) {

                    window.location.assign(returnButton.href);

                } else if (window.opener) {

                    window.close();

                } else {

                    window.history.back();

                }

            }
        );

    }

})();
            </script>
        `,
        paperPage ? paperPage.depth : 1
    );

    return externalViewerScript(html, paperPage ? paperPage.depth : 1);
}

/*
    The viewer's main script is the same on viewer/ and on all ~3,000
    paper pages, so it is written once to viewer.js (cached by the
    browser) instead of being repeated inside every page.
*/
const VIEWER_SCRIPT_MARKER = "/* Set on clean paper pages; absent on viewer/?file=... */";
let viewerScript = null;

function externalViewerScript(html, depth) {

    const pattern = /<script>\s*\(function \(\) \{\s*\/\* Set on clean paper pages[\s\S]*?<\/script>/;
    const match = html.match(pattern);

    if (!match) {
        throw new Error("viewer script not found");
    }

    const code = match[0].replace(/^<script>/, "").replace(/<\/script>$/, "");

    if (viewerScript === null) {
        viewerScript = code;
        writeFile(path.join(DIST_DIR, "viewer.js"), code);
    }

    const version = require("crypto").createHash("sha1").update(viewerScript).digest("hex").slice(0, 10);

    return html.replace(
        match[0],
        () => `<script src="${"../".repeat(depth)}viewer.js?v=${version}"></script>`
    );
}


/* ============================================================
   MARKING PAGE
   ============================================================ */

function generateMarkingPage() {

    return documentHTML(
        "Mark Paper",
        `
            <div class="mark-page">

                <div class="page-header mark-page-header">

                    <a
                        class="native-pdf-return"
                        id="markReturn"
                        href="#"
                    >
                        ← return to PDF
                    </a>

                    <h1>mark paper</h1>

                    <p id="markPaperName">
                        enter your answers below.
                    </p>

                </div>

                <div class="mark-layout">

                    <div class="mark-panel mark-controls-panel">

                        <div class="mark-card">

                            <div class="mark-paper-meta" id="markPaperMeta">
                                loading paper...
                            </div>

                            <div class="mark-answer-entry">

    <div class="mark-answer-entry-header">
        <div class="mark-answer-label">
            your answers
        </div>

        <div class="mark-answer-mode-toggle">
            <button
                type="button"
                class="mark-answer-mode-button active"
                id="markGuiModeButton"
            >
                answer as an mcq
            </button>

            <button
                type="button"
                class="mark-answer-mode-button"
                id="markPasteModeButton"
            >
                answer with raw text
            </button>
        </div>
    </div>

    <div
        class="mark-question-grid"
        id="markQuestionGrid"
    ></div>

    <div
        class="mark-paste-panel"
        id="markPastePanel"
        hidden
    >
        <textarea
            id="markAnswerInput"
            class="mark-answer-input"
            spellcheck="false"
            autocomplete="off"
            autocapitalize="characters"
            placeholder="abcdabcd..."
            rows="7"
        ></textarea>

        <div class="mark-answer-help">
            enter one answer per question using A, B, C, or D. spaces and line breaks are ignored.
        </div>
    </div>

</div>

                            <button
                                type="button"
                                class="mark-submit"
                                id="markSubmit"
                            >
                                mark paper
                            </button>

                            <div
                                class="mark-status"
                                id="markStatus"
                            >
                                ready
                            </div>

                            <div
                                class="mark-result"
                                id="markResult"
                                hidden
                            >
                                <div
                                    class="mark-result-score"
                                    id="markScore"
                                ></div>

                                <div
                                    class="mark-result-detail"
                                    id="markDetail"
                                ></div>

                                <div
                                    class="mark-answer-review"
                                    id="markAnswerReview"
                                ></div>
                            </div>

                        </div>

                    </div>

                    <div class="mark-panel mark-pdf-panel">

                        <div class="mark-pdf-card">
                            <iframe
                                id="markPdfFrame"
                                class="mark-pdf-frame"
                                title="question paper"
                                src="about:blank"
                            ></iframe>
                        </div>

                    </div>

                </div>

            </div>

            <script>
(async function () {
    const params =
        new URLSearchParams(
            window.location.search
        );

    let fileParam =
        params.get("file");

    /* The paper's own page, for the "back" button (short links only). */
    let paperPagePath = "";

    /* What the completed list needs, to tick this paper off after marking. */
    let trackedPaper = null;
    let savedAnswers = "";

    /*
        Short links (mark/?paper=9702_s24_qp_11) carry only the code;
        the PDF address comes from data/papers.json.
    */
    if (!fileParam && params.get("paper")) {
        try {
            const response = await fetch("../data/papers.json");
            const data = await response.json();
            const paper = data.papers[String(params.get("paper")).toLowerCase()];
            if (paper) {
                fileParam = paper.f.charAt(0) === "~" ? data.base + paper.f.slice(1) : paper.f;
                const code = String(params.get("paper")).toLowerCase();
                paperPagePath = paper.page !== undefined ? paper.page : paper.p + code.replace(/_/g, "-") + "/";

                if (paper.k) {
                    trackedPaper = {
                        key: paper.k,
                        code: code,
                        href: new URL("../" + paper.p + "#paper-" + code, window.location.href).toString()
                    };
                }
            }
        } catch (error) {
            console.error("cashewpapers: unable to look up the paper", error);
        }
    }

    const answerInput =
    document.getElementById(
        "markAnswerInput"
    );

const questionGrid =
    document.getElementById(
        "markQuestionGrid"
    );

const guiModeButton =
    document.getElementById(
        "markGuiModeButton"
    );

const pasteModeButton =
    document.getElementById(
        "markPasteModeButton"
    );

const pastePanel =
    document.getElementById(
        "markPastePanel"
    );

const submitButton =
        document.getElementById(
            "markSubmit"
        );

    const status =
        document.getElementById(
            "markStatus"
        );

    const resultBox =
        document.getElementById(
            "markResult"
        );

    const score =
        document.getElementById(
            "markScore"
        );

    const detail =
        document.getElementById(
            "markDetail"
        );

    const answerReview =
        document.getElementById(
            "markAnswerReview"
        );

    const paperName =
        document.getElementById(
            "markPaperName"
        );

    const paperMeta =
        document.getElementById(
            "markPaperMeta"
        );

    const returnButton =
        document.getElementById(
            "markReturn"
        );

    const pdfFrame =
        document.getElementById(
            "markPdfFrame"
        );

    let pdfjsLib = null;
    let pdfjsLoadPromise = null;
    let markSchemeUrl = "";
    let expectedAnswers = [];

    function setStatus(
        message,
        kind = ""
    ) {
        status.textContent = message;
        status.className =
            "mark-status" +
            (
                kind
                    ? " " + kind
                    : ""
            );
    }

    async function loadPdfJs() {

        if (pdfjsLib) {
            return pdfjsLib;
        }

        if (!pdfjsLoadPromise) {

            pdfjsLoadPromise =
                import(
                    "https://cdn.jsdelivr.net/npm/pdfjs-dist@6.3.289/build/pdf.min.mjs"
                )
                    .then(module => {
                        module.GlobalWorkerOptions.workerSrc =
                            "https://cdn.jsdelivr.net/npm/pdfjs-dist@6.3.289/build/pdf.worker.min.mjs";

                        pdfjsLib = module;

                        return module;
                    })
                    .catch(error => {
                        pdfjsLoadPromise = null;
                        throw error;
                    });

        }

        return await pdfjsLoadPromise;

    }

    function lineText(items) {

        const rows = new Map();

        for (const item of items) {

            if (!item.str) {
                continue;
            }

            const y =
                Math.round(
                    item.transform[5] * 10
                ) / 10;

            if (!rows.has(y)) {
                rows.set(y, []);
            }

            rows.get(y).push(item);

        }

        return [...rows.entries()]
            .sort(
                (a, b) =>
                    b[0] - a[0]
            )
            .map(([, rowItems]) => {

                rowItems.sort(
                    (a, b) =>
                        a.transform[4] -
                        b.transform[4]
                );

                return rowItems
                    .map(item => item.str)
                    .join(" ")
                    .replace(/\\s+/g, " ")
                    .trim();

            })
            .filter(Boolean)
            .join("\\n");

    }

    async function extractPdfText(url) {

        await loadPdfJs();

        const pdf =
            await pdfjsLib
                .getDocument({
                    url
                })
                .promise;

        const pages = [];

        for (
            let pageNumber = 1;
            pageNumber <= pdf.numPages;
            pageNumber += 1
        ) {

            const page =
                await pdf.getPage(
                    pageNumber
                );

            const content =
                await page.getTextContent();

            pages.push(
                lineText(
                    content.items
                )
            );

        }

        return {
            pageCount: pdf.numPages,
            text: pages.join("\\n")
        };

    }

    function parseMarkScheme(text) {

        const maximumMatch =
            text.match(
                /Maximum Mark:\\s*(\\d+)/i
            );

        const maximumMark =
            maximumMatch
                ? Number(maximumMatch[1])
                : null;

        const matches = [
            ...text.matchAll(
                /^\\s*(\\d+)\\s+([A-D])\\s+(\\d+)\\s*$/gim
            )
        ];

        const answers = new Map();

        for (const match of matches) {

            const question =
                Number(match[1]);

            const answer =
                match[2].toUpperCase();

            const marks =
                Number(match[3]);

            if (
                question >= 1 &&
                !answers.has(question) &&
                marks === 1
            ) {
                answers.set(
                    question,
                    answer
                );
            }

        }

        const orderedQuestions =
            [...answers.keys()].sort(
                (a, b) => a - b
            );

        const errors = [];

        for (
            let i = 0;
            i < orderedQuestions.length;
            i += 1
        ) {
            if (
                orderedQuestions[i] !==
                i + 1
            ) {
                errors.push(
                    "missing question " +
                    (i + 1)
                );
            }
        }

        if (!orderedQuestions.length) {
            errors.push(
                "no MCQ answer rows were found"
            );
        }

        if (
            maximumMark !== null &&
            orderedQuestions.length !== maximumMark
        ) {
            errors.push(
                "found " +
                orderedQuestions.length +
                " answers but the mark scheme says " +
                maximumMark
            );
        }

        expectedAnswers =
            orderedQuestions.map(
                question =>
                    answers.get(question)
            );

        return {
            maximumMark,
            questionCount:
                expectedAnswers.length,
            errors
        };

    }

    function buildQuestionGrid() {

    if (!questionGrid) {
        return;
    }

    questionGrid.innerHTML = "";

    for (
        let i = 0;
        i < expectedAnswers.length;
        i += 1
    ) {

        const question =
            document.createElement("div");

        question.className =
            "mark-question";

        const number =
            document.createElement("div");

        number.className =
            "mark-question-number";

        number.textContent =
            "question " + (i + 1);

        const options =
            document.createElement("div");

        options.className =
            "mark-question-options";

        ["A", "B", "C", "D"].forEach(
            answer => {

                const button =
                    document.createElement("button");

                button.type = "button";

                button.className =
                    "mark-answer-option";

                button.dataset.question =
                    String(i);

                button.dataset.answer =
                    answer;

                button.textContent =
                    answer;

                button.setAttribute(
                    "aria-pressed",
                    "false"
                );

                button.addEventListener(
                    "click",
                    () => {

                        const buttons =
                            options.querySelectorAll(
                                ".mark-answer-option"
                            );

                        buttons.forEach(
                            other => {

                                const selected =
                                    other === button;

                                other.classList.toggle(
                                    "selected",
                                    selected
                                );

                                other.setAttribute(
                                    "aria-pressed",
                                    selected
                                        ? "true"
                                        : "false"
                                );
                            }
                        );

                        const answers =
                            normalizeStudentAnswers(
                                answerInput.value
                            );

                        const updated =
                            answers.split("");

                        updated[i] =
                            answer;

                        answerInput.value =
                            updated.join("");

                        resultBox.hidden = true;

                        if (answerReview) {
                            answerReview.innerHTML = "";
                        }

                        if (
                            status.classList.contains(
                                "success"
                            ) ||
                            status.classList.contains(
                                "error"
                            )
                        ) {
                            setStatus("ready");
                        }
                    }
                );

                options.appendChild(
                    button
                );

            }
        );

        question.append(
            number,
            options
        );

        questionGrid.appendChild(
            question
        );
    }
}

function syncQuestionGridFromAnswers() {

    if (!questionGrid) {
        return;
    }

    const answers =
        normalizeStudentAnswers(
            answerInput.value
        );

    const buttons =
        questionGrid.querySelectorAll(
            ".mark-answer-option"
        );

    buttons.forEach(button => {

        const questionIndex =
            Number(
                button.dataset.question
            );

        const selected =
            answers[questionIndex] ===
            button.dataset.answer;

        button.classList.toggle(
            "selected",
            selected
        );

        button.setAttribute(
            "aria-pressed",
            selected
                ? "true"
                : "false"
        );
    });
}

function setAnswerMode(mode) {

    const guiMode =
        mode === "gui";

    if (questionGrid) {
        questionGrid.hidden =
            !guiMode;
    }

    if (pastePanel) {
        pastePanel.hidden =
            guiMode;
    }

    if (guiModeButton) {
        guiModeButton.classList.toggle(
            "active",
            guiMode
        );
    }

    if (pasteModeButton) {
        pasteModeButton.classList.toggle(
            "active",
            !guiMode
        );
    }

    if (guiMode) {
        syncQuestionGridFromAnswers();
    }
}

if (guiModeButton) {
    guiModeButton.addEventListener(
        "click",
        () => {
            setAnswerMode("gui");
        }
    );
}

if (pasteModeButton) {
    pasteModeButton.addEventListener(
        "click",
        () => {
            setAnswerMode("paste");
        }
    );
}

    function normalizeStudentAnswers(value) {

        return String(value || "")
            .toUpperCase()
            .replace(/[^A-D]/g, "");

    }

    function markStudentAnswers(value) {

        const studentAnswers =
            normalizeStudentAnswers(
                value
            );

        if (!expectedAnswers.length) {
            throw new Error(
                "the answer key is empty"
            );
        }

        if (
            !studentAnswers.length
        ) {
            throw new Error(
                "please enter your answers"
            );
        }

        const expectedCount =
            expectedAnswers.length;

        if (
            studentAnswers.length !==
            expectedCount
        ) {
            throw new Error(
                "expected " +
                expectedCount +
                " answers, but you entered " +
                studentAnswers.length
            );
        }

        let correct = 0;

        for (
            let i = 0;
            i < expectedAnswers.length;
            i += 1
        ) {
            if (
                studentAnswers[i] ===
                expectedAnswers[i]
            ) {
                correct += 1;
            }
        }

        return {
            studentAnswers,
            correctAnswers: expectedAnswers,
            correct,
            total: expectedCount,
            percentage:
                (correct / expectedCount) * 100
        };

    }

    function renderAnswerReview(
        studentAnswers
    ) {

        if (!answerReview) {
            return;
        }

        answerReview.innerHTML = "";

        const title =
            document.createElement(
                "div"
            );

        title.className =
            "mark-answer-review-title";

        title.textContent =
            "answer review";

        const grid =
            document.createElement(
                "div"
            );

        grid.className =
            "mark-answer-review-grid";

        for (
            let i = 0;
            i < expectedAnswers.length;
            i += 1
        ) {

            const studentAnswer =
                studentAnswers[i];

            const correctAnswer =
                expectedAnswers[i];

            const isCorrect =
                studentAnswer ===
                correctAnswer;

            const item =
                document.createElement(
                    "div"
                );

            item.className =
                "mark-answer-review-item " +
                (
                    isCorrect
                        ? "correct"
                        : "incorrect"
                );

            const number =
                document.createElement(
                    "div"
                );

            number.className =
                "mark-answer-review-number";

            number.textContent =
                "Q" + (i + 1);

            const answer =
                document.createElement(
                    "div"
                );

            answer.className =
                "mark-answer-review-answer";

            answer.textContent =
                isCorrect
                    ? "✓ " + studentAnswer
                    : "✗ " +
                        studentAnswer +
                        " → " +
                        correctAnswer;

            item.append(
                number,
                answer
            );

            grid.appendChild(item);

        }

        answerReview.append(
            title,
            grid
        );

    }

    /*
       Signed in students get the paper ticked off and the score saved.
       Marking the same answers again adds nothing.
    */
    async function saveMarkedPaper(marked) {

        const answers = String(marked.studentAnswers);

        if (!trackedPaper || answers === savedAnswers) {
            return;
        }

        try {

            const user = await getCurrentUser();

            if (!user) {
                setStatus("paper marked. sign up free to save your scores.", "success");
                return;
            }

            await setPaperStatus(trackedPaper.key, "completed");

            rememberCompletedPaper(user.id, {
                key: trackedPaper.key,
                code: trackedPaper.code,
                href: trackedPaper.href,
                completedAt: new Date().toISOString()
            });

            await CashewUserData.addPaperAttempt(trackedPaper.key, marked.correct);

            savedAnswers = answers;
            setStatus("paper marked, ticked off and score saved", "success");

        } catch (error) {

            console.error("cashewpapers: unable to save the marked paper", error);
            setStatus("paper marked, but it couldn't be saved. try marking again.");

        }
    }

    async function runMarking() {

    resultBox.hidden = true;
    submitButton.disabled = true;

    setStatus(
        "marking..."
    );

    try {

        if (!expectedAnswers.length) {
            throw new Error(
                "the answer key is empty"
            );
        }

        const marked =
            markStudentAnswers(
                answerInput.value
            );

        score.textContent =
            marked.correct +
            " / " +
            marked.total;

        detail.textContent =
            marked.percentage.toFixed(1) +
            "%";

        renderAnswerReview(
            marked.studentAnswers
        );

        resultBox.hidden = false;

        setStatus(
            "paper marked",
            "success"
        );

        await saveMarkedPaper(marked);

    } catch (error) {

        console.error(
            "cashewpapers: paper marking failed",
            error
        );

        setStatus(
            "ERROR — " +
            (
                error &&
                error.message
                    ? error.message
                    : String(error)
            ),
            "error"
        );

    } finally {

        submitButton.disabled =
            false;

    }

}

    if (!fileParam) {
        paperName.textContent =
            "no question paper was supplied.";
        paperMeta.textContent =
            "open this page from a question paper viewer.";
        submitButton.disabled = true;
        return;
    }

    try {

        const decodedFile =
            decodeURIComponent(
                fileParam
            );

        /*
           Match the same papers exposed by the viewer button. This prevents
           direct links to unsupported, non-MCQ question papers.
        */
        const mcqFilename =
    String(decodedFile).split("/").pop() || "";

const supportedMcq =
    /^(9700|9701|9702)_[a-z]\\d{2}_qp_1[1-3]\\.pdf$/i
        .test(mcqFilename)
    ||
    /^9708_[a-z]\\d{2}_qp_[13][1-3]\\.pdf$/i
        .test(mcqFilename);

if (!supportedMcq) {

    throw new Error(
        "this paper is not a supported MCQ paper."
    );

}

        const markSchemeFile =
            decodedFile.replace(
                /_qp_(\\d+)\\.pdf$/i,
                "_ms_$1.pdf"
            );

        if (
            markSchemeFile ===
            decodedFile
        ) {
            throw new Error(
                "this paper does not have a matching mark scheme"
            );
        }

        /* Local paths resolve from the site root; storage URLs are absolute. */
        markSchemeUrl =
            window.cashewPdf.resourceUrl(
                markSchemeFile
            );

        const questionPaperUrl =
            window.cashewPdf.resourceUrl(
                decodedFile
            );

        if (pdfFrame) {
            window.cashewPdf.loadIntoFrame(
                pdfFrame,
                questionPaperUrl,
                "#navpanes=0&zoom=page-fit&page=1"
            );
        }

        setStatus(
    "loading mark scheme..."
);

const {
    text
} = await extractPdfText(
    markSchemeUrl
);

const parsed =
    parseMarkScheme(
        text
    );

if (parsed.errors.length) {
    throw new Error(
        parsed.errors.join("; ")
    );
}

buildQuestionGrid();

setStatus(
    "ready"
);

        const paperFileName =
            decodedFile
                .split("/")
                .pop();

        paperName.textContent =
            "enter your answers for " +
            paperFileName +
            ".";

        paperMeta.textContent =
            "matching mark scheme: " +
            markSchemeFile
                .split("/")
                .pop();

    } catch (error) {

        setStatus(
            "ERROR — " +
            (
                error &&
                error.message
                    ? error.message
                    : String(error)
            ),
            "error"
        );

        submitButton.disabled = true;

    }

    if (returnButton) {

        returnButton.addEventListener(
            "click",
            event => {
                event.preventDefault();

                const viewerUrl =
                    new URL(
                        paperPagePath
                            ? "../" + paperPagePath
                            : "../viewer/?file=" +
                                encodeURIComponent(
                                    decodeURIComponent(
                                        fileParam
                                    )
                                ),
                        window.location.href
                    ).href;

                window.location.href =
                    viewerUrl;
            }
        );

    }

    answerInput.addEventListener(
    "input",
    () => {

        resultBox.hidden =
            true;

        if (answerReview) {
            answerReview.innerHTML =
                "";
        }

        syncQuestionGridFromAnswers();

        if (
            status.classList.contains(
                "success"
            ) ||
            status.classList.contains(
                "error"
            )
        ) {
            setStatus("ready");
        }
    }
);

    submitButton.addEventListener(
        "click",
        runMarking
    );

})();
            </script>
        `,
        1
    );
}


/* ============================================================
   SCHEDULER / CALENDAR PAGE

   A lightweight, client-side scheduler stored entirely in
   ("YYYY-MM-DD") to an array of scheduled paper entries.

   Two ways in:
     1. General browsing via the nav "calendar" button:
        click any date to open a popover, search a paper code
        (using the same search index paper search uses) and
        add it to that date, or remove existing entries.
     2. From a specific paper's 📅 button on a session/all-papers
        page: arrives with ?key=&code=&subject= in the URL.
        A banner explains the paper being scheduled, and the
        very next date the person clicks gets that paper added
        automatically.
   ============================================================ */

function generateSchedulerPage() {

    return documentHTML(
        "My Calendar",
        `
            <div class="page-header">
                ${breadcrumbHTML([
                    {
                        label: "subjects",
                        href: "../"
                    },
                    {
                        label: "my calendar",
                        current: true
                    }
                ])}

                <h1>my calendar</h1>

                <p>
                    plan out when you'll tackle each past paper.
                </p>
            </div>

            ${signupTeaserHTML(
                "sign up to plan your papers",
                "your calendar is saved to your account, so you can schedule papers before your exams and see every paper you've completed."
            )}

            <div
                id="schedulingBanner"
                class="calendar-scheduling-banner"
                style="display:none;"
            ></div>

            <div class="calendar-toolbar">

                <div
                    class="calendar-tabs"
                    role="tablist"
                    aria-label="calendar views"
                >

                    <button
                        type="button"
                        id="calendarTabScheduled"
                        class="calendar-tab active"
                        role="tab"
                        aria-selected="true"
                    >
                        my calendar
                    </button>

                    <button
                        type="button"
                        id="calendarTabCompleted"
                        class="calendar-tab"
                        role="tab"
                        aria-selected="false"
                    >
                        completed papers
                    </button>

                </div>


            </div>

            <div
                class="calendar-mode-note"
                id="calendarModeNote"
            ></div>

            <div class="calendar-shell" id="calendarShell">

                <button
                    type="button"
                    class="calendar-nav-arrow"
                    id="calendarPrevMonth"
                    aria-label="previous month"
                >
                    ←
                </button>

                <div class="calendar-card">

                    <div
                        class="calendar-month-title"
                        id="calendarMonthTitle"
                    ></div>

                    <div
                        class="calendar-grid"
                        id="calendarDayLabels"
                    ></div>

                    <div
                        class="calendar-grid"
                        id="calendarGrid"
                    ></div>

                    <p class="calendar-hint">
                        <span class="calendar-tip-mouse">right click</span><span class="calendar-tip-touch">press and hold</span>
                        a paper for more options.
                    </p>

                </div>

                <button
                    type="button"
                    class="calendar-nav-arrow"
                    id="calendarNextMonth"
                    aria-label="next month"
                >
                    →
                </button>

            </div>

            <section class="calendar-completed-list" id="calendarCompletedList" aria-labelledby="calendarCompletedTitle" hidden>
                <div class="calendar-completed-head">
                    <h2 id="calendarCompletedTitle">every completed paper</h2>
                    <span class="calendar-completed-count" id="calendarCompletedCount"></span>
                </div>
                <ul class="calendar-completed-items" id="calendarCompletedItems"></ul>
            </section>

            <div
                class="calendar-context-menu"
                id="calendarContextMenu"
                role="menu"
                aria-hidden="true"
                aria-labelledby="calendarContextTitle"
            >

                <div class="ccm-head">
                    <div class="ccm-title" id="calendarContextTitle">no paper selected</div>
                    <div class="ccm-sub" id="calendarContextSub"></div>
                </div>

                <div class="ccm-group">
                    <button type="button" class="ccm-item" id="calendarContextOpen" role="menuitem">
                        <svg class="ccm-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg><span>open paper</span>
                    </button>
                </div>

                <div class="ccm-group ccm-schedule-only">

                    <div class="ccm-row-label"><svg class="ccm-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17"/><path d="M8 3v4M16 3v4"/></svg><label for="calendarContextDate">move to</label></div>
                    <div class="ccm-move-row">
                        <input type="date" id="calendarContextDate" class="calendar-context-date">
                        <button type="button" class="ccm-item ccm-move-button" id="calendarContextMove" role="menuitem">move</button>
                    </div>

                    <div class="ccm-row-label"><svg class="ccm-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 0 0 17z" fill="currentColor"/></svg><span>colour</span></div>
                    <div class="calendar-context-colours" id="calendarContextColours" role="group" aria-label="colour">
                        <button type="button" class="calendar-context-colour default" data-color="default" role="menuitemradio" aria-checked="false" aria-label="default" title="default"></button>
                        <button type="button" class="calendar-context-colour orange" data-color="orange" role="menuitemradio" aria-checked="false" aria-label="orange" title="orange"></button>
                        <button type="button" class="calendar-context-colour blue" data-color="blue" role="menuitemradio" aria-checked="false" aria-label="blue" title="blue"></button>
                        <button type="button" class="calendar-context-colour green" data-color="green" role="menuitemradio" aria-checked="false" aria-label="green" title="green"></button>
                        <button type="button" class="calendar-context-colour purple" data-color="purple" role="menuitemradio" aria-checked="false" aria-label="purple" title="purple"></button>
                        <button type="button" class="calendar-context-colour red" data-color="red" role="menuitemradio" aria-checked="false" aria-label="red" title="red"></button>
                        <button type="button" class="calendar-context-colour yellow" data-color="yellow" role="menuitemradio" aria-checked="false" aria-label="yellow" title="yellow"></button>
                    </div>

                </div>

                <div class="ccm-group ccm-schedule-only">
                    <button type="button" class="ccm-item ccm-danger" id="calendarContextDelete" role="menuitem">
                        <svg class="ccm-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6.5 7l1 13h9l1-13"/></svg><span>remove from calendar</span>
                    </button>
                </div>

            </div>

            <div class="calendar-intro" id="calendarIntro" role="dialog" aria-modal="true" aria-labelledby="calendarIntroTitle" hidden>
                <div class="calendar-intro-panel">
                    <h2 id="calendarIntroTitle">one quick tip</h2>
                    <p>
                        <span class="calendar-tip-mouse">right click</span><span class="calendar-tip-touch">press and hold</span>
                        a paper on your calendar to open, move, recolour or remove it.
                        to add a paper, use the calendar button next to it on any paper page.
                    </p>
                    <div class="calendar-intro-demo" aria-hidden="true">
                        <span class="calendar-intro-pill">physics p12</span>
                        <span class="calendar-intro-cursor"></span>
                    </div>
                    <button type="button" class="cp-button calendar-intro-ok" data-intro-close>got it</button>
                </div>
            </div>

            <script>

(async function () {

    /* The shared helpers (readCompletedPapers and others) load after this script. */
    if (document.readyState === "loading") {
        await new Promise(resolve => document.addEventListener("DOMContentLoaded", resolve, { once: true }));
    }

    const params =
        new URLSearchParams(
            window.location.search
        );

    let schedulingKey =
        params.get("key");

    let schedulingCode =
        params.get("code");

    let schedulingSubject =
        params.get("subject");

    let schedulingPaper =
        params.get("paper");

    let schedulingPath =
        params.get("path");

    let schedulingFile =
        params.get("file");

    /*
        Short calendar links (scheduler/?add=9702_s24_qp_11) carry only
        the paper's code; its details come from data/papers.json.
    */
    if (params.get("add") && !schedulingKey) {
        try {
            const response = await fetch("../data/papers.json");
            const data = await response.json();
            const paper = data.papers[String(params.get("add")).toLowerCase()];
            if (paper) {
                const code = String(params.get("add")).toLowerCase();
                schedulingKey = paper.k;
                schedulingCode = paper.c || code;
                schedulingSubject = paper.s;
                schedulingPaper = paper.n;
                schedulingPath = paper.p + "#paper-" + (paper.c || code);
                schedulingFile = paper.f.charAt(0) === "~" ? data.base + paper.f.slice(1) : paper.f;
            }
        } catch (error) {
            console.error("cashewpapers: unable to look up the paper to schedule", error);
        }
    }

    let activeTab =
        params.get("tab") === "completed"
            ? "completed"
            : "scheduled";

    let schedulingActive =
        activeTab === "scheduled" &&
        Boolean(schedulingKey);

    let currentMonth =
        new Date();

    currentMonth.setDate(1);
    currentMonth.setHours(0, 0, 0, 0);

    let schedule = {};
    let completedSchedule = {};
    let calendarUserId = null;

    function dateKey(date) {

        const year =
            date.getFullYear();

        const month =
            String(
                date.getMonth() + 1
            ).padStart(2, "0");

        const day =
            String(
                date.getDate()
            ).padStart(2, "0");

        return (
            year +
            "-" +
            month +
            "-" +
            day
        );

    }

    function formatMonthTitle(date) {

        return date.toLocaleDateString(
            "en-US",
            {
                month: "long",
                year: "numeric"
            }
        );

    }

    const dayLabels = [
        "sun",
        "mon",
        "tue",
        "wed",
        "thu",
        "fri",
        "sat"
    ];

    function renderDayLabels() {

        const container =
            document.getElementById(
                "calendarDayLabels"
            );

        container.innerHTML =
            dayLabels
                .map(
                    label =>
                        '<div class="calendar-day-label">' +
                        label +
                        "</div>"
                )
                .join("");

    }

    function escapeHtml(value) {

        return String(
            value || ""
        )
            .replace(
                /&/g,
                "&amp;"
            )
            .replace(
                /</g,
                "&lt;"
            )
            .replace(
                />/g,
                "&gt;"
            )
            .replace(
                /"/g,
                "&quot;"
            )
            .replace(
                /'/g,
                "&#039;"
            );

    }

    function getScheduledPaperNumber(entry) {

        if (
            entry &&
            entry.paper
        ) {
            return String(
                entry.paper
            );
        }

        const code =
            String(
                entry &&
                entry.code ||
                ""
            );

        const match =
            code.match(
                /_(?:qp|ms|er|in)_(\d+)$/i
            );

        return match
            ? match[1]
            : "";

    }

    function formatScheduledEntryLabel(entry) {

        const subject =
            String(
                entry &&
                entry.subject ||
                ""
            )
                .trim()
                .toLowerCase();

        const paper =
            getScheduledPaperNumber(
                entry
            );

        if (
            subject &&
            paper
        ) {
            return (
                subject +
                " p" +
                paper
            );
        }

        return String(
            entry &&
            (
                entry.code ||
                entry.label
            ) ||
            "paper"
        );

    }

    function getScheduledPaperHref(entry) {

        if (!entry) {
            return "";
        }

        if (entry.href) {
            return entry.href;
        }

        if (entry.path) {
            return (
                "../" +
                entry.path
            );
        }

        if (entry.questionPath) {
            return (
                "../viewer/?file=" +
                encodeURIComponent(
                    entry.questionPath
                )
            );
        }

        return "";

    }

    function navigateToScheduledPaper(entry) {

        const href =
            getScheduledPaperHref(
                entry
            );

        if (href) {
            window.location.assign(
                href
            );
        }

    }

    async function loadSchedule() {

        const user =
            await getCurrentUser();

        if (!user) {

            schedule = {};

            return schedule;
        }

        schedule =
            await CashewUserData
                .getCalendarSchedule();

        if (
            !schedule ||
            typeof schedule !==
                "object"
        ) {
            schedule = {};
        }

        return schedule;

    }

    async function loadCompletedPapers() {

        const user =
            await getCurrentUser();

        if (!user) {

            calendarUserId = null;
            completedSchedule = {};

            return;
        }

        calendarUserId =
            String(
                user.id
            );

        const stored =
            readCompletedPapers(
                calendarUserId
            );

        completedSchedule = {};

        Object.values(
            stored
        ).forEach(entry => {

            const parsed =
                new Date(
                    entry.completedAt
                );

            if (
                Number.isNaN(
                    parsed.getTime()
                )
            ) {
                return;
            }

            const key =
                dateKey(parsed);

            if (
                !completedSchedule[key]
            ) {
                completedSchedule[key] =
                    [];
            }

            completedSchedule[key]
                .push(entry);

        });

        Object.values(
            completedSchedule
        ).forEach(entries => {

            entries.sort(
                (a, b) =>
                    String(
                        a.completedAt
                    ).localeCompare(
                        String(
                            b.completedAt
                        )
                    )
            );

        });

    }

    async function refreshCalendarData() {

        await Promise.all([
            loadSchedule(),
            loadCompletedPapers()
        ]);

        renderBanner();
        renderModeNote();
        renderGrid();


    }

    function renderBanner() {

        const banner =
            document.getElementById(
                "schedulingBanner"
            );

        if (
            activeTab !==
            "scheduled"
        ) {
            banner.style.display =
                "none";

            return;
        }

        if (!schedulingActive) {
            banner.style.display =
                "none";

            return;
        }

        banner.style.display =
            "block";

        banner.textContent =
            "scheduling " +
            formatScheduledEntryLabel({
                code:
                    schedulingCode,
                subject:
                    schedulingSubject,
                paper:
                    schedulingPaper
            }) +
            ". click a date to add it.";

    }

    function renderModeNote() {

        const note =
            document.getElementById(
                "calendarModeNote"
            );

        if (
            activeTab ===
            "scheduled"
        ) {
            note.textContent =
                "";

            return;
        }

        if (!calendarUserId) {

            note.textContent =
                "sign up to keep a record of every paper you complete.";

            return;
        }

        const count =
            Object.values(
                completedSchedule
            )
                .reduce(
                    (
                        total,
                        entries
                    ) =>
                        total +
                        entries.length,
                    0
                );

        note.textContent =
            count
                ? "papers are shown on the date you completed them."
                : "no completed papers yet.";

    }

    function updateTabUI() {

        const scheduledButton =
            document.getElementById(
                "calendarTabScheduled"
            );

        const completedButton =
            document.getElementById(
                "calendarTabCompleted"
            );

        const shell =
            document.getElementById(
                "calendarShell"
            );

        const scheduled =
            activeTab ===
            "scheduled";

        scheduledButton.classList.toggle(
            "active",
            scheduled
        );

        completedButton.classList.toggle(
            "active",
            !scheduled
        );

        scheduledButton.setAttribute(
            "aria-selected",
            scheduled
                ? "true"
                : "false"
        );

        completedButton.setAttribute(
            "aria-selected",
            scheduled
                ? "false"
                : "true"
        );

        shell.classList.toggle(
            "completed-mode",
            !scheduled
        );

    }

    async function switchTab(tab) {

        activeTab =
            tab === "completed"
                ? "completed"
                : "scheduled";

        schedulingActive =
            activeTab ===
                "scheduled" &&
            Boolean(
                schedulingKey
            );

        const url =
            new URL(
                window.location.href
            );

        if (
            activeTab ===
            "completed"
        ) {
            url.searchParams.set(
                "tab",
                "completed"
            );
        } else {
            url.searchParams.delete(
                "tab"
            );
        }

        window.history.replaceState(
            {},
            "",
            url.toString()
        );

        if (
            activeTab ===
            "completed"
        ) {
            await loadCompletedPapers();
        } else {
            await loadSchedule();
        }

        updateTabUI();
        renderBanner();
        renderModeNote();
        renderGrid();

    }

    /*
        First visit: a short popup explains right click (press and
        hold on touch). The hint under the calendar stays as a reminder.
    */
    function initializeCalendarTip() {

        /*
            Phones say "press and hold" instead of "right click". Some
            phones don't report a touch pointer to CSS, so check here too,
            and switch the moment the screen is touched.
        */
        const root = document.documentElement;
        const coarse = window.matchMedia && (window.matchMedia("(pointer: coarse)").matches || window.matchMedia("(any-pointer: coarse)").matches);
        const finePointer = window.matchMedia && window.matchMedia("(pointer: fine)").matches;

        if (coarse || (navigator.maxTouchPoints > 0 && !finePointer)) {
            root.classList.add("cp-touch");
        }

        window.addEventListener("touchstart", () => root.classList.add("cp-touch"), { once: true, passive: true });

        const intro = document.getElementById("calendarIntro");
        const storageKey = "cashewpapers:calendar-intro-seen";

        function close() {
            intro.hidden = true;
            try {
                window.localStorage.setItem(storageKey, "1");
            } catch (error) {
                /* Ignore storage failures. */
            }
        }

        let seen = false;

        try {
            seen = window.localStorage.getItem(storageKey) === "1";
        } catch (error) {
            seen = true;
        }

        intro.querySelectorAll("[data-intro-close]").forEach(button => {
            button.addEventListener("click", close);
        });

        intro.addEventListener("click", event => {
            if (event.target === intro) close();
        });

        document.addEventListener("keydown", event => {
            if (event.key === "Escape" && !intro.hidden) close();
        });

        if (!seen && !schedulingActive) {
            /* The tip is about papers on your calendar, so it waits for an account. */
            Promise.resolve(typeof getCurrentUser === "function" ? getCurrentUser() : null)
                .catch(() => null)
                .then(user => {
                    if (!user) return;
                    intro.hidden = false;
                    const button = intro.querySelector(".calendar-intro-ok");
                    if (button) button.focus();
                });
        }
    }

    const calendarColours = [
        "default",
        "orange",
        "blue",
        "green",
        "purple",
        "red",
        "yellow"
    ];

    let contextEntry = null;
    let contextSourceDate = null;
    let contextKind = "none";

    function normalizeCalendarColor(value) {
        const normalized = String(value || "default").toLowerCase();
        return calendarColours.includes(normalized) ? normalized : "default";
    }

    function formatLongDate(key) {
        const parsed = new Date(key + "T00:00:00");
        if (Number.isNaN(parsed.getTime())) return "";
        return parsed.toLocaleDateString("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long"
        }).toLowerCase();
    }

    function closeCalendarContextMenu() {
        const menu = document.getElementById("calendarContextMenu");
        if (!menu) return;
        menu.classList.remove("open");
        menu.setAttribute("aria-hidden", "true");
        contextEntry = null;
        contextSourceDate = null;
        contextKind = "none";
    }

    /*
        kind is "scheduled" or "completed" for a paper, "day" for an
        empty part of a day, and "none" for anywhere else.
    */
    function openCalendarContextMenu(event, kind, entry, dateKeyValue) {

        event.preventDefault();
        event.stopPropagation();

        const menu = document.getElementById("calendarContextMenu");
        const title = document.getElementById("calendarContextTitle");
        const sub = document.getElementById("calendarContextSub");
        const dateInput = document.getElementById("calendarContextDate");
        const hasPaper = kind === "scheduled" || kind === "completed";
        const scheduledTab = activeTab === "scheduled";

        contextKind = kind;
        contextEntry = entry || null;
        contextSourceDate = dateKeyValue || null;

        title.textContent = kind === "completed"
            ? completedEntryLabel(entry)
            : hasPaper
                ? formatScheduledEntryLabel(entry)
                : "no paper selected";

        if (kind === "completed") {
            sub.textContent = "completed " + formatLongDate(dateKeyValue);
        } else if (dateKeyValue) {
            sub.textContent = formatLongDate(dateKeyValue);
        } else {
            sub.textContent = scheduledTab
                ? "right click a paper to edit it"
                : "right click a paper to open it";
        }

        menu.classList.toggle("is-empty", !hasPaper);
        menu.classList.toggle("is-completed", !scheduledTab);

        /* Paper actions stay visible, greyed out, so it's clear what a paper offers. */
        const editable = kind === "scheduled";

        document.getElementById("calendarContextOpen").disabled = !hasPaper;
        document.getElementById("calendarContextDelete").disabled = !editable;
        document.getElementById("calendarContextMove").disabled = !editable;
        dateInput.disabled = !editable;
        dateInput.value = editable ? dateKeyValue : "";

        const currentColour = editable ? normalizeCalendarColor(entry.color) : "";

        document.querySelectorAll("#calendarContextColours [data-color]").forEach(button => {
            button.disabled = !editable;
            const current = button.dataset.color === currentColour;
            button.classList.toggle("current", current);
            button.setAttribute("aria-checked", current ? "true" : "false");
        });

        menu.classList.add("open");
        menu.setAttribute("aria-hidden", "false");

        const margin = 10;
        const menuWidth = menu.offsetWidth || 260;
        const menuHeight = menu.offsetHeight || 320;
        const left = Math.min(event.clientX, window.innerWidth - menuWidth - margin);
        const top = Math.min(event.clientY, window.innerHeight - menuHeight - margin);

        menu.style.left = Math.max(margin, left) + "px";
        menu.style.top = Math.max(margin, top) + "px";

        const first = menu.querySelector(".ccm-item:not(:disabled)");
        if (first && event.detail === 0) first.focus();
    }

    async function afterScheduleChange() {
        await loadSchedule();
        renderGrid();
    }

    async function deleteContextEntry() {
        if (contextKind !== "scheduled" || !contextEntry) return;
        const entryId = contextEntry.id;
        closeCalendarContextMenu();
        try {
            await CashewUserData.deleteCalendarEvent(entryId);
            await afterScheduleChange();
        } catch (error) {
            console.error("cashewpapers: unable to delete calendar event", error);
        }
    }

    async function moveContextEntry() {
        if (contextKind !== "scheduled" || !contextEntry) return;
        const nextDate = String(document.getElementById("calendarContextDate").value || "");
        if (!nextDate || nextDate === contextSourceDate) {
            closeCalendarContextMenu();
            return;
        }
        const entryId = contextEntry.id;
        closeCalendarContextMenu();
        try {
            await CashewUserData.updateCalendarEvent(entryId, { date: nextDate });
            await afterScheduleChange();
        } catch (error) {
            console.error("cashewpapers: unable to move calendar event", error);
        }
    }

    async function setContextEntryColor(color) {
        if (contextKind !== "scheduled" || !contextEntry) return;
        const entryId = contextEntry.id;
        closeCalendarContextMenu();
        try {
            await CashewUserData.updateCalendarEvent(entryId, { color: normalizeCalendarColor(color) });
            await afterScheduleChange();
        } catch (error) {
            console.error("cashewpapers: unable to colour calendar event", error);
        }
    }

    /* Works out what was right clicked: a paper, a day, or neither. */
    function contextTarget(target) {

        const cell = target.closest(".calendar-cell");
        const date = cell ? cell.dataset.date : null;
        const scheduled = target.closest("[data-scheduled-entry]");
        const completed = target.closest("[data-completed-entry]");

        if (scheduled && cell) {
            const entry = (schedule[date] || []).find(item => String(item.id) === String(scheduled.dataset.eventId));
            if (entry) return { kind: "scheduled", entry, date };
        }

        if (completed && cell) {
            const entry = (completedSchedule[date] || [])[Number(completed.dataset.completedIndex)];
            if (entry) return { kind: "completed", entry, date };
        }

        return { kind: cell ? "day" : "none", entry: null, date };
    }

    function initializeCalendarContextMenu() {

        const menu = document.getElementById("calendarContextMenu");
        const area = document.getElementById("calendarShell");

        area.addEventListener("contextmenu", event => {
            if (event.target.closest(".calendar-nav-arrow")) return;
            const found = contextTarget(event.target);
            openCalendarContextMenu(event, found.kind, found.entry, found.date);
        });

        document.getElementById("calendarContextOpen").addEventListener("click", () => {
            const entry = contextEntry;
            closeCalendarContextMenu();
            if (entry) navigateToScheduledPaper(entry);
        });

        document.getElementById("calendarContextDelete").addEventListener("click", deleteContextEntry);
        document.getElementById("calendarContextMove").addEventListener("click", moveContextEntry);

        document.getElementById("calendarContextDate").addEventListener("keydown", event => {
            if (event.key === "Enter") {
                event.preventDefault();
                moveContextEntry();
            }
        });

        document.getElementById("calendarContextColours").addEventListener("click", event => {
            const button = event.target.closest("[data-color]");
            if (button && !button.disabled) setContextEntryColor(button.dataset.color);
        });

        menu.addEventListener("contextmenu", event => event.preventDefault());

        /* Arrow keys move between the menu's buttons. */
        menu.addEventListener("keydown", event => {
            if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
            const items = Array.from(menu.querySelectorAll(".ccm-item:not(:disabled)"));
            if (!items.length) return;
            event.preventDefault();
            const index = items.indexOf(document.activeElement);
            const step = event.key === "ArrowDown" ? 1 : -1;
            items[(index + step + items.length) % items.length].focus();
        });

        /*
            Touch screens have no right click: pressing and holding
            anywhere on the calendar opens the same menu. Android also
            fires its own contextmenu on a long press, so only one opens.
        */
        (function enableCalendarLongPress() {

            let timer = null;
            let start = null;
            let opened = false;

            function cancel() {
                clearTimeout(timer);
                timer = null;
            }

            area.addEventListener("touchstart", event => {

                const target = event.target;
                opened = false;
                cancel();

                if (event.touches.length !== 1 || target.closest(".calendar-nav-arrow")) return;

                start = { x: event.touches[0].clientX, y: event.touches[0].clientY };

                timer = setTimeout(() => {
                    timer = null;
                    opened = true;
                    target.dispatchEvent(new MouseEvent("contextmenu", {
                        bubbles: true,
                        cancelable: true,
                        clientX: start.x,
                        clientY: start.y
                    }));
                }, 500);

            }, { passive: true });

            area.addEventListener("touchmove", event => {
                if (timer && start && Math.hypot(event.touches[0].clientX - start.x, event.touches[0].clientY - start.y) > 10) {
                    cancel();
                }
            }, { passive: true });

            document.addEventListener("contextmenu", event => {
                if (timer && event.isTrusted) {
                    cancel();
                    opened = true;
                }
            }, true);

            /* Stop the tap that ends a long press from opening the paper or day. */
            area.addEventListener("touchend", event => {
                cancel();
                if (opened) {
                    event.preventDefault();
                    opened = false;
                }
            });

            area.addEventListener("touchcancel", cancel);
        })();

        document.addEventListener("click", event => {
            if (!event.target.closest("#calendarContextMenu")) closeCalendarContextMenu();
        });

        document.addEventListener("keydown", event => {
            if (event.key === "Escape") closeCalendarContextMenu();
        });

        window.addEventListener("resize", closeCalendarContextMenu);

        window.addEventListener("scroll", event => {
            if (!(event.target instanceof Element && event.target.closest("#calendarContextMenu"))) {
                closeCalendarContextMenu();
            }
        }, true);
    }

    /* ---------------- completed papers list ---------------- */

    let completedListData = null;
    let completedListUser = null;
    let completedListLoading = false;

    /* A completed paper only stores its code; the search index knows its subject. */
    function completedEntryLabel(entry) {
        const code = String(entry && entry.code || "").toLowerCase();
        const index = typeof cashewPaperSearchIndex !== "undefined" ? cashewPaperSearchIndex : {};
        const info = index[code];
        return info
            ? formatScheduledEntryLabel({ subject: info.subject, paper: info.paper, code })
            : String(entry && entry.code || "paper");
    }

    function paperCodeFromKey(key) {
        const parts = String(key).split("-");
        if (parts.length < 5) return "";
        return (parts[0] + "_" + parts[3] + "_qp_" + parts[4]).toLowerCase();
    }

    function bestScore(attempts) {
        return attempts.reduce((best, attempt) => Math.max(best, Number(attempt.score) || 0), 0);
    }

    async function loadCompletedList() {

        completedListLoading = true;
        const userId = calendarUserId;

        try {

            const local = readCompletedPapers(userId);
            const [summary, attempts] = await Promise.all([
                CashewUserData.getProgressSummary(),
                CashewUserData.getAllPaperAttempts()
            ]);

            const keys = Array.from(new Set(summary.completedKeys.concat(Object.keys(local))));
            const index = typeof cashewPaperSearchIndex !== "undefined" ? cashewPaperSearchIndex : {};

            completedListData = keys
                .filter(key => summary.completedKeys.indexOf(key) !== -1)
                .map(key => {
                    const stored = local[key] || {};
                    const code = String(stored.code || paperCodeFromKey(key) || key).toLowerCase();
                    const info = index[code] || {};
                    const completedAt = stored.completedAt ? new Date(stored.completedAt) : null;
                    return {
                        key,
                        code,
                        label: formatScheduledEntryLabel({ subject: info.subject, paper: info.paper, code }),
                        href: info.path ? "../" + info.path : (stored.href || ""),
                        completedAt: completedAt && !Number.isNaN(completedAt.getTime()) ? completedAt : null,
                        attempts: attempts[key] || []
                    };
                })
                .sort((a, b) => {
                    if (a.completedAt && b.completedAt) return b.completedAt - a.completedAt;
                    if (a.completedAt) return -1;
                    if (b.completedAt) return 1;
                    return a.code.localeCompare(b.code);
                });

            completedListUser = userId;

        } catch (error) {

            console.error("cashewpapers: unable to load completed papers", error);
            completedListData = [];
            completedListUser = userId;

        } finally {

            completedListLoading = false;
        }
    }

    function renderCompletedList() {

        const section = document.getElementById("calendarCompletedList");
        const list = document.getElementById("calendarCompletedItems");
        const count = document.getElementById("calendarCompletedCount");

        if (activeTab !== "completed" || !calendarUserId) {
            section.hidden = true;
            return;
        }

        section.hidden = false;

        if (completedListUser !== calendarUserId || !completedListData) {
            count.textContent = "";
            list.innerHTML = '<li class="calendar-completed-empty">loading your completed papers...</li>';
            if (!completedListLoading) loadCompletedList().then(renderCompletedList);
            return;
        }

        count.textContent = completedListData.length
            ? completedListData.length + (completedListData.length === 1 ? " paper" : " papers")
            : "";

        if (!completedListData.length) {
            list.innerHTML = '<li class="calendar-completed-empty">no completed papers yet. mark a paper as completed and it shows up here.</li>';
            return;
        }

        list.innerHTML = completedListData.map(item => {

            const date = item.completedAt
                ? item.completedAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }).toLowerCase()
                : "date not recorded";

            let score = "no score logged";

            if (item.attempts.length) {
                const latest = item.attempts[item.attempts.length - 1].score;
                score = "latest " + latest + " marks";
                if (item.attempts.length > 1) {
                    const best = bestScore(item.attempts);
                    if (String(best) !== String(latest)) score += " · best " + best;
                    score += " · " + item.attempts.length + " attempts";
                }
            }

            return (
                '<li class="calendar-completed-row">' +
                    '<span class="calendar-completed-date">' + escapeHtml(date) + "</span>" +
                    '<span class="calendar-completed-paper">' +
                        '<span class="calendar-completed-name">' + escapeHtml(item.label) + "</span>" +
                        '<span class="calendar-completed-code">' + escapeHtml(item.code) + "</span>" +
                    "</span>" +
                    '<span class="calendar-completed-score' + (item.attempts.length ? "" : " none") + '">' + escapeHtml(score) + "</span>" +
                    (item.href
                        ? '<a class="paper-button calendar-completed-open" href="' + escapeHtml(item.href) + '">open paper</a>'
                        : "") +
                "</li>"
            );
        }).join("");
    }

    function renderGrid() {

        const grid =
            document.getElementById(
                "calendarGrid"
            );

        const title =
            document.getElementById(
                "calendarMonthTitle"
            );

        title.textContent =
            formatMonthTitle(
                currentMonth
            );

        const firstOfMonth =
            new Date(
                currentMonth
            );

        const startOffset =
            firstOfMonth.getDay();

        const gridStart =
            new Date(
                firstOfMonth
            );

        gridStart.setDate(
            gridStart.getDate() -
            startOffset
        );

        const today =
            new Date();

        today.setHours(
            0,
            0,
            0,
            0
        );

        const completedMode =
            activeTab ===
            "completed";

        const data =
            completedMode
                ? completedSchedule
                : schedule;

        let html = "";

        for (
            let i = 0;
            i < 42;
            i++
        ) {

            const cellDate =
                new Date(
                    gridStart
                );

            cellDate.setDate(
                cellDate.getDate() +
                i
            );

            const key =
                dateKey(
                    cellDate
                );

            const outside =
                cellDate.getMonth() !==
                currentMonth.getMonth();

            const isToday =
                cellDate.getTime() ===
                today.getTime();

            const entries =
                data[key] || [];

            let pills = "";

            if (
                completedMode
            ) {

                pills =
                    entries
                        .map(
                            (
                                entry,
                                index
                            ) => {

                                const completedDate =
                                    new Date(
                                        entry.completedAt
                                    );

                                const title =
                                    Number.isNaN(
                                        completedDate.getTime()
                                    )
                                        ? ""
                                        : (
                                            "completed " +
                                            completedDate.toLocaleDateString(
                                                "en-US",
                                                {
                                                    month: "long",
                                                    day: "numeric",
                                                    year: "numeric"
                                                }
                                            )
                                        );

                                return (
                                    '<div' +
                                    ' class="calendar-entry-pill calendar-completed-pill"' +
                                    ' data-completed-entry="true"' +
                                    ' data-completed-index="' +
                                    index +
                                    '"' +
                                    (
                                        title
                                            ? ' title="' +
                                              escapeHtml(
                                                  title
                                              ) +
                                              '"'
                                            : ""
                                    ) +
                                    '>' +
                                    escapeHtml(completedEntryLabel(entry)) +
                                    "</div>"
                                );

                            }
                        )
                        .join("");

            } else {

                pills =
                    entries
                        .map(
                            entry => {

                                const color =
                                    normalizeCalendarColor(
                                        entry.color
                                    );

                                return (
                                    '<div class="calendar-entry-pill" ' +
                                    'data-scheduled-entry="true" ' +
                                    'data-calendar-color="' +
                                    escapeHtml(
                                        color
                                    ) +
                                    '" ' +
                                    'data-event-id="' +
                                    escapeHtml(
                                        entry.id
                                    ) +
                                    '">' +
                                    escapeHtml(
                                        formatScheduledEntryLabel(
                                            entry
                                        )
                                    ) +
                                    "</div>"
                                );

                            }
                        )
                        .join("");

            }

            html +=
                '<div class="calendar-cell' +
                (
                    outside
                        ? " outside"
                        : ""
                ) +
                (
                    isToday
                        ? " today"
                        : ""
                ) +
                '" data-date="' +
                key +
                '">' +
                '<div class="calendar-date-num">' +
                cellDate.getDate() +
                "</div>" +
                pills +
                "</div>";

        }

        grid.innerHTML =
            html;

        grid.classList.toggle("is-scheduling", schedulingActive && !completedMode);

        grid.querySelectorAll(
            ".calendar-cell"
        ).forEach(
            cell => {

                cell.addEventListener(
                    "click",
                    event => {

                        const completedEntryElement =
                            event.target.closest(
                                "[data-completed-entry]"
                            );

                        if (
                            completedMode
                        ) {

                            if (
                                completedEntryElement
                            ) {

                                const entries =
                                    completedSchedule[
                                        cell.dataset.date
                                    ] || [];

                                const index =
                                    Number(
                                        completedEntryElement
                                            .dataset
                                            .completedIndex
                                    );

                                const entry =
                                    entries[index];

                                if (entry) {
                                    navigateToScheduledPaper(
                                        entry
                                    );
                                }

                            }

                            return;
                        }

                        const entryElement =
                            event.target.closest(
                                "[data-scheduled-entry]"
                            );

                        if (
                            entryElement
                        ) {

                            const entries =
                                schedule[
                                    cell.dataset.date
                                ] || [];

                            const entryId =
                                entryElement.dataset
                                    .eventId;

                            const entry =
                                entries.find(
                                    item =>
                                        String(
                                            item.id
                                        ) ===
                                        String(
                                            entryId
                                        )
                                );

                            if (entry) {

                                navigateToScheduledPaper(
                                    entry
                                );

                                return;
                            }

                        }

                        /* A day only takes a click while scheduling a paper from its calendar button. */
                        if (schedulingActive) {
                            addSchedulingPaperToDate(cell.dataset.date);
                        }

                    }
                );

            }
        );

        renderCompletedList();

    }

    async function addEntryToDate(
        key,
        entry
    ) {

        await CashewUserData
            .addCalendarEvent(
                key,
                entry
            );

        await loadSchedule();

    }

    async function addSchedulingPaperToDate(
        key
    ) {

        try {

            await addEntryToDate(
                key,
                {
                    code:
                        schedulingCode ||
                        "paper",

                    subject:
                        schedulingSubject ||
                        "",

                    paper:
                        schedulingPaper ||
                        "",

                    path:
                        schedulingPath ||
                        "",

                    questionPath:
                        schedulingFile ||
                        "",

                    paperKey:
                        schedulingKey ||
                        ""
                }
            );

            schedulingActive =
                false;

            renderBanner();

            await loadSchedule();

            renderGrid();

            const url =
                new URL(
                    window.location.href
                );

            url.searchParams.delete(
                "key"
            );

            url.searchParams.delete(
                "code"
            );

            url.searchParams.delete(
                "subject"
            );

            url.searchParams.delete(
                "paper"
            );

            url.searchParams.delete(
                "path"
            );

            url.searchParams.delete(
                "file"
            );

            url.searchParams.delete(
                "add"
            );

            window.history.replaceState(
                {},
                "",
                url.toString()
            );

        } catch (error) {

            console.error(
                "cashewpapers: unable to schedule paper",
                error
            );

        }

    }

    document
        .getElementById(
            "calendarTabScheduled"
        )
        .addEventListener(
            "click",
            () => {
                switchTab(
                    "scheduled"
                );
            }
        );

    document
        .getElementById(
            "calendarTabCompleted"
        )
        .addEventListener(
            "click",
            () => {
                switchTab(
                    "completed"
                );
            }
        );

    document
        .getElementById(
            "calendarPrevMonth"
        )
        .addEventListener(
            "click",
            () => {

                currentMonth.setMonth(
                    currentMonth.getMonth() -
                    1
                );

                renderGrid();

            }
        );

    document
        .getElementById(
            "calendarNextMonth"
        )
        .addEventListener(
            "click",
            () => {

                currentMonth.setMonth(
                    currentMonth.getMonth() +
                    1
                );

                renderGrid();

            }
        );

    window.addEventListener(
        "cashew-auth-change",
        async () => {

            const user =
                await getCurrentUser();

            const nextUserId =
                user
                    ? String(
                        user.id
                    )
                    : null;

            if (
                nextUserId ===
                calendarUserId
            ) {
                return;
            }

            calendarUserId =
                nextUserId;

            try {

                await refreshCalendarData();

            } catch (error) {

                schedule = {};
                completedSchedule = {};

                renderBanner();
                renderModeNote();
                renderGrid();

            }

        }
    );

    initializeCalendarTip();
    initializeCalendarContextMenu();
    renderDayLabels();
    updateTabUI();
    renderBanner();
    renderModeNote();

    /*
        Render immediately, then hydrate both
        account-owned calendars asynchronously.
    */

    renderGrid();

    Promise.all([
        loadSchedule(),
        loadCompletedPapers()
    ])
        .then(
            () => {

                renderBanner();
                renderModeNote();
                renderGrid();

            }
        )
        .catch(
            error => {

                console.error(
                    "cashewpapers: unable to load calendar",
                    error
                );

                schedule = {};
                completedSchedule = {};

                renderBanner();
                renderModeNote();
                renderGrid();

            }
        );

})();
            </script>
        `,
        1
    );
}


/* ============================================================
   CATEGORIZED SUBJECT SCANNING

   Builds the per-category year/session/paper tree for one
   category of one subject, writes its pages, and adds its
   papers to the search index. This is exactly the algorithm
   the original generator used only for mathematics, now
   applied to any subject in SUBJECT_CATEGORIES (including
   computerscience, psychology, and economics).
   ============================================================ */

function buildCategoryYears(subjectKey, categoryKey, gradeBoundaries = {}) {

    const categoryYears = {};

    /*
        Build the category data from the same unified database
        logic used by buildDatabase().

        This means both:
        - existing nested papers
        - new flat papers in papers/<subject>/

        appear in the generated category pages.
    */

    const subjectPath =
        path.join(PAPERS_DIR, subjectKey);

    for (const file of scanFiles(subjectPath)) {

        if (!isPaperResourceFilename(path.basename(file.relative))) {
            continue;
        }

        const parts =
            file.relative.split(path.sep);

        let year;
        let sessionFolder;
        let filename;
        let fileCategoryKey = null;
        let isFlatFile = false;

        /*
            Existing nested structure:

            <category>/<year>/<session>/file.pdf
        */

        if (parts.length >= 4) {

            fileCategoryKey = parts[0];
            year = parts[1];
            sessionFolder = parts[2];
            filename = parts[3];

        }

        /*
            New flat structure:

            file.pdf
        */

        else if (parts.length === 1) {

            isFlatFile = true;
            filename = parts[0];

        }

        else {
            continue;
        }

        const parsed =
            parsePaperFilename(filename);

        if (!parsed) {
            continue;
        }

        if (
            parsed.type === "sf" &&
            subjectKey !== "computer-science"
        ) {
            continue;
        }

        /*
            Only include files belonging to the category
            currently being generated.
        */

        if (isFlatFile) {

            fileCategoryKey =
                inferFlatCategory(
                    subjectKey,
                    parsed.paper
                );

            if (
                fileCategoryKey !== categoryKey
            ) {
                continue;
            }

            year =
                "20" +
                parsed.sessionCode.slice(1);

            sessionFolder =
                parsed.sessionCode;

        } else {

            if (
                fileCategoryKey !== categoryKey
            ) {
                continue;
            }

        }

        if (!categoryYears[year]) {
            categoryYears[year] = {};
        }

        if (
            !categoryYears[year][sessionFolder]
        ) {

            categoryYears[year][sessionFolder] = {
                sessionCode: parsed.sessionCode,
                gradeBoundary: gradeBoundaries[parsed.sessionCode] || null,
                papers: {}
            };

        }

        const session =
            categoryYears[year][sessionFolder];

        if (!session.papers[parsed.paper]) {

            session.papers[parsed.paper] = {
                paper: parsed.paper,
                question: null,
                markScheme: null,
                examinerReport: null,
                insert: null,
                sourceFile: null,
                code: null
            };

        }

        const paper =
            session.papers[parsed.paper];

        const publicPath =
            filePublicPath(
                subjectKey,
                file
            );

        /*
            Existing nested files take priority over
            flat duplicates.
        */

        if (parsed.type === "qp") {

            if (
                !paper.question ||
                !isFlatFile
            ) {

                paper.question =
                    publicPath;

                paper.code =
                    filename.replace(
                        /\.pdf$/i,
                        ""
                    );

            }

        }

        if (parsed.type === "ms") {

            if (
                !paper.markScheme ||
                !isFlatFile
            ) {

                paper.markScheme =
                    publicPath;

            }

        }

        if (parsed.type === "er") {

            if (
                !paper.examinerReport ||
                !isFlatFile
            ) {

                paper.examinerReport =
                    publicPath;

            }

        }

        if (parsed.type === "in") {

            if (
                !paper.insert ||
                !isFlatFile
            ) {

                paper.insert =
                    publicPath;

            }

        }

        if (
            parsed.type === "sf" &&
            subjectKey === "computer-science"
        ) {

            if (!paper.sourceFile || !isFlatFile) {
                paper.sourceFile = publicPath;
            }

        }

    }

    return categoryYears;
}

function writeCategorizedSubjectPages(subjectKey, data) {

    const categories = getCategories(subjectKey);

    for (const [categoryKey] of categories) {

        const categoryYears = buildCategoryYears(
            subjectKey,
            categoryKey,
            data.gradeBoundaries
        );

        /* Keep the search index up to date for this category */

        for (const [year, sessions] of Object.entries(categoryYears)) {

            for (const session of Object.values(sessions)) {

                const slug = sessionSlug(session.sessionCode);

                for (const paper of Object.values(session.papers)) {

                    if (!paper.code) {
                        continue;
                    }

                    PAPER_SEARCH_INDEX[paper.code.toLowerCase()] = {
                        path: `${subjectKey}/${categoryKey}/${year}/${slug}/#paper-${paper.code}`,
                        code: paper.code
                    };

                }

            }

        }

        const categoryDir = path.join(DIST_DIR, subjectKey, categoryKey);

        writeFile(
            path.join(categoryDir, "index.html"),
            generateCategoryPage(subjectKey, data.subject, categoryKey, categoryYears)
        );

        for (const [year, sessions] of Object.entries(categoryYears)) {

            writeFile(
                path.join(categoryDir, year, "index.html"),
                generateYearPage(subjectKey, data.subject, categoryKey, year, sessions)
            );

            writeFile(
                path.join(categoryDir, year, "all", "index.html"),
                generateAllPapersPage(
                    subjectKey,
                    data.subject,
                    categoryKey,
                    year,
                    sessions
                )
            );

            for (const [folder, session] of Object.entries(sessions)) {

                const slug = sessionSlug(session.sessionCode);

                writeFile(
                    path.join(categoryDir, year, slug, "index.html"),
                    generateSessionPage(subjectKey, data.subject, categoryKey, year, session)
                );

            }

        }

    }

}

function writeUncategorizedSubjectPages(subjectKey, data) {

    for (const [year, sessions] of Object.entries(data.years)) {

        writeFile(
            path.join(DIST_DIR, subjectKey, year, "index.html"),
            generateYearPage(subjectKey, data.subject, null, year, sessions)
        );

        writeFile(
            path.join(DIST_DIR, subjectKey, year, "all", "index.html"),
            generateAllPapersPage(
                subjectKey,
                data.subject,
                null,
                year,
                sessions
            )
        );

        for (const [folder, session] of Object.entries(sessions)) {

            const slug = sessionSlug(session.sessionCode);

            writeFile(
                path.join(DIST_DIR, subjectKey, year, slug, "index.html"),
                generateSessionPage(subjectKey, data.subject, null, year, session)
            );

        }

    }

}


/* ============================================================
   GENERATE EVERYTHING
   ============================================================ */

/* ============================================================
   GRADE THRESHOLD PAGES

   /<subject>/grade-thresholds/ lists every exam series with a
   threshold table, and /<subject>/grade-thresholds/<series>/
   shows one series (e.g. may-june-2024). Students search for these
   ("9702 grade thresholds june 2024"), most of all on results day.

   generate.js clears dist/ when it starts, so the tables themselves
   are filled in afterwards by paper-facts.js from
   data/grade-boundaries.json (written by grade-boundaries.js).
   ============================================================ */

const THRESHOLD_SERIES = {
    m: { slug: "february-march", label: "feb/march", month: "march", order: 1 },
    s: { slug: "may-june", label: "may/june", month: "june", order: 2 },
    w: { slug: "october-november", label: "oct/nov", month: "november", order: 3 }
};

/* { subjectKey: [{ key: "9702_s24", year, letter, slug, label, pdf }] }, newest first */
function thresholdSeriesBySubject(subjects) {

    const byCode = {};
    for (const [subjectKey, subject] of Object.entries(subjects)) {
        byCode[String(subject.code)] = subjectKey;
    }

    const result = {};
    const seen = new Set();

    for (const file of scanFiles(PAPERS_DIR)) {

        const parsed = parseGradeBoundaryFilename(path.basename(file.relative));
        if (!parsed || file.external) continue;

        const subjectKey = byCode[parsed.code];
        const series = THRESHOLD_SERIES[parsed.sessionCode[0]];
        if (!subjectKey || !series) continue;

        const key = parsed.code + "_" + parsed.sessionCode;
        if (seen.has(key)) continue;
        seen.add(key);

        const year = "20" + parsed.sessionCode.slice(1);

        (result[subjectKey] = result[subjectKey] || []).push({
            key,
            year,
            letter: parsed.sessionCode[0],
            slug: series.slug + "-" + year,
            label: series.label + " " + year,
            month: series.month + " " + year,
            pdf: "papers/" + file.relative.split(path.sep).join("/")
        });
    }

    for (const list of Object.values(result)) {
        list.sort((a, b) =>
            Number(b.year) - Number(a.year) ||
            THRESHOLD_SERIES[b.letter].order - THRESHOLD_SERIES[a.letter].order
        );
    }

    return result;
}

function generateThresholdHubPage(subjectKey, subject, list) {

    const years = [];
    for (const series of list) {
        let group = years.find(entry => entry.year === series.year);
        if (!group) {
            group = { year: series.year, series: [] };
            years.push(group);
        }
        group.series.push(series);
    }

    const name = subject.name.toLowerCase();

    return documentHTML(
        `${subject.name} grade thresholds`,
        `
            <div class="page-header">

                ${breadcrumbHTML([
                    { label: "subjects", href: "../../" },
                    { label: subjectShortLabel(subjectKey, subject), href: "../" },
                    { label: "grade thresholds", current: true }
                ])}

                <h1>${name} ${subject.code} grade thresholds</h1>

                <p>the lowest raw mark you need for grades a to e on every ${name} paper, for each exam series since ${years[years.length - 1].year}. pick a series.</p>

            </div>

            <div class="gt-years">
                ${years.map(group => `
                    <section class="gt-year">
                        <h2>${group.year}</h2>
                        <div class="gt-series-links">
                            ${group.series
                                .slice()
                                .sort((a, b) => THRESHOLD_SERIES[a.letter].order - THRESHOLD_SERIES[b.letter].order)
                                .map(series => `<a href="${series.slug}/">${THRESHOLD_SERIES[series.letter].label}</a>`)
                                .join("")}
                        </div>
                    </section>
                `).join("")}
            </div>

            <p class="gt-note">a* isn't set for single papers: cambridge only awards it for the whole qualification.</p>
        `,
        2
    );
}

function generateThresholdSeriesPage(subjectKey, subject, series, newer, older) {

    const name = subject.name.toLowerCase();

    return documentHTML(
        `${subject.code} grade thresholds ${series.label}`,
        `
            <div class="page-header">

                ${breadcrumbHTML([
                    { label: "subjects", href: "../../../" },
                    { label: subjectShortLabel(subjectKey, subject), href: "../../" },
                    { label: "grade thresholds", href: "../" },
                    { label: series.label, current: true }
                ])}

                <h1>${subject.code} grade thresholds · ${series.label}</h1>

                <p>the lowest raw mark you need for each grade on every ${name} (${subject.code}) paper in the ${series.month} exams (${series.key}_gt). a* isn't set for single papers: cambridge only awards it for the whole qualification.</p>

            </div>

            <section class="gt-card">
                <!--threshold-table:${series.key}-->
                <p class="gt-source">from cambridge's official table: <a href="../../../${series.pdf}">${series.key}_gt.pdf</a></p>
            </section>

            <nav class="gt-pager" aria-label="other exam series">
                ${newer ? `<a href="../${newer.slug}/">← ${newer.label}</a>` : "<span></span>"}
                ${older ? `<a href="../${older.slug}/">${older.label} →</a>` : "<span></span>"}
            </nav>

            <a class="gt-cta" href="../../../signup/">
                <span>mark your papers and see the grade you'd get.</span>
                <strong>sign up free →</strong>
            </a>
        `,
        3
    );
}

function writeThresholdPages(subjects) {

    const all = thresholdSeriesBySubject(subjects);
    let count = 0;

    for (const [subjectKey, list] of Object.entries(all)) {

        const subject = subjects[subjectKey];
        const dir = path.join(DIST_DIR, subjectKey, "grade-thresholds");

        writeFile(path.join(dir, "index.html"), generateThresholdHubPage(subjectKey, subject, list));

        list.forEach((series, index) => {
            writeFile(
                path.join(dir, series.slug, "index.html"),
                generateThresholdSeriesPage(subjectKey, subject, series, list[index - 1], list[index + 1])
            );
            count++;
        });
    }

    console.log(`Grade threshold pages: ${count}`);
}


/* ============================================================
   LLMS.TXT

   A short plain-text map of the site for AI assistants and
   answer engines (the llmstxt.org format): what the site is,
   where each subject lives and how paper URLs are built.
   ============================================================ */

function llmsText(subjects) {

    const site = "https://cashewpapers.com";
    const thresholds = thresholdSeriesBySubject(subjects);

    const subjectLines = Object.entries(subjects).map(([key, subject]) => {
        const extra = thresholds[key]
            ? ` Grade thresholds: ${site}/${key}/grade-thresholds/`
            : "";
        return `- [${subject.name} ${subject.code}](${site}/${key}/): past papers and mark schemes by paper, year and series.${extra}`;
    });

    const faqLines = GUIDE_FAQ.map(item => `- ${item.question} ${item.answer}`);

    const sample = PAPER_DETAILS["9702_s24_qp_11"] && PAPER_PAGES.get(PAPER_DETAILS["9702_s24_qp_11"].f);
    const sampleURL = sample ? `${site}/${sample.path.replace(/^\/+|\/+$/g, "")}/` : `${site}/physics/`;

    return [
        "# Cashew Papers",
        "",
        "> Free Cambridge International AS & A Level past papers, mark schemes, inserts and grade thresholds from 2021 onwards, sorted by subject, paper, year and series. Built by a student to make finding and practising past papers simple.",
        "",
        "Every paper has its own page with the question paper, the mark scheme a click away, and the grade thresholds for that series. No account is needed to view anything. A free account saves progress, scores and an exam calendar.",
        "",
        "## Subjects",
        "",
        ...subjectLines,
        "",
        "## How pages are organised",
        "",
        `- Paper page: ${site}/{subject}/{paper type}/{year}/{series}/{code}/, for example ${sampleURL}`,
        "- Paper codes follow Cambridge's format: syllabus_series+year_type_paper, e.g. 9702_s24_qp_11 (s = May/June, m = February/March, w = October/November; qp = question paper, ms = mark scheme, in = insert, gt = grade thresholds).",
        `- Grade thresholds per series: ${site}/{subject}/grade-thresholds/{series}-{year}/, for example ${site}/physics/grade-thresholds/may-june-2024/`,
        "",
        "## Tools",
        "",
        `- [Exam timetable](${site}/timetable/): upcoming Cambridge AS & A Level exam dates for these subjects, by administrative zone and country.`,
        `- [Why Cashew Papers](${site}/guide/): what the site does and common questions.`,
        `- [Sign up](${site}/signup/): free account to track papers and scores.`,
        "",
        "## Common questions",
        "",
        ...faqLines,
        "",
        "## Optional",
        "",
        `- [Sitemap](${site}/sitemap.xml)`,
        `- [Instagram](${INSTAGRAM_URL})`,
        ""
    ].join("\n");
}


/* ============================================================
   EXAM TIMETABLE PAGE

   /timetable/: the upcoming Cambridge exam dates for the eight
   subjects, per administrative zone, from exam-timetables.json.
   Every zone is in the HTML; a small script shows the one picked.
   ============================================================ */

const TIMETABLE_MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const TIMETABLE_DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

function timetableDate(iso) {
    const [year, month, day] = iso.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return `${TIMETABLE_DAYS[date.getUTCDay()]} ${day} ${TIMETABLE_MONTHS[month - 1]}`;
}

/* The most recent question paper page for a component, e.g. 9702 paper 12. */
function latestPaperPageFor(code, component) {

    let best = null;

    for (const [paperCode, details] of Object.entries(PAPER_DETAILS)) {

        const match = paperCode.match(/^(\d{4})_([msw])(\d{2})_qp_(\d+)$/);
        if (!match || match[1] !== code || match[4] !== component) continue;

        const page = PAPER_PAGES.get(details.f);
        if (!page) continue;

        const rank = Number(match[3]) * 10 + { m: 1, s: 2, w: 3 }[match[2]];
        if (!best || rank > best.rank) best = { rank, code: paperCode, path: page.path };
    }

    return best;
}

/* Plain-English names for each paper (first digit of the component). */
const PAPER_NAMES = {
    "9709": { 1: "pure 1", 2: "pure 2", 3: "pure 3", 4: "mechanics", 5: "stats 1", 6: "stats 2" },
    "9702": { 1: "multiple choice", 2: "as structured", 3: "practical", 4: "a level structured", 5: "planning & analysis" },
    "9701": { 1: "multiple choice", 2: "as structured", 3: "practical", 4: "a level structured", 5: "planning & analysis" },
    "9700": { 1: "multiple choice", 2: "as structured", 3: "practical", 4: "a level structured", 5: "planning & analysis" },
    "9708": { 1: "multiple choice", 2: "data response & essays", 3: "multiple choice", 4: "data response & essays" },
    "9618": { 1: "theory fundamentals", 2: "problem-solving & programming", 3: "advanced theory", 4: "practical programming" },
    "9990": { 1: "approaches, issues & debates", 2: "research methods", 3: "specialist options: theory", 4: "specialist options: application" },
    "9609": { 1: "business concepts 1", 2: "business concepts 2", 3: "business decision-making", 4: "business strategy" }
};

function generateTimetablePage(subjects) {

    const timetables = readJSON(path.join(__dirname, "data", "exam-timetables.json"));
    const countries = readJSON(path.join(__dirname, "data", "countries.json"));

    const today = new Date().toISOString().slice(0, 10);

    const subjectByCode = {};
    for (const [subjectKey, subject] of Object.entries(subjects)) {
        subjectByCode[String(subject.code)] = { subjectKey, subject };
    }

    /* Upcoming series first: the one that starts soonest. */
    const seriesList = Object.entries(timetables.series)
        .map(([id, series]) => {
            const dates = Object.values(series.zones).flat().map(row => row.date).sort();
            return { id, series, first: dates[0], last: dates[dates.length - 1] };
        })
        .filter(entry => entry.last >= today)
        .sort((a, b) => (a.first < b.first ? -1 : 1));

    const zoneIds = Object.keys(countries.zones);
    const defaultZone = "4";

    const zoneOptions = zoneIds
        .map(zone => `<option value="${zone}"${zone === defaultZone ? " selected" : ""}>zone ${zone}: ${countries.zones[zone].name}</option>`)
        .join("");

    const countryOptions = countries.countries
        .map(country => `<option value="${country.code}" data-zones="${country.zones.join(",")}">${country.name}</option>`)
        .join("");

    /* Where "browse ... papers" goes: the paper type's page, or the subject. */
    function browseLink(row) {

        const { subjectKey, subject } = subjectByCode[row.code];
        const categoryKey = inferFlatCategory(subjectKey, row.component);
        const category = categoryKey && (SUBJECT_CATEGORIES[subjectKey] || []).find(([key]) => key === categoryKey);

        const labels = {
            statsmech: "stats & mechanics",
            mcq: "multiple choice",
            responses: "data response",
            approaches: "approaches & research",
            specialist: "specialist options"
        };

        return category
            ? `<a href="../${subjectKey}/${categoryKey}/">browse ${labels[categoryKey] || category[3]} papers</a>`
            : `<a href="../${subjectKey}/">browse ${subject.name.toLowerCase()} papers</a>`;
    }

    function rowHTML(row) {

        const name = (PAPER_NAMES[row.code] || {})[String(row.component).charAt(0)];

        return `
            <tr>
                <td>${timetableDate(row.date)}</td>
                <td>paper ${row.component} <span class="tt-level">${row.level === "AL" ? "a2" : "as"}</span>${name ? `<span class="tt-name">${name}</span>` : ""}</td>
                <td>${row.session ? row.session.toLowerCase() : "test window"}</td>
                <td>${row.duration || "–"}</td>
                <td>${browseLink(row)}</td>
            </tr>
        `;
    }

    function zoneHTML(rows) {

        const bySubject = {};
        for (const row of rows) {
            (bySubject[row.code] = bySubject[row.code] || []).push(row);
        }

        return Object.keys(subjects)
            .map(subjectKey => subjects[subjectKey])
            .filter(subject => bySubject[subject.code])
            .map(subject => {

                /* The same paper can be listed twice (e.g. a test window per level). */
                const seen = new Set();
                const subjectRows = bySubject[subject.code]
                    .slice()
                    .sort((a, b) => (a.date + (a.session || "") + a.component < b.date + (b.session || "") + b.component ? -1 : 1))
                    .filter(row => {
                        const id = row.component + row.date + row.session;
                        if (seen.has(id)) return false;
                        seen.add(id);
                        return true;
                    });

                return `
                    <section class="tt-subject">
                        <h3><a href="../${subjectByCode[subject.code].subjectKey}/">${subject.name.toLowerCase()} ${subject.code}</a></h3>
                        <div class="tt-table-wrap">
                            <table class="tt-table">
                                <thead>
                                    <tr><th scope="col">date</th><th scope="col">paper</th><th scope="col">session</th><th scope="col">length</th><th scope="col">past papers</th></tr>
                                </thead>
                                <tbody>${subjectRows.map(rowHTML).join("")}</tbody>
                            </table>
                        </div>
                    </section>
                `;
            })
            .join("");
    }

    const seriesHTML = seriesList
        .map(({ id, series }) => {

            const zones = Object.keys(series.zones);
            const singleZone = zones.length === 1;

            return `
                <section class="tt-series" data-series="${id}">
                    <h2>${series.label}${singleZone ? ` <span class="tt-only">india only (zone ${zones[0]})</span>` : ""}</h2>
                    ${zones.map(zone => `
                        <div class="tt-zone" data-zone="${zone}"${singleZone || zone === defaultZone ? "" : " hidden"}>
                            ${zoneHTML(series.zones[zone])}
                        </div>
                    `).join("")}
                    ${singleZone
                        ? `<p class="tt-missing" hidden>this series is only sat in india, so it isn't on your timetable.</p>`
                        : `<p class="tt-missing" hidden>no timetable for this zone in this series.</p>`}
                    <p class="tt-sources">from cambridge's final timetables: ${Object.entries(series.sources)
                        .map(([zone, url]) => `<a href="${url}" rel="noopener">zone ${zone}</a>`)
                        .join(" · ")}</p>
                </section>
            `;
        })
        .join("");

    const firstSeries = seriesList[0];
    const headline = firstSeries
        ? firstSeries.series.label
        : "";

    return documentHTML(
        "exam timetable",
        `
            <div class="page-header">

                ${breadcrumbHTML([
                    { label: "subjects", href: "../" },
                    { label: "exam timetable", current: true }
                ])}

                <h1>cie a level exam timetable ${headline ? headline.replace(/^.* /, "") : ""}</h1>

                <p>${seriesList.map(entry => entry.series.label).join(" and ")} exam dates for maths, physics, chemistry, biology, economics, computer science, psychology and business, from cambridge's final timetables. your zone depends on the country your school is in.</p>

            </div>

            <div class="tt-controls">
                <label>
                    <span>country</span>
                    <select id="ttCountry">
                        <option value="">choose your country</option>
                        ${countryOptions}
                    </select>
                </label>
                <label>
                    <span>zone</span>
                    <select id="ttZone">${zoneOptions}</select>
                </label>
            </div>

            <p class="tt-zone-note" id="ttZoneNote">${countries.zones[defaultZone].examples}</p>

            ${seriesHTML}

            <a class="gt-cta" href="../signup/">
                <span>get a countdown to your next exam and plan papers on a calendar.</span>
                <strong>sign up free →</strong>
            </a>

            <script>
            (function () {
                var zones = ${JSON.stringify(Object.fromEntries(zoneIds.map(zone => [zone, countries.zones[zone].examples])))};
                var zoneSelect = document.getElementById("ttZone");
                var countrySelect = document.getElementById("ttCountry");
                var note = document.getElementById("ttZoneNote");

                function show(zone) {
                    document.querySelectorAll(".tt-series").forEach(function (series) {
                        var blocks = series.querySelectorAll(".tt-zone");
                        var found = false;
                        blocks.forEach(function (block) {
                            var match = block.getAttribute("data-zone") === zone;
                            block.hidden = !match;
                            if (match) found = true;
                        });
                        var missing = series.querySelector(".tt-missing");
                        if (missing) missing.hidden = found;
                    });
                    note.textContent = zones[zone] || "";
                    zoneSelect.value = zone;
                    try { localStorage.setItem("cp-timetable-zone", zone); } catch (error) {}
                }

                function countryZones() {
                    var option = countrySelect.options[countrySelect.selectedIndex];
                    var list = option && option.getAttribute("data-zones");
                    return list ? list.split(",") : [];
                }

                function saveCountry() {
                    try { localStorage.setItem("cp-timetable-country", countrySelect.value); } catch (error) {}
                }

                /* A zone that doesn't fit the chosen country clears the country. */
                zoneSelect.addEventListener("change", function () {
                    if (countryZones().indexOf(zoneSelect.value) === -1) {
                        countrySelect.value = "";
                        saveCountry();
                    }
                    show(zoneSelect.value);
                });

                countrySelect.addEventListener("change", function () {
                    saveCountry();
                    var list = countryZones();
                    if (list.length) show(list[0]);
                });

                var savedZone = null;
                var savedCountry = null;
                try {
                    savedZone = localStorage.getItem("cp-timetable-zone");
                    savedCountry = localStorage.getItem("cp-timetable-country");
                } catch (error) {}
                if (savedCountry) {
                    countrySelect.value = savedCountry;
                    if (countryZones().indexOf(savedZone) === -1) countrySelect.value = "";
                }
                if (savedZone && zones[savedZone]) show(savedZone);
            })();
            </script>
        `,
        1
    );
}


function generate() {

    const subjects = readJSON(SUBJECTS_FILE);

    const database = buildDatabase(subjects);

    PAPER_SEARCH_INDEX = buildPaperSearchIndex(database);

    for (const subjectKey of Object.keys(SUBJECT_CATEGORIES)) {
        addCategorizedSearchIndex(subjectKey, subjects[subjectKey].name);
    }

    if (fs.existsSync(DIST_DIR)) {
        fs.rmSync(DIST_DIR, { recursive: true, force: true });
    }

    ensureDir(DIST_DIR);

    /* Search script */

    writeSearchScript();

    /* Image assets */

    copyImageAssets();

    /* Shared CSS */

    writeFile(path.join(DIST_DIR, "style.css"), CSS);

    /* Authentication */

    fs.copyFileSync(
        path.join(WEB_DIR, "auth.js"),
        path.join(DIST_DIR, "auth.js")
    );

    /* Study profile fields */

    fs.copyFileSync(
        path.join(WEB_DIR, "profile.js"),
        path.join(DIST_DIR, "profile.js")
    );

    /* Profile page script */

    fs.copyFileSync(
        path.join(WEB_DIR, "account.js"),
        path.join(DIST_DIR, "account.js")
    );

    /* Predictive search, shared by the home page and the top bar */

    fs.copyFileSync(
        path.join(WEB_DIR, "smart-search.js"),
        path.join(DIST_DIR, "smart-search.js")
    );

    /* Home page script */

    fs.copyFileSync(
        path.join(WEB_DIR, "home.js"),
        path.join(DIST_DIR, "home.js")
    );

    /* Account data layer */

    fs.copyFileSync(
        path.join(WEB_DIR, "user-data.js"),
        path.join(DIST_DIR, "user-data.js")
    );

    /* Home: written at the end, once every session page has been
       added to the search catalog. */

    /* New-user guide */

    writeFile(
        path.join(DIST_DIR, "guide", "index.html"),
        generateGuidePage(guideStats(subjects))
    );

    /* Subject selection */

    writeFile(
        path.join(DIST_DIR, "select-subjects", "index.html"),
        generateSubjectSelectionPage(subjects)
    );

    /* Authentication pages */

    writeFile(path.join(DIST_DIR, "login", "index.html"), generateLoginPage());

    writeFile(path.join(DIST_DIR, "signup", "index.html"), generateSignupPage());


    writeFile(
        path.join(DIST_DIR, "email-confirmed", "index.html"),
        generateEmailConfirmedPage()
    );

    /* Native PDF Viewer */

    writeFile(path.join(DIST_DIR, "viewer", "index.html"), generatePdfReaderPage());

    /* Paper Marking */

    writeFile(path.join(DIST_DIR, "mark", "index.html"), generateMarkingPage());

    /* Scheduler / calendar */

    writeFile(path.join(DIST_DIR, "scheduler", "index.html"), generateSchedulerPage());

    /* Copy local paper resources (grade thresholds, source ZIPs, the shared
       CS insert). PDFs listed in pdf-manifest.json are served from the
       external storage repository and are never copied into dist/. */

    for (const file of scanFiles(PAPERS_DIR)) {

        if (file.external) {
            continue;
        }

        const target = path.join(DIST_DIR, "papers", file.relative);

        ensureDir(path.dirname(target));

        fs.copyFileSync(file.absolute, target);

    }

    /* Generate subject pages */

    for (const [subjectKey, data] of Object.entries(database)) {

        const subjectDir = path.join(DIST_DIR, subjectKey);

        /* Subject homepage */

        writeFile(
            path.join(subjectDir, "index.html"),
            generateSubjectPage(subjectKey, data)
        );

        /* Categorized subjects (mathematics, sciences, computer
           science, psychology, economics, ...) */

        if (hasCategories(subjectKey)) {

            writeCategorizedSubjectPages(subjectKey, data);

        }

        /* Uncategorized subjects (business, ...) go straight
           from the subject page into the year grid */

        else {

            writeUncategorizedSubjectPages(subjectKey, data);

        }

    }

    /* Home, with its search catalog and the exam timetable */

    const searchCatalog = writeSearchCatalog(subjects);

    for (const file of ["exam-timetables.json", "countries.json"]) {
        fs.copyFileSync(
            path.join(__dirname, "data", file),
            path.join(DIST_DIR, "data", file)
        );
    }

    const homeHTML = generateHome(subjects, searchCatalog);

    writeFile(path.join(DIST_DIR, "index.html"), homeHTML);

    /*
        GitHub Pages serves 404.html for unknown addresses (server.js
        does the same for the Node server). It is the home page, with
        <base href="/"> so its relative links load from the site root.
    */
    writeFile(
        path.join(DIST_DIR, "404.html"),
        homeHTML.replace("<head>", '<head>\n    <base href="/">\n    <meta name="robots" content="noindex">')
    );

    writeFile(path.join(DIST_DIR, "account", "index.html"), generateProfilePage(subjects, searchCatalog));

    /* One viewer page per paper, at a clean address (see PAPER_PAGES). */

    writePaperPages();

    /* Grade threshold pages per subject and series (tables filled by paper-facts.js). */

    writeThresholdPages(subjects);

    /* Upcoming exam dates, linked to the latest past paper of each component. */

    writeFile(path.join(DIST_DIR, "timetable", "index.html"), generateTimetablePage(subjects));

    /* A plain-text map of the site for AI assistants (llmstxt.org). */

    writeFile(path.join(DIST_DIR, "llms.txt"), llmsText(subjects));

    /* Search engine metadata, sitemap.xml and robots.txt */

    require("./seo").writeSeo(DIST_DIR, subjects, SUBJECT_CATEGORIES);

    console.log("Cashew Papers build complete.");

}


/* ============================================================
   RUN
   ============================================================ */

generate();
