# IT Exam Studio

An online-only personal academic workspace for organizing courses (**Grade → Semester → Subject**), tracking **Grades & 4.0 GPA**, comparing private **Coursework-first Class rankings**, and practicing custom exams—with full **English / Arabic (RTL)** and **Light / Dark** support.

**Live Site:** https://alimohamedfikri.github.io/IT-Exam-Studio/

## Key Features

- **Home**: Active semester subject cards with progress snapshots and quick **Resume Exam** access.
- **Grades**: Configurable **College Settings** (default `60` Final + `40` Coursework = `100` pts, passing %, and `4.0` GPA scale), per-subject overrides, targeted coursework bonus caps, and live Semester / Cumulative GPA.
- **Class Leaderboard**: Private Cloud-synced rank comparison across classmates with **Coursework Only** default (toggleable **Include Final**), multi-subject aggregation, sortable columns, AI sheet-converter prompt, CSV/TSV/Excel-paste/JSON smart import, manual entry, and formula-safe CSV export.
- **Exams & Analysis**: Editable exam chapters/types and question chapters, AI Copy Prompt builder, Practice & Timed Exam modes, question palette, results diagnostics, Retake Missed flow, and Attempt History.
- **Settings**: English (LTR) / Arabic (RTL), Light / Dark mode, College Settings, versioned JSON backup & restore, and workspace reset.

## GitHub Pages Fix (`404` on `/src/main.tsx`)

If the console shows:

```text
GET https://alimohamedfikri.github.io/src/main.tsx net::ERR_ABORTED 404 (Not Found)
```

GitHub Pages is serving the raw `main` branch instead of the compiled Vite bundle (`dist/`). Fix it once:

- [ ] Open **GitHub → Settings → Pages → Build and deployment → Source** and select **GitHub Actions** (do **not** leave **Deploy from a branch** enabled — otherwise GitHub's built-in **`pages build and deployment`** workflow overwrites your compiled site with raw `main`).
- [ ] Go to **Actions → Deploy to GitHub Pages → Run workflow** on `main` (or push a commit to `main`) and verify no **`pages build and deployment`** run starts alongside it.
- [ ] Wait for the green checkmark, then hard-refresh `https://alimohamedfikri.github.io/IT-Exam-Studio/` (`Ctrl+Shift+R` / `Cmd+Shift+R`).

The workflow (`.github/workflows/deploy-pages.yml`) automatically type-checks, lints `firestore.rules`, runs unit tests, builds with base path `/IT-Exam-Studio/`, verifies `dist/index.html` points to compiled assets, adds `.nojekyll` + `404.html` SPA fallback, and deploys `dist/`.

## Setup Checklist

Because the app runs in **online-only mode**, it requires `VITE_FIREBASE_*` environment variables at build time (no offline guest workspace is stored in `localStorage`; only UI theme, language, and sidebar preferences are saved locally).

- [ ] **Create/use a Firebase project** with **Google Sign-In** enabled and a **Cloud Firestore** database.
- [ ] **Authorize your domain** in **Firebase Console → Authentication → Settings → Authorized domains** (e.g., `alimohamedfikri.github.io`).
- [ ] **Add build-time secrets** in **GitHub → Settings → Secrets and variables → Actions** (or local `.env` using `.env.example`):
  - `VITE_FIREBASE_API_KEY` *(required)*
  - `VITE_FIREBASE_PROJECT_ID` *(required)*
  - `VITE_FIREBASE_APP_ID` *(required)*
  - `VITE_FIREBASE_AUTH_DOMAIN`
  - `VITE_FIREBASE_STORAGE_BUCKET`
  - `VITE_FIREBASE_MESSAGING_SENDER_ID`
  - `VITE_FIREBASE_FIRESTORE_DATABASE_ID`
  - `VITE_FIREBASE_MEASUREMENT_ID` *(optional)*
- [ ] **Publish Firestore rules**: Paste `/firestore.rules` into **Firebase Console → Firestore Database → Rules** and click **Publish**.
- [ ] *(Optional)* **Enable Admin Diagnostics**: Set a string field `role` = `admin` on your document under `users/{your-uid}` in Firebase Console to reveal the Connection Diagnostics panel.
- [ ] **Deploy / Re-run** the **Deploy to GitHub Pages** workflow so the compiled bundle picks up your secrets.

## Local Development & Verification

```bash
cp .env.example .env   # fill in your VITE_FIREBASE_* values
npm install
npm run dev            # start local dev server
npm run lint           # TypeScript type check
npm run build          # production build
npx eslint firestore.rules
npx tsx --test src/utils/*.test.ts
```

To preview the exact GitHub Pages subpath build locally:

```bash
GITHUB_ACTIONS=true GITHUB_REPOSITORY=alimohamedfikri/IT-Exam-Studio npm run build
```

## Security Overview

- **No hardcoded secrets or emails**: Firebase config comes strictly from `VITE_FIREBASE_*` env vars; no backend keys or personal emails exist in source code.
- **Owner-only Firestore rules**: Default-deny rules restrict `/users/{uid}/**` strictly to the signed-in owner (with verified email required for writes/deletes) and block clients from setting or modifying `role: "admin"`.
- **Safe exports & rendering**: CSV exports neutralize spreadsheet formula triggers while preserving plain numbers, and no raw HTML injection sinks are used.
- **Public repo hygiene**: Restrict your Firebase Web API key by HTTP referrer in Google Cloud Console before sharing broadly.

See [firestore.rules](./firestore.rules) and [firebase-blueprint.json](./firebase-blueprint.json) for the data model and access rules.
