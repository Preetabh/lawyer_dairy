import { formatDate, formatINR } from './api';

export interface WhatsAppPayload {
  phone?: string | null;
  clientName?: string | null;
  caseNumber: string;
  title: string;
  court?: string;
  stage?: string;
  nextHearingDate?: string | null;
  proceedings?: string;
  pendingFee?: number;
  pendingWork?: string;
  advocateName?: string;
  lang?: 'en' | 'hi';
}

export function normalizeIndianPhone(raw?: string | null): string {
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

export function buildWhatsAppMessage(p: WhatsAppPayload): string {
  const isHi = p.lang === 'hi';
  const name = (p.clientName || (isHi ? 'महोदय' : 'Sir/Ma’am')).trim();
  const lines: string[] = [];

  if (isHi) {
    lines.push(`नमस्ते ${name} जी,`);
    lines.push(`*${p.title}*`);
    lines.push(`केस नं.: ${p.caseNumber}${p.court ? ` | कोर्ट: ${p.court}` : ''}`);
    if (p.stage) lines.push(`स्टेज: ${p.stage}`);
    if (p.proceedings) lines.push(`आज की कार्यवाही: ${p.proceedings}`);
    if (p.nextHearingDate) lines.push(`*अगली तारीख: ${formatDate(p.nextHearingDate)}*`);
    if (p.pendingWork) lines.push(`आवश्यक कार्य: ${p.pendingWork}`);
    if (p.pendingFee && p.pendingFee > 0) {
      lines.push(`*बकाया फीस: ${formatINR(p.pendingFee)}* (कृपया सुविधा अनुसार जमा करें)`);
    }
    lines.push(`— ${p.advocateName || 'CourtRegister Advocate'}`);
  } else {
    lines.push(`Namaste ${name} ji,`);
    lines.push(`*Case Update: ${p.title}*`);
    lines.push(`Case No.: ${p.caseNumber}${p.court ? ` | Court: ${p.court}` : ''}`);
    if (p.stage) lines.push(`Stage: ${p.stage}`);
    if (p.proceedings) lines.push(`Update: ${p.proceedings}`);
    if (p.nextHearingDate) lines.push(`*Next Hearing Date: ${formatDate(p.nextHearingDate)}*`);
    if (p.pendingWork) lines.push(`Action Needed: ${p.pendingWork}`);
    if (p.pendingFee && p.pendingFee > 0) {
      lines.push(`*Pending Fee: ${formatINR(p.pendingFee)}* (kindly clear at your convenience)`);
    }
    lines.push(`Regards,\n${p.advocateName || 'CourtRegister Advocate'}`);
  }

  return lines.join('\n');
}

export function buildWhatsAppUrl(p: WhatsAppPayload): string | null {
  const num = normalizeIndianPhone(p.phone);
  if (!num) return null;
  const text = encodeURIComponent(buildWhatsAppMessage(p));
  return `https://wa.me/${num}?text=${text}`;
}

export interface FeeReceiptWhatsAppPayload {
  phone?: string | null;
  clientName?: string | null;
  caseNumber: string;
  amount: number;
  paymentMode: string;
  totalPaid: number;
  pendingBalance: number;
  advocateName?: string;
}

export function buildFeeReceiptMessage(p: FeeReceiptWhatsAppPayload): string {
  const name = (p.clientName || 'Sir/Ma’am').trim();
  const adv = (p.advocateName || 'Advocate').replace(/^Adv\.?\s*/i, '').trim();
  return `Namaste ${name}, aapke case (${p.caseNumber}) ke liye ₹${Math.round(p.amount)} (${p.paymentMode}) prapt hue. Kul Jama: ₹${Math.round(p.totalPaid)} | Baaki Balance: ₹${Math.round(Math.max(0, p.pendingBalance))}. Dhanyawad - Adv. ${adv}`;
}

export function buildFeeReceiptWhatsAppUrl(p: FeeReceiptWhatsAppPayload): string | null {
  const num = normalizeIndianPhone(p.phone);
  if (!num) return null;
  return `https://wa.me/${num}?text=${encodeURIComponent(buildFeeReceiptMessage(p))}`;
}

export interface FeeReminderWhatsAppPayload {
  phone?: string | null;
  clientName?: string | null;
  caseNumber: string;
  totalFee: number;
  totalPaid: number;
  pendingBalance: number;
  advocateName?: string;
  upiId?: string;
}

export function buildFeeReminderMessage(p: FeeReminderWhatsAppPayload): string {
  const name = (p.clientName || 'Sir/Ma’am').trim();
  const adv = (p.advocateName || 'Advocate').replace(/^Adv\.?\s*/i, '').trim();
  const bal = Math.round(Math.max(0, p.pendingBalance));
  const lines = [
    `Namaste ${name}, aapke case (${p.caseNumber}) ka fees reminder:`,
    `Total Fee: ₹${Math.round(p.totalFee)} | Kul Jama: ₹${Math.round(p.totalPaid)} | Baaki Balance: ₹${bal}.`
  ];
  const cleanUpi = (p.upiId || '').trim();
  if (cleanUpi) {
    const upiPayLink = `upi://pay?pa=${encodeURIComponent(cleanUpi)}&pn=${encodeURIComponent(
      `Adv ${adv}`
    )}&am=${bal}&cu=INR&tn=${encodeURIComponent(`Case ${p.caseNumber} Fee`)}`;
    lines.push(`UPI se payment karein: ${cleanUpi}`);
    lines.push(`Direct UPI Link: ${upiPayLink}`);
  }
  lines.push(`Dhanyawad - Adv. ${adv}`);
  return lines.join('\n');
}

export function buildFeeReminderWhatsAppUrl(p: FeeReminderWhatsAppPayload): string | null {
  const num = normalizeIndianPhone(p.phone);
  if (!num) return null;
  return `https://wa.me/${num}?text=${encodeURIComponent(buildFeeReminderMessage(p))}`;
}
