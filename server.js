const express = require("express");
const path = require("path");

const app = express();

const PORT =
    process.env.PORT || 3000;

const DIST_DIR =
    path.join(
        __dirname,
        "dist"
    );


/*
    One address per page for search engines: www.cashewpapers.com
    redirects permanently to cashewpapers.com, keeping the path.
*/
app.use(
    (req, res, next) => {

        const host = String(req.headers.host || "").toLowerCase();

        if (host.startsWith("www.")) {
            return res.redirect(301, "https://" + host.slice(4) + req.originalUrl);
        }

        next();
    }
);


/*
    Old viewer addresses (viewer/?file=...pdf) redirect permanently to
    the paper's own page when it has one, so bookmarks, calendar links
    and search engines all end up on the same address.
*/
let paperPages = {};

try {
    paperPages = JSON.parse(
        require("fs").readFileSync(path.join(DIST_DIR, "data", "paper-pages.json"), "utf8")
    );
} catch {
    paperPages = {};
}

app.get(
    "/viewer/",
    (req, res, next) => {

        const file = String(req.query.file || "");
        const code = file.split("/").pop().replace(/\.pdf$/i, "").toLowerCase();
        const target = paperPages[code];

        if (!target) {
            return next();
        }

        res.redirect(301, "/" + target);
    }
);


/*
    folder/index.html is the same page as folder/: send it to the one
    address search engines should use.
*/
app.use(
    (req, res, next) => {

        if (/\/index\.html$/i.test(req.path)) {
            const query = req.originalUrl.indexOf("?");
            return res.redirect(
                301,
                req.path.replace(/index\.html$/i, "") +
                    (query === -1 ? "" : req.originalUrl.slice(query))
            );
        }

        next();
    }
);


app.use(
    express.static(
        DIST_DIR,
        {
            /*
                Files linked with a ?v= version change address on every
                update, so browsers can keep them for 30 days.
            */
            setHeaders(res) {
                if (res.req && res.req.query && res.req.query.v) {
                    res.setHeader("Cache-Control", "public, max-age=2592000");
                }
            }
        }
    )
);


/*
    PDFs moved to the external storage repository are no longer in dist/.
    Older links to /papers/... (bookmarks, scheduler entries saved before
    the move) are redirected instead of falling through to the home page:
    page visits open the PDF viewer, other requests (the viewer's fetch,
    PDF.js) go straight to the stored file.
*/
const pdfStorage = require("./generator/pdf-storage");
const externalPdfs = pdfStorage.loadManifest().files;

app.use(
    "/papers",
    (req, res, next) => {

        let repositoryPath;

        try {
            repositoryPath = "papers" + decodeURIComponent(req.path);
        } catch {
            return next();
        }

        if (!externalPdfs.has(repositoryPath)) {
            return next();
        }

        const storageUrl = pdfStorage.externalUrl(repositoryPath);

        if (req.get("sec-fetch-dest") === "document") {
            return res.redirect(
                302,
                "/viewer/?file=" + encodeURIComponent(storageUrl)
            );
        }

        res.redirect(302, storageUrl);
    }
);


/*
    Unknown addresses still show the home page, but with a 404 status so
    search engines do not index them as duplicate copies of it.

    The home page links its styles and scripts relatively ("style.css"),
    which would resolve against the unknown address (/nope/style.css) and
    leave the page unstyled. <base href="/"> makes them load from the
    site root instead.
*/
const fs = require("fs");

app.use(
    (req, res, next) => {

        fs.readFile(
            path.join(DIST_DIR, "index.html"),
            "utf8",
            (error, html) => {

                if (error) {
                    return next(error);
                }

                res
                    .status(404)
                    .type("html")
                    .send(html.replace("<head>", '<head>\n    <base href="/">'));

            }
        );

    }
);


app.listen(
    PORT,
    "0.0.0.0",
    () => {

        console.log(
            `Cashew Papers running on port ${PORT}`
        );

    }
);
