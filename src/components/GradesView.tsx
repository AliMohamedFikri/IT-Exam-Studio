import { Subject, SubjectGradeConfig, WorkspaceState } from '../types/exam';
import { GradeStatusSection } from './GradeStatusSection';

interface GradesViewProps {
  workspace: WorkspaceState;
  onSelectActiveSemester: (semesterId: string) => void;
  onOpenCollegeSettings: () => void;
  onAddGrade: () => void;
  onAddSemester: (gradeId: string) => void;
  onAddSubject: (semesterId: string) => void;
  onOpenSubject: (subjectId: string, tab?: 'grades' | 'exams') => void;
  onUpdateGradeConfig: (
    subjectId: string,
    updater: (prev: SubjectGradeConfig, subject: Subject) => {
      gradeConfig: SubjectGradeConfig;
      creditHours?: number;
    },
  ) => void;
  onResetSubjectGrade: (subjectId: string) => void;
}

export function GradesView({
  workspace,
  onSelectActiveSemester,
  onOpenCollegeSettings,
  onAddGrade,
  onAddSemester,
  onAddSubject,
  onOpenSubject,
  onUpdateGradeConfig,
  onResetSubjectGrade,
}: GradesViewProps) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <GradeStatusSection
        workspace={workspace}
        onSelectActiveSemester={onSelectActiveSemester}
        onOpenCollegeSettings={onOpenCollegeSettings}
        onAddGrade={onAddGrade}
        onAddSemester={onAddSemester}
        onAddSubject={onAddSubject}
        onOpenSubject={onOpenSubject}
        onUpdateGradeConfig={onUpdateGradeConfig}
        onResetSubjectGrade={onResetSubjectGrade}
      />
    </div>
  );
}
