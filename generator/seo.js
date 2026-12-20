/*
    Search engine metadata
    ----------------------

    Runs at the end of generate() once every page is in dist/. For each
    page it sets a descriptive <title>, a meta description, a canonical
    URL and Open Graph tags, or a noindex tag for account and tool pages.
    It also writes dist/sitemap.xml and dist/robots.txt.

    Page metadata is worked out from the page's path, so the page
    templates in generate.js do not need to know about SEO.

    SITE_URL is the only place the public address is configured.
*/

const fs = require("fs");
const path = require("path");

const SITE_URL = "https://cashewpapers.com";
const SITE_NAME = "Cashew Papers";

/* Picture shown when a link to the site is shared (1200 × 630). */
const SHARE_IMAGE = `${SITE_URL}/assets/og-image.jpg`;

/* Tool, account and sign-in pages: kept out of search results. */
const NOINDEX_PAGES = new Set([
    "account",
    "email-confirmed",
    "login",
    "mark",
    "scheduler",
    "select-subjects",
    "signup",
    "viewer"
]);

const SESSIONS = {
    "february-march": { label: "February/March", letter: "m" },
    "may-june": { label: "May/June", letter: "s" },
    "october-november": { label: "October/November", letter: "w" }
};

const LEVEL = "Cambridge International AS & A Level";

const INSTAGRAM_URL = "https://www.instagram.com/cashewpapers/";

/* Grade threshold series pages: /physics/grade-thresholds/may-june-2024/ */
const THRESHOLD_MONTHS = {
    "february-march": "March",
    "may-june": "June",
    "october-november": "November"
};

function thresholdSeriesInfo(slug) {
    const match = String(slug || "").match(/^(february-march|may-june|october-november)-(\d{4})$/);
    if (!match) return null;
    return {
        label: SESSIONS[match[1]].label,
        letter: SESSIONS[match[1]].letter,
        month: THRESHOLD_MONTHS[match[1]],
        year: match[2]
    };
}

/* Upcoming exam series in the timetable data, soonest first. */
function upcomingTimetableSeries() {
    try {
        const data = JSON.parse(fs.readFileSync(path.join(__dirname, "data", "exam-timetables.json"), "utf8"));
        const today = new Date().toISOString().slice(0, 10);
        return Object.values(data.series)
            .map(series => {
                const dates = Object.values(series.zones).flat().map(row => row.date).sort();
                return { label: series.label, first: dates[0], last: dates[dates.length - 1] };
            })
            .filter(series => series.last >= today)
            .sort((a, b) => (a.first < b.first ? -1 : 1));
    } catch {
        return [];
    }
}

/*
    Questions students ask about past papers. Shown on the guide page and
    given to search engines as FAQPage structured data, so both match.
*/
const GUIDE_FAQ = [
    {
        question: "Is Cashew Papers free?",
        answer: "Yes. Every past paper, mark scheme, insert and grade threshold is free to view, with no account needed. A free account also saves your progress, your scores and your exam calendar."
    },
    {
        question: "What does a paper code like 9702_s24_qp_11 mean?",
        answer: "9702 is the syllabus code (Physics). s24 is the exam series and year: s is May/June, m is February/March and w is October/November, and 24 means 2024. qp means question paper (ms is the mark scheme, in is an insert and gt is the grade threshold table). 11 is the paper number: the first digit is the component (Paper 1) and the second is the variant."
    },
    {
        question: "What is the difference between papers 11, 12 and 13?",
        answer: "They are variants of the same paper. Cambridge sets different versions of Paper 1 for different time zones, so 11, 12 and 13 cover the same syllabus and are equally good practice."
    },
    {
        question: "What are grade thresholds?",
        answer: "Grade thresholds are the minimum raw marks needed for each grade on each paper, published by Cambridge after every exam series. A* is only awarded for the whole qualification, so single papers have thresholds for grades A to E."
    },
    {
        question: "Which subjects does Cashew Papers cover?",
        answer: "Cambridge International AS & A Level Maths (9709), Physics (9702), Chemistry (9701), Biology (9700), Economics (9708), Computer Science (9618), Psychology (9990) and Business (9609), from 2021 onwards."
    },
    {
        question: "How do I find my exam dates?",
        answer: "Open the exam timetable and choose the country your school is in. Cambridge splits countries into zones, and each zone has its own dates."
    }
];

function escapeHTML(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function listPages(dir, base = dir) {

    const pages = [];

    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {

        const full = path.join(dir, entry.name);

        if (entry.isDirectory()) {
            pages.push(...listPages(full, base));
        } else if (entry.name === "index.html") {
            pages.push(
                path.relative(base, dir).split(path.sep).filter(Boolean)
            );
        }

    }

    return pages;
}

/* Paper numbers listed on a session page, e.g. ["11", "12", "21"]. */
function paperNumbers(html, code, sessionLetter, year) {

    const pattern = new RegExp(
        `${code}_${sessionLetter}${year.slice(2)}_qp_(\\d{2})`,
        "g"
    );

    const numbers = new Set();

    for (const match of html.matchAll(pattern)) {
        numbers.add(match[1]);
    }

    return [...numbers].sort();
}

/*
    Returns { title, description } for an indexable page, { noindex } for
    a page kept out of search results, or null for a path this module
    does not recognise (left untouched).
*/
function pageMetadata(segments, html, subjects, subjectCategories) {

    if (segments.length === 0) {
        return {
            title: `AS & A Level Past Papers | ${SITE_NAME}`,
            description:
                `Free ${LEVEL} past papers and mark schemes for Maths, ` +
                "Physics, Chemistry, Biology, Economics, Computer Science, " +
                "Psychology and Business, with grade thresholds, MCQ " +
                "self-marking and progress tracking."
        };
    }

    if (segments.length === 1 && NOINDEX_PAGES.has(segments[0])) {
        return { noindex: true };
    }

    if (segments.length === 1 && segments[0] === "guide") {
        return {
            title: `Why ${SITE_NAME}? | ${SITE_NAME}`,
            description:
                `How ${SITE_NAME} works: browse ${LEVEL} past papers by ` +
                "subject, component, year and exam session, open papers in " +
                "the built-in viewer and track what you have completed."
        };
    }

    if (segments.length === 1 && segments[0] === "timetable") {
        const upcoming = upcomingTimetableSeries();
        const years = [...new Set(upcoming.map(series => series.last.slice(0, 4)))].join(" & ");
        return {
            title: `CIE AS & A Level Exam Timetable ${years} | ${SITE_NAME}`,
            description:
                `${LEVEL} exam dates for ${upcoming.map(series => series.label.replace("feb/march", "February/March").replace("may/june", "May/June").replace("oct/nov", "October/November")).join(" and ")}: ` +
                "Maths 9709, Physics 9702, Chemistry 9701, Biology 9700, Economics 9708, " +
                "Computer Science 9618, Psychology 9990 and Business 9609, for every zone."
        };
    }

    const [subjectKey, ...rest] = segments;
    const subject = subjects[subjectKey];

    if (!subject) {
        return null;
    }

    const name = `${subject.name} ${subject.code}`;

    if (rest[0] === "grade-thresholds") {

        if (rest.length === 1) {
            return {
                title: `${name} Grade Thresholds, Every Series | ${SITE_NAME}`,
                description:
                    `${LEVEL} ${subject.name} (${subject.code}) grade thresholds for every ` +
                    "exam series since 2021: the minimum raw mark for grades A to E on each paper."
            };
        }

        const info = thresholdSeriesInfo(rest[1]);

        if (!info || rest.length > 2) {
            return null;
        }

        const code = `${subject.code}_${info.letter}${info.year.slice(2)}_gt`;

        return {
            title: `${subject.code} Grade Thresholds ${info.month} ${info.year} | ${subject.name} | ${SITE_NAME}`,
            description:
                `${LEVEL} ${subject.name} (${subject.code}) ${info.label} ${info.year} grade ` +
                `thresholds (${code}): the minimum raw mark for grades A to E on every paper, ` +
                "with each question paper one click away."
        };
    }

    let category = null;

    if (subjectCategories[subjectKey]) {

        const entry = subjectCategories[subjectKey]
            .find(([key]) => key === rest[0]);

        if (rest.length > 0 && !entry) {
            return null;
        }

        if (entry) {
            category = entry[1];
            rest.shift();
        }
    }

    const scope = category ? `${name} ${category}` : name;

    if (rest.length === 0) {

        if (category) {
            return {
                title: `${scope} Past Papers | ${SITE_NAME}`,
                description:
                    `${LEVEL} ${subject.name} (${subject.code}) ${category} ` +
                    "past papers and mark schemes, sorted by year and exam session."
            };
        }

        return {
            title: `${name} Past Papers | ${SITE_NAME}`,
            description:
                `Free ${LEVEL} ${subject.name} (${subject.code}) past papers, ` +
                "mark schemes and grade thresholds, sorted by year and exam session."
        };
    }

    const [year, sessionSlug, paperSlug] = rest;

    if (!/^\d{4}$/.test(year) || rest.length > 3) {
        return null;
    }

    if (!sessionSlug) {
        return {
            title: `${scope} Past Papers ${year} | ${SITE_NAME}`,
            description:
                `${LEVEL} ${subject.name} (${subject.code}) ` +
                `${category ? category + " " : ""}past papers from ${year}: ` +
                "February/March, May/June and October/November question " +
                "papers and mark schemes."
        };
    }

    if (sessionSlug === "all") {
        return {
            title: `${scope} Past Papers ${year}, All Sessions | ${SITE_NAME}`,
            description:
                `Every ${year} ${LEVEL} ${subject.name} (${subject.code}) ` +
                `${category ? category + " " : ""}question paper and mark ` +
                "scheme on one page."
        };
    }

    const session = SESSIONS[sessionSlug];

    if (!session) {
        return null;
    }

    if (paperSlug) {
        return paperMetadata(paperSlug, subject, category, session, year);
    }

    const numbers = paperNumbers(html, subject.code, session.letter, year);
    const paperList = numbers.length
        ? `Papers ${numbers.join(", ")}: `
        : "";

    return {
        title: `${scope} ${session.label} ${year} Past Papers | ${SITE_NAME}`,
        description:
            `${LEVEL} ${subject.name} (${subject.code}) ${session.label} ` +
            `${year} ${category ? category + " " : ""}past papers. ` +
            `${paperList}question papers and mark schemes, free to view online.`
    };
}

/*
    Names for each level of a page's address, for the BreadcrumbList
    structured data: [["Physics 9702", ["physics"]], ["Written",
    ["physics", "written"]], ...]. Returns [] when a level is unknown.
*/
function breadcrumbTrail(segments, subjects, subjectCategories) {

    if (segments.length === 1 && segments[0] === "guide") {
        return [[`Why ${SITE_NAME}?`, ["guide"]]];
    }

    if (segments.length === 1 && segments[0] === "timetable") {
        return [["Exam timetable", ["timetable"]]];
    }

    const [subjectKey, ...rest] = segments;
    const subject = subjects[subjectKey];

    if (!subject) return [];

    const trail = [[`${subject.name} ${subject.code}`, [subjectKey]]];
    const path = [subjectKey];

    if (rest[0] === "grade-thresholds") {
        trail.push(["Grade thresholds", [subjectKey, "grade-thresholds"]]);
        if (rest[1]) {
            const info = thresholdSeriesInfo(rest[1]);
            if (!info) return [];
            trail.push([`${info.label} ${info.year}`, [subjectKey, "grade-thresholds", rest[1]]]);
        }
        return trail;
    }

    if (subjectCategories[subjectKey] && rest.length) {
        const entry = subjectCategories[subjectKey].find(([key]) => key === rest[0]);
        if (entry) {
            path.push(rest.shift());
            trail.push([entry[1], [...path]]);
        }
    }

    const [year, sessionSlug, paperSlug] = rest;

    if (year) {
        path.push(year);
        trail.push([year, [...path]]);
    }

    if (sessionSlug) {
        const label = sessionSlug === "all"
            ? "All sessions"
            : (SESSIONS[sessionSlug] || {}).label;
        if (!label) return [];
        path.push(sessionSlug);
        trail.push([label, [...path]]);
    }

    if (paperSlug) {
        const paper = paperInfo(paperSlug);
        path.push(paperSlug);
        trail.push([
            paper.number ? `Paper ${paper.number} ${paper.kind.toLowerCase()}` : paper.code,
            [...path]
        ]);
    }

    return trail;
}

/* Structured data (JSON-LD) that helps search engines understand a page. */
function structuredData(segments, subjects, subjectCategories) {

    let data;

    if (segments.length === 0) {
        data = [
            {
                "@context": "https://schema.org",
                "@type": "WebSite",
                name: SITE_NAME,
                alternateName: "cashewpapers",
                url: `${SITE_URL}/`,
                description: `Free ${LEVEL} past papers and mark schemes.`
            },
            {
                "@context": "https://schema.org",
                "@type": "Organization",
                name: SITE_NAME,
                url: `${SITE_URL}/`,
                logo: `${SITE_URL}/assets/email-logo.png`,
                sameAs: [INSTAGRAM_URL]
            }
        ];
    } else {

        const trail = breadcrumbTrail(segments, subjects, subjectCategories);

        if (!trail.length) return "";

        data = {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [["Home", []], ...trail].map(([name, parts], index) => ({
                "@type": "ListItem",
                position: index + 1,
                name,
                item: pageUrl(parts)
            }))
        };

        if (segments.length === 1 && segments[0] === "guide") {
            data = [
                data,
                {
                    "@context": "https://schema.org",
                    "@type": "FAQPage",
                    mainEntity: GUIDE_FAQ.map(item => ({
                        "@type": "Question",
                        name: item.question,
                        acceptedAnswer: { "@type": "Answer", text: item.answer }
                    }))
                }
            ];
        }
    }

    /* "<" escaped so the JSON can never close the script tag early. */
    const json = JSON.stringify(data).replace(/</g, "\\u003c");

    return `    <script type="application/ld+json">${json}</script>\n`;
}

/*
    A single paper's viewer page, e.g. 9702-s24-qp-11. The exact code is
    first in the title: it is what students most often search for.
*/
function paperInfo(paperSlug) {

    const match = paperSlug.match(/^(\d{4})-([msw]\d{2})-(qp|ms)-(\d+)$/);

    if (!match) {
        return {
            code: paperSlug.replace(/-/g, "_"),
            kind: "Paper",
            number: null,
            spaced: paperSlug.replace(/-/g, " ")
        };
    }

    return {
        code: paperSlug.replace(/-/g, "_"),
        kind: match[3] === "qp" ? "Question Paper" : "Mark Scheme",
        number: match[4],
        spaced: paperSlug.replace(/-/g, " ")
    };
}

function paperMetadata(paperSlug, subject, category, session, year) {

    const paper = paperInfo(paperSlug);
    const paperName = paper.number ? `Paper ${paper.number} ` : "";
    const other = paper.kind === "Mark Scheme" ? "question paper" : "mark scheme";

    return {
        title:
            `${paper.code} | ${subject.name} ${session.label} ${year} ` +
            `${paperName}${paper.kind} | ${SITE_NAME}`,
        description:
            `${LEVEL} ${subject.name} (${subject.code}) ${session.label} ${year} ` +
            `${category ? category + " " : ""}${paperName}${paper.kind.toLowerCase()} ` +
            `(${paper.spaced}). Free to view online, with the ${other} and grade thresholds.`
    };
}

function pageUrl(segments) {
    return segments.length
        ? `${SITE_URL}/${segments.join("/")}/`
        : `${SITE_URL}/`;
}

function headTags(meta, url) {

    if (meta.noindex) {
        return `\n    <meta name="robots" content="noindex">\n`;
    }

    const title = escapeHTML(meta.title);
    const description = escapeHTML(meta.description);

    return `
    <meta name="description" content="${description}">
    <link rel="canonical" href="${url}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="${SITE_NAME}">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:url" content="${url}">
    <meta property="og:image" content="${SHARE_IMAGE}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="cashewpapers: free AS and A level past papers and mark schemes">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${title}">
    <meta name="twitter:description" content="${description}">
    <meta name="twitter:image" content="${SHARE_IMAGE}">
`;
}

function writeSeo(distDir, subjects, subjectCategories) {

    const sitemapUrls = [];
    let updated = 0;

    for (const segments of listPages(distDir)) {

        const file = path.join(distDir, ...segments, "index.html");
        const html = fs.readFileSync(file, "utf8");
        const meta = pageMetadata(segments, html, subjects, subjectCategories);

        if (!meta) {
            console.warn(`SEO: no metadata for /${segments.join("/")}`);
            continue;
        }

        const titleMatch = html.match(/<title>[\s\S]*?<\/title>/);

        if (!titleMatch) {
            console.warn(`SEO: no <title> in /${segments.join("/")}`);
            continue;
        }

        const url = pageUrl(segments);

        const title = meta.noindex
            ? titleMatch[0]
            : `<title>${escapeHTML(meta.title)}</title>`;

        fs.writeFileSync(
            file,
            html.replace(
                titleMatch[0],
                title + headTags(meta, url) +
                    (meta.noindex ? "" : structuredData(segments, subjects, subjectCategories))
            ),
            "utf8"
        );

        updated++;

        if (!meta.noindex) {
            sitemapUrls.push(url);
        }
    }

    sitemapUrls.sort();

    fs.writeFileSync(
        path.join(distDir, "sitemap.xml"),
        '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
        sitemapUrls.map(url => `  <url><loc>${url}</loc></url>`).join("\n") +
        "\n</urlset>\n",
        "utf8"
    );

    fs.writeFileSync(
        path.join(distDir, "robots.txt"),
        `User-agent: *\nAllow: /\nDisallow: /scheduler/\n\nSitemap: ${SITE_URL}/sitemap.xml\n`,
        "utf8"
    );

    console.log(
        `SEO metadata added to ${updated} pages; ` +
        `sitemap.xml lists ${sitemapUrls.length} pages.`
    );
}

module.exports = {
    GUIDE_FAQ,
    INSTAGRAM_URL,
    SITE_URL,
    pageMetadata,
    writeSeo
};
