import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronDown,
  ChevronRight,
  FolderPlus,
  GraduationCap,
  History,
  Home,
  Languages,
  LogIn,
  Moon,
  MoreHorizontal,
  MoveRight,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Settings,
  Star,
  Sun,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { Grade, Semester, Subject, WorkspaceState, WorkspaceView } from '../types/exam';
import {
  getSemestersByGrade,
  getSortedGrades,
  getSubjectExams,
  getSubjectsBySemester,
  resolveActiveSemester,
} from '../utils/workspaceStore';
import { useLanguage } from '../i18n/LanguageContext';

interface WorkspaceSidebarProps {
  workspace: WorkspaceState;
  activeView: WorkspaceView;
  activeSubjectId: string | null;
  theme: 'light' | 'dark';
  collapsed: boolean;
  mobileOpen: boolean;
  authUser: { uid: string; displayName: string; photoURL?: string } | null;
  onToggleCollapse: () => void;
  onSignIn: () => void;
  onCloseMobile: () => void;
  onToggleTheme: () => void;
  onSelectView: (view: WorkspaceView) => void;
  onSelectSubject: (subjectId: string) => void;
  onSetActiveSemester: (semesterId: string) => void;
  onQuickAddSubject: () => void;
  onAddGrade: () => void;
  onRenameGrade: (grade: Grade) => void;
  onReorderGrade: (gradeId: string, dir: 'up' | 'down') => void;
  onDeleteGrade: (grade: Grade) => void;
  onAddSemester: (gradeId: string) => void;
  onRenameSemester: (sem: Semester) => void;
  onMoveSemester: (sem: Semester) => void;
  onDeleteSemester: (sem: Semester) => void;
  onAddSubject: (semesterId: string) => void;
  onEditSubject: (subject: Subject) => void;
  onMoveSubject: (subject: Subject) => void;
  onReorderSubject: (subjectId: string, dir: 'up' | 'down') => void;
  onDeleteSubject: (subject: Subject) => void;
}

export function WorkspaceSidebar({
  workspace,
  activeView,
  activeSubjectId,
  theme,
  collapsed,
  mobileOpen,
  authUser,
  onToggleCollapse,
  onSignIn,
  onCloseMobile,
  onToggleTheme,
  onSelectView,
  onSelectSubject,
  onSetActiveSemester,
  onQuickAddSubject,
  onAddGrade,
  onRenameGrade,
  onReorderGrade,
  onDeleteGrade,
  onAddSemester,
  onRenameSemester,
  onMoveSemester,
  onDeleteSemester,
  onAddSubject,
  onEditSubject,
  onMoveSubject,
  onReorderSubject,
  onDeleteSubject,
}: WorkspaceSidebarProps) {
  const { lang, toggleLang, t } = useLanguage();
  const activeSemester = resolveActiveSemester(workspace);

  const [expandedGrades, setExpandedGrades] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    if (activeSemester) initial.add(activeSemester.gradeId);
    else if (workspace.grades[0]) initial.add(workspace.grades[0].id);
    return initial;
  });
  const [expandedSemesters, setExpandedSemesters] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    if (activeSemester) initial.add(activeSemester.id);
    return initial;
  });
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  useEffect(() => {
    if (activeSemester) {
      setExpandedSemesters((prev) =>
        prev.has(activeSemester.id) ? prev : new Set(prev).add(activeSemester.id),
      );
      setExpandedGrades((prev) =>
        prev.has(activeSemester.gradeId) ? prev : new Set(prev).add(activeSemester.gradeId),
      );
    }
  }, [activeSemester]);

  useEffect(() => {
    if (!activeSubjectId) return;
    const sub = workspace.subjects.find((s) => s.id === activeSubjectId);
    if (!sub) return;
    const sem = workspace.semesters.find((s) => s.id === sub.semesterId);
    if (!sem) return;
    setExpandedSemesters((prev) => (prev.has(sem.id) ? prev : new Set(prev).add(sem.id)));
    setExpandedGrades((prev) => (prev.has(sem.gradeId) ? prev : new Set(prev).add(sem.gradeId)));
  }, [activeSubjectId, workspace.subjects, workspace.semesters]);

  useEffect(() => {
    if (!openMenuId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openMenuId]);

  const grades = getSortedGrades(workspace);

  const toggleGrade = (id: string) => {
    setExpandedGrades((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSemester = (id: string) => {
    setExpandedSemesters((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const closeMenusAndNavigate = (fn: () => void) => {
    setOpenMenuId(null);
    fn();
    onCloseMobile();
  };

  const navItems = [
    { id: 'dashboard', label: t('navHome'), icon: Home },
    { id: 'grades', label: t('navGrades'), icon: GraduationCap },
    { id: 'class', label: t('navClass'), icon: Trophy },
    { id: 'history', label: t('navAttemptHistory'), icon: History },
    { id: 'settings', label: t('navSettings'), icon: Settings },
  ] as const;

  // Compact rail for desktop
  const collapsedRail = (
    <div className="flex h-full flex-col items-center justify-between bg-white py-3 text-slate-800 dark:bg-slate-950 dark:text-slate-200">
      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={t('expandSideMenu')}
          title={t('expandSideMenu')}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-slate-100"
        >
          <PanelLeftOpen className="h-5 w-5 rtl:rotate-180" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onQuickAddSubject}
          aria-label={t('newSubject')}
          title={t('newSubject')}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-blue-700 text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="my-1 h-px w-8 bg-slate-200 dark:bg-slate-800" />

        <nav aria-label="Compact workspace navigation" className="flex flex-col items-center gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => closeMenusAndNavigate(() => onSelectView(item.id))}
                aria-label={item.label}
                title={item.label}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                  isActive
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </button>
            );
          })}
        </nav>
      </div>

      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={toggleLang}
          aria-label={lang === 'en' ? t('switchToArabic') : t('switchToEnglish')}
          title={lang === 'en' ? t('arabic') : t('english')}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 font-mono text-[11px] font-bold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {t('shortLangToggle')}
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? t('switchToLight') : t('switchToDark')}
          title={theme === 'dark' ? t('lightMode') : t('darkMode')}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
          ) : (
            <Moon className="h-4 w-4 text-slate-600" aria-hidden="true" />
          )}
        </button>

        {authUser ? (
          <button
            type="button"
            onClick={() => closeMenusAndNavigate(() => onSelectView('settings'))}
            aria-label={t('accountLabel', { name: authUser.displayName })}
            title={authUser.displayName}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-900"
          >
            {authUser.photoURL ? (
              <img
                src={authUser.photoURL}
                alt=""
                referrerPolicy="no-referrer"
                className="h-6 w-6 rounded-full object-cover"
              />
            ) : (
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-[11px] font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                {authUser.displayName.charAt(0).toUpperCase()}
              </span>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            aria-label={t('signInWithGoogle')}
            title={t('signInWithGoogle')}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-blue-700 hover:bg-blue-50 dark:border-slate-800 dark:text-blue-400 dark:hover:bg-blue-950/40"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );

  // Full expanded sidebar content
  const expandedContent = (isDesktop: boolean) => (
    <div className="flex h-full flex-col bg-white text-slate-800 dark:bg-slate-950 dark:text-slate-200">
      {/* Brand header + Collapse toggle */}
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-4 dark:border-slate-800">
        <button
          type="button"
          onClick={() => closeMenusAndNavigate(() => onSelectView('dashboard'))}
          className="font-display flex min-w-0 items-center gap-2 whitespace-nowrap text-base font-bold tracking-tight text-slate-900 hover:text-blue-700 dark:text-slate-100 dark:hover:text-blue-400"
        >
          <BookOpen className="h-5 w-5 shrink-0 text-blue-700 dark:text-blue-400" aria-hidden="true" />
          <span className="truncate">{t('appName')}</span>
        </button>

        {isDesktop ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={t('shrinkSideMenu')}
            title={t('shrinkSideMenu')}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <PanelLeftClose className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label={t('closeNavMenu')}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Primary Workspace Navigation */}
      <nav aria-label="Workspace navigation" className="space-y-1 border-b border-slate-200 p-3 dark:border-slate-800">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => closeMenusAndNavigate(() => onSelectView(item.id))}
              aria-current={isActive ? 'page' : undefined}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Academic Tree: Grades -> Semesters -> Subjects */}
      <div className="flex-1 overflow-y-auto px-2 py-3">
        <div className="mb-2 flex items-center justify-between px-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {t('academicTree')}
          </span>
          <button
            type="button"
            onClick={() => {
              setOpenMenuId(null);
              onAddGrade();
            }}
            title={t('addGrade')}
            aria-label={t('addGrade')}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-medium text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {t('addGradeShort')}
          </button>
        </div>

        {grades.length === 0 ? (
          <div className="mx-2 rounded-xl border border-dashed border-slate-200 p-4 text-center dark:border-slate-800">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {t('noGradesYet')}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {t('noGradesHint')}
            </p>
            <button
              type="button"
              onClick={() => {
                setOpenMenuId(null);
                onAddGrade();
              }}
              className="mt-2.5 inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {t('addGrade')}
            </button>
          </div>
        ) : (
          <ul className="space-y-1">
            {grades.map((grade, gIdx) => {
              const isGradeOpen = expandedGrades.has(grade.id);
              const semesters = getSemestersByGrade(workspace, grade.id);
              const menuKey = `g-${grade.id}`;
              return (
                <li key={grade.id} className="relative">
                  <div className="group flex items-center rounded-lg pe-1 hover:bg-slate-100 dark:hover:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => toggleGrade(grade.id)}
                      aria-expanded={isGradeOpen}
                      className="flex min-w-0 flex-1 items-center gap-1.5 px-2 py-1.5 text-start text-sm font-semibold text-slate-800 dark:text-slate-200"
                    >
                      {isGradeOpen ? (
                        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 rtl:rotate-180" aria-hidden="true" />
                      )}
                      <span className="truncate">{grade.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpenMenuId(openMenuId === menuKey ? null : menuKey)}
                      aria-label={grade.name}
                      className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    >
                      <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {openMenuId === menuKey && (
                    <div className="absolute end-2 top-8 z-40 w-44 rounded-xl border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null);
                          setExpandedGrades((p) => new Set(p).add(grade.id));
                          onAddSemester(grade.id);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-1.5 text-start text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" /> {t('addSemester')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null);
                          onRenameGrade(grade);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-1.5 text-start text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> {t('renameGrade')}
                      </button>
                      {gIdx > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            onReorderGrade(grade.id, 'up');
                          }}
                          className="flex w-full items-center gap-2 px-3 py-1.5 text-start text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" /> {t('moveUp')}
                        </button>
                      )}
                      {gIdx < grades.length - 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            onReorderGrade(grade.id, 'down');
                          }}
                          className="flex w-full items-center gap-2 px-3 py-1.5 text-start text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" /> {t('moveDown')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null);
                          onDeleteGrade(grade);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-1.5 text-start text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> {t('deleteGrade')}
                      </button>
                    </div>
                  )}

                  {isGradeOpen && (
                    <ul className="mt-0.5 space-y-0.5 ps-4">
                      {semesters.map((sem) => {
                        const isSemOpen = expandedSemesters.has(sem.id);
                        const isActiveSem = activeSemester?.id === sem.id;
                        const subjects = getSubjectsBySemester(workspace, sem.id);
                        const semMenuKey = `sem-${sem.id}`;
                        return (
                          <li key={sem.id} className="relative">
                            <div className="group flex items-center rounded-lg pe-1 hover:bg-slate-100 dark:hover:bg-slate-900">
                              <button
                                type="button"
                                onClick={() => toggleSemester(sem.id)}
                                aria-expanded={isSemOpen}
                                className="flex min-w-0 flex-1 items-center gap-1.5 px-2 py-1.5 text-start text-xs font-medium text-slate-600 dark:text-slate-300"
                              >
                                {isSemOpen ? (
                                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                                ) : (
                                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400 rtl:rotate-180" aria-hidden="true" />
                                )}
                                <span className="truncate">{sem.name}</span>
                                <span className="ms-auto font-mono text-[10px] text-slate-400 tabular-nums">
                                  {subjects.length}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onSetActiveSemester(sem.id)}
                                title={isActiveSem ? t('activeSemesterOnHome') : t('setActiveSemester')}
                                aria-label={isActiveSem ? t('activeSemesterOnHome') : t('setActiveSemester')}
                                className={`rounded p-1 transition-colors ${
                                  isActiveSem
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-slate-400 hover:bg-slate-200 hover:text-amber-600 dark:hover:bg-slate-800'
                                }`}
                              >
                                <Star
                                  className={`h-3 w-3 ${isActiveSem ? 'fill-current' : ''}`}
                                  aria-hidden="true"
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setExpandedSemesters((p) => new Set(p).add(sem.id));
                                  onAddSubject(sem.id);
                                }}
                                title={t('addSubject')}
                                aria-label={t('addSubject')}
                                className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-blue-700 dark:hover:bg-slate-800 dark:hover:text-blue-400"
                              >
                                <Plus className="h-3 w-3" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setOpenMenuId(openMenuId === semMenuKey ? null : semMenuKey)}
                                aria-label={sem.name}
                                className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                              >
                                <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>

                            {openMenuId === semMenuKey && (
                              <div className="absolute end-2 top-7 z-40 w-48 rounded-xl border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onSetActiveSemester(sem.id);
                                  }}
                                  className="flex w-full items-center gap-2 px-3 py-1.5 text-start text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                                >
                                  <Star className="h-3.5 w-3.5" aria-hidden="true" /> {t('setActiveSemester')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onAddSubject(sem.id);
                                  }}
                                  className="flex w-full items-center gap-2 px-3 py-1.5 text-start text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                                >
                                  <Plus className="h-3.5 w-3.5" aria-hidden="true" /> {t('addSubject')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onRenameSemester(sem);
                                  }}
                                  className="flex w-full items-center gap-2 px-3 py-1.5 text-start text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                                >
                                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> {t('renameSemester')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onMoveSemester(sem);
                                  }}
                                  className="flex w-full items-center gap-2 px-3 py-1.5 text-start text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                                >
                                  <MoveRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" /> {t('moveToGrade')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onDeleteSemester(sem);
                                  }}
                                  className="flex w-full items-center gap-2 px-3 py-1.5 text-start text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> {t('deleteSemester')}
                                </button>
                              </div>
                            )}

                            {isSemOpen && (
                              <ul className="mt-0.5 space-y-0.5 ps-4">
                                {subjects.map((sub, sIdx) => {
                                  const isActiveSub =
                                    activeView === 'subject' && activeSubjectId === sub.id;
                                  const eCount = getSubjectExams(workspace, sub.id).length;
                                  const subMenuKey = `sub-${sub.id}`;
                                  return (
                                    <li key={sub.id} className="relative">
                                      <div
                                        className={`flex items-center rounded-lg pe-1 transition-colors ${
                                          isActiveSub
                                            ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900'
                                        }`}
                                      >
                                        <button
                                          type="button"
                                          onClick={() =>
                                            closeMenusAndNavigate(() => onSelectSubject(sub.id))
                                          }
                                          className="flex min-w-0 flex-1 items-center justify-between gap-2 px-2 py-1.5 text-start text-xs font-medium"
                                        >
                                          <span className="truncate">{sub.name}</span>
                                          <span dir="ltr" className="shrink-0 font-mono text-[10px] opacity-70 tabular-nums">
                                            {eCount}E
                                          </span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setOpenMenuId(openMenuId === subMenuKey ? null : subMenuKey)
                                          }
                                          aria-label={sub.name}
                                          className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                                        >
                                          <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                                        </button>
                                      </div>

                                      {openMenuId === subMenuKey && (
                                        <div className="absolute end-2 top-7 z-40 w-44 rounded-xl border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setOpenMenuId(null);
                                              onEditSubject(sub);
                                            }}
                                            className="flex w-full items-center gap-2 px-3 py-1.5 text-start text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                                          >
                                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> {t('editDetails')}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setOpenMenuId(null);
                                              onMoveSubject(sub);
                                            }}
                                            className="flex w-full items-center gap-2 px-3 py-1.5 text-start text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                                          >
                                            <MoveRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" /> {t('moveToSemester')}
                                          </button>
                                          {sIdx > 0 && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setOpenMenuId(null);
                                                onReorderSubject(sub.id, 'up');
                                              }}
                                              className="flex w-full items-center gap-2 px-3 py-1.5 text-start text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                                            >
                                              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" /> {t('moveUp')}
                                            </button>
                                          )}
                                          {sIdx < subjects.length - 1 && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setOpenMenuId(null);
                                                onReorderSubject(sub.id, 'down');
                                              }}
                                              className="flex w-full items-center gap-2 px-3 py-1.5 text-start text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                                            >
                                              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" /> {t('moveDown')}
                                            </button>
                                          )}
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setOpenMenuId(null);
                                              onDeleteSubject(sub);
                                            }}
                                            className="flex w-full items-center gap-2 px-3 py-1.5 text-start text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                                          >
                                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> {t('deleteSubject')}
                                          </button>
                                        </div>
                                      )}
                                    </li>
                                  );
                                })}
                                {subjects.length === 0 && (
                                  <li className="px-2 py-1 text-[11px] text-slate-400 dark:text-slate-500">
                                    {t('noSubjectsYet')}
                                  </li>
                                )}
                              </ul>
                            )}
                          </li>
                        );
                      })}
                      {semesters.length === 0 && (
                        <li className="px-2 py-1 text-[11px] text-slate-400 dark:text-slate-500">
                          {t('noSemesters')}
                        </li>
                      )}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Footer: Account chip + language + theme toggle */}
      <div className="shrink-0 space-y-2 border-t border-slate-200 p-3 dark:border-slate-800">
        {authUser ? (
          <button
            type="button"
            onClick={() => closeMenusAndNavigate(() => onSelectView('settings'))}
            className="flex w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-start text-xs hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800"
          >
            {authUser.photoURL ? (
              <img
                src={authUser.photoURL}
                alt=""
                referrerPolicy="no-referrer"
                className="h-6 w-6 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[11px] font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                {authUser.displayName.charAt(0).toUpperCase()}
              </span>
            )}
            <span className="min-w-0 flex-1 truncate font-medium text-slate-800 dark:text-slate-200">
              {authUser.displayName}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onSignIn();
            }}
            className="flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
            {t('signInWithGoogle')}
          </button>
        )}

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={toggleLang}
            aria-label={lang === 'en' ? t('switchToArabic') : t('switchToEnglish')}
            className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Languages className="h-3.5 w-3.5 shrink-0 text-blue-700 dark:text-blue-400" aria-hidden="true" />
            <span>{lang === 'en' ? t('arabic') : t('english')}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
            )}
            <span>{theme === 'dark' ? t('darkMode') : t('lightMode')}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <aside
        aria-label="Desktop workspace navigation"
        className={`hidden shrink-0 border-e border-slate-200 lg:sticky lg:top-0 lg:block lg:h-screen dark:border-slate-800 ${
          collapsed ? 'w-16' : 'w-[272px]'
        }`}
      >
        {collapsed ? collapsedRail : expandedContent(true)}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace menu"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-[280px] max-w-[85vw] border-e border-slate-200 shadow-2xl dark:border-slate-800">
            {expandedContent(false)}
          </div>
        </div>
      )}
    </>
  );
}
