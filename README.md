# NyayaLedger — Lawyer Diary & Handbook for Indian Advocates

**NyayaLedger** is a full-stack digital court diary, case register, fee ledger, document vault, and legal handbook built for Indian advocates using **Next.js (App Router)**, **Node.js**, **Express**, and **MongoDB (Mongoose)**.

---

## Features

1. **Private Advocate Auth (JWT + bcrypt)** — Sign up and sign in with hashed passwords and 7-day JWT tokens. Every database query and uploaded document is strictly scoped to the signed-in advocate (`owner`).
2. **Case Register** — Track case number, title, parties, opposite counsel, court, bench, judge, stage, client link, phone number, next hearing date, status, priority, and agreed fee with instant search and filtering.
3. **Day Board & Printable Cause List** — View hearings scheduled on any date, grouped by court, with a clean `@media print` cause-list letterhead bearing your chamber details.
4. **Hearing History & Rollover** — Record what happened at each hearing and automatically update the next hearing date, stage, and status.
5. **Client & Fee Ledger** — Client directory with phone/email quick links, per-case dues breakdown, instalment payment recording (UPI, Bank Transfer, Cash, Cheque, Online), and printable fee receipts.
6. **Calendar, Tasks & Reminders** — Monthly hearing calendar alongside filing deadlines, client meetings, drafting tasks, and fee follow-ups.
7. **Per-Case Document Vault** — Secure file uploads (`multer`, max 10 MB, PDF/DOC/DOCX/TXT/JPG/PNG/WEBP/XLS/XLSX) stored per user with authenticated download and deletion.
8. **Advocate Handbook** — Searchable **IPC → BNS** cross-references, **Limitation Act** periods, NI Act Sec 138 timelines, and personal notes, each with official **India Code** source links to verify.
9. **Mobile-Friendly & Chamber Backup** — Responsive collapsible navigation drawer, inline validation with clear error messages, customizable courts/stages, and one-click JSON backup export.

---

## Folder Structure

```
/backend
  ├── .env.example
  ├── package.json
  ├── uploads/               # Per-user uploaded case documents (created at runtime)
  └── src/
      ├── server.js          # Express app entry point
      ├── seed.js            # Sample Indian legal chamber data
      ├── config/db.js
      ├── middleware/auth.js
      ├── models/            # User, Client, Case, FeeTransaction, Reminder, CaseDocument, HandbookNote
      └── routes/            # auth, cases, clients, fees, reminders, documents, handbook, backup

/frontend
  ├── .env.example
  ├── package.json
  └── src/
      ├── app/
      │   ├── page.tsx               # Landing page
      │   ├── login/page.tsx         # Sign in
      │   ├── register/page.tsx      # Sign up
      │   ├── dashboard/page.tsx     # Day Board & Printable Cause List
      │   ├── cases/page.tsx         # Case Register
      │   ├── cases/[id]/page.tsx    # Hearing History, Documents & Case Fees
      │   ├── clients/page.tsx       # Client Directory
      │   ├── fees/page.tsx          # Fee Ledger & Printable Receipts
      │   ├── calendar/page.tsx      # Calendar, Tasks & Reminders
      │   ├── handbook/page.tsx      # IPC → BNS, Limitation & Notes
      │   └── settings/page.tsx      # Chamber Profile & JSON Backup
      ├── components/
      ├── context/AuthContext.tsx
      └── lib/api.ts
```

---

## Setup Steps

### Prerequisites
- **Node.js** 18+ (tested with v20)
- **MongoDB** running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas URI)

### 1. Backend (`/backend`)
```bash
cd backend
cp .env.example .env
# Edit .env if needed (set a strong JWT_SECRET and your MONGO_URI)
npm install
npm run seed    # Seeds demo advocate + sample Indian cases, fees & handbook
npm run dev     # Starts API on http://localhost:5001
```

### 2. Frontend (`/frontend`)
```bash
cd frontend
cp .env.example .env.local
# Default NEXT_PUBLIC_API_URL=http://localhost:5001/api
npm install
npm run dev     # Starts Next.js app on http://localhost:3000
```

### 3. Demo Advocate Login (after running `npm run seed`)
- **Email:** `advocate@nyayaledger.in`
- **Password:** `Advocate@123`

Or click **Create Chamber Account** on `/register` to start with a fresh, private workspace.

---

## Environment Variables

**`backend/.env.example`**
```env
PORT=5001
MONGO_URI=mongodb://127.0.0.1:27017/nyayaledger
JWT_SECRET=replace_with_a_long_random_secret_in_production
CLIENT_URL=http://localhost:3000
MAX_UPLOAD_MB=10
```

**`frontend/.env.example`**
```env
NEXT_PUBLIC_API_URL=http://localhost:5001/api
```

---

## Legal Disclaimer
Statutory quick-reference entries in the Handbook (such as IPC → BNS mappings and Limitation Act periods) are provided as chamber aids with links to official **India Code** URLs. Always verify the exact text, commencement dates, and Gazette notifications before relying on them in court.
# lawyer_dairy
