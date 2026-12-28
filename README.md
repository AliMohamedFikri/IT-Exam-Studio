# IT Exam Studio

Private personal academic workspace for **Grade Status**, **4.0 Credit-Weighted GPA**, customizable **College Settings**, and **Exam Prep** organized by **Grade → Semester → Subject → Exams**.

## What Is Included

### Zero-Seed Workspace & Collapsible Side Menu
- **Clean Start**: Fresh workspaces start empty with zero pre-loaded grades, semesters, subjects, or exams.
- **Gemini-Style Side Menu**: Collapsed into a compact icon rail on desktop by default and expandable into the full **Grade → Semester → Subject** tree with active-semester pinning and full CRUD controls.
- **Home Overview**: Opens directly to **Grade Status** with an active semester switcher, 4.0 GPA KPI strip, inline subject score entry, and an **Academic Curriculum** section focused on your active semester.

### College Settings & Dynamic Subject Grade Status
- **Default Blueprint (`100 pts`)**: Pre-configured as **Final Exam (`60`)** + **Coursework (`40`: Midterm Exam `15`, Oral Exam `10`, Practical Exam `15`)**, `3` default credit hours, `60%` passing threshold, and an editable `4.0` GPA scale.
- **Auto-Applied & Customizable Per Subject**: Every new subject inherits your College Settings automatically. Enter scores inline (`Final`, `Midterm`, `Oral`, `Practical`) or expand **Edit Flow** to customize weights, add/remove coursework items (such as adding a `Quiz` or adjusting `Oral`), edit credit hours, or reset to your college default without affecting other subjects.
- **Credit-Weighted 4.0 GPA**: Computes live per-subject percentages, letter grades, GPA points, completion/at-risk status, Semester GPA, and Cumulative GPA.

### Exam Editor, AI Copy Prompt Builder & Smart Paste (Client-Side Only)
- Manage exams inside each subject's **Exams** tab with metadata editing, question ordering, and orphan cleanup on delete.
- Generate ready-to-paste prompts for **Named Exam Bundles** and **JSON Question Arrays**, and import via **Smart Paste** (auto-strips Markdown fences, BOM markers, and wrapper prose) or CSV/JSON upload.
- Includes Practice & Timed Exam modes, question palette navigator, keyboard shortcuts, results diagnostics, Retake Missed flow, and **Analysis** dashboards.

### Optional Google Sign-In & Private Cloud Firestore Sync
- **Guest Mode & Google Sign-In**: Works offline immediately via `localStorage`, or sign in with Google to sync private data strictly under `/users/{uid}/...` (including College Settings, active semester, grades, semesters, subjects with grade breakdowns, custom exams, questions, and attempt history).
- **Push/Pull Conflict Review**: Diffs `Local Only`, `Cloud Only`, and `Conflicts` with per-item `Use Local` / `Use Cloud` decisions and bulk actions.
- **JSON Backup & Restore**: Export/import versioned v2 `.json` snapshots with schema validation and **Merge** vs **Replace** modes.

## GitHub Pages Deployment

**Live Site:** https://alimohamedfikri.github.io/IT-Exam-Studio/

### Fixing `404 (Not Found)` on `/src/main.tsx`
If your browser console shows:

```text
GET https://alimohamedfikri.github.io/src/main.tsx net::ERR_ABORTED 404 (Not Found)
```

GitHub Pages is serving the **unbuilt root `index.html`** directly from the `main` branch (**Deploy from a branch**) instead of the compiled Vite bundle (`dist/`).

### One-Time Fix Checklist
1. **Switch Pages Source to GitHub Actions (Required)**
   In your GitHub repository, open **Settings → Pages → Build and deployment → Source** and change it from **Deploy from a branch** to **GitHub Actions**.
2. **Push to `main` (or Run Workflow Manually)**
   Pushing to `main` triggers **Deploy to GitHub Pages** (`.github/workflows/deploy-pages.yml`) on Node 24, which automatically:
   - Installs dependencies, type-checks (`npm run lint`), validates `firestore.rules` (`npx eslint firestore.rules`), and runs all unit tests (`npx tsx --test src/utils/*.test.ts`).
   - Builds the production bundle (`npm run build`) while `vite.config.ts` **automatically detects** `/IT-Exam-Studio/` from `GITHUB_REPOSITORY` (override anytime via `VITE_BASE_PATH`).
   - Verifies that `dist/index.html` no longer references raw `/src/main.tsx` and points to `/IT-Exam-Studio/assets/...`.
   - Adds `.nojekyll` and a `404.html` SPA fallback, then deploys `dist/` to GitHub Pages.
   You can also trigger a deploy manually from **Actions → Deploy to GitHub Pages → Run workflow** on `main`.
3. **Verify the Live Page**
   Wait for the **Deploy to GitHub Pages** workflow to finish with a green checkmark, then hard-refresh `https://alimohamedfikri.github.io/IT-Exam-Studio/` (`Ctrl+Shift+R` / `Cmd+Shift+R`). The page should load compiled `/IT-Exam-Studio/assets/*.js` files with zero `404` errors.

### Optional: Enable Google Sign-In & Cloud Sync on GitHub Pages (`it-exam-studio`)
Until build-time secrets are configured on GitHub, the live site runs cleanly in **Local Guest Mode**. To enable private Cloud Sync:
1. **Authorize Your GitHub Pages Domain**: In **Firebase Console → `it-exam-studio` → Authentication → Settings → Authorized domains**, add `alimohamedfikri.github.io` (domain only, without `https://` or `/IT-Exam-Studio/`).
2. **Add Repository Secrets**: Under **GitHub → Settings → Secrets and variables → Actions**, add:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN` (e.g. `it-exam-studio.firebaseapp.com`)
   - `VITE_FIREBASE_PROJECT_ID` (`it-exam-studio`)
   - `VITE_FIREBASE_STORAGE_BUCKET` (e.g. `it-exam-studio.firebasestorage.app`)
   - `VITE_FIREBASE_MESSAGING_SENDER_ID` (`545213353758`)
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIREBASE_FIRESTORE_DATABASE_ID` (`ai-studio-dipexamstudio-deda7884-f862-42f5-bd43-24c4e1129e90`)
   - `VITE_FIREBASE_MEASUREMENT_ID` (optional)
3. **Publish Firestore Security Rules**: In **Settings → Connection Diagnostics**, click **Copy Firestore Rules** (or copy `/firestore.rules` from this repository). Paste and **Publish** under **Firebase Console → `it-exam-studio` → Firestore Database → `ai-studio-dipexamstudio-deda7884-f862-42f5-bd43-24c4e1129e90` → Rules**.
4. **Re-run the Pages Workflow**: Trigger **Actions → Deploy to GitHub Pages → Run workflow** so the compiled bundle picks up the secrets, then confirm status in **Settings → Connection Diagnostics**.

## Development & Verification

```bash
npm run dev
npm run build
GITHUB_ACTIONS=true GITHUB_REPOSITORY=alimohamedfikri/IT-Exam-Studio npm run build
npm run lint
npx eslint firestore.rules
npx --yes tsx --test src/utils/*.test.ts
```

See [security_spec.md](./security_spec.md) and [firebase-blueprint.json](./firebase-blueprint.json) for the private Firestore security model and [CHANGELOG.md](./CHANGELOG.md) for revision history.
