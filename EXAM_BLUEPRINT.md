# DIP Exam Blueprint & IT Exam Studio Architecture

> **Transparency note:** No professor-specific past exam PDF was attached when generating the built-in DIP bank. The **Doctor-Mind** profile models standard university Digital Image Processing exam conventions (Gonzalez & Woods: Chapters 2, 3, 4, 5, 6, 8, and 10), paired 50/50 with **Non-Doctor** first-principles and diagnostic questions.

## Built-In Question Bank Matrix (Verified by Unit Tests)

| Exam | Total | MCQ (4-choice) | T/F | Doctor-Mind | Non-Doctor | Format Split |
| :--- | ---: | ---: | ---: | ---: | ---: | :--- |
| Chapter 2: Digital Image Fundamentals | 60 | 51 | 9 | 30 | 30 | 85.0% / 15.0% |
| Chapter 3: Intensity Transformations & Spatial Filtering | 60 | 51 | 9 | 30 | 30 | 85.0% / 15.0% |
| Chapter 4: Filtering in the Frequency Domain | 60 | 51 | 9 | 30 | 30 | 85.0% / 15.0% |
| Chapter 5: Image Restoration & Reconstruction | 60 | 51 | 9 | 30 | 30 | 85.0% / 15.0% |
| Chapter 6: Color Image Processing | 60 | 51 | 9 | 30 | 30 | 85.0% / 15.0% |
| Chapter 8: Image Compression | 60 | 51 | 9 | 30 | 30 | 85.0% / 15.0% |
| Chapter 10: Image Segmentation | 60 | 51 | 9 | 30 | 30 | 85.0% / 15.0% |
| **Bank Total (Unique Questions)** | **420** | **357** | **63** | **210** | **210** | **85.0% / 15.0%** |
| Final DIP Module Exam 1 | 90 | 77 | 13 | 45 | 45 | 85.6% / 14.4% |
| Final DIP Module Exam 2 | 90 | 77 | 13 | 45 | 45 | 85.6% / 14.4% |
| Final DIP Module Exam 3 | 90 | 77 | 13 | 45 | 45 | 85.6% / 14.4% |

All 3 Final DIP Module Exams are **completely disjoint** (zero repeated questions across Finals 1, 2, and 3).

## Network & Wireless (`IT306`) Question Bank Matrix (Grade 4 · Semester 1)

| Exam | Total | Format | Recommended Time | Focus Areas |
| :--- | ---: | :--- | ---: | :--- |
| Chapter 2: Introduction to Mobile Networks | 75 | 100% MCQ | 60 min | PLMN, MSC Region, LA, Cell, IMSI/IMEI/TMSI/Ki, Classmark, BSS, HLR/VLR/AUC/EIR/OSS |
| Chapter 3: GSM Architecture & Operations | 50 | 100% MCQ | 45 min | GSM addressing, TMSI vs P-TMSI, SIM PIN/PUK, BSC handovers, Location Updates, OMC-R/S |
| Chapter 4: LTE & 5G Architecture | 50 | 100% MCQ | 45 min | E-UTRAN, eNodeB (BBU/RRH), gNodeB (CU/DU/RU), EPC (MME/S-GW/P-GW/HSS/PCRF), S1/X2/SGi/Uu |
| Chapter 5: IEEE 802.11 WLAN | 50 | 100% MCQ | 45 min | 802.11 MAC/PHY, Wi-Fi Alliance, STA/AP/DS/ESS/IBSS, Services, MSDU/MPDU, OFDM/FHSS/DSSS, MIMO |
| **Bank Total (Unique Questions)** | **225** | **100% MCQ** | — | **No Final Module Exams yet** (deferred until Chapter 1 MCQs are added) |

Every Network & Wireless question includes a concise explanation, topic tag, cognitive category (`knowledge`, `conceptual`, `misunderstanding`, `problem-solving`), and exam tip where helpful. Because the bank is 100% MCQ without a Doctor/Non-Doctor split, `ExamSetupModal` and `SubjectScopedAnalysis` automatically adapt to hide irrelevant `0 T/F` and Doctor/Non-Doctor controls.

## Cognitive Category Balance (Every Chapter)

- **Knowledge**: 15 questions (105 total)
- **Misunderstanding & Traps**: 15 questions (105 total)
- **Conceptual**: 15 questions (105 total)
- **Problem Solving**: 15 questions (105 total)

## Doctor-Mind (50%) vs Non-Doctor (50%)

- **Doctor-Mind Style**: Exact definitions, standard masks/coefficients, formula substitutions with clean numbers, `EXCEPT`/`FALSE` stems, and classic term-swap traps (bits vs bytes, correlation vs convolution, contraharmonic sign of `Q`, padding dimensions, `HSI` intensity equalization, `Otsu` variance objective).
- **Non-Doctor Style**: Intuition and failure-mode diagnosis, inverse reasoning, asymptotic/parameter limits (`n → ∞`, `D0 → 0`, `γ < 1`), real-world artifacts (Moiré, ringing, blocking, hue wraparound), and cross-domain connections (spatial ↔ frequency ↔ compression).

## Workspace State v2 (Exam-Only Multi-Subject Model)

- **Default Placement**: Both **Digital Image Processing (`DIP 401`)** and **Network & Wireless (`IT306`)** are pre-seeded at **4th Grade → Semester 1** inside the 4-grade × 2-semester academic tree. Existing `localStorage` workspaces auto-seed `IT306` once non-destructively via `ensureNetworkWirelessSeed()` (`it-exam-studio:seed:nw-v1`).
- **Normalized Schema (`schemaVersion: 2`)**: `grades`, `semesters`, `subjects`, `customQuestions`, `questionOverrides`, `deletedBuiltInQuestionIds`, `customExams`, `examOverrides`, and `deletedBuiltInExamIds`. Legacy v1 `folders`, `notes`, and `folderId` fields are silently stripped during load and backup import.
- **Built-In Preservation**: The 420 bundled DIP questions and 225 bundled Network & Wireless questions remain immutable seeds layered with `questionOverrides` and `examOverrides` (no extra Firestore `Subject` fields were added so `firestore.rules` `hasOnly(...)` validation stays strict); **Restore Built-in Courses** (`resetAllBuiltInSeeds`) restores both built-in subjects cleanly without touching custom subjects or exams.
- **Per-Exam Ownership & Orphan Cleanup**: Deleting a custom exam garbage-collects custom questions no longer referenced by any remaining exam, while detaching a question from one exam leaves shared references intact.

## AI Copy Prompt & Smart Paste Schemas

Supports **both** Named Exam Bundles and JSON Question Arrays (plus RFC-4180 CSV):

- **Named Exam Bundle**: `{ title, subtitle?, recommendedMinutes?, questions: QuestionInput[] }`
- **JSON Question Array**: `QuestionInput[]`
- **Question Fields**: `topic`, `format` (`mcq` | `tf`), `category` (`knowledge` | `misunderstanding` | `conceptual` | `problem-solving`), `mindStyle` (`doctor` | `non-doctor`), `stem`, `options` (4 distinct strings for `mcq`, `["True", "False"]` for `tf`), `correctIndex` (`0`–`3` or `A`–`D`), `explanation`, and optional `examTip`.
- **Smart Paste Cleaner (`cleanAiPastedInput`)**: Strips leading BOM, outer Markdown code fences, and conversational prose strictly outside the outermost JSON brackets without altering characters inside valid JSON strings.

## Cloud Firestore Collections & Privacy

- **Private User Data**: `/users/{uid}` and subcollections `grades`, `semesters`, `subjects`, `exams`, `questions`, `history` (owner-only read/write; `email_verified == true` required for writes).
- **Opt-Out Leaderboard**: `/leaderboard/{entryId}` stores only `ownerUid`, `displayName`, `subjectName`, `examTitle`, `scorePercent`, `correctCount`, `totalQuestions`, `completedAt`, and `updatedAt` (zero emails or questions).
- **Global Pool**: `/globalPool/{poolId}` and `/questions/{questionId}` store shared subjects/exams and question definitions (zero emails or scores).
- **Sync Diff**: `computeSyncDiff` ignores `updatedAt` noise and classifies items into `localOnly`, `cloudOnly`, and `conflicts` for GitHub-push-style resolution.

## Hosting & Subpath Bundling (GitHub Pages)

- **Dynamic Base Path**: `vite.config.ts` resolves `base` from `process.env.VITE_BASE_PATH || '/'`. Local development and AI Studio preview run at `/`, while `.github/workflows/deploy-pages.yml` builds with `VITE_BASE_PATH=/IT-Exam-Studio/` for `https://alimohamedfikri.github.io/IT-Exam-Studio/`.
- **Bundled Static Assets**: Hero spectrum imagery in `DashboardView` and `OverviewView` uses ES module imports so Vite emits hashed URLs prefixed automatically with the active `base` path.
- **CI Safety Artifacts**: The Pages workflow runs on Node `24` with aligned `esbuild@^0.28.0` (matching `vite@8` and `tsx@4` peer requirements), executes `npm run lint`, all `node:test` suites, creates `dist/.nojekyll` (bypassing Jekyll), and copies `dist/index.html` to `dist/404.html`.
- **Auth Domain & Sync Error Banner**: `alimohamedfikri.github.io` must be added under Firebase Authentication Authorized domains for the active project, and `firestore.rules` must be published to the active Firestore database (`ai-studio-dipexamstudio-deda7884-f862-42f5-bd43-24c4e1129e90`). Both `formatFirebaseAuthError()` and `formatFirestoreSyncError()` surface actionable project/database diagnostics in the dismissible `App.tsx` error banner, `LeaderboardView`, and `GlobalPoolView`.
- **Target-Locked Firebase Override & Diagnostics**: `resolveFirebaseConfigWithDiagnostics()` reads `VITE_FIREBASE_*` build-time secrets (injected by AI Studio Secrets, GitHub Actions Repository/Environment secrets, or local `.env`) and permanently retires fallback to `firebase-applet-config.json` (`gen-lang-client-0676019247`). When `API_KEY`, `PROJECT_ID`, and `APP_ID` are omitted, `firebase.ts` leaves `auth`/`db` cleanly uninitialized (`Local Guest Mode`) while diagnostics stay anchored to `it-exam-studio` (`ai-studio-dipexamstudio-deda7884-f862-42f5-bd43-24c4e1129e90`).
