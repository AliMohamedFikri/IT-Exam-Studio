import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronDown,
  ChevronRight,
  FolderPlus,
  Globe,
  History,
  LayoutDashboard,
  LogIn,
  Moon,
  MoreHorizontal,
  MoveRight,
  Pencil,
  Plus,
  Settings,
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
} from '../utils/workspaceStore';

interface WorkspaceSidebarProps {
  workspace: WorkspaceState;
  activeView: WorkspaceView;
  activeSubjectId: string | null;
  theme: 'light' | 'dark';
  mobileOpen: boolean;
  authUser: { uid: string; displayName: string; photoURL?: string } | null;
  onSignIn: () => void;
  onCloseMobile: () => void;
  onToggleTheme: () => void;
  onSelectView: (view: WorkspaceView) => void;
  onSelectSubject: (subjectId: string) => void;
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
  mobileOpen,
  authUser,
  onSignIn,
  onCloseMobile,
  onToggleTheme,
  onSelectView,
  onSelectSubject,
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
  const [expandedGrades, setExpandedGrades] = useState<Set<string>>(
    () => new Set(['grade-4']),
  );
  const [expandedSemesters, setExpandedSemesters] = useState<Set<string>>(
    () => new Set(['sem-4-1']),
  );
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Auto-expand parent Grade & Semester whenever activeSubjectId changes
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

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white text-slate-800 dark:bg-slate-950 dark:text-slate-200">
      {/* Brand header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
        <button
          type="button"
          onClick={() => closeMenusAndNavigate(() => onSelectView('dashboard'))}
          className="font-display flex items-center gap-2 whitespace-nowrap text-base font-bold tracking-tight text-slate-900 hover:text-blue-700 dark:text-slate-100 dark:hover:text-blue-400"
        >
          <BookOpen className="h-5 w-5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
          IT Exam Studio
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Primary Workspace & Community Links */}
      <nav aria-label="Workspace navigation" className="space-y-1 border-b border-slate-200 p-3 dark:border-slate-800">
        {(
          [
            { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
            { id: 'history', label: 'Attempt History', icon: History },
            { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
            { id: 'pool', label: 'Global Pool', icon: Globe },
            { id: 'settings', label: 'Settings', icon: Settings },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => closeMenusAndNavigate(() => onSelectView(item.id))}
              aria-current={isActive ? 'page' : undefined}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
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
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Subjects
          </span>
          <button
            type="button"
            onClick={() => {
              setOpenMenuId(null);
              onAddGrade();
            }}
            title="Add Grade"
            aria-label="Add Grade"
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Grade
          </button>
        </div>

        <ul className="space-y-1">
          {grades.map((grade, gIdx) => {
            const isGradeOpen = expandedGrades.has(grade.id);
            const semesters = getSemestersByGrade(workspace, grade.id);
            const menuKey = `g-${grade.id}`;
            return (
              <li key={grade.id} className="relative">
                <div className="group flex items-center rounded-lg pr-1 hover:bg-slate-100 dark:hover:bg-slate-900">
                  <button
                    type="button"
                    onClick={() => toggleGrade(grade.id)}
                    aria-expanded={isGradeOpen}
                    className="flex min-w-0 flex-1 items-center gap-1.5 px-2 py-1.5 text-left text-sm font-semibold text-slate-800 dark:text-slate-200"
                  >
                    {isGradeOpen ? (
                      <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                    )}
                    <span className="truncate">{grade.name}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenMenuId(openMenuId === menuKey ? null : menuKey)}
                    aria-label={`Actions for ${grade.name}`}
                    className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                {openMenuId === menuKey && (
                  <div className="absolute right-2 top-8 z-40 w-44 rounded-xl border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuId(null);
                        setExpandedGrades((p) => new Set(p).add(grade.id));
                        onAddSemester(grade.id);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" /> Add Semester
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuId(null);
                        onRenameGrade(grade);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Rename Grade
                    </button>
                    {gIdx > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null);
                          onReorderGrade(grade.id, 'up');
                        }}
                        className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" /> Move Up
                      </button>
                    )}
                    {gIdx < grades.length - 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null);
                          onReorderGrade(grade.id, 'down');
                        }}
                        className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" /> Move Down
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuId(null);
                        onDeleteGrade(grade);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete Grade
                    </button>
                  </div>
                )}

                {isGradeOpen && (
                  <ul className="mt-0.5 space-y-0.5 pl-4">
                    {semesters.map((sem) => {
                      const isSemOpen = expandedSemesters.has(sem.id);
                      const subjects = getSubjectsBySemester(workspace, sem.id);
                      const semMenuKey = `sem-${sem.id}`;
                      return (
                        <li key={sem.id} className="relative">
                          <div className="group flex items-center rounded-lg pr-1 hover:bg-slate-100 dark:hover:bg-slate-900">
                            <button
                              type="button"
                              onClick={() => toggleSemester(sem.id)}
                              aria-expanded={isSemOpen}
                              className="flex min-w-0 flex-1 items-center gap-1.5 px-2 py-1.5 text-left text-xs font-medium text-slate-600 dark:text-slate-300"
                            >
                              {isSemOpen ? (
                                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                              )}
                              <span className="truncate">{sem.name}</span>
                              <span className="ml-auto font-mono text-[10px] text-slate-400 tabular-nums">
                                {subjects.length}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setExpandedSemesters((p) => new Set(p).add(sem.id));
                                onAddSubject(sem.id);
                              }}
                              title={`Add subject to ${grade.name} ${sem.name}`}
                              aria-label={`Add subject to ${grade.name} ${sem.name}`}
                              className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-blue-700 dark:hover:bg-slate-800 dark:hover:text-blue-400"
                            >
                              <Plus className="h-3 w-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setOpenMenuId(openMenuId === semMenuKey ? null : semMenuKey)}
                              aria-label={`Actions for ${grade.name} ${sem.name}`}
                              className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                            >
                              <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          {openMenuId === semMenuKey && (
                            <div className="absolute right-2 top-7 z-40 w-44 rounded-xl border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  onAddSubject(sem.id);
                                }}
                                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                              >
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add Subject
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  onRenameSemester(sem);
                                }}
                                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Rename Semester
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  onMoveSemester(sem);
                                }}
                                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                              >
                                <MoveRight className="h-3.5 w-3.5" aria-hidden="true" /> Move to Grade…
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  onDeleteSemester(sem);
                                }}
                                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete Semester
                              </button>
                            </div>
                          )}

                          {isSemOpen && (
                            <ul className="mt-0.5 space-y-0.5 pl-4">
                              {subjects.map((sub, sIdx) => {
                                const isActiveSub =
                                  activeView === 'subject' && activeSubjectId === sub.id;
                                const eCount = getSubjectExams(workspace, sub.id).length;
                                const subMenuKey = `sub-${sub.id}`;
                                return (
                                  <li key={sub.id} className="relative">
                                    <div
                                      className={`flex items-center rounded-lg pr-1 transition-colors ${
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
                                        className="flex min-w-0 flex-1 items-center justify-between gap-2 px-2 py-1.5 text-left text-xs font-medium"
                                      >
                                        <span className="truncate">{sub.name}</span>
                                        <span className="shrink-0 font-mono text-[10px] opacity-70 tabular-nums">
                                          {eCount}E
                                        </span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setOpenMenuId(openMenuId === subMenuKey ? null : subMenuKey)
                                        }
                                        aria-label={`Actions for ${sub.name}`}
                                        className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                                      >
                                        <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                                      </button>
                                    </div>

                                    {openMenuId === subMenuKey && (
                                      <div className="absolute right-2 top-7 z-40 w-44 rounded-xl border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenMenuId(null);
                                            onEditSubject(sub);
                                          }}
                                          className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                                        >
                                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit Details
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenMenuId(null);
                                            onMoveSubject(sub);
                                          }}
                                          className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                                        >
                                          <MoveRight className="h-3.5 w-3.5" aria-hidden="true" /> Move to Semester…
                                        </button>
                                        {sIdx > 0 && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setOpenMenuId(null);
                                              onReorderSubject(sub.id, 'up');
                                            }}
                                            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                                          >
                                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" /> Move Up
                                          </button>
                                        )}
                                        {sIdx < subjects.length - 1 && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setOpenMenuId(null);
                                              onReorderSubject(sub.id, 'down');
                                            }}
                                            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                                          >
                                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" /> Move Down
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenMenuId(null);
                                            onDeleteSubject(sub);
                                          }}
                                          className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete Subject
                                        </button>
                                      </div>
                                    )}
                                  </li>
                                );
                              })}
                              {subjects.length === 0 && (
                                <li className="px-2 py-1 text-[11px] text-slate-400 dark:text-slate-500">
                                  No subjects yet
                                </li>
                              )}
                            </ul>
                          )}
                        </li>
                      );
                    })}
                    {semesters.length === 0 && (
                      <li className="px-2 py-1 text-[11px] text-slate-400 dark:text-slate-500">
                        No semesters
                      </li>
                    )}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {/* Footer: Account chip + theme toggle */}
      <div className="shrink-0 space-y-2 border-t border-slate-200 p-3 dark:border-slate-800">
        {authUser ? (
          <button
            type="button"
            onClick={() => closeMenusAndNavigate(() => onSelectView('settings'))}
            className="flex w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-left text-xs hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800"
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
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
            Sign in with Google
          </button>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <span>{theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>
          {theme === 'dark' ? (
            <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
          ) : (
            <Moon className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-[268px] shrink-0 border-r border-slate-200 lg:sticky lg:top-0 lg:block lg:h-screen dark:border-slate-800">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Workspace menu">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-[280px] max-w-[85vw] border-r border-slate-200 shadow-2xl dark:border-slate-800">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
