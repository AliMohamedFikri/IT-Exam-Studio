import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { AlertCircle, CheckCircle2, Cloud, Languages, Menu, Plus, RefreshCw, X } from 'lucide-react';
import {
  ActiveExamSession,
  ClassScoreRecord,
  CollegeGradingConfig,
  ExamAttemptRecord,
  ExamDefinition,
  ExamMode,
  Grade,
  MindFilter,
  Question,
  Semester,
  Subject,
  SubjectGradeConfig,
  SubjectTab,
  UserProfile,
  WorkspaceBackupEnvelope,
  WorkspaceState,
  WorkspaceView,
} from './types/exam';
import {
  evaluateExam,
  filterAndOrderQuestionIds,
  isActiveSessionValid,
} from './utils/examEngine';
import { hasAnySubjectScore } from './utils/gradingEngine';
import { isAdminUser } from './utils/adminRole';
import {
  clearObsoleteLocalWorkspaceKeys,
  loadSidebarCollapsed,
  loadThemePreference,
  saveSidebarCollapsed,
  saveThemePreference,
} from './utils/storage';
import {
  addGrade,
  addSemester,
  addSubject,
  applyBackup,
  countGradeDeleteImpact,
  countSemesterDeleteImpact,
  countSubjectDeleteImpact,
  createInitialWorkspace,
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
  pruneEmptyLegacySeededHierarchy,
  renameGrade,
  renameSemester,
  resetSubjectGradeToCollege,
  resolveActiveSemester,
  setActiveSemester,
  updateCollegeConfig,
  updateSubject,
  updateSubjectGradeConfig,
  upsertExamWithQuestions,
} from './utils/workspaceStore';
import {
  auth,
  firebaseDiagnostics,
  formatAuthError,
  formatSyncError,
  isFirebaseConfigured,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './lib/firebase';
import {
  CloudWorkspaceSnapshot,
  clearCloudHistory,
  deleteCloudHierarchyIds,
  pullCloudWorkspace,
  pushCloudWorkspace,
  recordAttemptInCloud,
  resetCloudWorkspace,
} from './lib/cloudService';
import { AuthGate } from './components/AuthGate';
import { WorkspaceSidebar } from './components/WorkspaceSidebar';
import { DashboardView } from './components/DashboardView';
import { GradesView } from './components/GradesView';
import { ClassView } from './components/ClassView';
import { SubjectWorkspaceView } from './components/SubjectWorkspaceView';
import { ExamSetupModal } from './components/ExamSetupModal';
import { ExamRunner } from './components/ExamRunner';
import { ResultsView } from './components/ResultsView';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';
import { CollegeSettingsModal } from './components/CollegeSettingsModal';
import {
  ConfirmModal,
  MoveItemModal,
  SubjectModal,
  TextInputModal,
} from './components/ActionDialogs';
import { formatTranslation, useLanguage } from './i18n/LanguageContext';

export default function App() {
  const { lang, toggleLang, t } = useLanguage();
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadThemePreference());
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => loadSidebarCollapsed());

  // Online-only authoritative Cloud state (no localStorage workspace persistence)
  const [workspace, setWorkspace] = useState<WorkspaceState>(() => createInitialWorkspace());
  const [view, setView] = useState<WorkspaceView>('dashboard');
  const [activeSubjectId, setActiveSubjectId] = useState<string | null>(null);
  const [subjectTab, setSubjectTab] = useState<SubjectTab>('exams');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [collegeSettingsOpen, setCollegeSettingsOpen] = useState(false);

  const [activeSession, setActiveSession] = useState<ActiveExamSession | null>(null);
  const [history, setHistory] = useState<ExamAttemptRecord[]>([]);
  const [selectedSetupExam, setSelectedSetupExam] = useState<ExamDefinition | null>(null);
  const [viewedAttempt, setViewedAttempt] = useState<ExamAttemptRecord | null>(null);

  // Firebase Auth & Cloud Hydration state
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [cloudHydrated, setCloudHydrated] = useState(false);
  const [hydrateError, setHydrateError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | undefined>(undefined);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSavingCloud, setIsSavingCloud] = useState(false);
  const [syncNotice, setSyncNotice] = useState<{
    tone: 'info' | 'error';
    message: string;
    showDiagnosticsLink?: boolean;
    canRetrySave?: boolean;
  } | null>(null);

  const hydratedUidRef = useRef<string | null>(null);
  const lastCloudSnapshotRef = useRef<CloudWorkspaceSnapshot | null>(null);
  const syncedHistoryIdsRef = useRef<Set<string>>(new Set());
  const lastSyncedDigestRef = useRef<string>('');
  const [saveRetryTick, setSaveRetryTick] = useState(0);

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

  // Purge obsolete offline/local data keys once on mount + run connectivity check
  useEffect(() => {
    clearObsoleteLocalWorkspaceKeys();
    if (isFirebaseConfigured) {
      void testConnection();
    }
  }, []);

  // Sync Tailwind v4 class-based dark mode preference
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    saveThemePreference(theme);
  }, [theme]);

  // Persist sidebar collapsed UI preference
  useEffect(() => {
    saveSidebarCollapsed(sidebarCollapsed);
  }, [sidebarCollapsed]);

  const computeSyncDigest = useCallback(
    (ws: WorkspaceState, hist: ExamAttemptRecord[]) =>
      JSON.stringify({ ws, histIds: hist.slice(0, 100).map((h) => h.id) }),
    [],
  );

  const authUserSummary = useMemo(() => {
    if (!firebaseUser) return null;
    return {
      uid: firebaseUser.uid,
      displayName: firebaseUser.displayName ?? firebaseUser.email?.split('@')[0] ?? 'Student',
      photoURL: firebaseUser.photoURL ?? undefined,
      email: firebaseUser.email ?? undefined,
    };
  }, [firebaseUser]);

  const isAdmin = useMemo(() => isAdminUser(firebaseUser, profile), [firebaseUser, profile]);

  const resetInMemoryWorkspace = useCallback(() => {
    setWorkspace(createInitialWorkspace());
    setHistory([]);
    setActiveSession(null);
    setViewedAttempt(null);
    setSelectedSetupExam(null);
    setActiveSubjectId(null);
    setProfile(null);
    setCloudHydrated(false);
    setHydrateError(null);
    setLastSyncedAt(undefined);
    setSyncNotice(null);
    setView('dashboard');
    hydratedUidRef.current = null;
    lastCloudSnapshotRef.current = null;
    syncedHistoryIdsRef.current = new Set();
    lastSyncedDigestRef.current = '';
  }, []);

  const hydrateFromCloud = useCallback(
    async (user: User, isManualRefresh = false) => {
      setIsSyncing(true);
      setHydrateError(null);
      if (isManualRefresh) setSyncNotice(null);
      try {
        let snapshot = await pullCloudWorkspace(user.uid);
        syncedHistoryIdsRef.current = new Set(snapshot.history.map((h) => h.id));

        // Remove leftover empty legacy seeded Grade 1–4 & Sem 1–2 shells from Cloud
        const cloudPruned = pruneEmptyLegacySeededHierarchy(snapshot.workspace);
        if (
          cloudPruned.removedGradeIds.length > 0 ||
          cloudPruned.removedSemesterIds.length > 0
        ) {
          await deleteCloudHierarchyIds(user.uid, {
            gradeIds: cloudPruned.removedGradeIds,
            semesterIds: cloudPruned.removedSemesterIds,
          });
          snapshot = {
            ...snapshot,
            workspace: cloudPruned.ws,
            exists:
              Boolean(snapshot.profile) ||
              cloudPruned.ws.grades.length > 0 ||
              cloudPruned.ws.subjects.length > 0 ||
              cloudPruned.ws.customExams.length > 0 ||
              snapshot.history.length > 0,
          };
        }

        const activeProfile: UserProfile = snapshot.profile
          ? {
              ...snapshot.profile,
              activeSemesterId: snapshot.workspace.activeSemesterId,
            }
          : {
              uid: user.uid,
              displayName: user.displayName ?? user.email?.split('@')[0] ?? 'Student',
              photoURL: user.photoURL ?? undefined,
              activeSemesterId: snapshot.workspace.activeSemesterId,
              collegeConfig: snapshot.workspace.collegeConfig,
              updatedAt: new Date().toISOString(),
            };

        lastCloudSnapshotRef.current = snapshot;
        lastSyncedDigestRef.current = computeSyncDigest(snapshot.workspace, snapshot.history);
        setProfile(activeProfile);
        setWorkspace(snapshot.workspace);
        setHistory(snapshot.history);
        setLastSyncedAt(snapshot.profile?.lastSyncedAt ?? new Date().toISOString());
        setCloudHydrated(true);

        if (isManualRefresh) {
          const msg = t('cloudRefreshedMsg');
          setSyncNotice({ tone: 'info', message: msg });
          window.setTimeout(() => {
            setSyncNotice((prev) => (prev?.message === msg ? null : prev));
          }, 3000);
        }
      } catch (error) {
        const message = formatSyncError(error);
        if (!cloudHydrated || !isManualRefresh) {
          setHydrateError(message);
        }
        setSyncNotice({
          tone: 'error',
          message,
          showDiagnosticsLink: true,
        });
      } finally {
        setIsSyncing(false);
      }
    },
    [cloudHydrated, computeSyncDigest, t],
  );

  // Firebase Auth listener
  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      setFirebaseUser(null);
      resetInMemoryWorkspace();
      return;
    }
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthReady(true);
      setFirebaseUser(user);
      if (!user) {
        resetInMemoryWorkspace();
        return;
      }
      setAuthError(null);
      if (hydratedUidRef.current !== user.uid) {
        hydratedUidRef.current = user.uid;
        void hydrateFromCloud(user, false);
      }
    });
    return unsub;
  }, [hydrateFromCloud, resetInMemoryWorkspace]);

  const persistSnapshotToCloud = useCallback(
    async (
      targetWs: WorkspaceState,
      targetHist: ExamAttemptRecord[],
      userOverride?: User,
      profileOverride?: UserProfile,
    ): Promise<boolean> => {
      const user = userOverride ?? firebaseUser;
      const activeProfile = profileOverride ?? profile;
      if (!user || !activeProfile) return false;

      const digest = computeSyncDigest(targetWs, targetHist);
      setIsSavingCloud(true);
      try {
        const ts = await pushCloudWorkspace(
          user.uid,
          {
            displayName: activeProfile.displayName,
            photoURL: activeProfile.photoURL,
          },
          targetWs,
          targetHist,
          lastCloudSnapshotRef.current,
          syncedHistoryIdsRef.current,
        );
        lastSyncedDigestRef.current = digest;
        for (const h of targetHist.slice(0, 100)) {
          syncedHistoryIdsRef.current.add(h.id);
        }
        lastCloudSnapshotRef.current = {
          exists: true,
          profile: {
            ...activeProfile,
            activeSemesterId: targetWs.activeSemesterId,
            collegeConfig: targetWs.collegeConfig,
            lastSyncedAt: ts,
            updatedAt: ts,
          },
          workspace: targetWs,
          history: targetHist,
        };
        setLastSyncedAt(ts);
        setSyncNotice((prev) => (prev?.canRetrySave ? null : prev));
        return true;
      } catch (error) {
        setSyncNotice({
          tone: 'error',
          message: formatSyncError(error),
          showDiagnosticsLink: true,
          canRetrySave: true,
        });
        return false;
      } finally {
        setIsSavingCloud(false);
      }
    },
    [firebaseUser, profile, computeSyncDigest],
  );

  // Debounced auto-save to Cloud Firestore whenever hydrated workspace changes
  useEffect(() => {
    if (!firebaseUser || !profile || !cloudHydrated || isSyncing) return;
    const currentDigest = computeSyncDigest(workspace, history);
    if (currentDigest === lastSyncedDigestRef.current) return;

    const timer = window.setTimeout(() => {
      void persistSnapshotToCloud(workspace, history);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [
    workspace,
    history,
    firebaseUser,
    profile,
    cloudHydrated,
    isSyncing,
    saveRetryTick,
    computeSyncDigest,
    persistSnapshotToCloud,
  ]);

  const questionMap = useMemo(() => getAllQuestionsMap(workspace), [workspace]);

  // Clear orphaned in-progress exam sessions whose questions or subject no longer exist
  useEffect(() => {
    if (!activeSession) return;
    const validSubjectIds = new Set(workspace.subjects.map((s) => s.id));
    if (!isActiveSessionValid(activeSession, questionMap, validSubjectIds)) {
      setActiveSession(null);
      if (view === 'runner') {
        setView('dashboard');
      }
    }
  }, [activeSession, questionMap, workspace.subjects, view]);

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

  const triggerQuickAddSubject = useCallback(
    (preferredSemesterId?: string) => {
      if (preferredSemesterId) {
        setSubjectModal({ mode: 'create', semesterId: preferredSemesterId });
        return;
      }
      const activeSem = resolveActiveSemester(workspace);
      if (activeSem) {
        setSubjectModal({ mode: 'create', semesterId: activeSem.id });
        return;
      }
      const firstGrade = getSortedGrades(workspace)[0];
      if (firstGrade) {
        setTextModal({ kind: 'add-semester', gradeId: firstGrade.id });
        return;
      }
      setTextModal({ kind: 'add-grade' });
    },
    [workspace],
  );

  const handleSignIn = useCallback(async () => {
    setIsSigningIn(true);
    setAuthError(null);
    setSyncNotice(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      setAuthError(formatAuthError(error));
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    resetInMemoryWorkspace();
  }, [resetInMemoryWorkspace]);

  const handleReplaceClassScores = useCallback(
    (nextScores: ClassScoreRecord[], notice?: string) => {
      setWorkspace((ws) => ({
        ...ws,
        ...(nextScores.length > 0 ? { classScores: nextScores } : { classScores: undefined }),
      }));
      if (notice) {
        setSyncNotice({ tone: 'info', message: notice });
        window.setTimeout(() => {
          setSyncNotice((prev) => (prev?.message === notice ? null : prev));
        }, 4000);
      }
    },
    [],
  );

  const handleResetWorkspace = useCallback(async () => {
    if (!firebaseUser) return;
    const freshWs = createInitialWorkspace();
    clearObsoleteLocalWorkspaceKeys();
    setIsSyncing(true);
    try {
      const activeProfile: UserProfile = profile ?? {
        uid: firebaseUser.uid,
        displayName: firebaseUser.displayName ?? 'Student',
        photoURL: firebaseUser.photoURL ?? undefined,
        updatedAt: new Date().toISOString(),
      };
      const syncedAt = await resetCloudWorkspace(
        firebaseUser.uid,
        { displayName: activeProfile.displayName, photoURL: activeProfile.photoURL },
        freshWs,
      );
      syncedHistoryIdsRef.current = new Set();
      lastSyncedDigestRef.current = computeSyncDigest(freshWs, []);
      lastCloudSnapshotRef.current = {
        exists: true,
        profile: {
          ...activeProfile,
          activeSemesterId: undefined,
          collegeConfig: freshWs.collegeConfig,
          lastSyncedAt: syncedAt,
          updatedAt: syncedAt,
        },
        workspace: freshWs,
        history: [],
      };
      setWorkspace(freshWs);
      setHistory([]);
      setActiveSession(null);
      setViewedAttempt(null);
      setSelectedSetupExam(null);
      setActiveSubjectId(null);
      setView('dashboard');
      setProfile({
        ...activeProfile,
        activeSemesterId: undefined,
        collegeConfig: freshWs.collegeConfig,
        lastSyncedAt: syncedAt,
        updatedAt: syncedAt,
      });
      setLastSyncedAt(syncedAt);
      const msg = t('workspaceResetCloudDone');
      setSyncNotice({ tone: 'info', message: msg });
      window.setTimeout(() => {
        setSyncNotice((prev) => (prev?.message === msg ? null : prev));
      }, 4000);
    } catch (error) {
      setSyncNotice({
        tone: 'error',
        message: formatSyncError(error),
        showDiagnosticsLink: true,
      });
    } finally {
      setIsSyncing(false);
    }
  }, [firebaseUser, profile, computeSyncDigest, t]);

  const handleClearHistory = useCallback(async () => {
    if (!firebaseUser) return;
    setIsSavingCloud(true);
    try {
      await clearCloudHistory(firebaseUser.uid);
      syncedHistoryIdsRef.current = new Set();
      setHistory([]);
      lastSyncedDigestRef.current = computeSyncDigest(workspace, []);
      if (lastCloudSnapshotRef.current) {
        lastCloudSnapshotRef.current = {
          ...lastCloudSnapshotRef.current,
          history: [],
        };
      }
    } catch (error) {
      setSyncNotice({
        tone: 'error',
        message: formatSyncError(error),
        showDiagnosticsLink: true,
      });
    } finally {
      setIsSavingCloud(false);
    }
  }, [firebaseUser, workspace, computeSyncDigest]);

  const handleSaveCollegeConfig = useCallback(
    (nextConfig: CollegeGradingConfig, applyToUngraded: boolean) => {
      setWorkspace((ws) =>
        updateCollegeConfig(ws, nextConfig, { applyToUngradedSubjects: applyToUngraded }),
      );
    },
    [],
  );

  const handleUpdateSubjectGradeConfig = useCallback(
    (
      subjectId: string,
      updater: (prev: SubjectGradeConfig, subject: Subject) => {
        gradeConfig: SubjectGradeConfig;
        creditHours?: number;
      },
    ) => {
      setWorkspace((ws) => updateSubjectGradeConfig(ws, subjectId, updater));
    },
    [],
  );

  const handleResetSubjectGradeToCollege = useCallback((subjectId: string) => {
    setWorkspace((ws) => resetSubjectGradeToCollege(ws, subjectId));
  }, []);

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
      const subId = exam.subjectId ?? activeSubjectId ?? '';
      const subName =
        workspace.subjects.find((s) => s.id === subId)?.name ?? 'Subject';

      setSelectedSetupExam(null);
      setActiveSession({
        examId: exam.id,
        subjectId: subId || undefined,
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
        subjectId: finalSession.subjectId,
        subjectName: finalSession.subjectName ?? 'Subject',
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
        void recordAttemptInCloud(firebaseUser.uid, record)
          .then(() => {
            lastSyncedDigestRef.current = computeSyncDigest(workspace, nextHistory);
            setLastSyncedAt(new Date().toISOString());
          })
          .catch((error) => {
            syncedHistoryIdsRef.current.delete(record.id);
            setSyncNotice({
              tone: 'error',
              message: formatSyncError(error),
              showDiagnosticsLink: true,
              canRetrySave: true,
            });
          });
      }
    },
    [navigateTo, questionMap, history, firebaseUser, workspace, computeSyncDigest],
  );

  const handleRetakeMissed = useCallback(
    (missedIds: string[], title: string) => {
      if (missedIds.length === 0) return;
      const subId = viewedAttempt?.subjectId ?? activeSubjectId ?? undefined;
      const subName =
        viewedAttempt?.subjectName ??
        (subId ? workspace.subjects.find((s) => s.id === subId)?.name : undefined) ??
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
    if (view === 'dashboard') return t('navHome');
    if (view === 'grades') return t('navGrades');
    if (view === 'class') return t('navClass');
    if (view === 'history') return t('navAttemptHistory');
    if (view === 'settings') return t('navSettings');
    if (view === 'runner' && activeSession)
      return `${activeSession.subjectName ?? t('modeExam')} / ${activeSession.examTitle}`;
    if (view === 'results' && viewedAttempt) return `${t('resultsLabel')} / ${viewedAttempt.examTitle}`;
    if (view === 'subject' && activeSubject) {
      const p = getSubjectPath(workspace, activeSubject.id);
      return [p.grade?.name, p.semester?.name, activeSubject.name].filter(Boolean).join(' / ');
    }
    return t('appName');
  }, [view, activeSession, viewedAttempt, activeSubject, workspace, t]);

  const ungradedSubjectCount = useMemo(
    () => workspace.subjects.filter((s) => !hasAnySubjectScore(s.gradeConfig)).length,
    [workspace.subjects],
  );

  const collegeSummaryText = useMemo(() => {
    const cwSum = workspace.collegeConfig.courseworkItems.reduce((s, it) => s + it.maxScore, 0);
    const total = workspace.collegeConfig.finalExamMax + cwSum;
    return formatTranslation(t('defaultScaleSummary'), {
      total,
      finalLabel: workspace.collegeConfig.finalExamLabel,
      finalMax: workspace.collegeConfig.finalExamMax,
      cwMax: cwSum,
    });
  }, [workspace.collegeConfig, t]);

  // ---------- Strict Online-Only Gates ----------

  if (!isFirebaseConfigured) {
    return (
      <AuthGate
        mode="missing-config"
        theme={theme}
        diagnostics={firebaseDiagnostics}
        authError={null}
        isSigningIn={false}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        onSignIn={() => {}}
      />
    );
  }

  if (!authReady) {
    return (
      <AuthGate
        mode="hydrating"
        theme={theme}
        diagnostics={firebaseDiagnostics}
        authError={null}
        isSigningIn={false}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        onSignIn={() => {}}
      />
    );
  }

  if (!firebaseUser || !authUserSummary) {
    return (
      <AuthGate
        mode="sign-in"
        theme={theme}
        diagnostics={firebaseDiagnostics}
        authError={authError}
        isSigningIn={isSigningIn}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        onSignIn={() => void handleSignIn()}
      />
    );
  }

  if (!cloudHydrated) {
    return (
      <AuthGate
        mode="hydrating"
        theme={theme}
        diagnostics={firebaseDiagnostics}
        authError={hydrateError}
        isSigningIn={false}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        onSignIn={() => {}}
        onRetryHydrate={() => void hydrateFromCloud(firebaseUser, false)}
        onSignOut={() => void handleSignOut()}
      />
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <WorkspaceSidebar
        workspace={workspace}
        activeView={view}
        activeSubjectId={activeSubjectId}
        theme={theme}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        authUser={authUserSummary}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        onSignIn={() => void handleSignIn()}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        onSelectView={navigateTo}
        onSelectSubject={(id) => openSubject(id, 'exams')}
        onSetActiveSemester={(semId) => setWorkspace((ws) => setActiveSemester(ws, semId))}
        onQuickAddSubject={() => triggerQuickAddSubject()}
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
              aria-label={t('openNavMenu')}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <p className="truncate text-sm font-medium text-slate-600 dark:text-slate-300">
              {breadcrumbText}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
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
              onClick={() => void hydrateFromCloud(firebaseUser, true)}
              disabled={isSyncing || isSavingCloud}
              title={t('refreshFromCloud')}
              className="hidden items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-60 sm:inline-flex dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              {isSyncing || isSavingCloud ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin text-blue-600 dark:text-blue-400" aria-hidden="true" />
              ) : (
                <Cloud className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              )}
              {isSavingCloud ? t('savingToCloud') : isSyncing ? t('syncing') : t('cloud')}
            </button>

            {view === 'runner' ? (
              <button
                type="button"
                onClick={() => navigateTo(activeSubject ? 'subject' : 'dashboard')}
                className="whitespace-nowrap rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {t('allExams')}
              </button>
            ) : activeSession ? (
              <button
                type="button"
                onClick={() => navigateTo('runner')}
                className="whitespace-nowrap rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {t('resumeExam')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => triggerQuickAddSubject()}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {t('newSubject')}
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
                {syncNotice.tone === 'error' && syncNotice.canRetrySave && (
                  <button
                    type="button"
                    onClick={() => {
                      setSyncNotice(null);
                      setSaveRetryTick((tick) => tick + 1);
                    }}
                    className="whitespace-nowrap rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 dark:bg-red-600"
                  >
                    {t('retry')}
                  </button>
                )}
                {isAdmin &&
                  syncNotice.tone === 'error' &&
                  syncNotice.showDiagnosticsLink &&
                  view !== 'settings' && (
                    <button
                      type="button"
                      onClick={() => navigateTo('settings')}
                      className="whitespace-nowrap rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100 dark:border-red-800 dark:bg-slate-900 dark:text-red-200 dark:hover:bg-red-950"
                    >
                      {t('openDiagnostics')}
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => setSyncNotice(null)}
                  aria-label={t('dismissNotification')}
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
              activeSession={activeSession}
              onOpenSubject={(id, tab) => openSubject(id, tab ?? 'exams')}
              onAddGrade={() => setTextModal({ kind: 'add-grade' })}
              onAddSemester={(gradeId) => setTextModal({ kind: 'add-semester', gradeId })}
              onAddSubject={(semId) => triggerQuickAddSubject(semId)}
              onResumeSession={() => navigateTo('runner')}
              onDiscardSession={() => setActiveSession(null)}
            />
          )}

          {view === 'grades' && (
            <GradesView
              workspace={workspace}
              onSelectActiveSemester={(semId) => setWorkspace((ws) => setActiveSemester(ws, semId))}
              onOpenCollegeSettings={() => setCollegeSettingsOpen(true)}
              onAddGrade={() => setTextModal({ kind: 'add-grade' })}
              onAddSemester={(gradeId) => setTextModal({ kind: 'add-semester', gradeId })}
              onAddSubject={(semId) => triggerQuickAddSubject(semId)}
              onOpenSubject={(id, tab) => openSubject(id, tab ?? 'grades')}
              onUpdateGradeConfig={handleUpdateSubjectGradeConfig}
              onResetSubjectGrade={handleResetSubjectGradeToCollege}
            />
          )}

          {view === 'class' && (
            <ClassView
              workspace={workspace}
              selfDisplayName={authUserSummary.displayName}
              onReplaceClassScores={handleReplaceClassScores}
            />
          )}

          {view === 'subject' && activeSubject && (
            <SubjectWorkspaceView
              workspace={workspace}
              subject={activeSubject}
              activeTab={subjectTab}
              history={history}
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
              onUpdateSubjectGradeConfig={handleUpdateSubjectGradeConfig}
              onResetSubjectGradeToCollege={handleResetSubjectGradeToCollege}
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
              onClearHistory={() => void handleClearHistory()}
              onBrowseExams={() => navigateTo('dashboard')}
            />
          )}

          {view === 'settings' && (
            <SettingsView
              workspace={workspace}
              history={history}
              theme={theme}
              authUser={authUserSummary}
              isAdmin={isAdmin}
              lastSyncedAt={lastSyncedAt}
              isSyncing={isSyncing || isSavingCloud}
              diagnostics={firebaseDiagnostics}
              onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              onSignOut={() => void handleSignOut()}
              onRefreshFromCloud={() => void hydrateFromCloud(firebaseUser, true)}
              onSaveCollegeConfig={handleSaveCollegeConfig}
              onApplyBackup={(envelope: WorkspaceBackupEnvelope, mode) => {
                const applied = applyBackup(workspace, history, envelope, mode);
                setWorkspace(applied.workspace);
                setHistory(applied.history);
                if (activeSubjectId && !applied.workspace.subjects.some((s) => s.id === activeSubjectId)) {
                  setActiveSubjectId(applied.workspace.subjects[0]?.id ?? null);
                  setView('dashboard');
                }
              }}
              onResetWorkspace={handleResetWorkspace}
            />
          )}

          {view === 'runner' && activeSession && (
            <ExamRunner
              session={activeSession}
              questionMap={questionMap}
              onUpdateSession={setActiveSession}
              onSubmit={handleSubmitExam}
              onExit={() => navigateTo(activeSubject ? 'subject' : 'dashboard')}
              onDiscardSession={() => setActiveSession(null)}
            />
          )}

          {view === 'results' && viewedAttempt && (
            <ResultsView
              attempt={viewedAttempt}
              questionMap={questionMap}
              onRetakeMissed={handleRetakeMissed}
              onBackToOverview={() => {
                if (
                  viewedAttempt.subjectId &&
                  workspace.subjects.some((s) => s.id === viewedAttempt.subjectId)
                ) {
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
      {collegeSettingsOpen && (
        <CollegeSettingsModal
          collegeConfig={workspace.collegeConfig}
          ungradedSubjectCount={ungradedSubjectCount}
          onClose={() => setCollegeSettingsOpen(false)}
          onSave={handleSaveCollegeConfig}
        />
      )}

      {selectedSetupExam && (
        <ExamSetupModal
          exam={selectedSetupExam}
          questionMap={questionMap}
          onClose={() => setSelectedSetupExam(null)}
          onStart={(opts) => handleStartExam(selectedSetupExam, opts)}
        />
      )}

      {textModal && (
        <TextInputModal
          title={
            textModal.kind === 'add-grade'
              ? t('addGradeYearTitle')
              : textModal.kind === 'rename-grade'
              ? t('renameGradeTitle')
              : textModal.kind === 'add-semester'
              ? t('addSemesterTitle')
              : t('renameSemesterTitle')
          }
          label={t('nameLabel')}
          initialValue={
            textModal.kind === 'rename-grade'
              ? textModal.grade.name
              : textModal.kind === 'rename-semester'
              ? textModal.sem.name
              : ''
          }
          placeholder={
            textModal.kind.includes('grade') ? t('gradeNamePlaceholder') : t('semesterNamePlaceholder')
          }
          submitLabel={textModal.kind.startsWith('add') ? t('create') : t('save')}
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
          initialCreditHours={
            subjectModal.mode === 'edit'
              ? subjectModal.subject.creditHours
              : workspace.collegeConfig.defaultCreditHours
          }
          collegeSummaryText={collegeSummaryText}
          onCancel={() => setSubjectModal(null)}
          onSave={(data) => {
            if (subjectModal.mode === 'create') {
              const res = addSubject(workspace, data);
              setWorkspace(res.ws);
              openSubject(res.subject.id, 'grades');
            } else {
              let next = updateSubject(workspace, subjectModal.subject.id, {
                name: data.name,
                code: data.code,
                description: data.description,
                creditHours: data.creditHours,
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
          title={formatTranslation(t('moveItemTitle'), { name: moveSemState.sem.name })}
          primaryLabel={t('targetGradeLabel')}
          primaryOptions={getSortedGrades(workspace).map((g) => ({ value: g.id, label: g.name }))}
          primaryValue={moveSemState.targetGradeId}
          onPrimaryChange={(gid) => setMoveSemState((prev) => (prev ? { ...prev, targetGradeId: gid } : null))}
          confirmLabel={t('moveSemesterTitle')}
          onCancel={() => setMoveSemState(null)}
          onConfirm={() => {
            setWorkspace((ws) => moveSemester(ws, moveSemState.sem.id, moveSemState.targetGradeId));
            setMoveSemState(null);
          }}
        />
      )}

      {moveSubState && (
        <MoveItemModal
          title={formatTranslation(t('moveItemTitle'), { name: moveSubState.subject.name })}
          description={t('moveSubjectDesc')}
          primaryLabel={t('targetGradeSemesterLabel')}
          primaryOptions={semesterOptions}
          primaryValue={moveSubState.targetSemesterId}
          onPrimaryChange={(sid) => setMoveSubState((prev) => (prev ? { ...prev, targetSemesterId: sid } : null))}
          confirmLabel={t('moveSubjectTitle')}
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
              title={formatTranslation(t('deleteConfirmGrade'), { name: confirmDelete.grade.name })}
              description={t('deleteGradeDesc')}
              details={[
                `${impact.semesterCount} ${impact.semesterCount === 1 ? t('semesterSingular') : t('semesterPlural')}`,
                `${impact.subjectCount} ${impact.subjectCount === 1 ? t('subjectSingular') : t('subjectPlural')}`,
                `${impact.examCount} ${impact.examCount === 1 ? t('examSingular') : t('examPlural')}`,
              ]}
              confirmLabel={t('deleteGradeBtn')}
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
              title={formatTranslation(t('deleteConfirmSemester'), { name: confirmDelete.sem.name })}
              description={t('deleteSemesterDesc')}
              details={[
                `${impact.subjectCount} ${impact.subjectCount === 1 ? t('subjectSingular') : t('subjectPlural')}`,
                `${impact.examCount} ${impact.examCount === 1 ? t('examSingular') : t('examPlural')}`,
              ]}
              confirmLabel={t('deleteSemesterBtn')}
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
            title={formatTranslation(t('deleteConfirmSubject'), { name: confirmDelete.subject.name })}
            description={t('deleteSubjectDesc')}
            details={[
              `${impact.examCount} ${impact.examCount === 1 ? t('examSingular') : t('examPlural')}`,
              `${impact.questionCount} ${impact.questionCount === 1 ? t('questionSingular') : t('questionPlural')}`,
            ]}
            confirmLabel={t('deleteSubjectBtn')}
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
