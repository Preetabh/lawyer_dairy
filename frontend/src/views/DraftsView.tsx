import { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { CustomSelect } from '@/components/CustomSelect';
import {
  CourtApplicationGenerator,
  type GeneratorCaseData
} from '@/components/CourtApplicationGenerator';
import { useLanguage } from '@/context/LanguageContext';
import { useSearchParams } from '@/lib/navigation';
import { apiFetch } from '@/lib/api';

export default function DraftsView() {
  const { lang } = useLanguage();
  const isHi = lang === 'hi';
  const params = useSearchParams();
  const initialCaseId = params.get('caseId') || '';

  const [cases, setCases] = useState<GeneratorCaseData[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState(initialCaseId);

  useEffect(() => {
    apiFetch<{ cases: GeneratorCaseData[] }>('/cases')
      .then((d) => setCases(d.cases || []))
      .catch(() => setCases([]));
  }, []);

  const selectedCase = cases.find((c) => c._id === selectedCaseId) || null;

  return (
    <AppShell>
      <div className="space-y-4">
        <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="nl-page-title">
              {isHi ? 'त्वरित कोर्ट ड्राफ़्ट' : 'Quick Court Drafts'}
            </h1>
            <p className="text-xs sm:text-sm text-[#4B5563]">
              {isHi
                ? 'किसी भी केस से ऑटो-फिल करें या नया हिंदी / अंग्रेज़ी प्रार्थना पत्र तैयार करें।'
                : 'Auto-fill from any saved case or draft a standalone Hindi / English court application.'}
            </p>
          </div>
          <div className="w-full sm:w-80">
            <CustomSelect
              label={isHi ? 'केस चुनें (वैकल्पिक)' : 'Select Case (Optional)'}
              searchable
              value={selectedCaseId}
              onChange={setSelectedCaseId}
              options={[
                { value: '', label: isHi ? '— खाली ड्राफ़्ट (Standalone) —' : '— Standalone Blank Draft —' },
                ...cases.map((c) => ({
                  value: c._id || '',
                  label: `${c.caseNumber || ''} · ${c.title || ''}`
                }))
              ]}
            />
          </div>
        </div>

        <CourtApplicationGenerator
          caseData={selectedCase}
          initialLang={isHi ? 'hi' : 'en'}
          embedded
        />
      </div>
    </AppShell>
  );
}

