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
const CODE = /^(\d{4})_([msw])(\d{2})_(qp|ms)_(\d+)$/;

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

        const series = boundaries[`${paper.syllabus}_${paper.series}${paper.year}`];
        const component = series && series.components && series.components[paper.component];
        if (component && component.grades) {
            const grades = ["A", "B", "C", "D", "E"]
                .filter(grade => component.grades[grade] != null)
                .map(grade => `${grade.toLowerCase()} ${component.grades[grade]}`)
                .join(" · ");
            if (grades) {
                groups.push(
                    `<p class="pf-group"><span class="pf-label">grade thresholds</span>` +
                    `<span>${grades}</span>` +
                    (component.maximumMark ? `<span class="pf-muted">out of ${component.maximumMark}</span>` : "") +
                    `</p>`
                );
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

        fs.writeFileSync(file, html.replace(MARKER, strip));
        filled++;
    }

    console.log(`Paper facts: ${filled} pages`);
}

main();
