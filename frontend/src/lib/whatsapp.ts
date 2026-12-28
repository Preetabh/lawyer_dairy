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
