/*
    External PDF storage
    --------------------

    Most paper PDFs live in a separate public repository
    (ugaryt-market/cashewpapers-pdfs) so this application repository stays
    small enough to deploy. The paths there mirror this repository exactly:

        papers/<subject>/.../<file>.pdf

    pdf-manifest.json (repository root) lists every externally stored file.
    Anything NOT in the manifest is a local file and is served from dist/
    exactly as before (grade thresholds, Computer Science source ZIPs and
    the shared Computer Science Paper 2 insert).

    This is the ONLY place the storage location is configured.
*/

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");

const PDF_STORAGE_REPOSITORY = "ugaryt-market/cashewpapers-pdfs";
const PDF_STORAGE_BRANCH = "main";
const PDF_STORAGE_BASE =
    `https://raw.githubusercontent.com/${PDF_STORAGE_REPOSITORY}/${PDF_STORAGE_BRANCH}`;

const PDF_MANIFEST_FILE = path.join(ROOT, "pdf-manifest.json");

/* Files that must stay in this repository (see README section in the manifest). */
const LOCAL_ONLY_FILES = new Set([
    "papers/computer-science/resources/9618_paper2_insert.pdf"
]);

function toPosix(relativePath) {
    return String(relativePath).split(path.sep).join("/");
}

/*
    Decides whether a repository file is stored externally.
    Used by the migration script; the generator only trusts the manifest.

    Kept local:
      - grade threshold PDFs (<code>_<session>_gt.pdf) wherever they are,
        because generator/grade-boundaries.js parses them at build time
      - everything inside papers/gradethresholds/
      - Computer Science source-file ZIPs (and any non-PDF file)
      - the shared Computer Science Paper 2 insert
*/
function isExternalCandidate(relativePath) {

    const posix = toPosix(relativePath);
    const filename = posix.split("/").pop();

    if (!posix.startsWith("papers/")) return false;
    if (!/\.pdf$/i.test(filename)) return false;
    if (/^\d+_[a-z]\d{2}_gt\.pdf$/i.test(filename)) return false;
    if (posix.startsWith("papers/gradethresholds/")) return false;
    if (LOCAL_ONLY_FILES.has(posix)) return false;

    return true;
}

function externalUrl(relativePath) {
    return PDF_STORAGE_BASE + "/" + toPosix(relativePath)
        .split("/")
        .map(encodeURIComponent)
        .join("/");
}

function isAbsoluteUrl(value) {
    return /^[a-z][a-z0-9+.-]*:/i.test(String(value || ""));
}

let cachedManifest = null;

/*
    Returns { files: Map<relativePath, entry> }.
    A missing manifest simply means "everything is local", which keeps the
    old behaviour working for anyone building an older checkout.
*/
function loadManifest(file = PDF_MANIFEST_FILE) {

    if (cachedManifest && file === PDF_MANIFEST_FILE) {
        return cachedManifest;
    }

    const files = new Map();

    if (fs.existsSync(file)) {

        const raw = JSON.parse(fs.readFileSync(file, "utf8"));

        if (raw.version !== 1 || !Array.isArray(raw.files)) {
            throw new Error(`Unsupported PDF manifest format in ${file}`);
        }

        for (const entry of raw.files) {

            const relative = toPosix(entry.path);

            if (!isExternalCandidate(relative)) {
                throw new Error(
                    `PDF manifest lists ${relative}, which must stay local.`
                );
            }

            if (files.has(relative)) {
                throw new Error(`Duplicate PDF manifest entry: ${relative}`);
            }

            files.set(relative, entry);
        }
    }

    const manifest = { files };

    if (file === PDF_MANIFEST_FILE) {
        cachedManifest = manifest;
    }

    return manifest;
}

module.exports = {
    PDF_STORAGE_REPOSITORY,
    PDF_STORAGE_BRANCH,
    PDF_STORAGE_BASE,
    PDF_MANIFEST_FILE,
    LOCAL_ONLY_FILES,
    isExternalCandidate,
    externalUrl,
    isAbsoluteUrl,
    loadManifest,
    toPosix
};
