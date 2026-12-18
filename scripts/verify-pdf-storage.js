#!/usr/bin/env node
/*
    Verifies the external PDF storage against pdf-manifest.json.

    node scripts/verify-pdf-storage.js --clone <dir>
        Checks a checkout of the storage repository: every manifest file
        exists with the right size and SHA-256, and no unlisted PDFs exist.

    node scripts/verify-pdf-storage.js --remote [--sample N] [--concurrency C]
        Requests every manifest URL with a 1-byte range request and checks
        the status, CORS header and total size. With --sample N, also
        downloads N random files in full and checks their SHA-256.

    node scripts/verify-pdf-storage.js --local
        Checks that no manifest file is still present in this repository's
        papers/ folder with different contents (useful before deleting).

    Exits non-zero on any problem.
*/

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const storage = require("../generator/pdf-storage");

const ROOT = path.resolve(__dirname, "..");

function parseArgs(argv) {
    const args = { sample: 0, concurrency: 8 };
    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        if (arg === "--clone") args.clone = path.resolve(argv[++i]);
        else if (arg === "--remote") args.remote = true;
        else if (arg === "--local") args.local = true;
        else if (arg === "--sample") args.sample = Number(argv[++i]);
        else if (arg === "--concurrency") args.concurrency = Number(argv[++i]);
        else throw new Error(`Unknown argument: ${arg}`);
    }
    return args;
}

function sha256(buffer) {
    return crypto.createHash("sha256").update(buffer).digest("hex");
}

function walk(dir, base = dir, out = []) {
    if (!fs.existsSync(dir)) return out;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full, base, out);
        else out.push(storage.toPosix(path.relative(base, full)));
    }
    return out;
}

function verifyClone(dir, entries, problems) {
    const listed = new Set();
    for (const entry of entries) {
        listed.add(entry.path);
        const file = path.join(dir, entry.path);
        if (!fs.existsSync(file)) {
            problems.push(`missing in storage checkout: ${entry.path}`);
            continue;
        }
        const data = fs.readFileSync(file);
        if (data.length !== entry.size) problems.push(`size mismatch: ${entry.path}`);
        else if (sha256(data) !== entry.sha256) problems.push(`sha256 mismatch: ${entry.path}`);
    }
    for (const relative of walk(path.join(dir, "papers"))) {
        const full = "papers/" + relative;
        if (/\.pdf$/i.test(full) && !listed.has(full)) {
            problems.push(`unlisted PDF in storage checkout: ${full}`);
        }
    }
    console.log(`clone: checked ${entries.length} manifest files in ${dir}`);
}

function verifyLocal(entries, problems) {
    let present = 0;
    for (const entry of entries) {
        const file = path.join(ROOT, entry.path);
        if (!fs.existsSync(file)) continue;
        present += 1;
        if (sha256(fs.readFileSync(file)) !== entry.sha256) {
            problems.push(`local copy differs from manifest: ${entry.path}`);
        }
    }
    console.log(`local: ${present} of ${entries.length} manifest files still present in this repository`);
}

async function withRetry(fn, attempts = 4) {
    let lastError;
    for (let i = 0; i < attempts; i += 1) {
        try {
            return await fn();
        } catch (error) {
            lastError = error;
            await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1) ** 2));
        }
    }
    throw lastError;
}

async function verifyRemote(entries, args, problems) {

    let index = 0;
    let done = 0;

    async function worker() {
        while (index < entries.length) {
            const entry = entries[index++];
            const url = storage.externalUrl(entry.path);
            try {
                await withRetry(async () => {
                    const response = await fetch(url, {
                        headers: { Range: "bytes=0-0", Origin: "https://cashewpapers.com" }
                    });
                    await response.arrayBuffer();
                    if (response.status === 429 || response.status >= 500) {
                        throw new Error(`HTTP ${response.status}`);
                    }
                    if (response.status !== 206) {
                        problems.push(`HTTP ${response.status}: ${entry.path}`);
                        return;
                    }
                    const total = Number(String(response.headers.get("content-range") || "").split("/")[1]);
                    if (total !== entry.size) {
                        problems.push(`remote size ${total} != ${entry.size}: ${entry.path}`);
                    }
                    if (response.headers.get("access-control-allow-origin") !== "*") {
                        problems.push(`no CORS header: ${entry.path}`);
                    }
                });
            } catch (error) {
                problems.push(`request failed (${error.message}): ${entry.path}`);
            }
            done += 1;
            if (done % 500 === 0) console.log(`remote: ${done}/${entries.length}`);
        }
    }

    await Promise.all(Array.from({ length: args.concurrency }, worker));
    console.log(`remote: range-checked ${entries.length} URLs`);

    const sample = [...entries].sort(() => Math.random() - 0.5).slice(0, args.sample);
    for (const entry of sample) {
        const response = await withRetry(() => fetch(storage.externalUrl(entry.path)));
        const data = Buffer.from(await response.arrayBuffer());
        if (sha256(data) !== entry.sha256) {
            problems.push(`remote sha256 mismatch: ${entry.path}`);
        }
    }
    if (sample.length) console.log(`remote: full SHA-256 check of ${sample.length} random files`);
}

async function main() {
    const args = parseArgs(process.argv.slice(2));
    const manifest = storage.loadManifest();
    const entries = [...manifest.files.values()];
    const problems = [];

    if (!entries.length) throw new Error("pdf-manifest.json is missing or empty");
    if (!args.clone && !args.remote && !args.local) {
        throw new Error("Choose at least one of --clone <dir>, --remote, --local");
    }

    if (args.local) verifyLocal(entries, problems);
    if (args.clone) verifyClone(args.clone, entries, problems);
    if (args.remote) await verifyRemote(entries, args, problems);

    if (problems.length) {
        console.error(`${problems.length} problem(s):`);
        for (const problem of problems.slice(0, 200)) console.error("  " + problem);
        process.exit(1);
    }
    console.log("OK: external PDF storage matches pdf-manifest.json");
}

main().catch(error => {
    console.error(error);
    process.exit(1);
});
