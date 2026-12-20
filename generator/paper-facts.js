/*
    Fills the slim "about this paper" strip at the bottom of every paper
    page: the grade thresholds for that component, the other variants in
    the same series, and the same paper in other years.

    Runs after generate.js (paper pages, data/paper-pages.json) and
    grade-boundaries.js (data/grade-boundaries.json). The <!--paper-facts-->
    marker is replaced, so running it twice changes nothing.
*/

const fs = require("fs");
const path = require("path");

const DIST = path.resolve(__dirname, "..", "dist");
const MARKER = "<!--paper-facts-->";
const LINK_MARKER = "<!--threshold-series-link-->";
const CODE = /^(\d{4})_([msw])(\d{2})_(qp|ms)_(\d+)$/;
const SERIES_SLUGS = { m: "february-march", s: "may-june", w: "october-november" };
const TABLE_MARKER = /<!--threshold-table:(\d{4}_[msw]\d{2})-->/;

function readJson(file) {
    return JSON.parse(fs.readFileSync(path.join(DIST, "data", file), "utf8"));
}

function relative(fromPath, toPath) {
    return "../".repeat(fromPath.split("/").filter(Boolean).length) + toPath;
}

function main() {
    const pages = readJson("paper-pages.json");
    const boundaries = readJson("grade-boundaries.json").gradeBoundaries || {};

    const parsed = [];
    for (const [code, pagePath] of Object.entries(pages)) {
        const match = code.match(CODE);
        if (match) {
            parsed.push({
                code,
                pagePath,
                syllabus: match[1],
                series: match[2],
                year: match[3],
                kind: match[4],
                component: match[5]
            });
        }
    }

    let filled = 0;

    for (const paper of parsed) {
        const file = path.join(DIST, ...paper.pagePath.split("/").filter(Boolean), "index.html");
        if (!fs.existsSync(file)) continue;

        const html = fs.readFileSync(file, "utf8");
        if (html.indexOf(MARKER) === -1) continue;

        const groups = [];
        let seriesLink = "";

        const series = boundaries[`${paper.syllabus}_${paper.series}${paper.year}`];
        const component = series && series.components && series.components[paper.component];
        if (component && component.grades) {
            const grades = ["A", "B", "C", "D", "E"]
                .filter(grade => component.grades[grade] != null)
                .map(grade => `${grade.toLowerCase()} ${component.grades[grade]}`)
                .join(" · ");
            if (grades) {
                const subjectKey = paper.pagePath.split("/")[0];
                const seriesPage = `${subjectKey}/grade-thresholds/${SERIES_SLUGS[paper.series]}-20${paper.year}/`;
                /* Visually hidden: the grade boundaries button already shows
                   these. Kept as text for screen readers and search engines. */
                groups.push(
                    `<p class="pf-group sr-only"><span class="pf-label">grade thresholds</span> ` +
                    `<span>${grades}</span>` +
                    (component.maximumMark ? ` <span class="pf-muted">out of ${component.maximumMark}</span>` : "") +
                    `</p>`
                );
                seriesLink = `<a class="native-pdf-grade-boundaries-all" href="${relative(paper.pagePath, seriesPage)}">every paper's thresholds for this series →</a>`;
            }
        }

        const variants = parsed
            .filter(other =>
                other.syllabus === paper.syllabus &&
                other.series === paper.series &&
                other.year === paper.year &&
                other.kind === paper.kind &&
                other.component.length === paper.component.length &&
                other.component[0] === paper.component[0]
            )
            .sort((a, b) => a.component.localeCompare(b.component));
        if (variants.length > 1) {
            groups.push(
                `<p class="pf-group"><span class="pf-label">variants</span>` +
                variants.map(other =>
                    other.code === paper.code
                        ? `<span class="pf-current" aria-current="page">${other.component}</span>`
                        : `<a href="${relative(paper.pagePath, other.pagePath)}">${other.component}</a>`
                ).join("") +
                `</p>`
            );
        }

        const years = parsed
            .filter(other =>
                other.syllabus === paper.syllabus &&
                other.series === paper.series &&
                other.kind === paper.kind &&
                other.component === paper.component &&
                other.year !== paper.year
            )
            .sort((a, b) => b.year.localeCompare(a.year));
        if (years.length) {
            groups.push(
                `<p class="pf-group"><span class="pf-label">other years</span>` +
                years.map(other =>
                    `<a href="${relative(paper.pagePath, other.pagePath)}">20${other.year}</a>`
                ).join("") +
                `</p>`
            );
        }

        const strip = groups.length
            ? `<div class="paper-facts" aria-label="about this paper">${groups.join("")}</div>`
            : "";

        fs.writeFileSync(file, html.replace(MARKER, strip).replace(LINK_MARKER, seriesLink));
        filled++;
    }

    console.log(`Paper facts: ${filled} pages`);

    /* Grade threshold pages (written by generate.js): fill in each table. */
    let tables = 0;

    for (const file of listIndexFiles(DIST)) {
        if (file.indexOf(path.sep + "grade-thresholds" + path.sep) === -1) continue;

        const html = fs.readFileSync(file, "utf8");
        const marker = html.match(TABLE_MARKER);
        if (!marker) continue;

        const pagePath = path.relative(DIST, path.dirname(file)).split(path.sep).join("/") + "/";
        const series = boundaries[marker[1]];
        const [syllabus, sessionCode] = marker[1].split("_");

        const rows = series && series.components
            ? Object.values(series.components)
                .sort((a, b) => Number(a.component) - Number(b.component))
                .map(component => {
                    const paper = pages[`${syllabus}_${sessionCode}_qp_${component.component}`];
                    const href = paper ? relative(pagePath, paper) : "";
                    const label = `paper ${component.component}`;
                    return `<tr><th scope="row">${href ? `<a class="gt-paper" href="${href}" tabindex="-1">${label}</a>` : label}</th>` +
                        `<td class="gt-max">${component.maximumMark}</td>` +
                        ["A", "B", "C", "D", "E"].map(grade => `<td>${component.grades[grade]}</td>`).join("") +
                        `<td class="gt-open">${href ? `<a href="${href}">open paper</a>` : ""}</td></tr>`;
                })
                .join("")
            : "";

        const table = rows
            ? `<div class="gt-table-wrap"><table class="gt-table">` +
                `<thead><tr><th scope="col">paper</th><th scope="col">out of</th><th scope="col">a</th><th scope="col">b</th><th scope="col">c</th><th scope="col">d</th><th scope="col">e</th><th scope="col" class="gt-open"><span class="sr-only">question paper</span></th></tr></thead>` +
                `<tbody>${rows}</tbody></table></div>`
            : `<p class="gt-source">this table isn't available yet.</p>`;

        fs.writeFileSync(file, html.replace(marker[0], table));
        tables++;
    }

    console.log(`Grade threshold tables: ${tables} pages`);
}

function listIndexFiles(dir) {
    const results = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) results.push(...listIndexFiles(full));
        else if (entry.name === "index.html") results.push(full);
    }
    return results;
}

main();
