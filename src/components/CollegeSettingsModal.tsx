import { useEffect } from 'react';
import { X } from 'lucide-react';
import { CollegeGradingConfig } from '../types/exam';
import { CollegeSettingsPanel } from './CollegeSettingsPanel';
import { useLanguage } from '../i18n/LanguageContext';

interface CollegeSettingsModalProps {
  collegeConfig: CollegeGradingConfig;
  ungradedSubjectCount: number;
  onClose: () => void;
  onSave: (nextConfig: CollegeGradingConfig, applyToUngraded: boolean) => void;
}

export function CollegeSettingsModal({
  collegeConfig,
  ungradedSubjectCount,
  onClose,
  onSave,
}: CollegeSettingsModalProps) {
  const { t } = useLanguage();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="college-settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="my-6 flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h2
            id="college-settings-modal-title"
            className="text-lg font-bold text-slate-900 dark:text-slate-100"
          >
            {t('collegeSettings')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('closeCollegeSettings')}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <CollegeSettingsPanel
            compact
            collegeConfig={collegeConfig}
            ungradedSubjectCount={ungradedSubjectCount}
            onCancel={onClose}
            onSave={(nextConfig, applyToUngraded) => {
              onSave(nextConfig, applyToUngraded);
              onClose();
            }}
          />
        </div>
      </div>
    </div>
  );
}
