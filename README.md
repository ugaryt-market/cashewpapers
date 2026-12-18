// Repository for cashewpapers.com
// By Shinwoo Lee, Cashel Clark

## PDF storage

Most paper PDFs are stored in a separate public repository,
[ugaryt-market/cashewpapers-pdfs](https://github.com/ugaryt-market/cashewpapers-pdfs),
so this repository stays small enough to deploy. Paths are identical in both
repositories (`papers/<subject>/.../<file>.pdf`).

- `pdf-manifest.json` lists every externally stored PDF (path, size, SHA-256).
  The generator reads it instead of the files, so `npm run build` needs no PDFs
  and never copies them into `dist/`.
- `generator/pdf-storage.js` is the only place the storage URL is configured.
- These stay in this repository: grade threshold PDFs (`*_gt.pdf`, parsed at
  build time by `generator/grade-boundaries.js`), Computer Science source ZIPs,
  and `papers/computer-science/resources/9618_paper2_insert.pdf`.

### Adding or replacing papers

1. Clone the storage repository next to this one (`../cashewpapers-pdfs`).
2. Put the new PDFs in this repository's `papers/` folder as before.
3. Run `node scripts/migrate-pdfs.js --target ../cashewpapers-pdfs`.
   It copies them across, verifies them and regenerates `pdf-manifest.json`.
4. Commit and push the storage repository first, then run
   `node scripts/verify-pdf-storage.js --remote`.
5. Delete the copied PDFs from this repository's `papers/` folder, then commit
   and push `pdf-manifest.json` here.

You can also add PDFs straight to the storage repository and run step 3: files
already there are picked up into the manifest.
