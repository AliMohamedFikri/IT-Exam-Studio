import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  GitMerge,
  LogIn,
  LogOut,
  Moon,
  RotateCcw,
  Shield,
  Sun,
  Upload,
} from 'lucide-react';
import {
  ExamAttemptRecord,
  UserProfile,
  WorkspaceBackupEnvelope,
  WorkspaceState,
} from '../types/exam';
import {
  BackupValidationResult,
  createBackupEnvelope,
  parseAndValidateBackup,
} from '../utils/workspaceStore';
import { triggerFileDownload } from '../utils/importExport';
import { ConfirmModal } from './ActionDialogs';

interface SettingsViewProps {
  workspace: WorkspaceState;
  history: ExamAttemptRecord[];
  theme: 'light' | 'dark';
  authUser: { uid: string; displayName: string; photoURL?: string; email?: string } | null;
  profile: UserProfile | null;
  lastSyncedAt?: string;
  isSyncing: boolean;
  onToggleTheme: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onCheckSync: () => void;
  onToggleLeaderboardSharing: (nextValue: boolean) => Promise<void>;
  onApplyBackup: (envelope: WorkspaceBackupEnvelope, mode: 'merge' | 'replace') => void;
  onResetDipSeed: () => void;
}

export function SettingsView({
  workspace,
  history,
  theme,
  authUser,
  profile,
  lastSyncedAt,
  isSyncing,
  onToggleTheme,
  onSignIn,
  onSignOut,
  onCheckSync,
  onToggleLeaderboardSharing,
  onApplyBackup,
  onResetDipSeed,
}: SettingsViewProps) {
  const [validation, setValidation] = useState<BackupValidationResult | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [confirmResetDip, setConfirmResetDip] = useState(false);
  const [togglingPrivacy, setTogglingPrivacy] = useState(false);

  const shareEnabled = profile?.shareScoresOnLeaderboard ?? true;

  const handleExport = () => {
    const envelope = createBackupEnvelope(workspace, history);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(
      `it-exam-studio-backup-${stamp}.json`,
      JSON.stringify(envelope, null, 2),
      'application/json',
    );
    setStatusMessage('Full workspace backup downloaded as JSON.');
  };

  const handleFilePick = async (file: File | undefined) => {
    if (!file) return;
    setStatusMessage(null);
    const text = await file.text();
    setValidation(parseAndValidateBackup(text));
  };

  const executeImport = () => {
    if (!validation?.ok || !validation.envelope) return;
    onApplyBackup(validation.envelope, importMode);
    setStatusMessage(
      importMode === 'merge'
        ? 'Backup merged into your workspace successfully.'
        : 'Workspace replaced with backup snapshot.',
    );
    setValidation(null);
    setConfirmReplace(false);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="space-y-1.5">
        <p className="text-xs font-semibold tracking-wide text-blue-700 dark:text-blue-400">
          Account, Cloud Sync, Privacy & Backups
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Settings
        </h1>
      </header>

      {statusMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
          {statusMessage}
        </div>
      )}

      {/* Account & Cloud Sync */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          {authUser ? (
            <div className="flex items-center gap-3">
              {authUser.photoURL ? (
                <img
                  src={authUser.photoURL}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-11 w-11 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                  {authUser.displayName.charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {authUser.displayName}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {authUser.email ?? 'Signed in with Google'}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                  {lastSyncedAt
                    ? `Last synced ${new Date(lastSyncedAt).toLocaleString()}`
                    : 'Not synced yet'}
                </p>
              </div>
            </div>
          ) : (
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Guest Mode (Local Browser)
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Sign in with Google to sync your subjects, exams, and scores to Cloud Firestore, share scores on the Leaderboard, and publish to the Global Pool.
              </p>
            </div>
          )}

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {authUser ? (
              <>
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={onCheckSync}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
                >
                  <GitMerge className="h-3.5 w-3.5" aria-hidden="true" />
                  {isSyncing ? 'Checking…' : 'Sync & Check Conflicts'}
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign Out
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Sign in with Google
              </button>
            )}
          </div>
        </div>

        {/* Leaderboard Privacy Opt-Out Toggle */}
        <div className="flex items-start justify-between gap-4 border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="space-y-0.5">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Shield className="h-4 w-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
              Share my scores on Leaderboard
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Only your display name, subject names, and exam scores appear publicly — never your email or private exam questions. Turning this off immediately removes your entries from the Leaderboard.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={shareEnabled}
            disabled={!authUser || togglingPrivacy}
            onClick={async () => {
              setTogglingPrivacy(true);
              try {
                await onToggleLeaderboardSharing(!shareEnabled);
                setStatusMessage(
                  !shareEnabled
                    ? 'Leaderboard score sharing enabled.'
                    : 'Leaderboard score sharing turned off and your public entries were removed.',
                );
              } finally {
                setTogglingPrivacy(false);
              }
            }}
            className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 ${
              shareEnabled ? 'bg-blue-700 dark:bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                shareEnabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Appearance */}
      <section className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Appearance</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Switch between crisp Light Mode and Dark Mode.
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
              Dark Mode
            </>
          ) : (
            <>
              <Moon className="h-4 w-4 text-slate-500" aria-hidden="true" />
              Light Mode
            </>
          )}
        </button>
      </section>

      {/* Local JSON Backup Export / Import */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              JSON Backup & Restore
            </h2>
            <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {workspace.grades.length} {workspace.grades.length === 1 ? 'grade' : 'grades'} ·{' '}
              {workspace.semesters.length} {workspace.semesters.length === 1 ? 'semester' : 'semesters'} ·{' '}
              {workspace.subjects.length} {workspace.subjects.length === 1 ? 'subject' : 'subjects'} ·{' '}
              {workspace.customExams.length} custom {workspace.customExams.length === 1 ? 'exam' : 'exams'} ·{' '}
              {workspace.customQuestions.length} custom {workspace.customQuestions.length === 1 ? 'question' : 'questions'} ·{' '}
              {history.length} {history.length === 1 ? 'attempt' : 'attempts'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-blue-600"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export JSON Backup
          </button>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-6 text-center hover:border-blue-500 dark:border-slate-700 dark:bg-slate-950">
          <Upload className="h-5 w-5 text-slate-400" aria-hidden="true" />
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Import a JSON backup file (.json)
          </span>
          <input
            type="file"
            accept=".json,application/json"
            className="sr-only"
            onChange={(e) => handleFilePick(e.target.files?.[0])}
          />
        </label>

        {validation && !validation.ok && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            Invalid backup file: {validation.error}
          </div>
        )}

        {validation?.ok && validation.stats && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Validated: {validation.stats.subjects} subjects · {validation.stats.customExams} custom exams ·{' '}
              {validation.stats.customQuestions} custom Q · {validation.stats.history} attempts
            </p>
            <div className="flex flex-wrap gap-2">
              {(['merge', 'replace'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setImportMode(m)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    importMode === m
                      ? 'border-blue-700 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300'
                      : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {m === 'merge' ? 'Merge with current' : 'Replace entire workspace'}
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setValidation(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => (importMode === 'replace' ? setConfirmReplace(true) : executeImport())}
                className="rounded-lg bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
              >
                {importMode === 'merge' ? 'Merge Backup' : 'Replace Workspace'}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Safe Built-In DIP Reset */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Restore Built-in DIP Seed
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Restores Digital Image Processing (4th Grade · Semester 1), all 420 questions, and 10 default exams without touching your custom subjects or exams.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmResetDip(true)}
          className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset DIP Seed
        </button>
      </section>

      {confirmReplace && (
        <ConfirmModal
          title="Replace entire workspace?"
          description="This overwrites all local Grades, Semesters, Subjects, Exams, and Attempt History with the selected backup file."
          confirmLabel="Replace All"
          destructive
          onCancel={() => setConfirmReplace(false)}
          onConfirm={executeImport}
        />
      )}

      {confirmResetDip && (
        <ConfirmModal
          title="Restore built-in DIP exams?"
          description="This restores Digital Image Processing (420 questions, 7 chapter exams, and 3 disjoint 90-question finals) and resets edits made to built-in DIP exams. All custom subjects and exams stay untouched."
          confirmLabel="Restore DIP Seed"
          onCancel={() => setConfirmResetDip(false)}
          onConfirm={() => {
            onResetDipSeed();
            setConfirmResetDip(false);
            setStatusMessage('Built-in DIP subject and 10 default exams restored safely.');
          }}
        />
      )}
    </div>
  );
}
