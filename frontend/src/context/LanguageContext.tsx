'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

export type Lang = 'en' | 'hi';

const DICTIONARY: Record<string, { en: string; hi: string }> = {
  // Navigation
  nav_dayboard: { en: 'Day Board', hi: 'दैनिक बोर्ड' },
  nav_missed: { en: 'Missed Dates', hi: 'छूटी हुई तारीखें' },
  nav_cases: { en: 'Case Register', hi: 'केस रजिस्टर' },
  nav_clients: { en: 'Clients', hi: 'मुवक्किल (क्लाइंट)' },
  nav_fees: { en: 'Fee Ledger', hi: 'फीस बहीखाता' },
  nav_calendar: { en: 'Calendar & Tasks', hi: 'कैलेंडर व कार्य' },
  nav_import: { en: 'Import Old Data', hi: 'पुराना डेटा इम्पोर्ट' },
  nav_handbook: { en: 'Handbook', hi: 'हैंडबुक' },
  nav_profile: { en: 'My Profile', hi: 'मेरी प्रोफ़ाइल' },
  nav_settings: { en: 'Chamber & Backup', hi: 'चैंबर व बैकअप' },
  sign_out: { en: 'Sign Out', hi: 'लॉग आउट' },

  // Common actions
  add_case: { en: 'Add Case', hi: 'नया केस जोड़ें' },
  print_cause_list: { en: 'Print Cause List', hi: 'कॉज लिस्ट प्रिंट करें' },
  today: { en: 'Today', hi: 'आज' },
  tomorrow: { en: 'Tomorrow', hi: 'कल' },
  save: { en: 'Save', hi: 'सहेजें' },
  cancel: { en: 'Cancel', hi: 'रद्द करें' },
  delete: { en: 'Delete', hi: 'हटाएं' },
  open_update: { en: 'Open & Update', hi: 'खोलें व अपडेट करें' },

  // Day Board
  dayboard_title: { en: 'Day Board & Cause List', hi: 'दैनिक बोर्ड एवं कॉज लिस्ट' },
  todays_hearings: { en: "Today's Hearings", hi: 'आज की सुनवाई' },
  tomorrows_hearings: { en: "Tomorrow's Hearings", hi: 'कल की सुनवाई' },
  active_cases: { en: 'Active Cases', hi: 'चालू मामले' },
  missed_dates: { en: 'Missed Dates', hi: 'छूटी तारीखें' },
  pending_fees: { en: 'Pending Fees', hi: 'बकाया फीस' },
  pending_tasks: { en: 'Pending Tasks', hi: 'लंबित कार्य' },

  // Missed Dates
  missed_title: { en: 'Missed Dates', hi: 'छूटी हुई तारीखें (पेंडिंग)' },
  missed_subtitle: {
    en: 'Pending cases whose next hearing date has passed without an update.',
    hi: 'वे सभी लंबित मामले जिनकी अगली तारीख निकल चुकी है और अपडेट बाकी है।'
  },

  // Import
  import_title: { en: 'Import Old Cases & Hearings', hi: 'पुराने केस व सुनवाई इम्पोर्ट करें' },
  import_subtitle: {
    en: 'Upload an Excel (.xlsx) or CSV file with preview, row-wise validation, and duplicate detection.',
    hi: 'प्रीव्यू, त्रुटि जांच और डुप्लिकेट पहचान के साथ Excel या CSV फ़ाइल अपलोड करें।'
  }
};

interface LanguageContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en');

  useEffect(() => {
    const saved = localStorage.getItem('nl_lang');
    if (saved === 'en' || saved === 'hi') setLangState(saved);
  }, []);

  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem('nl_lang', l);
  };

  const t = (key: string) => {
    const entry = DICTIONARY[key];
    if (!entry) return key;
    return entry[lang] || entry.en;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}
