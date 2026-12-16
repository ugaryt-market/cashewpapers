# Cashew Papers 2.0 — UI preview

This is an isolated, static prototype of the proposed Cashew Papers 2.0 structure.

## What is included

- A redesigned dashboard and subject library.
- Subject, year, examination-session and paper-list navigation.
- A placeholder PDF viewer and MCQ marking screen.
- A demo calendar with browser-local sample events.
- Progress, resources and settings screens.
- Responsive desktop, tablet and mobile layouts.

## What is deliberately not included

- No past-paper PDFs, mark schemes or source-file archives.
- No Cambridge examination content.
- No Supabase connection, login system or real student data.
- No downloads, real marking engine or production persistence.

All figures and paper identifiers are sample UI data. Calendar entries are stored locally in the browser only.

## Run locally

Use a static server from this directory:

```bash
python -m http.server 8000
```

Then open http://localhost:8000.

You can also use VS Code Live Server.

## Preview navigation

The interface uses hash routes, so the static site works without a server-side router:

- `#/home`
- `#/subjects`
- `#/subject/mathematics`
- `#/papers/mathematics/2025/mj`
- `#/viewer/sample-paper`
- `#/mark/sample-paper`
- `#/calendar`
- `#/progress`
- `#/resources`
- `#/settings`

## Design

The prototype retains Cashew's charcoal, cream and orange colour palette, with a more consistent application layout, softer surfaces, compact navigation, restrained motion and responsive components.

This preview is separate from the production `main` branch. It is intended for UI and structure testing only.
