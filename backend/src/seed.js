require('dotenv').config();
const bcrypt = require('bcryptjs');
const connectDB = require('./config/db');
const User = require('./models/User');
const Client = require('./models/Client');
const Case = require('./models/Case');
const FeeTransaction = require('./models/FeeTransaction');
const Reminder = require('./models/Reminder');
const HandbookNote = require('./models/HandbookNote');

function daysFromNow(n, hour = 10, min = 30) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(hour, min, 0, 0);
  return d;
}

const IPC_TO_BNS_SOURCE = {
  sourceLabel: 'India Code — Bharatiya Nyaya Sanhita, 2023 (verify Gazette notification)',
  sourceUrl: 'https://www.indiacode.nic.in/handle/123456789/20062'
};

const LIMITATION_SOURCE = {
  sourceLabel: 'India Code — The Limitation Act, 1963 (verify Schedule Articles)',
  sourceUrl: 'https://www.indiacode.nic.in/handle/123456789/1565'
};

const NI_ACT_SOURCE = {
  sourceLabel: 'India Code — Negotiable Instruments Act, 1881',
  sourceUrl: 'https://www.indiacode.nic.in/handle/123456789/2189'
};

async function run() {
  await connectDB();

  const email = 'advocate@nyayaledger.in';
  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({
      name: 'Adv. Rajesh Verma',
      email,
      passwordHash: await bcrypt.hash('Advocate@123', 10),
      barCouncilNo: 'D/1842/2014',
      phone: '+91 98110 45210',
      chamberAddress: 'Chamber No. 312, Lawyers Chamber Block II, Delhi High Court, New Delhi - 110003'
    });
    console.log('Created demo advocate:', email);
  } else {
    console.log('Demo advocate already exists, refreshing sample data...');
    await Promise.all([
      Client.deleteMany({ owner: user._id }),
      Case.deleteMany({ owner: user._id }),
      FeeTransaction.deleteMany({ owner: user._id }),
      Reminder.deleteMany({ owner: user._id }),
      HandbookNote.deleteMany({ owner: user._id })
    ]);
  }

  const clients = await Client.insertMany([
    {
      owner: user._id,
      name: 'Ramesh Sharma',
      phone: '+91 98101 22334',
      email: 'ramesh.sharma@example.in',
      address: 'B-42, Lajpat Nagar II, New Delhi',
      company: 'Sharma Builders Pvt. Ltd.',
      notes: 'Preferred contact window: 6 PM - 8 PM.',
      isSample: true
    },
    {
      owner: user._id,
      name: 'Meenakshi Iyer',
      phone: '+91 98200 77661',
      email: 'meenakshi.iyer@example.in',
      address: '14, Vasant Vihar, New Delhi',
      company: 'Individual',
      notes: 'Requires email copies of all orders.',
      isSample: true
    },
    {
      owner: user._id,
      name: 'Arvind Patel',
      phone: '+91 98990 11223',
      email: 'arvind@pateltraders.in',
      address: 'Okhla Industrial Area Phase III, New Delhi',
      company: 'Patel Traders LLP',
      notes: 'Multiple commercial recovery & NI Act matters.',
      isSample: true
    },
    {
      owner: user._id,
      name: 'Sunita Devi',
      phone: '+91 97111 88445',
      email: 'sunita.devi@example.in',
      address: 'Sector 18, Rohini, Delhi',
      company: 'Individual',
      notes: 'Matrimonial & maintenance matter.',
      isSample: true
    },
    {
      owner: user._id,
      name: 'Vikramaditya Singh',
      phone: '+91 98711 90909',
      email: 'vikram@vertexlogistics.in',
      address: 'DLF Cyber City, Gurugram',
      company: 'Vertex Logistics India',
      notes: 'Retainer client — quarterly reconciliation.',
      isSample: true
    }
  ]);

  const [ramesh, meenakshi, arvind, sunita, vikram] = clients;

  const cases = await Case.insertMany([
    {
      owner: user._id,
      caseNumber: 'CS(COMM) 412/2025',
      cnr: 'DLHC010041202025',
      title: 'Sharma Builders vs. Skyline Infra Corp.',
      partyNames: 'Sharma Builders Pvt. Ltd.',
      oppositeParty: 'Skyline Infra Corp.',
      oppositeCounsel: 'Adv. A. K. Malhotra',
      client: ramesh._id,
      clientPhone: ramesh.phone,
      court: 'High Court of Delhi',
      bench: 'Court No. 14',
      judge: "Hon'ble Justice S. Nair",
      caseType: 'Civil Suit',
      stage: 'Final Arguments',
      status: 'Active',
      priority: 'Urgent',
      filingDate: daysFromNow(-210),
      nextHearingDate: daysFromNow(0, 10, 30),
      agreedFee: 150000,
      notes: 'Carry original agreement dated 14.03.2022 and certified ledger extract.',
      isSample: true,
      hearingHistory: [
        {
          date: daysFromNow(-45),
          stage: 'Evidence (PE)',
          proceedings: 'PW-1 cross-examination concluded. Evidence closed.',
          judgeRemarks: 'Parties directed to keep written synopsis ready.',
          pendingWork: 'Prepare final argument notes & judgment compilation',
          nextDate: daysFromNow(0)
        },
        {
          date: daysFromNow(-120),
          stage: 'Framing of Issues',
          proceedings: 'Five issues framed by court. Parties directed to file list of witnesses.',
          judgeRemarks: 'No unnecessary adjournments.',
          pendingWork: 'File list of witnesses within 15 days',
          nextDate: daysFromNow(-45)
        }
      ]
    },
    {
      owner: user._id,
      caseNumber: 'CC NI ACT 1849/2025',
      cnr: 'DLST020184902025',
      title: 'Patel Traders LLP vs. Horizon Exports',
      partyNames: 'Patel Traders LLP',
      oppositeParty: 'Horizon Exports',
      oppositeCounsel: 'Adv. P. Sethi',
      client: arvind._id,
      clientPhone: arvind.phone,
      court: 'Saket District Court',
      bench: 'Room 408',
      judge: 'Ld. JMFC N. Kulkarni',
      caseType: 'NI Act (Sec 138)',
      stage: 'Cross Examination',
      status: 'Active',
      priority: 'High',
      filingDate: daysFromNow(-140),
      nextHearingDate: daysFromNow(1, 11, 30),
      agreedFee: 45000,
      notes: 'Cheque dishonour amount ₹12,40,000. Statutory notice duly served.',
      isSample: true,
      hearingHistory: [
        {
          date: daysFromNow(-30),
          stage: 'Notice / Summons',
          proceedings: 'Notice u/s 251 CrPC / 274 BNSS framed. Accused pleaded not guilty.',
          judgeRemarks: 'Listed for complainant evidence / cross.',
          pendingWork: 'Brief client before cross-examination',
          nextDate: daysFromNow(1)
        }
      ]
    },
    {
      owner: user._id,
      caseNumber: 'HMA 721/2025',
      cnr: 'DLFC030072102025',
      title: 'Sunita Devi vs. Mahesh Kumar',
      partyNames: 'Sunita Devi',
      oppositeParty: 'Mahesh Kumar',
      oppositeCounsel: 'Adv. R. Khanna',
      client: sunita._id,
      clientPhone: sunita.phone,
      court: 'Family Court',
      bench: 'Principal Judge Court',
      judge: 'Ld. Principal Judge A. Verma',
      caseType: 'Family / Matrimonial',
      stage: 'Written Statement',
      status: 'Active',
      priority: 'Normal',
      filingDate: daysFromNow(-90),
      nextHearingDate: daysFromNow(0, 14, 0),
      agreedFee: 60000,
      notes: 'Interim maintenance application also listed today.',
      isSample: true,
      hearingHistory: [
        {
          date: daysFromNow(-22),
          stage: 'Notice / Summons',
          proceedings: 'Respondent appeared with counsel and sought time to file WS and income affidavit.',
          judgeRemarks: 'Last opportunity to file income affidavit.',
          pendingWork: 'Collect updated bank statements from client',
          nextDate: daysFromNow(0)
        }
      ]
    },
    {
      owner: user._id,
      caseNumber: 'CS 884/2024',
      cnr: 'DLCT010088402024',
      title: 'Patel Traders vs. Apex Courier Services',
      partyNames: 'Patel Traders LLP',
      oppositeParty: 'Apex Courier Services',
      oppositeCounsel: 'Adv. V. Rao',
      client: arvind._id,
      clientPhone: arvind.phone,
      court: 'Tis Hazari District Court',
      bench: 'Room 112',
      judge: 'Ld. Civil Judge R. Tandon',
      caseType: 'Civil Suit',
      stage: 'Evidence (PE)',
      status: 'Active',
      priority: 'High',
      filingDate: daysFromNow(-260),
      nextHearingDate: daysFromNow(-4, 11, 0),
      agreedFee: 35000,
      notes: 'Needs urgent next-date update (missed date example).',
      isSample: true,
      hearingHistory: []
    },
    {
      owner: user._id,
      caseNumber: 'W.P.(C) 9012/2025',
      cnr: 'DLHC010901202025',
      title: 'Meenakshi Iyer vs. Municipal Corporation',
      partyNames: 'Meenakshi Iyer',
      oppositeParty: 'MCD & Anr.',
      oppositeCounsel: 'Standing Counsel',
      client: meenakshi._id,
      clientPhone: meenakshi.phone,
      court: 'High Court of Delhi',
      bench: 'Court No. 6',
      judge: "Hon'ble Justice D. Kapoor",
      caseType: 'Writ Petition',
      stage: 'Admission',
      status: 'Stay',
      priority: 'High',
      filingDate: daysFromNow(-40),
      nextHearingDate: daysFromNow(2, 10, 30),
      agreedFee: 85000,
      notes: 'Interim stay against demolition granted till next date.',
      isSample: true,
      hearingHistory: [
        {
          date: daysFromNow(-18),
          stage: 'Admission',
          proceedings: 'Notice issued. Status quo directed to be maintained till next hearing.',
          judgeRemarks: 'MCD to file counter affidavit in 4 weeks.',
          pendingWork: 'Check for counter affidavit service',
          nextDate: daysFromNow(2)
        }
      ]
    },
    {
      owner: user._id,
      caseNumber: 'ARB.P. 308/2025',
      cnr: 'DLHC010030802025',
      title: 'Vertex Logistics vs. Eastern Rail Freight',
      partyNames: 'Vertex Logistics India',
      oppositeParty: 'Eastern Rail Freight Pvt. Ltd.',
      oppositeCounsel: 'Adv. S. Chatterjee',
      client: vikram._id,
      clientPhone: vikram.phone,
      court: 'High Court of Delhi',
      bench: 'Court No. 19',
      judge: "Hon'ble Justice V. Mehta",
      caseType: 'Arbitration',
      stage: 'Reserved for Order',
      status: 'Active',
      priority: 'Normal',
      filingDate: daysFromNow(-180),
      nextHearingDate: daysFromNow(5, 11, 0),
      agreedFee: 200000,
      notes: 'Sec 11(6) petition for appointment of sole arbitrator.',
      isSample: true,
      hearingHistory: []
    },
    {
      owner: user._id,
      caseNumber: 'SC Cr.A. 114/2024',
      cnr: 'SCIN010011402024',
      title: 'State vs. R. K. Associates',
      partyNames: 'R. K. Associates',
      oppositeParty: 'State (NCT of Delhi)',
      oppositeCounsel: 'Addl. Solicitor General',
      client: ramesh._id,
      clientPhone: ramesh.phone,
      court: 'Supreme Court of India',
      bench: 'Court No. 5',
      judge: "Hon'ble Bench",
      caseType: 'Appeal',
      stage: 'Notice / Summons',
      status: 'Adjourned',
      priority: 'Urgent',
      filingDate: daysFromNow(-300),
      nextHearingDate: daysFromNow(9, 10, 30),
      agreedFee: 350000,
      notes: 'SLP converted to Criminal Appeal. File written submissions 3 days prior.',
      isSample: true,
      hearingHistory: []
    },
    {
      owner: user._id,
      caseNumber: 'CS 55/2024',
      cnr: 'DLCT010005502024',
      title: 'Meenakshi Iyer vs. Sunrise Housing',
      partyNames: 'Meenakshi Iyer',
      oppositeParty: 'Sunrise Housing Society',
      oppositeCounsel: 'Adv. K. Rao',
      client: meenakshi._id,
      clientPhone: meenakshi.phone,
      court: 'Tis Hazari District Court',
      bench: 'Room 210',
      judge: 'Ld. ADJ M. Bansal',
      caseType: 'Civil Suit',
      stage: 'Judgment / Decree',
      status: 'Disposed',
      priority: 'Normal',
      filingDate: daysFromNow(-500),
      nextHearingDate: daysFromNow(-10, 12, 0),
      disposalDate: daysFromNow(-10),
      disposalRemarks: 'Decreed in favour of plaintiff with costs.',
      agreedFee: 75000,
      notes: 'Decreed in favour of plaintiff with costs.',
      isSample: true,
      hearingHistory: [
        {
          date: daysFromNow(-10),
          stage: 'Judgment / Decree',
          proceedings: 'Final judgment pronounced. Suit decreed in favour of plaintiff.',
          judgeRemarks: 'Apply for certified copy of decree sheet.',
          pendingWork: 'Deliver certified copy to client',
          nextDate: null
        }
      ]
    }
  ]);

  await FeeTransaction.insertMany([
    {
      owner: user._id,
      case: cases[0]._id,
      client: ramesh._id,
      amount: 75000,
      date: daysFromNow(-190),
      mode: 'Bank Transfer',
      receiptNo: 'NL-2025-001',
      remarks: 'Initial drafting & filing retainer'
    },
    {
      owner: user._id,
      case: cases[0]._id,
      client: ramesh._id,
      amount: 40000,
      date: daysFromNow(-60),
      mode: 'UPI',
      receiptNo: 'NL-2025-014',
      remarks: 'Trial & evidence stage fee'
    },
    {
      owner: user._id,
      case: cases[1]._id,
      client: arvind._id,
      amount: 30000,
      date: daysFromNow(-130),
      mode: 'Cheque',
      receiptNo: 'NL-2025-008',
      remarks: 'Complaint drafting & notice fee'
    },
    {
      owner: user._id,
      case: cases[2]._id,
      client: sunita._id,
      amount: 25000,
      date: daysFromNow(-85),
      mode: 'UPI',
      receiptNo: 'NL-2025-019',
      remarks: 'Filing & first appearance'
    },
    {
      owner: user._id,
      case: cases[3]._id,
      client: meenakshi._id,
      amount: 85000,
      date: daysFromNow(-38),
      mode: 'Bank Transfer',
      receiptNo: 'NL-2025-023',
      remarks: 'Full fee received for Writ Petition'
    },
    {
      owner: user._id,
      case: cases[4]._id,
      client: vikram._id,
      amount: 120000,
      date: daysFromNow(-90),
      mode: 'Bank Transfer',
      receiptNo: 'NL-2025-011',
      remarks: 'Arbitration petition tranche 1'
    },
    {
      owner: user._id,
      case: cases[6]._id,
      client: meenakshi._id,
      amount: 75000,
      date: daysFromNow(-12),
      mode: 'UPI',
      receiptNo: 'NL-2025-031',
      remarks: 'Final settlement on disposal'
    }
  ]);

  await Reminder.insertMany([
    {
      owner: user._id,
      title: 'Carry original agreement for Final Arguments',
      case: cases[0]._id,
      dueDate: daysFromNow(0),
      dueTime: '09:30',
      type: 'Hearing',
      notes: 'Folder A-3 in chamber cabinet'
    },
    {
      owner: user._id,
      title: 'Follow up pending fee balance (₹35,000)',
      case: cases[0]._id,
      dueDate: daysFromNow(1),
      dueTime: '17:00',
      type: 'Fee Follow-up',
      notes: 'Send ledger receipt copy on WhatsApp'
    },
    {
      owner: user._id,
      title: 'Draft written submissions for SC Criminal Appeal',
      case: cases[5]._id,
      dueDate: daysFromNow(4),
      dueTime: '15:00',
      type: 'Drafting',
      notes: 'Keep within 5 pages with case-law compilation'
    },
    {
      owner: user._id,
      title: 'Client conference with Arvind Patel',
      case: cases[1]._id,
      dueDate: daysFromNow(3),
      dueTime: '18:30',
      type: 'Client Meeting',
      notes: 'Prepare cross-examination questions'
    }
  ]);

  await HandbookNote.insertMany([
    // IPC to BNS Quick References
    {
      owner: user._id,
      title: 'Murder',
      category: 'IPC to BNS',
      ipcSection: 'IPC Sec 302',
      bnsSection: 'BNS Sec 103',
      sectionRef: 'IPC 302 → BNS 103',
      content:
        'Punishment for murder. BNS 103(1) corresponds to IPC 302 (death or imprisonment for life, and fine). BNS 103(2) introduces specific provision for mob lynching by a group of five or more persons. Always verify exact sub-clause and commencement date for offence date.',
      ...IPC_TO_BNS_SOURCE,
      tags: ['murder', 'homicide', 'ipc 302', 'bns 103'],
      pinned: true
    },
    {
      owner: user._id,
      title: 'Cheating & Dishonestly Inducing Delivery of Property',
      category: 'IPC to BNS',
      ipcSection: 'IPC Sec 420',
      bnsSection: 'BNS Sec 318(4)',
      sectionRef: 'IPC 420 → BNS 318(4)',
      content:
        'Cheating and dishonestly inducing delivery of property. Punishment up to 7 years imprisonment and fine. Simple cheating (IPC 415/417) maps to BNS 318(1)/(2).',
      ...IPC_TO_BNS_SOURCE,
      tags: ['cheating', 'fraud', 'ipc 420', 'bns 318'],
      pinned: true
    },
    {
      owner: user._id,
      title: 'Criminal Conspiracy',
      category: 'IPC to BNS',
      ipcSection: 'IPC Sec 120B',
      bnsSection: 'BNS Sec 61(2)',
      sectionRef: 'IPC 120B → BNS 61(2)',
      content:
        'Punishment of criminal conspiracy. Definition under IPC 120A corresponds to BNS 61(1); punishment under IPC 120B corresponds to BNS 61(2).',
      ...IPC_TO_BNS_SOURCE,
      tags: ['conspiracy', '120b', 'bns 61']
    },
    {
      owner: user._id,
      title: 'Criminal Breach of Trust',
      category: 'IPC to BNS',
      ipcSection: 'IPC Sec 406',
      bnsSection: 'BNS Sec 316(2)',
      sectionRef: 'IPC 406 → BNS 316(2)',
      content:
        'Punishment for criminal breach of trust (up to 5 years imprisonment, or fine, or both). Check aggravated provisions in BNS 316(3)-(5) for carriers, clerks, public servants.',
      ...IPC_TO_BNS_SOURCE,
      tags: ['cbt', '406', 'bns 316']
    },
    {
      owner: user._id,
      title: 'Cruelty by Husband or Relatives',
      category: 'IPC to BNS',
      ipcSection: 'IPC Sec 498A',
      bnsSection: 'BNS Sec 85 & 86',
      sectionRef: 'IPC 498A → BNS 85 / 86',
      content:
        'Punishment for subjecting a married woman to cruelty is in BNS Sec 85; the definition of "cruelty" is placed separately in BNS Sec 86.',
      ...IPC_TO_BNS_SOURCE,
      tags: ['498a', 'matrimonial', 'cruelty', 'bns 85']
    },
    {
      owner: user._id,
      title: 'Criminal Intimidation',
      category: 'IPC to BNS',
      ipcSection: 'IPC Sec 506',
      bnsSection: 'BNS Sec 351(2) & (3)',
      sectionRef: 'IPC 506 → BNS 351',
      content:
        'BNS Sec 351 consolidates criminal intimidation (formerly IPC 503 and 506). Verify Part I vs Part II threat severity before drafting FIR/complaint.',
      ...IPC_TO_BNS_SOURCE,
      tags: ['intimidation', '506', 'bns 351']
    },
    {
      owner: user._id,
      title: 'Culpable Homicide Not Amounting to Murder',
      category: 'IPC to BNS',
      ipcSection: 'IPC Sec 304',
      bnsSection: 'BNS Sec 105',
      sectionRef: 'IPC 304 → BNS 105',
      content:
        'Punishment for culpable homicide not amounting to murder. Part I (with intention) and Part II (with knowledge) retained; verify sentencing slabs in official text.',
      ...IPC_TO_BNS_SOURCE,
      tags: ['304', 'culpable homicide', 'bns 105']
    },
    {
      owner: user._id,
      title: 'Defamation',
      category: 'IPC to BNS',
      ipcSection: 'IPC Sec 499 / 500',
      bnsSection: 'BNS Sec 356',
      sectionRef: 'IPC 499-500 → BNS 356',
      content:
        'Definition and punishment of defamation consolidated in BNS Sec 356, now also explicitly noting community service as a punishment option in Sec 356(2).',
      ...IPC_TO_BNS_SOURCE,
      tags: ['defamation', '499', '500', 'bns 356']
    },
    // Limitation Act Periods
    {
      owner: user._id,
      title: 'Suit for Recovery of Money / Goods / Contract Breach',
      category: 'Limitation Act',
      limitationPeriod: '3 Years',
      sectionRef: 'Schedule Articles 14–27, 55',
      content:
        'General limitation period for money lent, price of goods sold, or compensation for breach of contract is 3 years from the date the cause of action arises (when loan is made, goods delivered, or contract broken).',
      ...LIMITATION_SOURCE,
      tags: ['limitation', 'recovery', 'contract', '3 years'],
      pinned: true
    },
    {
      owner: user._id,
      title: 'Suit for Specific Performance of a Contract',
      category: 'Limitation Act',
      limitationPeriod: '3 Years',
      sectionRef: 'Schedule Article 54',
      content:
        '3 years from the date fixed for performance, or if no such date is fixed, when the plaintiff has notice that performance is refused.',
      ...LIMITATION_SOURCE,
      tags: ['limitation', 'specific performance', 'article 54']
    },
    {
      owner: user._id,
      title: 'Appeal to High Court (Civil Decree / Order)',
      category: 'Limitation Act',
      limitationPeriod: '90 Days',
      sectionRef: 'Schedule Article 116(a)',
      content:
        '90 days from the date of the decree or order under CPC to a High Court. (30 days to any other court under Article 116(b)). Remember Sec 12 time requisite for certified copy.',
      ...LIMITATION_SOURCE,
      tags: ['limitation', 'appeal', 'high court', '90 days']
    },
    {
      owner: user._id,
      title: 'Execution of Decree (Other than Mandatory Injunction)',
      category: 'Limitation Act',
      limitationPeriod: '12 Years',
      sectionRef: 'Schedule Article 136',
      content:
        '12 years from when the decree or order becomes enforceable. Mandatory injunction execution is 3 years (Article 135).',
      ...LIMITATION_SOURCE,
      tags: ['limitation', 'execution', '12 years', 'article 136']
    },
    {
      owner: user._id,
      title: 'NI Act Sec 138 Cheque Dishonour Timeline',
      category: 'NI Act',
      limitationPeriod: '30 + 15 + 30 Days',
      sectionRef: 'Sec 138 & Sec 142(1)(b)',
      content:
        '1. Demand Notice within 30 days of bank return memo.\n2. Drawer gets 15 days from receipt of notice to pay.\n3. Complaint must be filed within 30 days after the 15-day period expires.',
      ...NI_ACT_SOURCE,
      tags: ['ni act', '138', 'cheque', 'timeline'],
      pinned: true
    },
    {
      owner: user._id,
      title: 'Pre-Hearing Morning Checklist (Chamber Note)',
      category: 'Personal Note',
      sectionRef: 'Chamber SOP',
      content:
        '1. Confirm item number on supplementary / regular cause list.\n2. Verify physical brief, certified copies & Vakalatnama.\n3. Check pending court fee / process fee compliance.\n4. Update hearing notes and next date in NyayaLedger before leaving court.',
      sourceLabel: 'Personal Chamber Practice Note',
      sourceUrl: '',
      tags: ['checklist', 'sop', 'hearing']
    }
  ]);

  console.log('Seed completed successfully!');
  console.log('Demo Login: advocate@nyayaledger.in / Advocate@123');
  process.exit(0);
}

run().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
