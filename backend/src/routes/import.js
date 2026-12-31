const express = require('express');
const multer = require('multer');
const XLSX = require('xlsx');
const Case = require('../models/Case');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

const ALLOWED_SPREADSHEET_EXT = /\.(csv|xls|xlsx)$/i;
const MAX_IMPORT_ROWS = 500;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_SPREADSHEET_EXT.test(file.originalname || '')) {
      return cb(new Error('Only .csv, .xls, or .xlsx files are allowed.'));
    }
    cb(null, true);
  }
});

function normalizeDate(raw) {
  if (!raw && raw !== 0) return null;
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return raw.toISOString().slice(0, 10);
  }
  // Excel serial date number
  if (typeof raw === 'number' && raw > 20000 && raw < 80000) {
    const d = XLSX.SSF.parse_date_code(raw);
    if (d) {
      const pad = (n) => String(n).padStart(2, '0');
      return `${d.y}-${pad(d.m)}-${pad(d.d)}`;
    }
  }
  const str = String(raw).trim();
  if (!str) return null;
  // DD/MM/YYYY or DD-MM-YYYY
  const dmY = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmY) {
    const [, dd, mm, yyyy] = dmY;
    return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
  }
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return 'INVALID';
}

function pick(row, keys) {
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') {
      return row[k];
    }
  }
  return '';
}

// GET /api/import/template?format=csv|xlsx
router.get('/template', (_req, res) => {
  const sampleRows = [
    {
      caseNumber: 'CS 101/2026',
      cnr: 'DLCT010012342026',
      title: 'Verma Traders vs. Metro Logistics',
      partyNames: 'Verma Traders',
      oppositeParty: 'Metro Logistics',
      clientPhone: '+91 98110 12345',
      court: 'Tis Hazari District Court',
      bench: 'Room 204',
      judge: 'Ld. ADJ A. Sharma',
      caseType: 'Civil Suit',
      stage: 'Written Statement',
      status: 'Active',
      priority: 'Normal',
      nextHearingDate: '2026-02-18',
      agreedFee: 45000,
      lastHearingDate: '2026-01-12',
      lastProceedings: 'Summons served. Time granted to file WS.',
      judgeRemarks: 'No further adjournment',
      pendingWork: 'Follow up with client for documents'
    }
  ];

  const ws = XLSX.utils.json_to_sheet(sampleRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Cases');

  if ((_req.query.format || 'xlsx') === 'csv') {
    const csv = XLSX.utils.sheet_to_csv(ws);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="nyayaledger-import-template.csv"');
    return res.send(csv);
  }

  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', 'attachment; filename="nyayaledger-import-template.xlsx"');
  res.send(buf);
});

// POST /api/import/preview — Parse, validate & detect duplicates without writing
router.post('/preview', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please upload a .csv, .xls, or .xlsx file.' });
    }

    const wb = XLSX.read(req.file.buffer, { type: 'buffer', cellDates: true });
    const sheetName = wb.SheetNames[0];
    if (!sheetName) {
      return res.status(400).json({ message: 'The uploaded spreadsheet has no sheets.' });
    }
    const rawRows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: '' });
    if (rawRows.length === 0) {
      return res.status(400).json({ message: 'The uploaded spreadsheet contains no data rows.' });
    }
    if (rawRows.length > MAX_IMPORT_ROWS) {
      return res.status(400).json({
        message: `Maximum ${MAX_IMPORT_ROWS} rows allowed per import. Please split the file.`
      });
    }

    // Fetch existing case numbers & CNRs for duplicate check
    const existing = await Case.find({ owner: req.user._id }).select('caseNumber cnr').lean();
    const existingNumbers = new Set(existing.map((c) => c.caseNumber.toLowerCase().trim()));
    const existingCnrs = new Set(
      existing.filter((c) => c.cnr).map((c) => c.cnr.toUpperCase().trim())
    );
    const seenInFileNumbers = new Set();
    const seenInFileCnrs = new Set();

    const rows = rawRows.map((raw, idx) => {
      const rowNumber = idx + 2; // 1-indexed + header row
      const errors = [];
      const warnings = [];

      const caseNumber = String(pick(raw, ['caseNumber', 'Case Number', 'case_number', 'Case No'])).trim();
      const cnr = String(pick(raw, ['cnr', 'CNR', 'CNR Number'])).trim().toUpperCase();
      const title = String(pick(raw, ['title', 'Title', 'Case Title'])).trim();
      const partyNames = String(pick(raw, ['partyNames', 'Party Names', 'Parties', 'Petitioner'])).trim();
      const oppositeParty = String(pick(raw, ['oppositeParty', 'Opposite Party', 'Respondent'])).trim();
      const clientPhone = String(pick(raw, ['clientPhone', 'Phone', 'Client Phone', 'Mobile'])).trim();
      const court = String(pick(raw, ['court', 'Court'])).trim();
      const bench = String(pick(raw, ['bench', 'Bench', 'Room'])).trim();
      const judge = String(pick(raw, ['judge', 'Judge'])).trim();
      const caseType = String(pick(raw, ['caseType', 'Case Type', 'Type']) || 'Civil Suit').trim();
      const stage = String(pick(raw, ['stage', 'Stage']) || 'Admission').trim();
      const statusRaw = String(pick(raw, ['status', 'Status']) || 'Active').trim();
      const status = ['Active', 'Adjourned', 'Disposed', 'Stay'].includes(statusRaw)
        ? statusRaw
        : 'Active';
      const priorityRaw = String(pick(raw, ['priority', 'Priority']) || 'Normal').trim();
      const priority = ['Normal', 'High', 'Urgent'].includes(priorityRaw) ? priorityRaw : 'Normal';
      const nextHearingDate = normalizeDate(
        pick(raw, ['nextHearingDate', 'Next Date', 'Next Hearing Date', 'next_date'])
      );
      const agreedFeeRaw = pick(raw, ['agreedFee', 'Agreed Fee', 'Fee']);
      const agreedFee = agreedFeeRaw !== '' ? Number(agreedFeeRaw) : 0;

      const lastHearingDate = normalizeDate(pick(raw, ['lastHearingDate', 'Last Hearing Date']));
      const lastProceedings = String(pick(raw, ['lastProceedings', 'Last Proceedings', 'Proceedings'])).trim();
      const judgeRemarks = String(pick(raw, ['judgeRemarks', 'Judge Remarks'])).trim();
      const pendingWork = String(pick(raw, ['pendingWork', 'Pending Work'])).trim();

      if (!caseNumber) errors.push('Missing caseNumber');
      if (!title) errors.push('Missing title');
      if (!court) errors.push('Missing court');
      if (cnr && !/^[A-Z0-9]{16}$/.test(cnr)) {
        errors.push('CNR must be 16 alphanumeric characters');
      }
      if (nextHearingDate === 'INVALID') {
        errors.push('Invalid nextHearingDate (use YYYY-MM-DD or DD/MM/YYYY)');
      }
      if (lastHearingDate === 'INVALID') {
        errors.push('Invalid lastHearingDate (use YYYY-MM-DD or DD/MM/YYYY)');
      }
      if (Number.isNaN(agreedFee) || agreedFee < 0) {
        errors.push('agreedFee must be a non-negative number');
      }

      let isDuplicate = false;
      if (caseNumber) {
        const lower = caseNumber.toLowerCase();
        if (existingNumbers.has(lower)) {
          isDuplicate = true;
          warnings.push(`Duplicate: case "${caseNumber}" already exists in your register`);
        } else if (seenInFileNumbers.has(lower)) {
          isDuplicate = true;
          warnings.push(`Duplicate case "${caseNumber}" repeated inside this file`);
        }
        seenInFileNumbers.add(lower);
      }
      if (cnr) {
        if (existingCnrs.has(cnr)) {
          isDuplicate = true;
          warnings.push(`Duplicate: CNR "${cnr}" already exists in your register`);
        } else if (seenInFileCnrs.has(cnr)) {
          isDuplicate = true;
          warnings.push(`Duplicate CNR "${cnr}" repeated inside this file`);
        }
        seenInFileCnrs.add(cnr);
      }

      return {
        rowNumber,
        valid: errors.length === 0,
        isDuplicate,
        errors,
        warnings,
        data: {
          caseNumber,
          cnr,
          title,
          partyNames,
          oppositeParty,
          clientPhone,
          court,
          bench,
          judge,
          caseType,
          stage,
          status,
          priority,
          nextHearingDate: nextHearingDate === 'INVALID' ? null : nextHearingDate,
          agreedFee: Number.isNaN(agreedFee) ? 0 : agreedFee,
          lastHearingDate: lastHearingDate === 'INVALID' ? null : lastHearingDate,
          lastProceedings,
          judgeRemarks,
          pendingWork
        }
      };
    });

    const summary = {
      total: rows.length,
      valid: rows.filter((r) => r.valid && !r.isDuplicate).length,
      duplicates: rows.filter((r) => r.isDuplicate).length,
      invalid: rows.filter((r) => !r.valid).length
    };

    res.json({ summary, rows });
  } catch (err) {
    next(err);
  }
});

// POST /api/import/commit — Commit validated non-duplicate rows
router.post('/commit', async (req, res, next) => {
  try {
    const { rows } = req.body;
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ message: 'No rows provided to import.' });
    }
    if (rows.length > MAX_IMPORT_ROWS) {
      return res.status(400).json({ message: `Maximum ${MAX_IMPORT_ROWS} rows allowed per import.` });
    }

    const ALLOWED_STATUS = new Set(['Active', 'Adjourned', 'Disposed', 'Stay']);
    const ALLOWED_PRIORITY = new Set(['Normal', 'High', 'Urgent']);

    const toInsert = rows
      .filter((r) => r && String(r.caseNumber || '').trim() && String(r.title || '').trim() && String(r.court || '').trim())
      .map((r) => {
        const cleanCnr = String(r.cnr || '').trim().toUpperCase();
        const validCnr = !cleanCnr || /^[A-Z0-9]{16}$/.test(cleanCnr) ? cleanCnr : '';
        const feeNum = Number(r.agreedFee);
        const safeFee = Number.isFinite(feeNum) && feeNum >= 0 ? feeNum : 0;
        const safeStatus = ALLOWED_STATUS.has(r.status) ? r.status : 'Active';
        const safePriority = ALLOWED_PRIORITY.has(r.priority) ? r.priority : 'Normal';

        const history = [];
        if (r.lastProceedings) {
          history.push({
            date: r.lastHearingDate ? new Date(r.lastHearingDate) : new Date(),
            stage: String(r.stage || '').trim(),
            proceedings: String(r.lastProceedings).trim(),
            judgeRemarks: String(r.judgeRemarks || '').trim(),
            pendingWork: String(r.pendingWork || '').trim(),
            nextDate: r.nextHearingDate ? new Date(r.nextHearingDate) : null
          });
        }
        return {
          owner: req.user._id,
          caseNumber: String(r.caseNumber).trim().slice(0, 80),
          cnr: validCnr,
          title: String(r.title).trim().slice(0, 200),
          partyNames: String(r.partyNames || '').trim().slice(0, 200),
          oppositeParty: String(r.oppositeParty || '').trim().slice(0, 200),
          clientPhone: String(r.clientPhone || '').trim().slice(0, 25),
          court: String(r.court).trim().slice(0, 150),
          bench: String(r.bench || '').trim().slice(0, 100),
          judge: String(r.judge || '').trim().slice(0, 150),
          caseType: String(r.caseType || 'Civil Suit').trim().slice(0, 80),
          stage: String(r.stage || 'Admission').trim().slice(0, 80),
          status: safeStatus,
          priority: safePriority,
          nextHearingDate: r.nextHearingDate ? new Date(r.nextHearingDate) : null,
          agreedFee: safeFee,
          hearingHistory: history
        };
      });

    if (toInsert.length === 0) {
      return res.status(400).json({ message: 'No valid rows available to import.' });
    }

    const created = await Case.insertMany(toInsert);
    res.status(201).json({ imported: created.length });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
