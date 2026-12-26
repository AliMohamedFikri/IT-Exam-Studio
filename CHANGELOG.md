# Changelog

## 2026-12-26 — GitHub Pages Deployment Setup

- **Firebase Connection Diagnostics & Actionable Sign-In Banner**: Extended `resolveFirebaseConfigWithDiagnostics()` (`src/utils/firebaseConfig.ts`) to track non-secret provenance (`GitHub / Env Secrets` vs. `Bundled Default`), partial-override warnings, and custom-host detection (`isCustomDeploymentHost`); upgraded `App.tsx` notices into persistent dismissible error banners naming the active `projectId`, `authDomain`, and hostname with an **Open Diagnostics** shortcut; and added a **Connection Diagnostics** panel with one-click **Copy Domain** inside `SettingsView.tsx`.
- **Secret-driven Firebase project switching**: Added `resolveFirebaseConfig()` (`src/utils/firebaseConfig.ts` + unit tests) and wired `VITE_FIREBASE_*` variables through `.env.example`, `src/lib/firebase.ts`, and `.github/workflows/deploy-pages.yml` so GitHub Pages builds can target `it-exam-studio` directly via GitHub Actions Secrets without mixing credentials with `firebase-applet-config.json`.
- **Fixed CI `ERESOLVE` peer conflict**: Upgraded `esbuild` devDependency in `package.json` from `^0.25.0` to `^0.28.0` to satisfy both `vite@8.4.6` (`^0.27.0 || ^0.28.0`) and `tsx` (`~0.28.0`) during clean `npm install` (verified via isolated temp-dir resolution check), and bumped `.github/workflows/deploy-pages.yml` to Node `24` for Firebase 13 engine compatibility.
- Added **GitHub Actions Pages workflow** (`.github/workflows/deploy-pages.yml`) triggering on pushes to both `main` and `master` (plus manual dispatch) to run type checks, unit tests, subpath-safe Vite build (`VITE_BASE_PATH=/IT-Exam-Studio/`), add `.nojekyll` and `404.html` fallback, and publish to `https://alimohamedfikri.github.io/IT-Exam-Studio/`.
- Configured dynamic `base: process.env.VITE_BASE_PATH || '/'` in `vite.config.ts` so root previews (`/`) and GitHub Pages (`/IT-Exam-Studio/`) both resolve cleanly.
- Converted hero image references in `DashboardView` and `OverviewView` from hardcoded root-relative strings to bundled ES module imports so images never 404 on subpaths.
- Added `formatAuthError()` in `src/lib/firebase.ts` and wired it into `App.tsx` to give clear instructions when `auth/unauthorized-domain`, popup blocks, or closed popups occur during Google Sign-In.
- Updated `README.md`, `EXAM_BLUEPRINT.md`, and `CHANGELOG.md` with the live URL, GitHub Pages source checklist, and Firebase Authorized Domains setup steps.

## 2026-12-26 — Exam-Only Workspace, AI Copy Prompt, Per-Exam Menus & Firebase Cloud Sync

- **Streamlined Exam-Only Workspace (v2)**: Completely removed study **Materials** (`Lectures`/`Sections` folders & Markdown notes) and the monolithic **Question Bank (`420`)** tab. Subject views now focus cleanly on **`Exams`** and **`Analysis`**, with silent migration stripping legacy v1 `folders`/`notes`/`folderId` fields.
- **Per-Exam Action Menus & Dedicated Exam Editor**: Every exam card (custom and built-in DIP) gained a `⋮` menu (**Edit Exam**, **Share to Pool** when signed in, and **Delete Exam** with confirmation modal). Built-in DIP edits use reversible `examOverrides`/`questionOverrides`, and deleting custom exams garbage-collects orphaned custom questions while preserving shared references.
- **Client-Side AI Copy Prompt & Smart Paste Importer**: Added a zero-API **AI Copy Prompt** builder supporting **Named Exam Bundles** and **JSON Question Arrays** with live integer MCQ/T/F (`85/15`) and Doctor/Non-Doctor (`50/50`) splits, plus **Smart Paste** auto-cleaning (strips BOM, Markdown code fences, and outer prose) with row-by-row validation preview.
- **Firebase Auth & Cloud Firestore Sync**: Added optional **Google Sign-In** (keeping Guest Mode local in `localStorage`) with strictly private `/users/{uid}/...` storage, deployed verified `firestore.rules` (0 ESLint errors), and built a **GitHub-push-style Sync & Conflict Resolution** modal (`Local Only`, `Cloud Only`, `Conflicts` with per-item and bulk controls).
- **Opt-Out Leaderboard & Community Global Pool**: Added `/leaderboard` showing display names, subject names, and exam scores only (zero PII, immediate deletion on opt-out toggle in **Settings**) and `/globalPool` to share, preview, clone as independent editable copies, and manage published subjects/exams.
- **Polish & Verification**: Fixed redundant T/F answer label (`Answer: True`), capitalized Smart Import format toggles (`Auto` / `JSON` / `CSV`), updated `index.html` metadata, and removed obsolete components (`MaterialsView`, `QuestionBankView`, `MarkdownPreview`, `BackupView`, `ExamBuilderModal`). Verified with **20/20 passing `node:test` unit tests**, clean `tsc --noEmit`, clean production build, and live Playwright browser checks across desktop, Dark Mode, and mobile `390×844` with zero console errors.

## 2026-12-26 — Scaled to IT Exam Studio

- Upgraded **DIP Exam Studio** into **IT Exam Studio**, a dynamic multi-subject academic workspace with a collapsible **Grade → Semester → Subject** sidebar tree and mobile slide-over drawer.
- Pre-seeded **4 Grades × 2 Semesters** with **Digital Image Processing (`DIP 401`)** placed at **4th Grade → Semester 1**, preserving all 420 unique DIP questions, 7 chapter exams, 3 disjoint 90-question finals, and inline SVG diagrams.
- Added full CRUD + Move + Reorder for Grades, Semesters, Subjects, Material Folders, and Notes.
- Built safe zero-dependency **Markdown Note Editor & Live Preview**, **Question Bank & Manual Editor**, **Bulk JSON/CSV Import & Export**, **Custom Exam Builder**, **Backup & Restore**, and subject-filtered **Attempt History**.
- Verified with **15/15 passing `node:test` unit tests**, clean production build, clean TypeScript check, and Playwright visual verification across desktop, mobile drawer, and dark mode.

## 2026-12-25 — Initial Complete Release

- Created **DIP Exam Studio** with 420 unique Digital Image Processing questions across **Chapters 2, 3, 4, 5, 6, 8, and 10** (60 per chapter: exact 51 MCQ / 9 T/F, 30 Doctor-Mind / 30 Non-Doctor, 15 each Knowledge / Misunderstanding / Conceptual / Problem Solving).
- Built deterministic exam engine assembling **3 disjoint 90-question Final DIP Module Exams** (77 MCQ / 13 T/F, 45 Doctor-Mind / 45 Non-Doctor, balanced 12–13 questions per chapter in each final).
- Added inline SVG scientific diagrams, interactive Practice & Timed Exam runner, 90-question palette navigator, keyboard shortcuts, multi-dimensional diagnostics results view, Retake Missed flow, Doctor-Mind vs Non-Doctor Analysis view, attempt history with `localStorage` persistence, and light/dark mode.
