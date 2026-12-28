# IT Exam Studio

Multi-subject interactive academic exam workspace organized as a dynamic **Grade → Semester → Subject → Exams** tree, pre-loaded with **Digital Image Processing (`DIP 401`)** and **Network & Wireless (`IT306`)** at **4th Grade → Semester 1**.

## What Is Included

### Streamlined Exam-Only Workspace
- **4 Grades × 2 Semesters Pre-Seeded**: `1st Grade` through `4th Grade`, each with `Semester 1` and `Semester 2`.
- **Fully Editable & Movable**: Add, rename, reorder, move, or delete Grades, Semesters, and Subjects directly from the collapsible sidebar tree and mobile slide-over drawer.
- **Per-Subject Tabs**: Every subject focuses strictly on **`Exams`** and **`Analysis`** (Study Materials and the monolithic Question Bank tab were removed so questions are managed directly inside each exam).

### Per-Exam Action Menus & Dedicated Exam Editor
- Every exam card (custom and built-in DIP / Network & Wireless) includes a `⋮` menu with:
  - **Edit Exam**: Opens the dedicated Exam Editor for exam metadata (`title`, `subtitle`, `recommendedMinutes`) and *that exam's* questions (reorder, add/edit/remove questions, add existing subject questions, AI Copy Prompt, Smart Paste, and JSON/CSV export).
  - **Share to Pool** (when signed in): Publish an exam (no scores or emails) to the community Global Pool.
  - **Delete Exam**: In-app confirmation modal with automatic cleanup of orphaned custom questions. Built-in course edits and deletions use reversible overrides restorable via **Restore Built-in Courses**.

### AI Copy Prompt Builder & Smart Paste Importer (Client-Side Only)
- **Zero AI API Calls**: Generates ready-to-paste prompts strictly inside the browser for both **Named Exam Bundles** and **JSON Question Arrays**.
- **Quick Builder**: Set total question count, **MCQ / T/F split** (default `85% / 15%`), **Doctor-Mind / Non-Doctor balance** (default `50% / 50%`), cognitive balance, optional exam title/time limit, and topic focus.
- **Smart Paste Auto-Cleaning**: Automatically strips BOM markers, outer Markdown code fences (```` ```json ````, ```` ```csv ````, ```` ``` ````), and wrapper prose strictly outside JSON brackets, displays cleaning notices, detects Bundle/Array/CSV format, and previews valid & invalid rows before saving.
- Accessible from the **Exams** toolbar, inside **Exam Editor**, and in the **Import Exam** modal.

### Optional Google Sign-In, Cloud Firestore Sync, Leaderboard & Global Pool
- **Guest Mode & Google Sign-In**: Works offline immediately via `localStorage` or signs in with Google (`signInWithPopup`) to sync private data under `/users/{uid}/...`.
- **GitHub-Push-Style Sync & Conflict Review**: Diffs `Local Only`, `Cloud Only`, and `Conflicts` with per-item `Use Local` / `Use Cloud` decisions and bulk `Push All Local` / `Pull All Cloud` actions.
- **Privacy-First Opt-Out Leaderboard (`/leaderboard`)**: Displays display names, subject names, and exam scores only (never emails or private questions). Includes a **Share my scores on Leaderboard** toggle in **Settings** that immediately deletes public entries when turned off.
- **Global Pool (`/globalPool`)**: Browse, search, preview sample questions, copy shared subjects/exams as independent editable copies into your chosen Grade/Semester/Subject, and unpublish/delete your own shared items.

### Built-In Exam Banks (4th Grade → Semester 1)
- **Digital Image Processing (`DIP 401`)**:
  - **7 Separate Chapter Exams** (Chapters `2, 3, 4, 5, 6, 8, 10`, 60 unique questions each = **420 total unique questions**): `51` MCQ (`85.0%`), `9` T/F (`15.0%`), `30` Doctor-Mind (`50.0%`), `30` Non-Doctor (`50.0%`), `15` per cognitive category.
  - **3 Disjoint 90-Question Final DIP Module Exams** (**270 non-overlapping slots**): `77` MCQ (`85.6%`) / `13` T/F (`14.4%`), `45` Doctor-Mind (`50.0%`) / `45` Non-Doctor (`50.0%`), balanced 12–13 questions/chapter/final.
- **Network & Wireless (`IT306`)**:
  - **4 Chapter Exams** (**225 curated MCQs total**, `100%` 4-choice MCQ with concise study explanations, topic tags, cognitive categories, and exam tips): **Chapter 2: Introduction to Mobile Networks** (`75` Q), **Chapter 3: GSM Architecture & Operations** (`50` Q), **Chapter 4: LTE & 5G Architecture** (`50` Q), and **Chapter 5: IEEE 802.11 WLAN** (`50` Q).
  - Final module exams are intentionally omitted until Chapter 1 MCQs are added. Existing browser workspaces auto-seed `Network & Wireless` non-destructively on startup.
- Includes inline SVG scientific diagrams, Practice & Timed Exam modes, question palette navigator, keyboard shortcuts, results diagnostics, Retake Missed flow, and Analysis dashboards.

### Backup & Recovery
- Export/import a versioned v2 `.json` snapshot of the entire workspace + attempt history with schema validation and **Merge** vs **Replace** modes (silently migrates v1 backups by stripping legacy `folders`/`notes`/`folderId` fields).
- Safe **Restore Built-in Courses** resets all 420 DIP questions (10 exams) and 225 Network & Wireless MCQs (4 chapter exams) without touching custom subjects or exams.

## Security Note

Before sharing the app broadly, review and harden `/firestore.rules` (see `/security_spec.md` and `/firebase-blueprint.json`) to verify role/quota limits match your deployment needs.

## GitHub Pages Deployment

**Live Site:** https://alimohamedfikri.github.io/IT-Exam-Studio/

Pushing to either `main` or `master` automatically runs the **Deploy to GitHub Pages** workflow (`.github/workflows/deploy-pages.yml`) on Node 24, which executes type checks, unit tests, a subpath-safe production build (`VITE_BASE_PATH=/IT-Exam-Studio/`), adds `.nojekyll` and a `404.html` SPA fallback, and publishes `dist/`.

One-time setup checklist:
1. **GitHub Pages Source**: In your repository, go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
2. **Firebase Google Sign-In Domain**: In **Firebase Console** (for your active project), open **Authentication → Settings → Authorized domains**, click **Add domain**, and enter `alimohamedfikri.github.io` (domain only, without `https://` or `/IT-Exam-Studio/`).
3. **Required for Cloud Sync on GitHub Pages (`it-exam-studio`)**: Secrets entered inside AI Studio stay only inside AI Studio. To enable Google Sign-In, Cloud Sync, Leaderboard, and Global Pool on GitHub Pages (legacy fallback to `gen-lang-client-0676019247` is permanently retired), add these repository secrets under **Settings → Secrets and variables → Actions**:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN` (e.g. `it-exam-studio.firebaseapp.com`)
   - `VITE_FIREBASE_PROJECT_ID` (`it-exam-studio`)
   - `VITE_FIREBASE_STORAGE_BUCKET` (e.g. `it-exam-studio.firebasestorage.app`)
   - `VITE_FIREBASE_MESSAGING_SENDER_ID` (`545213353758`)
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIREBASE_FIRESTORE_DATABASE_ID` (`ai-studio-dipexamstudio-deda7884-f862-42f5-bd43-24c4e1129e90`)
   - `VITE_FIREBASE_MEASUREMENT_ID` (optional)

   The Pages workflow (`build` job with `environment: github-pages`) reads both Repository secrets and `github-pages` Environment secrets, and logs boolean availability in CI. Remember to enable **Google Sign-In**, deploy `firestore.rules`, and authorize `alimohamedfikri.github.io` inside `it-exam-studio`. Until those secrets are added to GitHub, the live site runs cleanly in **Local Guest Mode** without falling back to `gen-lang-client-0676019247`.
4. **Publish Firestore Security Rules (`it-exam-studio`)**: In **Settings → Connection Diagnostics**, click **Copy Firestore Rules** (or copy `/firestore.rules` from this repository). Then open **Firebase Console → `it-exam-studio` → Firestore Database**, select database **`ai-studio-dipexamstudio-deda7884-f862-42f5-bd43-24c4e1129e90`**, open the **Rules** tab, paste, and click **Publish**. Without publishing those rules, Google Sign-In succeeds but Firestore reads/writes return `Missing or insufficient permissions`.
5. **Verify Active Connection in Settings**: Open **Settings → Connection Diagnostics** in the live app to confirm the target **Project ID** (`it-exam-studio`), **Auth Domain**, **Firestore Database ID**, **Config Source** (`GitHub / Env Secrets` vs `Awaiting Secrets`), and current hostname.

## Development & Verification

```bash
npm run dev
npm run build
VITE_BASE_PATH=/IT-Exam-Studio/ npm run build
npm run lint
npx --yes tsx --test src/utils/*.test.ts
```

See [EXAM_BLUEPRINT.md](./EXAM_BLUEPRINT.md) for the DIP distribution matrix, v2 schema, and import format, and [CHANGELOG.md](./CHANGELOG.md) for revision history.
