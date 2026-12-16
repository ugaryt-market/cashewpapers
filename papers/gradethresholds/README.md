# Cambridge Grade Threshold PDFs

Drop official Cambridge International AS & A Level grade threshold PDFs in this folder.

## Filename format

Use:

`SYLLABUS_SESSION_gt.pdf`

Examples:

- `9709_s26_gt.pdf` — Mathematics, June 2026
- `9702_w25_gt.pdf` — Physics, November 2025
- `9700_m26_gt.pdf` — Biology, March 2026
- `9609_s25_gt.pdf` — Business, June 2025

Session codes:

- `mYY` — March
- `sYY` — June
- `wYY` — November

The syllabus code in the filename tells the extractor which subject the PDF belongs to. You do not need to sort the PDFs into subject subfolders.

## Notes

- Keep one PDF per syllabus and examination session.
- Do not add a second copy of a PDF already stored in a subject folder; duplicate syllabus/session files will fail validation.
- The extractor currently reads the component threshold table from the first page. Check new PDFs if Cambridge changes the layout.
- After committing new PDFs, GitHub Actions runs the tests, extracts the component rows, and rebuilds the website.
