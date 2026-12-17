const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
    parseGradeBoundaryFilename,
    parseDocumentSession,
    parseDocumentSyllabusCode,
    findSubjectBySyllabusCode,
    parseComponentRows,
    groupTextItemsIntoLines,
    selectUniqueThresholdFiles
} = require("./grade-boundaries");

test("recognises Cambridge grade threshold filenames", function () {
    assert.deepEqual(
        parseGradeBoundaryFilename("9700_s25_gt.pdf"),
        {
            syllabusCode: "9700",
            sessionCode: "s25"
        }
    );

    assert.deepEqual(
        parseGradeBoundaryFilename("9609_m25_gt.pdf"),
        {
            syllabusCode: "9609",
            sessionCode: "m25"
        }
    );

    assert.equal(
        parseGradeBoundaryFilename("9700_s25_qp_11.pdf"),
        null
    );
});

test("reads the session and syllabus from Cambridge PDF headings", function () {
    const heading =
        "Grade thresholds - June 2025 Cambridge International AS & A Level";

    assert.deepEqual(
        parseDocumentSession(heading),
        {
            month: "June",
            year: "2025"
        }
    );

    assert.equal(
        parseDocumentSyllabusCode(
            "Grade thresholds taken for Syllabus 9700 (Biology) in the June 2025 examination."
        ),
        "9700"
    );
});

test("maps syllabus codes to subjects regardless of folder location", function () {
    const subjects = {
        mathematics: { name: "Maths", code: "9709" },
        "computer-science": { name: "Computer Science", code: "9618" },
        business: { name: "Business", code: "9609" }
    };

    assert.deepEqual(
        findSubjectBySyllabusCode(subjects, "9709"),
        {
            subjectKey: "mathematics",
            subject: subjects.mathematics
        }
    );

    assert.deepEqual(
        findSubjectBySyllabusCode(subjects, "9618"),
        {
            subjectKey: "computer-science",
            subject: subjects["computer-science"]
        }
    );
});

test("reports unknown and duplicate syllabus mappings", function () {
    assert.throws(
        function () {
            findSubjectBySyllabusCode(
                { mathematics: { code: "9709" } },
                "9990"
            );
        },
        /No subject in subjects.json uses syllabus code 9990/
    );

    assert.throws(
        function () {
            findSubjectBySyllabusCode(
                {
                    mathematics: { code: "9709" },
                    duplicate: { code: "9709" }
                },
                "9709"
            );
        },
        /More than one subject in subjects.json uses syllabus code 9709/
    );
});

test("extracts a Biology component row with A to E thresholds", function () {
    const components = parseComponentRows([
        "Minimum raw mark required for grade:",
        "Component 11 40 32 29 26 23 20",
        "Component 12 40 32 27 24 21 18",
        "AX 260 14, 24, 37, 44, 54 191 167 143 123 104 85"
    ]);

    assert.deepEqual(components["11"], {
        component: "11",
        maximumMark: 40,
        grades: {
            A: 32,
            B: 29,
            C: 26,
            D: 23,
            E: 20
        }
    });

    assert.deepEqual(components["12"].grades, {
        A: 32,
        B: 27,
        C: 24,
        D: 21,
        E: 18
    });

    assert.equal(Object.keys(components).length, 2);
});

test("extracts a Business component with different maximum marks", function () {
    const components = parseComponentRows([
        "Component 22 60 46 41 37 33 28",
        "Component 50 75 54 45 36 27 18"
    ]);

    assert.equal(components["22"].maximumMark, 60);
    assert.deepEqual(components["50"].grades, {
        A: 54,
        B: 45,
        C: 36,
        D: 27,
        E: 18
    });
});

test("rejects rows with invalid grade order", function () {
    assert.throws(
        function () {
            parseComponentRows([
                "Component 11 40 30 31 25 23 20"
            ]);
        },
        /descending A-to-E order/
    );
});

test("rejects a duplicate component row", function () {
    assert.throws(
        function () {
            parseComponentRows([
                "Component 11 40 32 29 26 23 20",
                "Component 11 40 31 28 25 22 19"
            ]);
        },
        /duplicate rows/
    );
});

test("does not mistake overall qualification rows for components", function () {
    assert.throws(
        function () {
            parseComponentRows([
                "AX 200 11, 21, 31, 41 154 143 132 116 101 86",
                "AY 200 12, 22, 32, 42 154 143 132 119 106 94"
            ]);
        },
        /No component threshold rows/
    );
});

test("prefers an identical shared-folder threshold PDF over the legacy subject copy", function () {
    const temporaryDirectory =
        fs.mkdtempSync(path.join(os.tmpdir(), "cashew-grade-boundaries-"));

    try {
        const legacyDirectory =
            path.join(temporaryDirectory, "business");

        const sharedDirectory =
            path.join(temporaryDirectory, "gradethresholds");

        fs.mkdirSync(legacyDirectory, { recursive: true });
        fs.mkdirSync(sharedDirectory, { recursive: true });

        const legacyPath =
            path.join(legacyDirectory, "9609_m25_gt.pdf");

        const sharedPath =
            path.join(sharedDirectory, "9609_m25_gt.pdf");

        const pdfBytes =
            Buffer.from("%PDF-1.4 identical test file");

        fs.writeFileSync(legacyPath, pdfBytes);
        fs.writeFileSync(sharedPath, pdfBytes);

        const selected = selectUniqueThresholdFiles([
            {
                absolutePath: legacyPath,
                relativePath: "business/9609_m25_gt.pdf"
            },
            {
                absolutePath: sharedPath,
                relativePath: "gradethresholds/9609_m25_gt.pdf"
            }
        ]);

        assert.equal(selected.length, 1);
        assert.equal(
            selected[0].relativePath,
            "gradethresholds/9609_m25_gt.pdf"
        );
    } finally {
        fs.rmSync(temporaryDirectory, {
            recursive: true,
            force: true
        });
    }
});

test("rejects different threshold PDFs for the same syllabus and session", function () {
    const temporaryDirectory =
        fs.mkdtempSync(path.join(os.tmpdir(), "cashew-grade-boundaries-"));

    try {
        const legacyDirectory =
            path.join(temporaryDirectory, "business");

        const sharedDirectory =
            path.join(temporaryDirectory, "gradethresholds");

        fs.mkdirSync(legacyDirectory, { recursive: true });
        fs.mkdirSync(sharedDirectory, { recursive: true });

        const legacyPath =
            path.join(legacyDirectory, "9609_m25_gt.pdf");

        const sharedPath =
            path.join(sharedDirectory, "9609_m25_gt.pdf");

        fs.writeFileSync(legacyPath, Buffer.from("%PDF-1.4 old file"));
        fs.writeFileSync(sharedPath, Buffer.from("%PDF-1.4 different file"));

        assert.throws(
            function () {
                selectUniqueThresholdFiles([
                    {
                        absolutePath: legacyPath,
                        relativePath: "business/9609_m25_gt.pdf"
                    },
                    {
                        absolutePath: sharedPath,
                        relativePath: "gradethresholds/9609_m25_gt.pdf"
                    }
                ]);
            },
            /Different grade threshold PDFs were found for 9609_m25/
        );
    } finally {
        fs.rmSync(temporaryDirectory, {
            recursive: true,
            force: true
        });
    }
});

test("groups PDF.js text items into lines in reading order", function () {
    const items = [
        { str: "29", transform: [1, 0, 0, 1, 150, 700] },
        { str: "Component", transform: [1, 0, 0, 1, 20, 700] },
        { str: "11", transform: [1, 0, 0, 1, 90, 700] },
        { str: "40", transform: [1, 0, 0, 1, 120, 700] },
        { str: "Next row", transform: [1, 0, 0, 1, 20, 680] }
    ];

    assert.deepEqual(
        groupTextItemsIntoLines(items),
        [
            "Component 11 40 29",
            "Next row"
        ]
    );
});
