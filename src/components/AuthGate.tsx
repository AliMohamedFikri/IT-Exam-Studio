import { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Cloud,
  Copy,
  Languages,
  Loader2,
  LogIn,
  Moon,
  Sun,
} from 'lucide-react';
import {
  FirebaseConfigDiagnostics,
  isCustomDeploymentHost,
} from '../utils/firebaseConfig';
import firestoreRulesText from '../../firestore.rules?raw';
import { useLanguage } from '../i18n/LanguageContext';

interface AuthGateProps {
  mode: 'missing-config' | 'sign-in' | 'hydrating';
  theme: 'light' | 'dark';
  diagnostics: FirebaseConfigDiagnostics;
  authError: string | null;
  isSigningIn: boolean;
  onToggleTheme: () => void;
  onSignIn: () => void;
  onRetryHydrate?: () => void;
  onSignOut?: () => void;
}

export function AuthGate({
  mode,
  theme,
  diagnostics,
  authError,
  isSigningIn,
  onToggleTheme,
  onSignIn,
  onRetryHydrate,
  onSignOut,
}: AuthGateProps) {
  const { lang, toggleLang, t } = useLanguage();
  const [copiedHost, setCopiedHost] = useState(false);
  const [copiedRules, setCopiedRules] = useState(false);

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
      // Clipboard API unavailable
    }
  };

  const handleCopyRules = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(firestoreRulesText);
        setCopiedRules(true);
        window.setTimeout(() => setCopiedRules(false), 1500);
      }
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Minimal Gate Header with Theme & Language Controls */}
      <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8 dark:border-slate-800 dark:bg-slate-950/95">
        <div className="font-display flex items-center gap-2 text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
          <BookOpen className="h-5 w-5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
          <span>{t('appName')}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleLang}
            aria-label={lang === 'en' ? t('switchToArabic') : t('switchToEnglish')}
            title={lang === 'en' ? t('switchToArabic') : t('switchToEnglish')}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Languages className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <span dir="ltr">{t('shortLangToggle')}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? t('switchToLight') : t('switchToDark')}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 text-slate-600" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
        {mode === 'missing-config' && (
          <section className="w-full max-w-xl space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
            <div className="space-y-3">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {t('configRequiredTitle')}
              </h1>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {t('configRequiredDesc')}
              </p>
            </div>

            <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200">
              <p className="font-semibold">{t('missingEnvKeysLabel')}</p>
              <p dir="ltr" className="text-start font-mono break-all">
                {diagnostics.missingRequiredKeys.join(', ')}
              </p>
              {diagnostics.hasPartialEnvOverrides && (
                <p dir="ltr" className="text-start text-[11px] opacity-90">
                  Partial keys detected: <span className="font-mono">{diagnostics.presentOverrideKeys.join(', ')}</span>
                </p>
              )}
              {customHost && (
                <p className="text-[11px] opacity-90">
                  Add <span dir="ltr" className="font-mono">VITE_FIREBASE_*</span> secrets to your build environment and redeploy.
                </p>
              )}
            </div>

            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 border-t border-slate-200 pt-5 text-xs sm:grid-cols-2 dark:border-slate-800">
              <div className="space-y-0.5">
                <dt className="text-slate-500 dark:text-slate-400">{t('targetProjectId')}</dt>
                <dd dir="ltr" className="text-start font-mono font-medium break-all text-slate-900 dark:text-slate-100">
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
                <dd dir="ltr" className="text-start font-mono font-medium break-all text-slate-900 dark:text-slate-100">
                  {diagnostics.authDomain}
                </dd>
              </div>
              <div className="space-y-0.5">
                <dt className="text-slate-500 dark:text-slate-400">{t('firestoreDbId')}</dt>
                <dd dir="ltr" className="text-start font-mono font-medium break-all text-slate-900 dark:text-slate-100">
                  {diagnostics.firestoreDatabaseId}
                </dd>
              </div>
              <div className="space-y-0.5 sm:col-span-2">
                <dt className="text-slate-500 dark:text-slate-400">{t('currentHostname')}</dt>
                <dd dir="ltr" className="text-start font-mono font-medium break-all text-slate-900 dark:text-slate-100">
                  {currentHost}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-5 dark:border-slate-800">
              <button
                type="button"
                onClick={() => void handleCopyHostname()}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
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
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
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
          </section>
        )}

        {mode === 'sign-in' && (
          <section className="w-full max-w-md space-y-6 rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400">
              <Cloud className="h-6 w-6" aria-hidden="true" />
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {t('onlineGateTitle')}
              </h1>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {t('onlineGateDesc')}
              </p>
            </div>

            {authError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-start text-xs leading-relaxed text-red-800 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-200"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
                <p className="min-w-0 break-words">{authError}</p>
              </div>
            )}

            <button
              type="button"
              disabled={isSigningIn}
              onClick={onSignIn}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {isSigningIn ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogIn className="h-4 w-4" aria-hidden="true" />
              )}
              {isSigningIn ? t('signingIn') : t('signInWithGoogle')}
            </button>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t('onlineGateFootnote')}
            </p>
          </section>
        )}

        {mode === 'hydrating' && (
          <section className="w-full max-w-md space-y-5 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
            {authError ? (
              <>
                <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-400">
                  <AlertTriangle className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="space-y-2">
                  <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    {t('cloudLoadFailedTitle')}
                  </h1>
                  <p className="text-xs leading-relaxed text-red-700 dark:text-red-300">
                    {authError}
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {onRetryHydrate && (
                    <button
                      type="button"
                      onClick={onRetryHydrate}
                      className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
                    >
                      {t('retry')}
                    </button>
                  )}
                  {onSignOut && (
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {t('signOut')}
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                <Loader2
                  className="mx-auto h-8 w-8 animate-spin text-blue-700 dark:text-blue-400"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    {t('loadingCloudTitle')}
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t('loadingCloudDesc')}
                  </p>
                </div>
              </>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
