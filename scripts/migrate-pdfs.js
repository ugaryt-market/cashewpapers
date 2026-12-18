#!/usr/bin/env node
/*
    Copies the externally stored PDFs from this repository into a local
    checkout of the companion storage repository, verifies every copy by
    size + SHA-256, and writes pdf-manifest.json plus a migration report.

    Usage:
        node scripts/migrate-pdfs.js --target ../cashewpapers-pdfs

    Safe to rerun:
      - files already present with a matching checksum are left alone
      - files present with a different checksum are reported, not overwritten,
        unless --overwrite is given
      - nothing in this repository is deleted (removal is a separate,
        deliberate step once the companion repository has been pushed and
        verified: see scripts/verify-pdf-storage.js)
*/

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const storage = require("../generator/pdf-storage");

const ROOT = path.resolve(__dirname, "..");

function parseArgs(argv) {
    const args = { overwrite: false };
    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        if (arg === "--target") args.target = argv[++i];
        else if (arg === "--manifest") args.manifest = argv[++i];
        else if (arg === "--report") args.report = argv[++i];
        else if (arg === "--overwrite") args.overwrite = true;
        else throw new Error(`Unknown argument: ${arg}`);
    }
    if (!args.target) {
        throw new Error("Missing --target <path to cashewpapers-pdfs checkout>");
    }
    args.target = path.resolve(args.target);
    args.manifest = path.resolve(args.manifest || storage.PDF_MANIFEST_FILE);
    args.report = path.resolve(args.report || path.join(ROOT, "pdf-migration-report.json"));
    return args;
}

function walk(dir, base = dir, out = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full, base, out);
        else if (entry.isFile()) out.push(storage.toPosix(path.relative(base, full)));
    }
    return out;
}

function sha256(file) {
    return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

function main() {

    const args = parseArgs(process.argv.slice(2));

    if (!fs.existsSync(path.join(args.target, ".git"))) {
        throw new Error(`${args.target} is not a git checkout of the storage repository`);
    }

    const allFiles = walk(path.join(ROOT, "papers"))
        .map(relative => "papers/" + relative)
        .sort();

    const report = {
        generatedAt: new Date().toISOString(),
        target: storage.PDF_STORAGE_REPOSITORY,
        totals: {},
        retained: { gradeThresholds: [], sourceZips: [], localOnlyPdfs: [], other: [] },
        copied: [],
        alreadyPresent: [],
        conflicts: [],
        failures: []
    };

    const manifestFiles = [];
    let movedBytes = 0;

    for (const relative of allFiles) {

        const filename = relative.split("/").pop();

        if (!storage.isExternalCandidate(relative)) {
            if (/_gt\.pdf$/i.test(filename) || relative.startsWith("papers/gradethresholds/") && /\.pdf$/i.test(filename)) {
                report.retained.gradeThresholds.push(relative);
            } else if (/\.zip$/i.test(filename)) {
                report.retained.sourceZips.push(relative);
            } else if (/\.pdf$/i.test(filename)) {
                report.retained.localOnlyPdfs.push(relative);
            } else {
                report.retained.other.push(relative);
            }
            continue;
        }

        const source = path.join(ROOT, relative);
        const target = path.join(args.target, relative);

        try {
            const size = fs.statSync(source).size;
            const hash = sha256(source);

            if (fs.existsSync(target)) {
                const existingHash = sha256(target);
                if (existingHash === hash) {
                    report.alreadyPresent.push(relative);
                } else if (args.overwrite) {
                    fs.copyFileSync(source, target);
                    report.copied.push(relative);
                } else {
                    report.conflicts.push({ path: relative, sourceSha256: hash, targetSha256: existingHash });
                    continue;
                }
            } else {
                fs.mkdirSync(path.dirname(target), { recursive: true });
                fs.copyFileSync(source, target);
                report.copied.push(relative);
            }

            const verifiedHash = sha256(target);
            const verifiedSize = fs.statSync(target).size;
            if (verifiedHash !== hash || verifiedSize !== size) {
                throw new Error("checksum mismatch after copy");
            }

            manifestFiles.push({ path: relative, size, sha256: hash });
            movedBytes += size;

        } catch (error) {
            report.failures.push({ path: relative, error: error.message });
        }
    }

    /*
        PDFs already in the storage checkout whose local copy has been
        removed (or that were added straight to the storage repository) stay
        in the manifest. The storage checkout is the source of truth, so a
        rerun after the local copies are deleted never drops entries.
    */
    const listed = new Set(manifestFiles.map(entry => entry.path));
    const storedOnly = walk(path.join(args.target, "papers"))
        .map(relative => "papers/" + relative)
        .filter(relative => storage.isExternalCandidate(relative) && !listed.has(relative))
        .sort();

    report.storedOnly = storedOnly.length;

    for (const relative of storedOnly) {
        const file = path.join(args.target, relative);
        const size = fs.statSync(file).size;
        manifestFiles.push({ path: relative, size, sha256: sha256(file) });
        movedBytes += size;
    }

    manifestFiles.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

    const pdfCount = allFiles.filter(f => /\.pdf$/i.test(f)).length;
    const retainedPdfs = report.retained.gradeThresholds.length + report.retained.localOnlyPdfs.length;

    report.totals = {
        filesScanned: allFiles.length,
        pdfsScanned: pdfCount,
        externalPdfs: manifestFiles.length,
        externalBytes: movedBytes,
        copiedThisRun: report.copied.length,
        alreadyPresent: report.alreadyPresent.length,
        retainedGradeThresholdPdfs: report.retained.gradeThresholds.length,
        retainedSourceZips: report.retained.sourceZips.length,
        retainedLocalOnlyPdfs: report.retained.localOnlyPdfs.length,
        retainedOtherFiles: report.retained.other.length,
        conflicts: report.conflicts.length,
        failures: report.failures.length,
        storedOnlyInStorageRepository: report.storedOnly,
        accountedForAllLocalPdfs:
            manifestFiles.length - report.storedOnly + retainedPdfs +
            report.conflicts.length + report.failures.length === pdfCount
    };

    /* Only write a manifest that is complete and fully verified. */
    if (report.conflicts.length || report.failures.length) {
        fs.writeFileSync(args.report, JSON.stringify(report, null, 2) + "\n");
        console.error("Migration incomplete; manifest NOT written. See " + args.report);
        console.error(JSON.stringify(report.totals, null, 2));
        process.exit(1);
    }

    const manifest = {
        version: 1,
        repository: storage.PDF_STORAGE_REPOSITORY,
        branch: storage.PDF_STORAGE_BRANCH,
        baseUrl: storage.PDF_STORAGE_BASE,
        description:
            "PDFs stored in the companion repository. Paths are identical in both repositories. " +
            "Grade thresholds, source ZIPs and the shared CS Paper 2 insert stay local.",
        fileCount: manifestFiles.length,
        totalBytes: movedBytes,
        files: manifestFiles
    };

    /* One file per line keeps the manifest compact and its git diffs readable. */
    const { files, ...header } = manifest;
    const headerJson = JSON.stringify(header, null, 4);
    const manifestJson =
        headerJson.slice(0, -2) +
        ',\n    "files": [\n' +
        files.map(entry => "        " + JSON.stringify(entry)).join(",\n") +
        "\n    ]\n}\n";
    JSON.parse(manifestJson);
    fs.writeFileSync(args.manifest, manifestJson);
    fs.writeFileSync(args.report, JSON.stringify(report, null, 2) + "\n");

    console.log(JSON.stringify(report.totals, null, 2));
    console.log("Manifest: " + path.relative(ROOT, args.manifest));
    console.log("Report:   " + path.relative(ROOT, args.report));
}

main();
