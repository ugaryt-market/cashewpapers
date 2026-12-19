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


app.use(
    express.static(
        DIST_DIR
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
*/
app.use(
    (req, res) => {

        res.status(404).sendFile(
            path.join(
                DIST_DIR,
                "index.html"
            )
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
