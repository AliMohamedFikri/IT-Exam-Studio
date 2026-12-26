import { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Settings, Trophy } from 'lucide-react';
import { LeaderboardEntry } from '../types/exam';
import { fetchLeaderboardEntries } from '../lib/cloudService';
import { firebaseDiagnostics, isFirebaseConfigured } from '../lib/firebase';

interface LeaderboardViewProps {
  currentUid?: string;
  shareScoresEnabled: boolean;
  onOpenSettings: () => void;
}

export function LeaderboardView({
  currentUid,
  shareScoresEnabled,
  onOpenSettings,
}: LeaderboardViewProps) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [examFilter, setExamFilter] = useState('all');

  const load = async () => {
    if (!isFirebaseConfigured) {
      setEntries([]);
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchLeaderboardEntries();
      setEntries(data);
    } catch {
      setError('Could not load leaderboard scores right now. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const subjects = useMemo(
    () => Array.from(new Set(entries.map((e) => e.subjectName))).sort(),
    [entries],
  );

  const exams = useMemo(() => {
    const scoped =
      subjectFilter === 'all' ? entries : entries.filter((e) => e.subjectName === subjectFilter);
    return Array.from(new Set(scoped.map((e) => e.examTitle))).sort();
  }, [entries, subjectFilter]);

  const filtered = useMemo(() => {
    return entries.filter((e) => {
      if (subjectFilter !== 'all' && e.subjectName !== subjectFilter) return false;
      if (examFilter !== 'all' && e.examTitle !== examFilter) return false;
      return true;
    });
  }, [entries, subjectFilter, examFilter]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold tracking-wide text-blue-700 dark:text-blue-400">
            Community Scores · Subject & Exam Names Only
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Leaderboard
          </h1>
          <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Displays public display names, subject names, and exam scores only — never email addresses or private questions.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            Privacy Settings
          </button>
        </div>
      </header>

      {currentUid && !shareScoresEnabled && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          Score sharing is currently <span className="font-semibold text-slate-900 dark:text-slate-100">turned off</span> for your account. Your scores are hidden from everyone else. You can re-enable sharing anytime in{' '}
          <button type="button" onClick={onOpenSettings} className="font-semibold text-blue-700 hover:underline dark:text-blue-400">
            Settings
          </button>
          .
        </div>
      )}

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
          Subject
          <select
            value={subjectFilter}
            onChange={(e) => {
              setSubjectFilter(e.target.value);
              setExamFilter('all');
            }}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="all">All Subjects ({subjects.length})</option>
            {subjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>

        <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
          Exam / Test
          <select
            value={examFilter}
            onChange={(e) => setExamFilter(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="all">All Exams ({exams.length})</option>
            {exams.map((ex) => (
              <option key={ex} value={ex}>
                {ex}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Ranked Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {!isFirebaseConfigured ? (
          <div className="space-y-3 p-10 text-center">
            <Trophy className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" aria-hidden="true" />
            <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Cloud Leaderboard requires Firebase secrets
            </p>
            <p className="mx-auto max-w-lg text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              This build is running in Local Guest Mode targeting <span className="font-mono">{firebaseDiagnostics.projectId}</span> without build-time <span className="font-mono">VITE_FIREBASE_*</span> secrets. Local exams and scores remain saved on this device.
            </p>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
            >
              Open Connection Diagnostics
            </button>
          </div>
        ) : loading ? (
          <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            Loading leaderboard scores…
          </p>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Trophy className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" aria-hidden="true" />
            <p className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
              No scores shared yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Sign in with Google and complete an exam (with Leaderboard sharing enabled) to appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                  <th className="w-14 px-4 py-3">Rank</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Exam</th>
                  <th className="px-4 py-3 text-right">Best</th>
                  <th className="px-4 py-3 text-right">Latest</th>
                  <th className="px-4 py-3 text-right">Runs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filtered.map((entry, idx) => {
                  const isMe = currentUid && entry.ownerUid === currentUid;
                  return (
                    <tr
                      key={entry.id}
                      className={
                        isMe
                          ? 'bg-blue-50/50 dark:bg-blue-950/30'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                      }
                    >
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                        #{idx + 1}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          {entry.photoURL ? (
                            <img
                              src={entry.photoURL}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="h-7 w-7 shrink-0 rounded-full object-cover"
                            />
                          ) : (
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {entry.displayName.charAt(0).toUpperCase()}
                            </span>
                          )}
                          <span className="font-medium text-slate-900 dark:text-slate-100">
                            {entry.displayName}
                            {isMe && (
                              <span className="ml-1.5 text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                                (You)
                              </span>
                            )}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        {entry.subjectName}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-800 dark:text-slate-200">
                        {entry.examTitle}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                        {entry.bestScorePercent}%
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
                        {entry.latestScorePercent}%
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {entry.attemptsCount}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
