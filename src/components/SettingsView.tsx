import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  GitMerge,
  LogIn,
  LogOut,
  Moon,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CollegeGradingConfig,
  ExamAttemptRecord,
  WorkspaceBackupEnvelope,
  WorkspaceState,
} from '../types/exam';
import { hasAnySubjectScore } from '../utils/gradingEngine';
import {
  BackupValidationResult,
  createBackupEnvelope,
  parseAndValidateBackup,
} from '../utils/workspaceStore';
import { triggerFileDownload } from '../utils/importExport';
import {
  FirebaseConfigDiagnostics,
  isCustomDeploymentHost,
} from '../utils/firebaseConfig';
import firestoreRulesText from '../../firestore.rules?raw';
import { ConfirmModal } from './ActionDialogs';
import { CollegeSettingsPanel } from './CollegeSettingsPanel';
import { useLanguage } from '../i18n/LanguageContext';

interface SettingsViewProps {
  workspace: WorkspaceState;
  history: ExamAttemptRecord[];
  theme: 'light' | 'dark';
  authUser: { uid: string; displayName: string; photoURL?: string; email?: string } | null;
  lastSyncedAt?: string;
  isSyncing: boolean;
  diagnostics: FirebaseConfigDiagnostics;
  onToggleTheme: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onCheckSync: () => void;
  onSaveCollegeConfig: (nextConfig: CollegeGradingConfig, applyToUngraded: boolean) => void;
  onApplyBackup: (envelope: WorkspaceBackupEnvelope, mode: 'merge' | 'replace') => void;
  onResetWorkspace: () => Promise<void> | void;
}

export function SettingsView({
  workspace,
  history,
  theme,
  authUser,
  lastSyncedAt,
  isSyncing,
  diagnostics,
  onToggleTheme,
  onSignIn,
  onSignOut,
  onCheckSync,
  onSaveCollegeConfig,
  onApplyBackup,
  onResetWorkspace,
}: SettingsViewProps) {
  const { lang, setLang, t } = useLanguage();
  const [validation, setValidation] = useState<BackupValidationResult | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [copiedHost, setCopiedHost] = useState(false);
  const [copiedRules, setCopiedRules] = useState(false);

  const ungradedSubjectCount = workspace.subjects.filter(
    (s) => !hasAnySubjectScore(s.gradeConfig),
  ).length;

  const currentHost =
    typeof window !== 'undefined' && window.location.hostname ? window.location.hostname : 'localhost';
  const customHost = isCustomDeploymentHost(currentHost);

  const handleCopyHostname = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(currentHost);
        setCopiedHost(true);
        window.setTimeout(() => setCopiedHost(false), 1500);
      }
    } catch {
      // Clipboard API unavailable in restricted frames
    }
  };

  const handleCopyRules = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(firestoreRulesText);
        setCopiedRules(true);
        setStatusMessage(t('copiedRulesStatus'));
        window.setTimeout(() => setCopiedRules(false), 1500);
      }
    } catch {
      // Clipboard API unavailable in restricted frames
    }
  };

  const handleExport = () => {
    const envelope = createBackupEnvelope(workspace, history);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(
      `it-exam-studio-backup-${stamp}.json`,
      JSON.stringify(envelope, null, 2),
      'application/json',
    );
    setStatusMessage(t('backupDownloaded'));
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
    setStatusMessage(importMode === 'merge' ? t('backupMerged') : t('backupReplaced'));
    setValidation(null);
    setConfirmReplace(false);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="space-y-1.5">
        <p className="text-xs font-semibold tracking-wide text-blue-700 dark:text-blue-400">
          {t('settingsSubtitle')}
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          {t('settingsTitle')}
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

      {/* Language Preference */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            {t('language')}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('languageDesc')}
          </p>
        </div>
        <div
          role="group"
          aria-label={t('language')}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
        >
          <button
            type="button"
            onClick={() => setLang('en')}
            aria-pressed={lang === 'en'}
            className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              lang === 'en'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            {t('english')}
          </button>
          <button
            type="button"
            onClick={() => setLang('ar')}
            aria-pressed={lang === 'ar'}
            className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              lang === 'ar'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            {t('arabic')}
          </button>
        </div>
      </section>

      {/* Appearance */}
      <section className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            {t('appearance')}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('appearanceDesc')}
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
              {t('darkMode')}
            </>
          ) : (
            <>
              <Moon className="h-4 w-4 text-slate-500" aria-hidden="true" />
              {t('lightMode')}
            </>
          )}
        </button>
      </section>

      {/* College Grading Blueprint */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <CollegeSettingsPanel
          collegeConfig={workspace.collegeConfig}
          ungradedSubjectCount={ungradedSubjectCount}
          onSave={onSaveCollegeConfig}
        />
      </section>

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
                  {authUser.email ?? t('signedInWithGoogle')}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                  {lastSyncedAt
                    ? t('lastSynced', { date: new Date(lastSyncedAt).toLocaleString() })
                    : t('notSyncedYet')}
                </p>
              </div>
            </div>
          ) : (
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {t('guestModeTitle')}
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {t('guestModeDesc')}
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
                  {isSyncing ? t('checking') : t('syncCheckConflicts')}
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('signOut')}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                {t('signInWithGoogle')}
              </button>
            )}
          </div>
        </div>

        {/* Firebase Connection & Setup Diagnostics */}
        <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t('connectionDiagnostics')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {diagnostics.isConfigured ? t('envSecretsActive') : t('awaitingSecrets')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyHostname()}
                className="inline-flex w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {copiedHost ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    {t('copiedDomain')}
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    {t('copyDomain')}
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => void handleCopyRules()}
                className="inline-flex w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {copiedRules ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    {t('copiedRules')}
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    {t('copyFirestoreRules')}
                  </>
                )}
              </button>
            </div>
          </div>

          <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 text-xs sm:grid-cols-2">
            <div className="space-y-0.5">
              <dt className="text-slate-500 dark:text-slate-400">{t('targetProjectId')}</dt>
              <dd dir="ltr" className="text-start font-mono font-medium break-all text-slate-900 tabular-nums dark:text-slate-100">
                {diagnostics.projectId}
              </dd>
            </div>
            <div className="space-y-0.5">
              <dt className="text-slate-500 dark:text-slate-400">{t('configSource')}</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100">
                {diagnostics.sourceLabel}
              </dd>
            </div>
            <div className="space-y-0.5">
              <dt className="text-slate-500 dark:text-slate-400">{t('authDomain')}</dt>
              <dd dir="ltr" className="text-start font-mono font-medium break-all text-slate-900 tabular-nums dark:text-slate-100">
                {diagnostics.authDomain}
              </dd>
            </div>
            <div className="space-y-0.5">
              <dt className="text-slate-500 dark:text-slate-400">{t('firestoreDbId')}</dt>
              <dd dir="ltr" className="text-start font-mono font-medium break-all text-slate-900 tabular-nums dark:text-slate-100">
                {diagnostics.firestoreDatabaseId}
              </dd>
            </div>
            <div className="space-y-0.5 sm:col-span-2">
              <dt className="text-slate-500 dark:text-slate-400">{t('currentHostname')}</dt>
              <dd dir="ltr" className="text-start font-mono font-medium break-all text-slate-900 tabular-nums dark:text-slate-100">
                {currentHost}
              </dd>
            </div>
          </dl>

          {!diagnostics.isConfigured ? (
            <div className="flex items-start gap-2 pt-1 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <p dir="ltr" className="text-start">
                {customHost
                  ? `Running on "${currentHost}" in Local Guest Mode targeting "${diagnostics.projectId}". Missing build secrets: `
                  : `Cloud Sync is paused in Local Guest Mode targeting "${diagnostics.projectId}". Missing build secrets: `}
                <span className="font-mono">{diagnostics.missingRequiredKeys.join(', ')}</span>
                {diagnostics.hasPartialEnvOverrides
                  ? ` (found partial keys: ${diagnostics.presentOverrideKeys.join(', ')}).`
                  : '.'}{' '}
                Add <span className="font-mono">VITE_FIREBASE_*</span> secrets in GitHub Repository &rarr; Settings &rarr; Secrets and variables &rarr; Actions to enable Google Sign-In and Firestore.
              </p>
            </div>
          ) : (
            <div className="flex items-start gap-2 pt-1 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <p dir="ltr" className="text-start">
                Active build is connected via environment secrets to <span className="font-mono">{diagnostics.projectId}</span>. Ensure <span className="font-mono">{currentHost}</span> is listed under Authentication &rarr; Settings &rarr; Authorized domains, and updated <span className="font-mono">firestore.rules</span> is published to database <span className="font-mono">{diagnostics.firestoreDatabaseId}</span>.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Local JSON Backup Export / Import */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {t('jsonBackupTitle')}
            </h2>
            <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {workspace.grades.length} {workspace.grades.length === 1 ? t('gradeSingular') : t('gradePlural')} ·{' '}
              {workspace.semesters.length} {workspace.semesters.length === 1 ? t('semesterSingular') : t('semesterPlural')} ·{' '}
              {workspace.subjects.length} {workspace.subjects.length === 1 ? t('subjectSingular') : t('subjectPlural')} ·{' '}
              {workspace.customExams.length} {workspace.customExams.length === 1 ? t('examSingular') : t('examPlural')} ·{' '}
              {workspace.customQuestions.length} {workspace.customQuestions.length === 1 ? t('questionSingular') : t('questionPlural')} ·{' '}
              {history.length} {history.length === 1 ? t('attemptSingular') : t('attemptPlural')}
            </p>
          </div>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-blue-600"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            {t('exportJsonBackup')}
          </button>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-6 text-center hover:border-blue-500 dark:border-slate-700 dark:bg-slate-950">
          <Upload className="h-5 w-5 text-slate-400" aria-hidden="true" />
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            {t('importJsonPrompt')}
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
            {t('invalidBackupFile', { error: validation.error ?? '' })}
          </div>
        )}

        {validation?.ok && validation.stats && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
            <p className="text-xs font-semibold text-slate-900 tabular-nums dark:text-slate-100">
              {validation.stats.subjects} {t('subjectPlural')} · {validation.stats.customExams} {t('examPlural')} ·{' '}
              {validation.stats.customQuestions} Q · {validation.stats.history} {t('attemptPlural')}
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
                  {m === 'merge' ? t('mergeWithCurrent') : t('replaceEntireWorkspace')}
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setValidation(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={() => (importMode === 'replace' ? setConfirmReplace(true) : executeImport())}
                className="rounded-lg bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
              >
                {importMode === 'merge' ? t('mergeBackup') : t('replaceWorkspace')}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Reset Workspace */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-red-200 bg-white p-6 sm:flex-row sm:items-center dark:border-red-900/60 dark:bg-slate-900">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            {t('resetWorkspaceTitle')}
          </h2>
          <p className="mt-1 max-w-xl text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {t('resetWorkspaceDesc')}
            {authUser ? t('resetWorkspaceCloudNote') : ''}
          </p>
        </div>
        <button
          type="button"
          disabled={isResetting}
          onClick={() => setConfirmReset(true)}
          className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-900/60"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          {isResetting ? t('resetting') : t('resetWorkspaceTitle')}
        </button>
      </section>

      {confirmReplace && (
        <ConfirmModal
          title={t('replaceModalTitle')}
          description={t('replaceModalDesc')}
          confirmLabel={t('replaceAll')}
          destructive
          onCancel={() => setConfirmReplace(false)}
          onConfirm={executeImport}
        />
      )}

      {confirmReset && (
        <ConfirmModal
          title={t('resetModalTitle')}
          description={authUser ? t('resetModalDescCloud') : t('resetModalDescLocal')}
          confirmLabel={isResetting ? t('resetting') : t('resetEverything')}
          destructive
          onCancel={() => setConfirmReset(false)}
          onConfirm={() => {
            setConfirmReset(false);
            setIsResetting(true);
            Promise.resolve(onResetWorkspace())
              .then(() => {
                setStatusMessage(
                  authUser ? t('workspaceResetCloudDone') : t('workspaceResetLocalDone'),
                );
              })
              .finally(() => setIsResetting(false));
          }}
        />
      )}
    </div>
  );
}
