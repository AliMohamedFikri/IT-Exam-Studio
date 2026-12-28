import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { AlertCircle, CheckCircle2, Cloud, Menu, Plus, X } from 'lucide-react';
import {
  ActiveExamSession,
  ExamAttemptRecord,
  ExamDefinition,
  ExamMode,
  GlobalPoolItem,
  Grade,
  MindFilter,
  Question,
  Semester,
  Subject,
  SubjectTab,
  SyncDiffReport,
  SyncMeta,
  SyncResolutionChoice,
  UserProfile,
  WorkspaceBackupEnvelope,
  WorkspaceState,
  WorkspaceView,
} from './types/exam';
import {
  CHAPTER_EXAMS,
  evaluateExam,
  filterAndOrderQuestionIds,
} from './utils/examEngine';
import {
  loadActiveSession,
  loadAttemptHistory,
  loadSyncMeta,
  loadThemePreference,
  loadWorkspace,
  saveActiveSession,
  saveAttemptHistory,
  saveSyncMeta,
  saveThemePreference,
  saveWorkspace,
} from './utils/storage';
import {
  DIP_SUBJECT_ID,
  NW_SUBJECT_ID,
  addGrade,
  addSemester,
  addSubject,
  applyBackup,
  cloneGlobalPoolToWorkspace,
  countGradeDeleteImpact,
  countSemesterDeleteImpact,
  countSubjectDeleteImpact,
  deleteExam,
  deleteGrade,
  deleteSemester,
  deleteSubject,
  getAllQuestionsMap,
  getSemestersByGrade,
  getSortedGrades,
  getSubjectPath,
  importExamBundle,
  moveGradeOrder,
  moveSemester,
  moveSubject,
  moveSubjectOrder,
  renameGrade,
  renameSemester,
  resetAllBuiltInSeeds,
  updateSubject,
  upsertExamWithQuestions,
} from './utils/workspaceStore';
import {
  applySyncResolution,
  computeSyncDiff,
  hasSyncChanges,
} from './utils/syncDiff';
import {
  auth,
  firebaseDiagnostics,
  formatAuthError,
  formatSyncError,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './lib/firebase';
import {
  CloudWorkspaceSnapshot,
  publishUserLeaderboardSummaries,
  pullCloudWorkspace,
  pushCloudWorkspace,
  recordAttemptInCloud,
  removeUserLeaderboardEntries,
  saveUserProfile,
} from './lib/cloudService';
import { WorkspaceSidebar } from './components/WorkspaceSidebar';
import { DashboardView } from './components/DashboardView';
import { SubjectWorkspaceView } from './components/SubjectWorkspaceView';
import { ExamSetupModal } from './components/ExamSetupModal';
import { ExamRunner } from './components/ExamRunner';
import { ResultsView } from './components/ResultsView';
import { HistoryView } from './components/HistoryView';
import { LeaderboardView } from './components/LeaderboardView';
import { GlobalPoolView } from './components/GlobalPoolView';
import { SettingsView } from './components/SettingsView';
import { SyncConflictModal } from './components/SyncConflictModal';
import {
  ConfirmModal,
  MoveItemModal,
  SubjectModal,
  TextInputModal,
} from './components/ActionDialogs';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadThemePreference());
  const [workspace, setWorkspace] = useState<WorkspaceState>(() => loadWorkspace());
  const [view, setView] = useState<WorkspaceView>('dashboard');
  const [activeSubjectId, setActiveSubjectId] = useState<string | null>(DIP_SUBJECT_ID);
  const [subjectTab, setSubjectTab] = useState<SubjectTab>('exams');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [activeSession, setActiveSession] = useState<ActiveExamSession | null>(() =>
    loadActiveSession(),
  );
  const [history, setHistory] = useState<ExamAttemptRecord[]>(() => loadAttemptHistory());
  const [selectedSetupExam, setSelectedSetupExam] = useState<ExamDefinition | null>(null);
  const [viewedAttempt, setViewedAttempt] = useState<ExamAttemptRecord | null>(null);

  // Firebase Auth & Cloud Sync state
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [syncMeta, setSyncMeta] = useState<SyncMeta>(() => loadSyncMeta());
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<{
    tone: 'info' | 'error';
    message: string;
    showDiagnosticsLink?: boolean;
  } | null>(null);
  const [pendingCloudSnapshot, setPendingCloudSnapshot] = useState<CloudWorkspaceSnapshot | null>(null);
  const [pendingDiffReport, setPendingDiffReport] = useState<SyncDiffReport | null>(null);
  const checkedOnLoginRef = useRef<string | null>(null);
  const syncedHistoryIdsRef = useRef<Set<string>>(new Set());
  const lastSyncedDigestRef = useRef<string>('');

  // Tree CRUD modal states
  const [textModal, setTextModal] = useState<
    | { kind: 'add-grade' }
    | { kind: 'rename-grade'; grade: Grade }
    | { kind: 'add-semester'; gradeId: string }
    | { kind: 'rename-semester'; sem: Semester }
    | null
  >(null);
  const [subjectModal, setSubjectModal] = useState<
    | { mode: 'create'; semesterId: string }
    | { mode: 'edit'; subject: Subject }
    | null
  >(null);
  const [moveSemState, setMoveSemState] = useState<{ sem: Semester; targetGradeId: string } | null>(null);
  const [moveSubState, setMoveSubState] = useState<{ subject: Subject; targetSemesterId: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<
    | { kind: 'grade'; grade: Grade }
    | { kind: 'semester'; sem: Semester }
    | { kind: 'subject'; subject: Subject }
    | null
  >(null);

  // Startup Firestore connectivity probe
  useEffect(() => {
    void testConnection();
  }, []);

  // Sync Tailwind v4 class-based dark mode
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    saveThemePreference(theme);
  }, [theme]);

  // Persist workspace, session, history, and syncMeta locally
  useEffect(() => {
    saveWorkspace(workspace);
  }, [workspace]);

  useEffect(() => {
    saveActiveSession(activeSession);
  }, [activeSession]);

  useEffect(() => {
    saveAttemptHistory(history);
  }, [history]);

  useEffect(() => {
    saveSyncMeta(syncMeta);
  }, [syncMeta]);

  const authUserSummary = useMemo(() => {
    if (!firebaseUser) return null;
    return {
      uid: firebaseUser.uid,
      displayName: firebaseUser.displayName ?? firebaseUser.email?.split('@')[0] ?? 'Student',
      photoURL: firebaseUser.photoURL ?? undefined,
      email: firebaseUser.email ?? undefined,
    };
  }, [firebaseUser]);

  const computeAutoSyncDigest = useCallback(
    (ws: WorkspaceState, hist: ExamAttemptRecord[]) =>
      JSON.stringify({ ws, histIds: hist.slice(0, 100).map((h) => h.id) }),
    [],
  );

  const checkCloudSync = useCallback(
    async (user: User, localWs: WorkspaceState, localHist: ExamAttemptRecord[]) => {
      setIsSyncing(true);
      setSyncNotice(null);
      try {
        const snapshot = await pullCloudWorkspace(user.uid);
        syncedHistoryIdsRef.current = new Set(snapshot.history.map((h) => h.id));
        if (snapshot.profile) {
          setProfile(snapshot.profile);
        } else {
          setProfile({
            uid: user.uid,
            displayName: user.displayName ?? 'Student',
            photoURL: user.photoURL ?? undefined,
            shareScoresOnLeaderboard: true,
            updatedAt: new Date().toISOString(),
          });
        }

        if (!snapshot.exists) {
          // Brand-new cloud account — present GitHub-push-style review so user confirms uploading local data
          const emptyWs: WorkspaceState = {
            schemaVersion: 2,
            grades: [],
            semesters: [],
            subjects: [],
            customQuestions: [],
            questionOverrides: {},
            deletedBuiltInQuestionIds: [],
            customExams: [],
            examOverrides: {},
            deletedBuiltInExamIds: [],
          };
          const diff = computeSyncDiff(localWs, localHist, emptyWs, []);
          if (hasSyncChanges(diff)) {
            setPendingCloudSnapshot(snapshot);
            setPendingDiffReport(diff);
          }
          return;
        }

        const diff = computeSyncDiff(localWs, localHist, snapshot.workspace, snapshot.history);
        if (hasSyncChanges(diff)) {
          setPendingCloudSnapshot(snapshot);
          setPendingDiffReport(diff);
        } else {
          const syncedAt = new Date().toISOString();
          lastSyncedDigestRef.current = computeAutoSyncDigest(localWs, localHist);
          setSyncMeta({ lastSyncedAt: syncedAt, lastSyncedUid: user.uid });
          const msg = 'Already up to date with Cloud Firestore.';
          setSyncNotice({ tone: 'info', message: msg });
          window.setTimeout(() => {
            setSyncNotice((prev) => (prev?.message === msg ? null : prev));
          }, 3000);
        }
      } catch (error) {
        setSyncNotice({
          tone: 'error',
          message: formatSyncError(error),
          showDiagnosticsLink: true,
        });
      } finally {
        setIsSyncing(false);
      }
    },
    [computeAutoSyncDigest],
  );

  // Firebase Auth listener
  useEffect(() => {
    if (!auth) {
      setFirebaseUser(null);
      setProfile(null);
      checkedOnLoginRef.current = null;
      syncedHistoryIdsRef.current = new Set();
      lastSyncedDigestRef.current = '';
      return;
    }
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        checkedOnLoginRef.current = null;
        syncedHistoryIdsRef.current = new Set();
        lastSyncedDigestRef.current = '';
        return;
      }
      if (checkedOnLoginRef.current !== user.uid) {
        checkedOnLoginRef.current = user.uid;
        syncedHistoryIdsRef.current = new Set();
        lastSyncedDigestRef.current = '';
        void checkCloudSync(user, loadWorkspace(), loadAttemptHistory());
      }
    });
    return unsub;
  }, [checkCloudSync]);

  // Debounced auto-sync for signed-in users after initial conflict review finishes
  useEffect(() => {
    if (!firebaseUser || !profile || pendingDiffReport || isSyncing) return;
    if (syncMeta.lastSyncedUid !== firebaseUser.uid) return;
    const currentDigest = computeAutoSyncDigest(workspace, history);
    if (currentDigest === lastSyncedDigestRef.current) return;

    const timer = window.setTimeout(() => {
      void pushCloudWorkspace(
        firebaseUser.uid,
        {
          displayName: profile.displayName,
          photoURL: profile.photoURL,
          shareScoresOnLeaderboard: profile.shareScoresOnLeaderboard,
        },
        workspace,
        history,
        undefined,
        syncedHistoryIdsRef.current,
      )
        .then((ts) => {
          lastSyncedDigestRef.current = currentDigest;
          for (const h of history.slice(0, 100)) {
            syncedHistoryIdsRef.current.add(h.id);
          }
          setSyncMeta({ lastSyncedAt: ts, lastSyncedUid: firebaseUser.uid });
        })
        .catch((error) => {
          setSyncNotice({
            tone: 'error',
            message: formatSyncError(error),
            showDiagnosticsLink: true,
          });
        });
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [
    workspace,
    firebaseUser,
    profile,
    pendingDiffReport,
    isSyncing,
    history,
    syncMeta.lastSyncedUid,
    computeAutoSyncDigest,
  ]);

  // Optional ?autostart=1 deep-link straight into DIP Chapter 2 Practice Mode
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        const ch2 = CHAPTER_EXAMS[0];
        if (ch2) {
          setActiveSession({
            examId: ch2.id,
            subjectId: DIP_SUBJECT_ID,
            subjectName: 'Digital Image Processing',
            examTitle: ch2.title,
            examKind: 'chapter',
            chapter: ch2.chapter,
            mode: 'practice',
            mindFilter: 'all',
            questionIds: ch2.questionIds,
            answers: {},
            flaggedIds: [],
            currentIndex: 0,
            startedAt: new Date().toISOString(),
            elapsedSeconds: 0,
            timeLimitSeconds: null,
          });
          setView('runner');
        }
      }
    } catch {
      // Ignore query parse failures
    }
  }, []);

  const questionMap = useMemo(() => getAllQuestionsMap(workspace), [workspace]);

  const semesterOptions = useMemo(() => {
    const grades = getSortedGrades(workspace);
    return grades.flatMap((g) =>
      getSemestersByGrade(workspace, g.id).map((s) => ({
        value: s.id,
        label: `${g.name} — ${s.name}`,
      })),
    );
  }, [workspace]);

  const activeSubject = useMemo(
    () => (activeSubjectId ? workspace.subjects.find((s) => s.id === activeSubjectId) ?? null : null),
    [workspace.subjects, activeSubjectId],
  );

  const navigateTo = useCallback((nextView: WorkspaceView) => {
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openSubject = useCallback(
    (subjectId: string, tab: SubjectTab = 'exams') => {
      setActiveSubjectId(subjectId);
      setSubjectTab(tab);
      navigateTo('subject');
    },
    [navigateTo],
  );

  const handleSignIn = useCallback(async () => {
    setSyncNotice(null);
    try {
      await signInWithGoogle();
      setSyncNotice(null);
    } catch (error) {
      setSyncNotice({
        tone: 'error',
        message: formatAuthError(error),
        showDiagnosticsLink: true,
      });
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    setPendingCloudSnapshot(null);
    setPendingDiffReport(null);
    const msg = 'Signed out. Continuing locally in Guest Mode.';
    setSyncNotice({ tone: 'info', message: msg });
    window.setTimeout(() => {
      setSyncNotice((prev) => (prev?.message === msg ? null : prev));
    }, 3000);
  }, []);

  const handleConfirmSync = useCallback(
    async (choices: Record<string, SyncResolutionChoice>, defaultChoice: SyncResolutionChoice) => {
      if (!firebaseUser || !pendingCloudSnapshot) return;
      setIsSyncing(true);
      try {
        const resolved = applySyncResolution(
          workspace,
          history,
          pendingCloudSnapshot.workspace,
          pendingCloudSnapshot.history,
          choices,
          defaultChoice,
        );
        const activeProfile: UserProfile = profile ?? {
          uid: firebaseUser.uid,
          displayName: firebaseUser.displayName ?? 'Student',
          photoURL: firebaseUser.photoURL ?? undefined,
          shareScoresOnLeaderboard: true,
          updatedAt: new Date().toISOString(),
        };

        const syncedAt = await pushCloudWorkspace(
          firebaseUser.uid,
          {
            displayName: activeProfile.displayName,
            photoURL: activeProfile.photoURL,
            shareScoresOnLeaderboard: activeProfile.shareScoresOnLeaderboard,
          },
          resolved.workspace,
          resolved.history,
          pendingCloudSnapshot,
          syncedHistoryIdsRef.current,
        );

        for (const h of resolved.history.slice(0, 100)) {
          syncedHistoryIdsRef.current.add(h.id);
        }
        lastSyncedDigestRef.current = computeAutoSyncDigest(resolved.workspace, resolved.history);

        if (activeProfile.shareScoresOnLeaderboard && resolved.history.length > 0) {
          await publishUserLeaderboardSummaries(
            firebaseUser.uid,
            activeProfile.displayName,
            activeProfile.photoURL,
            resolved.history,
          );
        }

        setWorkspace(resolved.workspace);
        setHistory(resolved.history);
        setProfile({ ...activeProfile, lastSyncedAt: syncedAt, updatedAt: syncedAt });
        setSyncMeta({ lastSyncedAt: syncedAt, lastSyncedUid: firebaseUser.uid });
        setPendingDiffReport(null);
        setPendingCloudSnapshot(null);
        const msg = 'Cloud Firestore sync complete.';
        setSyncNotice({ tone: 'info', message: msg });
        window.setTimeout(() => {
          setSyncNotice((prev) => (prev?.message === msg ? null : prev));
        }, 3000);
      } catch (error) {
        setSyncNotice({
          tone: 'error',
          message: formatSyncError(error),
          showDiagnosticsLink: true,
        });
      } finally {
        setIsSyncing(false);
      }
    },
    [firebaseUser, pendingCloudSnapshot, workspace, history, profile, computeAutoSyncDigest],
  );

  const handleToggleLeaderboardSharing = useCallback(
    async (nextValue: boolean) => {
      if (!firebaseUser) return;
      try {
        const base: UserProfile = profile ?? {
          uid: firebaseUser.uid,
          displayName: firebaseUser.displayName ?? 'Student',
          photoURL: firebaseUser.photoURL ?? undefined,
          shareScoresOnLeaderboard: nextValue,
          updatedAt: new Date().toISOString(),
        };
        const updated = await saveUserProfile(firebaseUser.uid, {
          displayName: base.displayName,
          photoURL: base.photoURL,
          shareScoresOnLeaderboard: nextValue,
          deletedBuiltInExamIds: workspace.deletedBuiltInExamIds,
          deletedBuiltInQuestionIds: workspace.deletedBuiltInQuestionIds,
          lastSyncedAt: syncMeta.lastSyncedAt,
        });
        setProfile(updated);
        if (!nextValue) {
          await removeUserLeaderboardEntries(firebaseUser.uid);
        } else if (history.length > 0) {
          await publishUserLeaderboardSummaries(
            firebaseUser.uid,
            updated.displayName,
            updated.photoURL,
            history,
          );
        }
      } catch (error) {
        setSyncNotice({
          tone: 'error',
          message: formatSyncError(error),
          showDiagnosticsLink: true,
        });
      }
    },
    [firebaseUser, profile, workspace, history, syncMeta.lastSyncedAt],
  );

  const handleStartExam = useCallback(
    (exam: ExamDefinition, opts: { mode: ExamMode; mindFilter: MindFilter; shuffle: boolean }) => {
      const seed = Date.now() & 0xfffffff;
      const questionIds = filterAndOrderQuestionIds(
        exam.questionIds,
        opts.mindFilter,
        opts.shuffle,
        seed,
        questionMap,
      );
      const subId = exam.subjectId ?? activeSubjectId ?? DIP_SUBJECT_ID;
      const subName =
        workspace.subjects.find((s) => s.id === subId)?.name ?? 'Digital Image Processing';

      setSelectedSetupExam(null);
      setActiveSession({
        examId: exam.id,
        subjectId: subId,
        subjectName: subName,
        examTitle: exam.title,
        examKind: exam.kind,
        chapter: exam.chapter,
        finalIndex: exam.finalIndex,
        mode: opts.mode,
        mindFilter: opts.mindFilter,
        questionIds,
        answers: {},
        flaggedIds: [],
        currentIndex: 0,
        startedAt: new Date().toISOString(),
        elapsedSeconds: 0,
        timeLimitSeconds: opts.mode === 'exam' ? exam.recommendedMinutes * 60 : null,
      });
      navigateTo('runner');
    },
    [activeSubjectId, navigateTo, questionMap, workspace.subjects],
  );

  const handleSubmitExam = useCallback(
    (finalSession: ActiveExamSession) => {
      const summary = evaluateExam(finalSession.questionIds, finalSession.answers, questionMap);
      const record: ExamAttemptRecord = {
        id: `att-${Date.now()}`,
        examId: finalSession.examId,
        subjectId: finalSession.subjectId ?? DIP_SUBJECT_ID,
        subjectName: finalSession.subjectName ?? 'Digital Image Processing',
        examTitle: finalSession.examTitle,
        examKind: finalSession.examKind,
        chapter: finalSession.chapter,
        finalIndex: finalSession.finalIndex,
        mode: finalSession.mode,
        mindFilter: finalSession.mindFilter,
        completedAt: new Date().toISOString(),
        durationSeconds: finalSession.elapsedSeconds,
        questionIds: finalSession.questionIds,
        answers: finalSession.answers,
        flaggedIds: finalSession.flaggedIds,
        summary,
      };
      const nextHistory = [record, ...history];
      setHistory(nextHistory);
      setActiveSession(null);
      setViewedAttempt(record);
      navigateTo('results');

      if (firebaseUser) {
        syncedHistoryIdsRef.current.add(record.id);
        void recordAttemptInCloud(firebaseUser.uid, record).catch(() => {
          syncedHistoryIdsRef.current.delete(record.id);
        });
        const shareOn = profile?.shareScoresOnLeaderboard ?? true;
        if (shareOn) {
          void publishUserLeaderboardSummaries(
            firebaseUser.uid,
            profile?.displayName ?? firebaseUser.displayName ?? 'Student',
            profile?.photoURL ?? firebaseUser.photoURL ?? undefined,
            nextHistory,
          ).catch(() => {});
        }
      }
    },
    [navigateTo, questionMap, history, firebaseUser, profile],
  );

  const handleRetakeMissed = useCallback(
    (missedIds: string[], title: string) => {
      if (missedIds.length === 0) return;
      const subId = viewedAttempt?.subjectId ?? activeSubjectId ?? DIP_SUBJECT_ID;
      const subName =
        viewedAttempt?.subjectName ??
        workspace.subjects.find((s) => s.id === subId)?.name ??
        'IT Exam Studio';
      setActiveSession({
        examId: `missed-${Date.now()}`,
        subjectId: subId,
        subjectName: subName,
        examTitle: title,
        examKind: 'missed-review',
        mode: 'practice',
        mindFilter: 'all',
        questionIds: missedIds,
        answers: {},
        flaggedIds: [],
        currentIndex: 0,
        startedAt: new Date().toISOString(),
        elapsedSeconds: 0,
        timeLimitSeconds: null,
      });
      navigateTo('runner');
    },
    [activeSubjectId, navigateTo, viewedAttempt, workspace.subjects],
  );

  const breadcrumbText = useMemo(() => {
    if (view === 'dashboard') return 'Overview';
    if (view === 'history') return 'Attempt History';
    if (view === 'leaderboard') return 'Leaderboard';
    if (view === 'pool') return 'Global Pool';
    if (view === 'settings') return 'Settings';
    if (view === 'runner' && activeSession) return `${activeSession.subjectName ?? 'Exam'} / ${activeSession.examTitle}`;
    if (view === 'results' && viewedAttempt) return `Results / ${viewedAttempt.examTitle}`;
    if (view === 'subject' && activeSubject) {
      const p = getSubjectPath(workspace, activeSubject.id);
      return [p.grade?.name, p.semester?.name, activeSubject.name].filter(Boolean).join(' / ');
    }
    return 'IT Exam Studio';
  }, [view, activeSession, viewedAttempt, activeSubject, workspace]);

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <WorkspaceSidebar
        workspace={workspace}
        activeView={view}
        activeSubjectId={activeSubjectId}
        theme={theme}
        mobileOpen={mobileMenuOpen}
        authUser={authUserSummary}
        onSignIn={() => void handleSignIn()}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        onSelectView={navigateTo}
        onSelectSubject={(id) => openSubject(id, 'exams')}
        onAddGrade={() => setTextModal({ kind: 'add-grade' })}
        onRenameGrade={(grade) => setTextModal({ kind: 'rename-grade', grade })}
        onReorderGrade={(gradeId, dir) => setWorkspace((ws) => moveGradeOrder(ws, gradeId, dir))}
        onDeleteGrade={(grade) => setConfirmDelete({ kind: 'grade', grade })}
        onAddSemester={(gradeId) => setTextModal({ kind: 'add-semester', gradeId })}
        onRenameSemester={(sem) => setTextModal({ kind: 'rename-semester', sem })}
        onMoveSemester={(sem) => setMoveSemState({ sem, targetGradeId: sem.gradeId })}
        onDeleteSemester={(sem) => setConfirmDelete({ kind: 'semester', sem })}
        onAddSubject={(semesterId) => setSubjectModal({ mode: 'create', semesterId })}
        onEditSubject={(subject) => setSubjectModal({ mode: 'edit', subject })}
        onMoveSubject={(subject) => setMoveSubState({ subject, targetSemesterId: subject.semesterId })}
        onReorderSubject={(subjectId, dir) => setWorkspace((ws) => moveSubjectOrder(ws, subjectId, dir))}
        onDeleteSubject={(subject) => setConfirmDelete({ kind: 'subject', subject })}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Contextual Breadcrumb Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8 dark:border-slate-800 dark:bg-slate-950/95">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <p className="truncate text-sm font-medium text-slate-600 dark:text-slate-300">
              {breadcrumbText}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {firebaseUser && (
              <button
                type="button"
                onClick={() => void checkCloudSync(firebaseUser, workspace, history)}
                disabled={isSyncing}
                title="Check Cloud Sync & Conflicts"
                className="hidden items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 sm:inline-flex dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                <Cloud className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                {isSyncing ? 'Syncing…' : 'Cloud'}
              </button>
            )}

            {view === 'runner' ? (
              <button
                type="button"
                onClick={() => navigateTo(activeSubject ? 'subject' : 'dashboard')}
                className="whitespace-nowrap rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                All Exams
              </button>
            ) : activeSession ? (
              <button
                type="button"
                onClick={() => navigateTo('runner')}
                className="whitespace-nowrap rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Resume Exam
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const defaultSemId =
                    semesterOptions[semesterOptions.length - 1]?.value ??
                    semesterOptions[0]?.value ??
                    '';
                  if (!defaultSemId) {
                    setTextModal({ kind: 'add-grade' });
                    return;
                  }
                  setSubjectModal({ mode: 'create', semesterId: defaultSemId });
                }}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                New Subject
              </button>
            )}
          </div>
        </header>

        {syncNotice && (
          <div
            role={syncNotice.tone === 'error' ? 'alert' : 'status'}
            className={`border-b px-4 py-3 sm:px-6 lg:px-8 ${
              syncNotice.tone === 'error'
                ? 'border-red-200 bg-red-50 text-red-900 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-100'
                : 'border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-100'
            }`}
          >
            <div className="mx-auto flex max-w-6xl flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-2.5 text-xs leading-relaxed font-medium">
                {syncNotice.tone === 'error' ? (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700 dark:text-red-400" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                )}
                <p className="min-w-0 break-words">{syncNotice.message}</p>
              </div>
              <div className="flex shrink-0 items-center justify-end gap-2">
                {syncNotice.tone === 'error' && syncNotice.showDiagnosticsLink && view !== 'settings' && (
                  <button
                    type="button"
                    onClick={() => navigateTo('settings')}
                    className="whitespace-nowrap rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100 dark:border-red-800 dark:bg-slate-900 dark:text-red-200 dark:hover:bg-red-950"
                  >
                    Open Diagnostics
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSyncNotice(null)}
                  aria-label="Dismiss notification"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                    syncNotice.tone === 'error'
                      ? 'text-red-700 hover:bg-red-100 dark:text-red-300 dark:hover:bg-red-900/50'
                      : 'text-blue-700 hover:bg-blue-100 dark:text-blue-300 dark:hover:bg-blue-900/50'
                  }`}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1">
          {view === 'dashboard' && (
            <DashboardView
              workspace={workspace}
              history={history}
              activeSession={activeSession}
              onOpenSubject={(id) => openSubject(id, 'exams')}
              onAddSubject={(semId) => {
                const target = semId ?? semesterOptions[0]?.value ?? '';
                if (!target) {
                  setTextModal({ kind: 'add-grade' });
                  return;
                }
                setSubjectModal({ mode: 'create', semesterId: target });
              }}
              onResumeSession={() => navigateTo('runner')}
              onOpenPool={() => navigateTo('pool')}
              onOpenSettings={() => navigateTo('settings')}
            />
          )}

          {view === 'subject' && activeSubject && (
            <SubjectWorkspaceView
              workspace={workspace}
              subject={activeSubject}
              activeTab={subjectTab}
              history={history}
              currentUser={authUserSummary}
              onRequestSignIn={() => void handleSignIn()}
              onTabChange={setSubjectTab}
              onSelectExam={setSelectedSetupExam}
              onEditSubject={(sub) => setSubjectModal({ mode: 'edit', subject: sub })}
              onMoveSubject={(sub) => setMoveSubState({ subject: sub, targetSemesterId: sub.semesterId })}
              onSaveExamWithQuestions={(exam, qs) =>
                setWorkspace((ws) => upsertExamWithQuestions(ws, exam, qs))
              }
              onImportExamBundle={(bundle) =>
                setWorkspace((ws) =>
                  importExamBundle(ws, {
                    subjectId: activeSubject.id,
                    title: bundle.title,
                    subtitle: bundle.subtitle,
                    recommendedMinutes: bundle.recommendedMinutes,
                    questions: bundle.questions,
                  }).ws,
                )
              }
              onDeleteExam={(examId) => setWorkspace((ws) => deleteExam(ws, examId))}
            />
          )}

          {view === 'history' && (
            <HistoryView
              history={history}
              subjects={workspace.subjects}
              onInspectAttempt={(att) => {
                setViewedAttempt(att);
                navigateTo('results');
              }}
              onClearHistory={() => setHistory([])}
              onBrowseExams={() => navigateTo('dashboard')}
            />
          )}

          {view === 'leaderboard' && (
            <LeaderboardView
              currentUid={firebaseUser?.uid}
              shareScoresEnabled={profile?.shareScoresOnLeaderboard ?? true}
              onOpenSettings={() => navigateTo('settings')}
            />
          )}

          {view === 'pool' && (
            <GlobalPoolView
              workspace={workspace}
              currentUser={authUserSummary}
              onRequestSignIn={() => void handleSignIn()}
              onOpenSettings={() => navigateTo('settings')}
              onCopyFromPool={(item: GlobalPoolItem, questions: Question[], target) => {
                const res = cloneGlobalPoolToWorkspace(workspace, item, questions, target);
                setWorkspace(res.ws);
                openSubject(res.subjectId, 'exams');
              }}
            />
          )}

          {view === 'settings' && (
            <SettingsView
              workspace={workspace}
              history={history}
              theme={theme}
              authUser={authUserSummary}
              profile={profile}
              lastSyncedAt={syncMeta.lastSyncedAt}
              isSyncing={isSyncing}
              diagnostics={firebaseDiagnostics}
              onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              onSignIn={() => void handleSignIn()}
              onSignOut={() => void handleSignOut()}
              onCheckSync={() => {
                if (firebaseUser) void checkCloudSync(firebaseUser, workspace, history);
              }}
              onToggleLeaderboardSharing={handleToggleLeaderboardSharing}
              onApplyBackup={(envelope: WorkspaceBackupEnvelope, mode) => {
                const applied = applyBackup(workspace, history, envelope, mode);
                setWorkspace(applied.workspace);
                setHistory(applied.history);
                if (activeSubjectId && !applied.workspace.subjects.some((s) => s.id === activeSubjectId)) {
                  setActiveSubjectId(applied.workspace.subjects[0]?.id ?? null);
                  setView('dashboard');
                }
              }}
              onResetDipSeed={() => setWorkspace((ws) => resetAllBuiltInSeeds(ws))}
            />
          )}

          {view === 'runner' && activeSession && (
            <ExamRunner
              session={activeSession}
              questionMap={questionMap}
              onUpdateSession={setActiveSession}
              onSubmit={handleSubmitExam}
              onExit={() => navigateTo(activeSubject ? 'subject' : 'dashboard')}
            />
          )}

          {view === 'results' && viewedAttempt && (
            <ResultsView
              attempt={viewedAttempt}
              questionMap={questionMap}
              onRetakeMissed={handleRetakeMissed}
              onBackToOverview={() => {
                if (viewedAttempt.subjectId && workspace.subjects.some((s) => s.id === viewedAttempt.subjectId)) {
                  openSubject(viewedAttempt.subjectId, 'exams');
                } else {
                  navigateTo('dashboard');
                }
              }}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      {selectedSetupExam && (
        <ExamSetupModal
          exam={selectedSetupExam}
          questionMap={questionMap}
          onClose={() => setSelectedSetupExam(null)}
          onStart={(opts) => handleStartExam(selectedSetupExam, opts)}
        />
      )}

      {pendingDiffReport && (
        <SyncConflictModal
          report={pendingDiffReport}
          isSyncing={isSyncing}
          onCancel={() => {
            setPendingDiffReport(null);
            setPendingCloudSnapshot(null);
          }}
          onConfirm={(choices, defaultChoice) => void handleConfirmSync(choices, defaultChoice)}
        />
      )}

      {textModal && (
        <TextInputModal
          title={
            textModal.kind === 'add-grade'
              ? 'Add Grade / Year'
              : textModal.kind === 'rename-grade'
              ? 'Rename Grade'
              : textModal.kind === 'add-semester'
              ? 'Add Semester'
              : 'Rename Semester'
          }
          label="Name"
          initialValue={
            textModal.kind === 'rename-grade'
              ? textModal.grade.name
              : textModal.kind === 'rename-semester'
              ? textModal.sem.name
              : ''
          }
          placeholder={
            textModal.kind.includes('grade') ? 'e.g., 5th Grade / Masters' : 'e.g., Summer Term'
          }
          submitLabel={textModal.kind.startsWith('add') ? 'Create' : 'Save'}
          onCancel={() => setTextModal(null)}
          onSubmit={(value) => {
            if (textModal.kind === 'add-grade') {
              setWorkspace((ws) => addGrade(ws, value).ws);
            } else if (textModal.kind === 'rename-grade') {
              setWorkspace((ws) => renameGrade(ws, textModal.grade.id, value));
            } else if (textModal.kind === 'add-semester') {
              setWorkspace((ws) => addSemester(ws, textModal.gradeId, value).ws);
            } else if (textModal.kind === 'rename-semester') {
              setWorkspace((ws) => renameSemester(ws, textModal.sem.id, value));
            }
            setTextModal(null);
          }}
        />
      )}

      {subjectModal && (
        <SubjectModal
          mode={subjectModal.mode}
          semesterOptions={semesterOptions}
          initialSemesterId={
            subjectModal.mode === 'create'
              ? subjectModal.semesterId
              : subjectModal.subject.semesterId
          }
          initialName={subjectModal.mode === 'edit' ? subjectModal.subject.name : ''}
          initialCode={subjectModal.mode === 'edit' ? subjectModal.subject.code : ''}
          initialDescription={subjectModal.mode === 'edit' ? subjectModal.subject.description : ''}
          onCancel={() => setSubjectModal(null)}
          onSave={(data) => {
            if (subjectModal.mode === 'create') {
              const res = addSubject(workspace, data);
              setWorkspace(res.ws);
              openSubject(res.subject.id, 'exams');
            } else {
              let next = updateSubject(workspace, subjectModal.subject.id, {
                name: data.name,
                code: data.code,
                description: data.description,
              });
              if (data.semesterId !== subjectModal.subject.semesterId) {
                next = moveSubject(next, subjectModal.subject.id, data.semesterId);
              }
              setWorkspace(next);
            }
            setSubjectModal(null);
          }}
        />
      )}

      {moveSemState && (
        <MoveItemModal
          title={`Move "${moveSemState.sem.name}"`}
          primaryLabel="Target Grade"
          primaryOptions={getSortedGrades(workspace).map((g) => ({ value: g.id, label: g.name }))}
          primaryValue={moveSemState.targetGradeId}
          onPrimaryChange={(gid) => setMoveSemState((prev) => (prev ? { ...prev, targetGradeId: gid } : null))}
          confirmLabel="Move Semester"
          onCancel={() => setMoveSemState(null)}
          onConfirm={() => {
            setWorkspace((ws) => moveSemester(ws, moveSemState.sem.id, moveSemState.targetGradeId));
            setMoveSemState(null);
          }}
        />
      )}

      {moveSubState && (
        <MoveItemModal
          title={`Move "${moveSubState.subject.name}"`}
          description="All exams and questions move cleanly with this subject."
          primaryLabel="Target Grade / Semester"
          primaryOptions={semesterOptions}
          primaryValue={moveSubState.targetSemesterId}
          onPrimaryChange={(sid) => setMoveSubState((prev) => (prev ? { ...prev, targetSemesterId: sid } : null))}
          confirmLabel="Move Subject"
          onCancel={() => setMoveSubState(null)}
          onConfirm={() => {
            setWorkspace((ws) => moveSubject(ws, moveSubState.subject.id, moveSubState.targetSemesterId));
            setMoveSubState(null);
          }}
        />
      )}

      {confirmDelete && (() => {
        if (confirmDelete.kind === 'grade') {
          const impact = countGradeDeleteImpact(workspace, confirmDelete.grade.id);
          return (
            <ConfirmModal
              title={`Delete "${confirmDelete.grade.name}"?`}
              description="This removes the grade and all nested semesters, subjects, and exams inside it."
              details={[
                `${impact.semesterCount} semester(s)`,
                `${impact.subjectCount} subject(s)`,
                `${impact.examCount} exam(s)`,
              ]}
              confirmLabel="Delete Grade"
              destructive
              onCancel={() => setConfirmDelete(null)}
              onConfirm={() => {
                const nextWs = deleteGrade(workspace, confirmDelete.grade.id);
                setWorkspace(nextWs);
                if (activeSubjectId && !nextWs.subjects.some((s) => s.id === activeSubjectId)) {
                  setActiveSubjectId(null);
                  setView('dashboard');
                }
                setConfirmDelete(null);
              }}
            />
          );
        }
        if (confirmDelete.kind === 'semester') {
          const impact = countSemesterDeleteImpact(workspace, confirmDelete.sem.id);
          return (
            <ConfirmModal
              title={`Delete "${confirmDelete.sem.name}"?`}
              description="This removes the semester and all subjects and exams inside it."
              details={[
                `${impact.subjectCount} subject(s)`,
                `${impact.examCount} exam(s)`,
              ]}
              confirmLabel="Delete Semester"
              destructive
              onCancel={() => setConfirmDelete(null)}
              onConfirm={() => {
                const nextWs = deleteSemester(workspace, confirmDelete.sem.id);
                setWorkspace(nextWs);
                if (activeSubjectId && !nextWs.subjects.some((s) => s.id === activeSubjectId)) {
                  setActiveSubjectId(null);
                  setView('dashboard');
                }
                setConfirmDelete(null);
              }}
            />
          );
        }
        const impact = countSubjectDeleteImpact(workspace, confirmDelete.subject.id);
        return (
          <ConfirmModal
            title={`Delete "${confirmDelete.subject.name}"?`}
            description={
              confirmDelete.subject.isBuiltInDip || confirmDelete.subject.id === NW_SUBJECT_ID
                ? 'You can restore built-in courses and their default exams later from Settings.'
                : 'This removes the subject and all exams and questions inside it.'
            }
            details={[
              `${impact.examCount} exam(s)`,
              `${impact.questionCount} question(s)`,
            ]}
            confirmLabel="Delete Subject"
            destructive
            onCancel={() => setConfirmDelete(null)}
            onConfirm={() => {
              setWorkspace((ws) => deleteSubject(ws, confirmDelete.subject.id));
              if (activeSubjectId === confirmDelete.subject.id) {
                setActiveSubjectId(null);
                setView('dashboard');
              }
              setConfirmDelete(null);
            }}
          />
        );
      })()}
    </div>
  );
}
