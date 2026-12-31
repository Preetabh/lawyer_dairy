export type TemplateLang = 'hi' | 'en';

export interface TemplateFieldDef {
  key: string;
  labelEn: string;
  labelHi: string;
  placeholderEn: string;
  placeholderHi: string;
  multiline?: boolean;
  type?: 'text' | 'date' | 'number';
  isCore?: boolean;
}

export interface CourtApplicationTemplate {
  id:
    | 'hajiri_maafi'
    | 'adjournment'
    | 'certified_copy'
    | 'memo_appearance'
    | 'talbana'
    | 'simple_bail';
  titleEn: string;
  titleHi: string;
  subtitleEn: string;
  subtitleHi: string;
  extraFields: TemplateFieldDef[];
  content: {
    en: {
      courtHeader: string;
      caseMeta: string;
      partyTop: string;
      versusLabel: string;
      partyBottom: string;
      subject: string;
      body: string;
      prayer: string;
      footerLeft: string;
      footerRight: string;
    };
    hi: {
      courtHeader: string;
      caseMeta: string;
      partyTop: string;
      versusLabel: string;
      partyBottom: string;
      subject: string;
      body: string;
      prayer: string;
      footerLeft: string;
      footerRight: string;
    };
  };
}

export const CORE_FIELD_DEFS: TemplateFieldDef[] = [
  {
    key: 'court_name',
    labelEn: 'Court Name',
    labelHi: 'न्यायालय का नाम',
    placeholderEn: 'e.g. Chief Judicial Magistrate, Tis Hazari',
    placeholderHi: 'जैसे: मुख्य न्यायिक मजिस्ट्रेट, तीस हज़ारी',
    isCore: true
  },
  {
    key: 'case_number',
    labelEn: 'Case Number',
    labelHi: 'मुक़दमा / वाद संख्या',
    placeholderEn: 'e.g. CS 412',
    placeholderHi: 'जैसे: सीएस 412',
    isCore: true
  },
  {
    key: 'case_year',
    labelEn: 'Case Year',
    labelHi: 'वर्ष',
    placeholderEn: 'e.g. 2026',
    placeholderHi: 'जैसे: 2026',
    isCore: true
  },
  {
    key: 'client_name',
    labelEn: 'Client / Applicant Name',
    labelHi: 'प्रार्थी / मुवक्किल का नाम',
    placeholderEn: 'Full name',
    placeholderHi: 'पूरा नाम',
    isCore: true
  },
  {
    key: 'father_name',
    labelEn: 'Father / Husband Name',
    labelHi: 'पिता / पति का नाम',
    placeholderEn: 'S/o or W/o ...',
    placeholderHi: 'पुत्र / पत्नी ...',
    isCore: true
  },
  {
    key: 'opponent_name',
    labelEn: 'Opposite Party Name',
    labelHi: 'विपक्षी पक्षकार / राज्य',
    placeholderEn: 'e.g. State / Respondent Name',
    placeholderHi: 'जैसे: उत्तर प्रदेश सरकार / विपक्षी',
    isCore: true
  },
  {
    key: 'police_station',
    labelEn: 'Police Station (P.S.)',
    labelHi: 'थाना (Police Station)',
    placeholderEn: 'e.g. P.S. Civil Lines',
    placeholderHi: 'जैसे: सिविल लाइंस',
    isCore: true
  },
  {
    key: 'under_sections',
    labelEn: 'Under Sections / Act',
    labelHi: 'धाराएँ / अधिनियम',
    placeholderEn: 'e.g. Sec. 138 NI Act / 420 IPC',
    placeholderHi: 'जैसे: धारा 138 एन.आई. एक्ट / 420 भा.दं.सं.',
    isCore: true
  },
  {
    key: 'advocate_name',
    labelEn: 'Advocate Name',
    labelHi: 'अधिवक्ता का नाम',
    placeholderEn: 'Adv. Full Name',
    placeholderHi: 'अधिवक्ता का पूरा नाम',
    isCore: true
  },
  {
    key: 'advocate_enrolment_no',
    labelEn: 'Enrolment / Bar Council No.',
    labelHi: 'पंजीयन / बार काउंसिल नं.',
    placeholderEn: 'e.g. D/1842/2014',
    placeholderHi: 'जैसे: UP/1842/2014',
    isCore: true
  },
  {
    key: 'current_date',
    labelEn: 'Date',
    labelHi: 'दिनांक',
    placeholderEn: 'DD MMM YYYY',
    placeholderHi: 'दिनांक',
    isCore: true
  }
];

export const COURT_TEMPLATES: CourtApplicationTemplate[] = [
  {
    id: 'hajiri_maafi',
    titleEn: 'Hajiri Maafi (Exemption from Personal Appearance)',
    titleHi: 'हाज़िरी माफ़ी प्रार्थना पत्र',
    subtitleEn: 'Application under Section 205/317 Cr.P.C. (BNSS 228/355) for exemption',
    subtitleHi: 'व्यक्तिगत उपस्थिति से छूट हेतु प्रार्थना पत्र',
    extraFields: [
      {
        key: 'reason',
        labelEn: 'Reason for Absence',
        labelHi: 'अनुपस्थिति का कारण',
        placeholderEn: 'e.g. sudden ill health / urgent family work / out of station',
        placeholderHi: 'जैसे: अचानक अस्वस्थता / अति आवश्यक पारिवारिक कार्य',
        multiline: true
      }
    ],
    content: {
      en: {
        courtHeader: 'IN THE COURT OF {{court_name}}',
        caseMeta: 'Case No.: {{case_number}} / {{case_year}}\nUnder Sections: {{under_sections}}\nP.S.: {{police_station}}',
        partyTop: '{{client_name}}\nS/o {{father_name}}',
        versusLabel: 'Versus',
        partyBottom: '{{opponent_name}}',
        subject: 'APPLICATION FOR EXEMPTION FROM PERSONAL APPEARANCE (HAJIRI MAAFI)',
        body: `Most Respectfully Showeth:

1. That the above-noted matter is fixed today, i.e., {{current_date}}, before this Hon'ble Court.

2. That the Applicant / Accused {{client_name}}, S/o {{father_name}}, is unable to appear personally before this Hon'ble Court today on account of {{reason}}.

3. That the absence of the Applicant is neither intentional nor deliberate, and the Applicant is duly represented today through his/her Counsel.

4. That the Applicant undertakes to remain personally present on the next date of hearing fixed by this Hon'ble Court and shall not seek any undue delay.`,
        prayer: `PRAYER

It is, therefore, most respectfully prayed that this Hon'ble Court may kindly be pleased to exempt the personal appearance of the Applicant {{client_name}} for today only, in the interest of justice.`,
        footerLeft: 'Date: {{current_date}}',
        footerRight: 'Through Counsel\n\n{{advocate_name}}\nAdvocate\nEnrolment No.: {{advocate_enrolment_no}}'
      },
      hi: {
        courtHeader: 'माननीय न्यायालय {{court_name}}',
        caseMeta: 'मुक़दमा संख्या: {{case_number}} / {{case_year}}\nधारा: {{under_sections}}\nथाना: {{police_station}}',
        partyTop: '{{client_name}}\nपुत्र/पत्नी {{father_name}}',
        versusLabel: 'बनाम',
        partyBottom: '{{opponent_name}}',
        subject: 'विषय: व्यक्तिगत उपस्थिति से छूट (हाज़िरी माफ़ी) हेतु प्रार्थना पत्र',
        body: `महोदय,

सविनय निवेदन निम्न प्रकार है कि:

1. यह कि उपरोक्त वाद आज दिनांक {{current_date}} को माननीय न्यायालय में सुनवाई हेतु नियत है।

2. यह कि प्रार्थी / अभियुक्त {{client_name}} पुत्र/पत्नी {{father_name}} आज {{reason}} के कारण माननीय न्यायालय में व्यक्तिगत रूप से उपस्थित होने में असमर्थ है।

3. यह कि प्रार्थी की अनुपस्थिति जानबूझकर नहीं है तथा आज प्रार्थी अपने अधिवक्ता के माध्यम से न्यायालय में उपस्थित है।

4. यह कि प्रार्थी वचन देता है कि वह आगामी नियत तिथि पर माननीय न्यायालय में अवश्य व्यक्तिगत रूप से उपस्थित होगा।`,
        prayer: `प्रार्थना

अतः माननीय न्यायालय से करबद्ध प्रार्थना है कि न्यायहित में आज दिनांक {{current_date}} के लिए प्रार्थी {{client_name}} की व्यक्तिगत उपस्थिति माफ़ (हाज़िरी माफ़ी) करने की कृपा करें।`,
        footerLeft: 'दिनांक: {{current_date}}',
        footerRight: 'प्रार्थी द्वारा अधिवक्ता\n\n{{advocate_name}}\nअधिवक्ता\nपंजीयन संख्या: {{advocate_enrolment_no}}'
      }
    }
  },
  {
    id: 'adjournment',
    titleEn: 'Adjournment Application (Tareekh Badhane Ki Arzi)',
    titleHi: 'तारीख़ बढ़ाने / स्थगन प्रार्थना पत्र',
    subtitleEn: 'Request for short adjournment and fresh date of hearing',
    subtitleHi: 'सुनवाई स्थगित कर अगली तिथि नियत करने हेतु प्रार्थना पत्र',
    extraFields: [
      {
        key: 'reason',
        labelEn: 'Ground / Reason for Adjournment',
        labelHi: 'स्थगन का कारण',
        placeholderEn: 'e.g. counsel busy in another court / awaiting vital documents',
        placeholderHi: 'जैसे: अधिवक्ता का अन्य न्यायालय में व्यस्त होना / आवश्यक दस्तावेज़ प्रतीक्षित होना',
        multiline: true
      }
    ],
    content: {
      en: {
        courtHeader: 'IN THE COURT OF {{court_name}}',
        caseMeta: 'Case No.: {{case_number}} / {{case_year}}\nUnder Sections: {{under_sections}}\nP.S.: {{police_station}}',
        partyTop: '{{client_name}}\nS/o {{father_name}}',
        versusLabel: 'Versus',
        partyBottom: '{{opponent_name}}',
        subject: 'APPLICATION FOR ADJOURNMENT',
        body: `Most Respectfully Showeth:

1. That the above-titled case is listed today, i.e., {{current_date}}, before this Hon'ble Court.

2. That the Applicant / Party seeks a short adjournment in the present matter because {{reason}}.

3. That this application is filed bona fide and in the interest of justice, and not with any intention to delay the proceedings.

4. That no prejudice shall be caused to the opposite party if a short date is graciously granted.`,
        prayer: `PRAYER

It is, therefore, most respectfully prayed that this Hon'ble Court may kindly be pleased to adjourn the matter today and fix another convenient short date for further proceedings.`,
        footerLeft: 'Date: {{current_date}}',
        footerRight: 'Applicant / Counsel\n\n{{advocate_name}}\nAdvocate\nEnrolment No.: {{advocate_enrolment_no}}'
      },
      hi: {
        courtHeader: 'माननीय न्यायालय {{court_name}}',
        caseMeta: 'मुक़दमा संख्या: {{case_number}} / {{case_year}}\nधारा: {{under_sections}}\nथाना: {{police_station}}',
        partyTop: '{{client_name}}\nपुत्र/पत्नी {{father_name}}',
        versusLabel: 'बनाम',
        partyBottom: '{{opponent_name}}',
        subject: 'विषय: सुनवाई स्थगित कर अगली तिथि नियत करने हेतु प्रार्थना पत्र',
        body: `महोदय,

सविनय निवेदन निम्न प्रकार है कि:

1. यह कि उपरोक्त वाद आज दिनांक {{current_date}} को माननीय न्यायालय के समक्ष सुनवाई हेतु नियत है।

2. यह कि आज {{reason}} के कारण प्रार्थी इस मामले में सुनवाई हेतु तैयार नहीं है।

3. यह कि यह प्रार्थना पत्र सद्भावपूर्वक व न्यायहित में प्रस्तुत किया जा रहा है, न कि कार्यवाही को विलंबित करने के उद्देश्य से।

4. यह कि यदि अल्प समय की अगली तिथि प्रदान की जाती है तो विपक्षी पक्ष को कोई अपूरणीय क्षति नहीं होगी।`,
        prayer: `प्रार्थना

अतः माननीय न्यायालय से प्रार्थना है कि न्यायहित में आज की कार्यवाही स्थगित करते हुए अग्रिम कार्यवाही हेतु कोई अन्य निकट की तिथि नियत करने की कृपा करें।`,
        footerLeft: 'दिनांक: {{current_date}}',
        footerRight: 'द्वारा अधिवक्ता\n\n{{advocate_name}}\nअधिवक्ता\nपंजीयन संख्या: {{advocate_enrolment_no}}'
      }
    }
  },
  {
    id: 'certified_copy',
    titleEn: 'Certified Copy Application (Nakal Prapti)',
    titleHi: 'नकल प्राप्ति प्रार्थना पत्र (सर्टिफाइड कॉपी)',
    subtitleEn: 'Application for urgent or ordinary certified copy of order/document',
    subtitleHi: 'आदेश / दस्तावेज़ की प्रमाणित प्रतिलिपि प्राप्त करने हेतु',
    extraFields: [
      {
        key: 'order_date',
        labelEn: 'Date of Order / Judgment',
        labelHi: 'आदेश / निर्णय की दिनांक',
        placeholderEn: 'DD-MM-YYYY',
        placeholderHi: 'दिन-माह-वर्ष',
        type: 'date'
      },
      {
        key: 'copy_details',
        labelEn: 'Document / Copy Description',
        labelHi: 'आवश्यक दस्तावेज़ / नकल का विवरण',
        placeholderEn: 'e.g. Certified copy of Order Sheet dated ... / Judgment',
        placeholderHi: 'जैसे: आदेश पत्रक / अंतिम निर्णय / चार्जशीट की प्रमाणित प्रति',
        multiline: true
      },
      {
        key: 'urgency_type',
        labelEn: 'Delivery Type (Urgent / Ordinary)',
        labelHi: 'प्रकार (अर्जेंट / साधारण)',
        placeholderEn: 'Urgent / Ordinary',
        placeholderHi: 'अर्जेंट / साधारण'
      }
    ],
    content: {
      en: {
        courtHeader: 'BEFORE THE COPYING AGENCY / COURT OF {{court_name}}',
        caseMeta: 'Case No.: {{case_number}} / {{case_year}}\nUnder Sections: {{under_sections}}\nP.S.: {{police_station}}',
        partyTop: '{{client_name}}\nS/o {{father_name}}',
        versusLabel: 'Versus',
        partyBottom: '{{opponent_name}}',
        subject: 'APPLICATION FOR GRANT OF CERTIFIED COPY ({{urgency_type}})',
        body: `Most Respectfully Showeth:

1. That the Applicant {{client_name}}, S/o {{father_name}}, is a party / authorized counsel in the above-mentioned case pending / decided by this Hon'ble Court.

2. That the Applicant urgently requires a certified copy of the following record(s):
   Particulars: {{copy_details}}
   Date of Order / Document: {{order_date}}

3. That the requisite copying fee / court fee stamp is affixed herewith, and the Applicant undertakes to pay any deficit copying charges as assessed by the Copying Agency.

4. Type of Copy Requested: {{urgency_type}}.`,
        prayer: `PRAYER

It is, therefore, respectfully prayed that the Copying Agency / Registry may kindly be directed to supply the certified copy of the aforesaid document(s) at the earliest.`,
        footerLeft: 'Date: {{current_date}}\nCopying Fee / Folio Enclosed',
        footerRight: 'Applicant / Counsel\n\n{{advocate_name}}\nAdvocate\nEnrolment No.: {{advocate_enrolment_no}}'
      },
      hi: {
        courtHeader: 'सेवा में, नकल विभाग / माननीय न्यायालय {{court_name}}',
        caseMeta: 'मुक़दमा संख्या: {{case_number}} / {{case_year}}\nधारा: {{under_sections}}\nथाना: {{police_station}}',
        partyTop: '{{client_name}}\nपुत्र/पत्नी {{father_name}}',
        versusLabel: 'बनाम',
        partyBottom: '{{opponent_name}}',
        subject: 'विषय: प्रमाणित प्रतिलिपि (नकल) प्रदान करने हेतु प्रार्थना पत्र ({{urgency_type}})',
        body: `महोदय,

सविनय निवेदन है कि:

1. यह कि प्रार्थी {{client_name}} पुत्र/पत्नी {{father_name}} उपरोक्त वाद में पक्षकार / अधिकृत अधिवक्ता है।

2. यह कि प्रार्थी को निम्नलिखित अभिलेख की प्रमाणित प्रतिलिपि (सर्टिफाइड कॉपी) की आवश्यकता है:
   विवरण: {{copy_details}}
   आदेश / दस्तावेज़ दिनांक: {{order_date}}

3. यह कि नकल हेतु आवश्यक कोर्ट फीस टिकट संलग्न है तथा किसी अतिरिक्त शुल्क की देयता पर प्रार्थी तत्काल जमा करने को तैयार है।

4. नकल का प्रकार: {{urgency_type}}।`,
        prayer: `प्रार्थना

अतः श्रीमान से निवेदन है कि कृपया उपरोक्त दस्तावेज़ की प्रमाणित प्रतिलिपि (नकल) शीघ्र प्रदान करने की कृपा करें।`,
        footerLeft: 'दिनांक: {{current_date}}\nकोर्ट फीस स्टाम्प संलग्न',
        footerRight: 'प्रार्थी / अधिवक्ता\n\n{{advocate_name}}\nअधिवक्ता\nपंजीयन संख्या: {{advocate_enrolment_no}}'
      }
    }
  },
  {
    id: 'memo_appearance',
    titleEn: 'Memo of Appearance / Vakalatnama',
    titleHi: 'मेमो ऑफ अपीयरेंस / वकालतनामा',
    subtitleEn: 'Formal filing confirming Advocate appearance on behalf of party',
    subtitleHi: 'अधिवक्ता की उपस्थिति व अधिकार पत्र',
    extraFields: [
      {
        key: 'party_role',
        labelEn: 'Representing As',
        labelHi: 'पक्षकार की भूमिका',
        placeholderEn: 'e.g. Plaintiff / Defendant / Accused / Petitioner',
        placeholderHi: 'जैसे: वादी / प्रतिवादी / अभियुक्त / प्रार्थी'
      }
    ],
    content: {
      en: {
        courtHeader: 'IN THE COURT OF {{court_name}}',
        caseMeta: 'Case No.: {{case_number}} / {{case_year}}\nUnder Sections: {{under_sections}}\nP.S.: {{police_station}}',
        partyTop: '{{client_name}}\nS/o {{father_name}}',
        versusLabel: 'Versus',
        partyBottom: '{{opponent_name}}',
        subject: 'MEMO OF APPEARANCE / VAKALATNAMA',
        body: `Sir / Madam,

I, {{advocate_name}}, Advocate (Enrolment No.: {{advocate_enrolment_no}}), hereby enter my appearance before this Hon'ble Court for and on behalf of the {{party_role}}, {{client_name}}, S/o {{father_name}}, in the above-noted matter.

I have been duly instructed and authorized to appear, plead, act, file applications/replies, receive notices/copies, and conduct the proceedings on behalf of the aforesaid {{party_role}} until a formal Vakalatnama (if not already filed) is placed on record or the appointment is withdrawn in writing.

All acts lawfully done by me in the conduct of this case shall be binding upon the said {{party_role}}.`,
        prayer: `Kindly take this Memo of Appearance / Vakalatnama on record and mark the presence of the undersigned Counsel for the {{party_role}}.`,
        footerLeft: 'Date: {{current_date}}\n\nAccepted by Party:\n\n______________________\n{{client_name}}',
        footerRight: 'Advocate for {{party_role}}\n\n{{advocate_name}}\nAdvocate\nEnrolment No.: {{advocate_enrolment_no}}'
      },
      hi: {
        courtHeader: 'माननीय न्यायालय {{court_name}}',
        caseMeta: 'मुक़दमा संख्या: {{case_number}} / {{case_year}}\nधारा: {{under_sections}}\nथाना: {{police_station}}',
        partyTop: '{{client_name}}\nपुत्र/पत्नी {{father_name}}',
        versusLabel: 'बनाम',
        partyBottom: '{{opponent_name}}',
        subject: 'विषय: मेमो ऑफ अपीयरेंस / वकालतनामा',
        body: `महोदय,

मैं, {{advocate_name}}, अधिवक्ता (पंजीयन संख्या: {{advocate_enrolment_no}}), उपरोक्त वाद में {{party_role}} {{client_name}} पुत्र/पत्नी {{father_name}} की ओर से माननीय न्यायालय में अपनी उपस्थिति (Memo of Appearance / Vakalatnama) प्रस्तुत करता/करती हूँ।

मुझे उक्त {{party_role}} की ओर से पैरवी करने, प्रार्थना पत्र/उत्तर प्रस्तुत करने, नोटिस एवं प्रतिलिपि प्राप्त करने तथा न्यायिक कार्यवाही संचालित करने हेतु विधिवत अधिकृत किया गया है।

इस वाद में मेरे द्वारा किए गए समस्त विधिक कार्य उक्त पक्षकार पर मान्य एवं बाध्यकारी होंगे।`,
        prayer: `अतः निवेदन है कि इस मेमो ऑफ अपीयरेंस / वकालतनामा को पत्रावली पर शामिल करने की कृपा करें।`,
        footerLeft: 'दिनांक: {{current_date}}\n\nपक्षकार के हस्ताक्षर:\n\n______________________\n{{client_name}}',
        footerRight: 'अधिवक्ता वास्ते {{party_role}}\n\n{{advocate_name}}\nअधिवक्ता\nपंजीयन संख्या: {{advocate_enrolment_no}}'
      }
    }
  },
  {
    id: 'talbana',
    titleEn: 'Process Fee / Talbana Form',
    titleHi: 'तलबाना / प्रोसेस फीस प्रपत्र',
    subtitleEn: 'Process fee memo for issuing summons / notices / warrants',
    subtitleHi: 'समन / नोटिस जारी कराने हेतु तलबाना प्रपत्र',
    extraFields: [
      {
        key: 'recipient_name',
        labelEn: 'Notice / Summons To (Name & Address)',
        labelHi: 'नोटिस प्राप्तकर्ता का नाम व पता',
        placeholderEn: 'Full name & complete postal address of Opposite Party / Witness',
        placeholderHi: 'विपक्षी / गवाह का पूरा नाम व पता',
        multiline: true
      },
      {
        key: 'process_fee_amount',
        labelEn: 'Process Fee / Stamp Amount (₹)',
        labelHi: 'तलबाना / स्टाम्प राशि (₹)',
        placeholderEn: 'e.g. 50',
        placeholderHi: 'जैसे: 50',
        type: 'number'
      },
      {
        key: 'next_date',
        labelEn: 'Next Hearing Date',
        labelHi: 'अगली नियत तिथि',
        placeholderEn: 'DD-MM-YYYY',
        placeholderHi: 'दिन-माह-वर्ष',
        type: 'date'
      }
    ],
    content: {
      en: {
        courtHeader: 'IN THE COURT OF {{court_name}}',
        caseMeta: 'Case No.: {{case_number}} / {{case_year}}\nUnder Sections: {{under_sections}}\nNext Date Fixed: {{next_date}}',
        partyTop: '{{client_name}}\nS/o {{father_name}}',
        versusLabel: 'Versus',
        partyBottom: '{{opponent_name}}',
        subject: 'PROCESS FEE / TALBANA FORM',
        body: `Details of Process to be Issued:

1. Process Required: Summons / Notice / Copy of Plaint/Application (along with requisite annexures).

2. Name & Complete Address of Person(s) to be Served:
   {{recipient_name}}

3. Police Station / Jurisdiction: {{police_station}}

4. Process Fee / Court Fee Stamp Affixed: ₹{{process_fee_amount}}/-

5. Date Fixed for Appearance / Return of Service: {{next_date}}`,
        prayer: `It is respectfully requested that the summons / notice may kindly be issued forthwith against the above-named recipient(s) for the date fixed.`,
        footerLeft: 'Date: {{current_date}}\nStamp Affixed: ₹{{process_fee_amount}}/-',
        footerRight: 'Filed Through Counsel\n\n{{advocate_name}}\nAdvocate\nEnrolment No.: {{advocate_enrolment_no}}'
      },
      hi: {
        courtHeader: 'माननीय न्यायालय {{court_name}}',
        caseMeta: 'मुक़दमा संख्या: {{case_number}} / {{case_year}}\nधारा: {{under_sections}}\nअगली नियत तिथि: {{next_date}}',
        partyTop: '{{client_name}}\nपुत्र/पत्नी {{father_name}}',
        versusLabel: 'बनाम',
        partyBottom: '{{opponent_name}}',
        subject: 'विषय: तलबाना / प्रोसेस फीस प्रपत्र (नोटिस/समन जारी करने हेतु)',
        body: `समन / नोटिस जारी कराने का विवरण:

1. जारी की जाने वाली प्रक्रिया: समन / नोटिस (मय प्रार्थना पत्र / वाद पत्र की प्रति)।

2. व्यक्ति का नाम एवं पूर्ण पता (जिस पर तामील होनी है):
   {{recipient_name}}

3. थाना क्षेत्र: {{police_station}}

4. संलग्न तलबाना / कोर्ट फीस स्टाम्प राशि: ₹{{process_fee_amount}}/-

5. आगामी नियत तिथि: {{next_date}}`,
        prayer: `अतः निवेदन है कि उपरोक्त वर्णित व्यक्ति के नाम नियत तिथि {{next_date}} हेतु समन / नोटिस शीघ्र जारी करने की कृपा करें।`,
        footerLeft: 'दिनांक: {{current_date}}\nसंलग्न स्टाम्प: ₹{{process_fee_amount}}/-',
        footerRight: 'द्वारा अधिवक्ता\n\n{{advocate_name}}\nअधिवक्ता\nपंजीयन संख्या: {{advocate_enrolment_no}}'
      }
    }
  },
  {
    id: 'simple_bail',
    titleEn: 'Simple Bail Application (Jamanat Prarthana Patra)',
    titleHi: 'ज़मानत प्रार्थना पत्र (बेल एप्लीकेशन)',
    subtitleEn: 'Standard bail petition under Sec. 437/439 Cr.P.C. (Sec. 480/483 BNSS)',
    subtitleHi: 'नियमित / साधारण ज़मानत हेतु मानक प्रार्थना पत्र',
    extraFields: [
      {
        key: 'fir_number',
        labelEn: 'FIR / Crime No. & Year',
        labelHi: 'एफ.आई.आर. / अपराध संख्या',
        placeholderEn: 'e.g. 124/2026',
        placeholderHi: 'जैसे: 124/2026'
      },
      {
        key: 'arrest_date',
        labelEn: 'Date of Arrest / Custody',
        labelHi: 'गिरफ़्तारी / हिरासत की दिनांक',
        placeholderEn: 'DD-MM-YYYY',
        placeholderHi: 'दिन-माह-वर्ष',
        type: 'date'
      },
      {
        key: 'reason',
        labelEn: 'Brief Grounds for Bail',
        labelHi: 'ज़मानत के मुख्य आधार',
        placeholderEn: 'e.g. falsely implicated, no criminal antecedents, deep roots in society, willing to cooperate',
        placeholderHi: 'जैसे: निर्दोष व झूठा फंसाया गया, कोई आपराधिक इतिहास नहीं, जमानत देने को तैयार',
        multiline: true
      }
    ],
    content: {
      en: {
        courtHeader: 'IN THE COURT OF {{court_name}}',
        caseMeta: 'Bail Application in Case No.: {{case_number}} / {{case_year}}\nFIR / Crime No.: {{fir_number}}\nUnder Sections: {{under_sections}}\nP.S.: {{police_station}}',
        partyTop: '{{client_name}}\nS/o {{father_name}}\n(Presently in Judicial Custody)',
        versusLabel: 'Versus',
        partyBottom: '{{opponent_name}}',
        subject: 'APPLICATION FOR GRANT OF REGULAR BAIL U/S 480 / 483 BNSS (437 / 439 Cr.P.C.)',
        body: `Most Respectfully Showeth:

1. That the Applicant / Accused {{client_name}}, S/o {{father_name}}, has been falsely implicated in the present case registered vide FIR / Crime No. {{fir_number}} at Police Station {{police_station}}, under Sections {{under_sections}}, and is in custody since {{arrest_date}}.

2. That the Applicant is innocent, has clean antecedents, and has deep roots in society. There is no likelihood of the Applicant absconding or tampering with the prosecution evidence.

3. Grounds for Bail: {{reason}}.

4. That the Applicant undertakes to abide by every condition imposed by this Hon'ble Court, furnish sound and reliable local sureties, and attend the trial regularly.`,
        prayer: `PRAYER

It is, therefore, most respectfully prayed that this Hon'ble Court may kindly be pleased to release the Applicant / Accused {{client_name}} on bail upon such terms and conditions as this Hon'ble Court deems fit and proper, in the interest of justice.`,
        footerLeft: 'Date: {{current_date}}\nIn Custody Since: {{arrest_date}}',
        footerRight: 'Counsel for the Applicant\n\n{{advocate_name}}\nAdvocate\nEnrolment No.: {{advocate_enrolment_no}}'
      },
      hi: {
        courtHeader: 'माननीय न्यायालय {{court_name}}',
        caseMeta: 'ज़मानत प्रार्थना पत्र — मुक़दमा सं.: {{case_number}} / {{case_year}}\nअपराध / एफ.आई.आर. सं.: {{fir_number}}\nधारा: {{under_sections}}\nथाना: {{police_station}}',
        partyTop: '{{client_name}}\nपुत्र/पत्नी {{father_name}}\n(वर्तमान में न्यायिक अभिरक्षा में)',
        versusLabel: 'बनाम',
        partyBottom: '{{opponent_name}}',
        subject: 'विषय: ज़मानत प्रार्थना पत्र (धारा 480/483 बी.एन.एस.एस. / 437/439 दं.प्र.सं.)',
        body: `महोदय,

सविनय निवेदन निम्न प्रकार है कि:

1. यह कि प्रार्थी / अभियुक्त {{client_name}} पुत्र/पत्नी {{father_name}} को थाना {{police_station}} में पंजीकृत एफ.आई.आर. संख्या {{fir_number}}, धारा {{under_sections}} में झूठा फँसाया गया है और प्रार्थी दिनांक {{arrest_date}} से न्यायिक हिरासत में है।

2. यह कि प्रार्थी पूर्णतः निर्दोष एवं शांतिप्रिय नागरिक है। उसका कोई पूर्व आपराधिक इतिहास नहीं है तथा उसके फरार होने अथवा साक्ष्य से छेड़छाड़ करने की कोई संभावना नहीं है।

3. ज़मानत के मुख्य आधार: {{reason}}।

4. यह कि प्रार्थी माननीय न्यायालय द्वारा लगाई गई प्रत्येक शर्त का पालन करने, सक्षम स्थानीय ज़मानतदार प्रस्तुत करने तथा प्रत्येक तिथि पर नियमित उपस्थित रहने का वचन देता है।`,
        prayer: `प्रार्थना

अतः माननीय न्यायालय से करबद्ध प्रार्थना है कि न्यायहित में प्रार्थी / अभियुक्त {{client_name}} को उचित शर्तों पर ज़मानत पर रिहा करने का आदेश पारित करने की कृपा करें।`,
        footerLeft: 'दिनांक: {{current_date}}\nहिरासत दिनांक: {{arrest_date}}',
        footerRight: 'अधिवक्ता वास्ते प्रार्थी\n\n{{advocate_name}}\nअधिवक्ता\nपंजीयन संख्या: {{advocate_enrolment_no}}'
      }
    }
  }
];

export function splitCaseNumberForTemplate(fullCaseNumber?: string): {
  caseNumber: string;
  caseYear: string;
} {
  const clean = (fullCaseNumber || '').trim();
  if (!clean) return { caseNumber: '', caseYear: String(new Date().getFullYear()) };
  const m = clean.match(/^(.+?)\s*\/\s*(\d{4})$/);
  if (m) return { caseNumber: m[1].trim(), caseYear: m[2] };
  return { caseNumber: clean, caseYear: String(new Date().getFullYear()) };
}

export function extractTemplatePlaceholders(template: CourtApplicationTemplate, lang: TemplateLang): string[] {
  const c = template.content[lang];
  const combined = Object.values(c).join('\n');
  const set = new Set<string>();
  const re = /\{\{([a-z0-9_]+)\}\}/gi;
  let m;
  while ((m = re.exec(combined)) !== null) {
    set.add(m[1]);
  }
  return Array.from(set);
}

export function fillTemplateText(text: string, values: Record<string, string>): string {
  return text.replace(/\{\{([a-z0-9_]+)\}\}/gi, (_match, key: string) => {
    const val = (values[key] || '').trim();
    return val || '________________';
  });
}

export interface RenderedCourtDraft {
  courtHeader: string;
  caseMeta: string;
  partyTop: string;
  versusLabel: string;
  partyBottom: string;
  subject: string;
  body: string;
  prayer: string;
  footerLeft: string;
  footerRight: string;
}

export function buildRenderedDraft(
  template: CourtApplicationTemplate,
  lang: TemplateLang,
  values: Record<string, string>
): RenderedCourtDraft {
  const c = template.content[lang];
  return {
    courtHeader: fillTemplateText(c.courtHeader, values),
    caseMeta: fillTemplateText(c.caseMeta, values),
    partyTop: fillTemplateText(c.partyTop, values),
    versusLabel: c.versusLabel,
    partyBottom: fillTemplateText(c.partyBottom, values),
    subject: fillTemplateText(c.subject, values),
    body: fillTemplateText(c.body, values),
    prayer: fillTemplateText(c.prayer, values),
    footerLeft: fillTemplateText(c.footerLeft, values),
    footerRight: fillTemplateText(c.footerRight, values)
  };
}

