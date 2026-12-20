const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const DEFAULT_PAPERS_DIR = path.join(ROOT, "papers");
const DEFAULT_SUBJECTS_FILE = path.join(ROOT, "subjects.json");
const DEFAULT_OUTPUT_FILE = path.join(
    ROOT,
    "dist",
    "data",
    "grade-boundaries.json"
);

const GRADE_NAMES = ["A", "B", "C", "D", "E"];
const SESSION_NAMES = {
    m: "March",
    s: "June",
    w: "November"
};

function normalizeText(value) {
    return String(value || "")
        .replace(/[\u00a0\u202f]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function parseGradeBoundaryFilename(filename) {
    const match = String(filename || "").match(
        /^(\d{4})_([msw]\d{2})_gt\.pdf$/i
    );

    if (!match) {
        return null;
    }

    return {
        syllabusCode: match[1],
        sessionCode: match[2].toLowerCase()
    };
}

function parseDocumentSession(text) {
    const match = String(text || "").match(
        /Grade\s+thresholds\s*[-\u2013\u2014]\s*(March|June|November)\s+(\d{4})/i
    );

    if (!match) {
        throw new Error(
            "Could not identify the examination session in the PDF heading."
        );
    }

    return {
        month: match[1][0].toUpperCase() + match[1].slice(1).toLowerCase(),
        year: match[2]
    };
}

function parseDocumentSyllabusCode(text) {
    const match = String(text || "").match(
        /Syllabus\s+(\d{4})\b/i
    );

    if (!match) {
        throw new Error(
            "Could not identify the syllabus code in the PDF text."
        );
    }

    return match[1];
}

/*
    Grade threshold PDFs can live in the shared gradethresholds folder
    or in their original subject folders. Identify the subject from the
    syllabus code in the filename rather than assuming a folder layout.
*/
function findSubjectBySyllabusCode(subjects, syllabusCode) {
    const matches = Object.entries(subjects || {}).filter(function (entry) {
        return String(entry[1].code) === String(syllabusCode);
    });

    if (matches.length === 0) {
        throw new Error(
            "No subject in subjects.json uses syllabus code " +
            syllabusCode + "."
        );
    }

    if (matches.length > 1) {
        throw new Error(
            "More than one subject in subjects.json uses syllabus code " +
            syllabusCode + "."
        );
    }

    return {
        subjectKey: matches[0][0],
        subject: matches[0][1]
    };
}

function validateComponent(component) {
    const grades = GRADE_NAMES.map(function (grade) {
        return component.grades[grade];
    });

    if (
        !Number.isInteger(component.maximumMark) ||
        component.maximumMark < 1
    ) {
        throw new Error(
            "Component " + component.component +
            " has an invalid maximum raw mark."
        );
    }

    for (let index = 0; index < grades.length; index += 1) {
        const mark = grades[index];

        if (
            !Number.isInteger(mark) ||
            mark < 0 ||
            mark > component.maximumMark
        ) {
            throw new Error(
                "Component " + component.component +
                " has an invalid grade threshold."
            );
        }

        if (
            index > 0 &&
            grades[index - 1] < mark
        ) {
            throw new Error(
                "Component " + component.component +
                " has thresholds that are not in descending A-to-E order."
            );
        }
    }

    return component;
}

function parseComponentRows(lines) {
    const rowPattern =
        /^Component\s+(\d{2,3})\s+(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})$/i;

    const components = {};
    const matchedRows = [];

    for (const rawLine of lines) {
        const line = normalizeText(rawLine);
        const match = line.match(rowPattern);

        if (!match) {
            continue;
        }

        const componentNumber = match[1];

        if (components[componentNumber]) {
            throw new Error(
                "The component table contains duplicate rows for component " +
                componentNumber + "."
            );
        }

        const component = {
            component: componentNumber,
            maximumMark: Number(match[2]),
            grades: {
                A: Number(match[3]),
                B: Number(match[4]),
                C: Number(match[5]),
                D: Number(match[6]),
                E: Number(match[7])
            }
        };

        components[componentNumber] =
            validateComponent(component);

        matchedRows.push(componentNumber);
    }

    if (matchedRows.length === 0) {
        throw new Error(
            "No component threshold rows were recognised. " +
            "The PDF layout may have changed, so no data was generated."
        );
    }

    return components;
}

/*
    PDF.js text items contain their own coordinates. Grouping by the
    baseline keeps each component row together even when the PDF stores
    individual table cells as separate text items.
*/
function groupTextItemsIntoLines(items, tolerance = 1.5) {
    const positionedItems = (items || [])
        .filter(function (item) {
            return (
                item &&
                typeof item.str === "string" &&
                item.str.trim() &&
                Array.isArray(item.transform)
            );
        })
        .map(function (item) {
            return {
                text: item.str,
                x: item.transform[4],
                y: item.transform[5]
            };
        })
        .sort(function (left, right) {
            if (Math.abs(right.y - left.y) > tolerance) {
                return right.y - left.y;
            }

            return left.x - right.x;
        });

    const lines = [];

    for (const item of positionedItems) {
        let line = null;

        for (let index = lines.length - 1; index >= 0; index -= 1) {
            if (Math.abs(lines[index].baseline - item.y) <= tolerance) {
                line = lines[index];
                break;
            }

            if (lines[index].baseline - item.y > tolerance) {
                break;
            }
        }

        if (!line) {
            line = {
                baseline: item.y,
                items: []
            };
            lines.push(line);
        }

        line.items.push(item);
    }

    return lines
        .sort(function (left, right) {
            return right.baseline - left.baseline;
        })
        .map(function (line) {
            return normalizeText(
                line.items
                    .sort(function (left, right) {
                        return left.x - right.x;
                    })
                    .map(function (item) {
                        return item.text;
                    })
                    .join(" ")
            );
        })
        .filter(Boolean);
}

async function extractPageLines(pdfPath) {
    let pdfjs;

    try {
        pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    } catch (error) {
        throw new Error(
            "Unable to load pdfjs-dist. Run npm install before generating " +
            "grade boundaries. Original error: " + error.message
        );
    }

    const data = new Uint8Array(fs.readFileSync(pdfPath));
    const loadingTask = pdfjs.getDocument({
        data: data,
        useSystemFonts: true,
        isEvalSupported: false,
        verbosity: 0
    });

    const pdf = await loadingTask.promise;

    try {
        if (pdf.numPages < 1) {
            throw new Error("The PDF has no pages.");
        }

        /*
            Component rows can continue on later pages (for example a
            second table for the paper 6 variants), so read every page.
            Lines are grouped per page: baselines repeat across pages.
        */
        const pages = [];

        for (let number = 1; number <= pdf.numPages; number += 1) {
            const page = await pdf.getPage(number);
            const content = await page.getTextContent();
            pages.push(groupTextItemsIntoLines(content.items));
        }

        return {
            pageCount: pdf.numPages,
            firstPageLines: pages[0],
            lines: [].concat(...pages)
        };
    } finally {
        await loadingTask.destroy();
    }
}

function getSessionName(sessionCode) {
    const month = SESSION_NAMES[sessionCode[0]];

    if (!month) {
        throw new Error(
            "Unsupported examination session code: " + sessionCode
        );
    }

    return month + " 20" + sessionCode.slice(1);
}

function validateDocumentMetadata(metadata, firstPageText, subject) {
    const documentCode =
        parseDocumentSyllabusCode(firstPageText);

    if (documentCode !== metadata.syllabusCode) {
        throw new Error(
            "Filename syllabus code " + metadata.syllabusCode +
            " does not match the PDF's syllabus code " + documentCode + "."
        );
    }

    const documentSession =
        parseDocumentSession(firstPageText);

    const expectedSession =
        getSessionName(metadata.sessionCode);

    if (
        documentSession.month + " " + documentSession.year !==
        expectedSession
    ) {
        throw new Error(
            "Filename session " + expectedSession +
            " does not match the PDF heading " +
            documentSession.month + " " + documentSession.year + "."
        );
    }

    if (
        !subject ||
        String(subject.code) !== metadata.syllabusCode
    ) {
        throw new Error(
            "The subject metadata does not match syllabus " +
            metadata.syllabusCode + "."
        );
    }

    return {
        syllabusCode: metadata.syllabusCode,
        sessionCode: metadata.sessionCode,
        session: expectedSession
    };
}

function walkFiles(directory, baseDirectory = directory) {
    if (!fs.existsSync(directory)) {
        return [];
    }

    const results = [];

    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const absolutePath = path.join(directory, entry.name);

        if (entry.isDirectory()) {
            results.push(
                ...walkFiles(absolutePath, baseDirectory)
            );
            continue;
        }

        if (entry.isFile()) {
            results.push({
                absolutePath: absolutePath,
                relativePath: path.relative(baseDirectory, absolutePath)
                    .split(path.sep)
                    .join("/")
            });
        }
    }

    return results;
}

/*
    Prefer the shared gradethresholds folder when an identical copy of an
    existing subject-folder PDF is present. If the files differ, fail rather
    than silently choosing one set of thresholds.
*/
function selectUniqueThresholdFiles(files) {
    const selectedByKey = new Map();

    for (const file of files) {
        const filename = path.basename(file.relativePath);
        const metadata = parseGradeBoundaryFilename(filename);

        if (!metadata) {
            continue;
        }

        const key =
            metadata.syllabusCode + "_" + metadata.sessionCode;

        const existing = selectedByKey.get(key);

        if (!existing) {
            selectedByKey.set(key, file);
            continue;
        }

        const existingBytes =
            fs.readFileSync(existing.absolutePath);

        const currentBytes =
            fs.readFileSync(file.absolutePath);

        if (!existingBytes.equals(currentBytes)) {
            throw new Error(
                "Different grade threshold PDFs were found for " + key +
                ": papers/" + existing.relativePath +
                " and papers/" + file.relativePath +
                ". Keep only one version or make sure the files are identical."
            );
        }

        const existingIsCentral =
            existing.relativePath.split("/")[0].toLowerCase() ===
            "gradethresholds";

        const currentIsCentral =
            file.relativePath.split("/")[0].toLowerCase() ===
            "gradethresholds";

        if (currentIsCentral && !existingIsCentral) {
            selectedByKey.set(key, file);
            console.log(
                "Using shared-folder copy of " + key +
                "; identical copy also exists at papers/" +
                existing.relativePath + "."
            );
        } else {
            console.log(
                "Ignoring identical duplicate for " + key +
                " at papers/" + file.relativePath + "."
            );
        }
    }

    return [...selectedByKey.values()].sort(function (left, right) {
        return left.relativePath.localeCompare(right.relativePath);
    });
}

async function buildGradeBoundaryDatabase(options = {}) {
    const papersDirectory =
        options.papersDirectory || DEFAULT_PAPERS_DIR;

    const subjectsFile =
        options.subjectsFile || DEFAULT_SUBJECTS_FILE;

    const subjects =
        JSON.parse(fs.readFileSync(subjectsFile, "utf8"));

    const thresholdFiles =
        selectUniqueThresholdFiles(
            walkFiles(papersDirectory)
                .filter(function (file) {
                    return parseGradeBoundaryFilename(
                        path.basename(file.relativePath)
                    );
                })
        );

    if (thresholdFiles.length === 0) {
        throw new Error(
            "No grade threshold PDFs were found under " + papersDirectory
        );
    }

    const records = {};
    let totalComponents = 0;

    for (const file of thresholdFiles) {
        const filename =
            path.basename(file.relativePath);

        const filenameMetadata =
            parseGradeBoundaryFilename(filename);

        const subjectMatch =
            findSubjectBySyllabusCode(
                subjects,
                filenameMetadata.syllabusCode
            );

        const subjectKey =
            subjectMatch.subjectKey;

        const subject =
            subjectMatch.subject;

        /*
            Keep the old subject-folder layout safe: if a PDF is stored
            directly under a known subject directory, its filename must
            use that subject's syllabus code. The shared gradethresholds
            folder is intentionally not tied to a single subject.
        */
        const firstDirectory =
            file.relativePath.split("/")[0];

        if (
            subjects[firstDirectory] &&
            String(subjects[firstDirectory].code) !==
                filenameMetadata.syllabusCode
        ) {
            throw new Error(
                "Grade threshold file " + file.relativePath +
                " is stored under '" + firstDirectory +
                "' but its filename uses syllabus " +
                filenameMetadata.syllabusCode + "."
            );
        }

        const key =
            filenameMetadata.syllabusCode + "_" +
            filenameMetadata.sessionCode;

        if (records[key]) {
            throw new Error(
                "More than one grade threshold PDF was found for " + key + "."
            );
        }

        const extracted =
            await extractPageLines(file.absolutePath);

        const firstPageText =
            extracted.firstPageLines.join("\n");

        const metadata =
            validateDocumentMetadata(
                filenameMetadata,
                firstPageText,
                subject
            );

        const components =
            parseComponentRows(extracted.lines);

        const componentNumbers =
            Object.keys(components).sort();

        records[key] = {
            subjectKey: subjectKey,
            subjectName: subject.name,
            syllabusCode: metadata.syllabusCode,
            sessionCode: metadata.sessionCode,
            session: metadata.session,
            source: "papers/" + file.relativePath,
            components: components
        };

        totalComponents += componentNumbers.length;

        console.log(
            "Validated " + file.relativePath +
            " (" + componentNumbers.length + " components)."
        );
    }

    return {
        schemaVersion: 1,
        sourceDescription:
            "Cambridge International AS & A Level component grade thresholds.",
        gradeBoundaries: records,
        summary: {
            series: Object.keys(records).length,
            components: totalComponents
        }
    };
}

async function generateGradeBoundaryDatabase(options = {}) {
    const outputFile =
        options.outputFile || DEFAULT_OUTPUT_FILE;

    const database =
        await buildGradeBoundaryDatabase(options);

    fs.mkdirSync(path.dirname(outputFile), {
        recursive: true
    });

    fs.writeFileSync(
        outputFile,
        JSON.stringify(database, null, 2) + "\n",
        "utf8"
    );

    console.log(
        "Grade boundary database generated: " +
        path.relative(ROOT, outputFile)
    );

    console.log(
        "Validated " + database.summary.series +
        " examination series and " +
        database.summary.components + " component rows."
    );

    return database;
}

if (require.main === module) {
    generateGradeBoundaryDatabase()
        .catch(function (error) {
            console.error(
                "Grade boundary generation failed: " +
                error.message
            );
            process.exitCode = 1;
        });
}

module.exports = {
    GRADE_NAMES,
    parseGradeBoundaryFilename,
    parseDocumentSession,
    parseDocumentSyllabusCode,
    findSubjectBySyllabusCode,
    parseComponentRows,
    groupTextItemsIntoLines,
    validateComponent,
    selectUniqueThresholdFiles,
    buildGradeBoundaryDatabase,
    generateGradeBoundaryDatabase
};
