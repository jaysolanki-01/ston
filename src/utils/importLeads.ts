import { Lead, LeadPriority, LeadSource, LeadStatus, PipelineStage } from '../types';
import { localDateStr } from './dates';
import { POPULAR_TIMEZONES } from './timezone';

export type ImportFieldKey =
  | 'company'
  | 'name'
  | 'phone'
  | 'whatsapp'
  | 'email'
  | 'website'
  | 'country'
  | 'state'
  | 'city'
  | 'postalCode'
  | 'fullAddress'
  | 'source'
  | 'industry'
  | 'productServiceRequired'
  | 'requirement'
  | 'estimatedBudget'
  | 'priority'
  | 'stage'
  | 'status'
  | 'dealValue'
  | 'probability';

export type ColumnMapping = Partial<Record<ImportFieldKey, number>>;

export interface ImportFieldDef {
  key: ImportFieldKey;
  label: string;
  requiredHint?: boolean;
  aliases: string[];
}

export const IMPORT_FIELDS: ImportFieldDef[] = [
  { key: 'company', label: 'Company', requiredHint: true, aliases: ['company', 'companyname', 'organization', 'organisation', 'business', 'firm', 'account'] },
  { key: 'name', label: 'Contact name', requiredHint: true, aliases: ['contactname', 'contactperson', 'contact', 'name', 'fullname', 'person', 'leadname'] },
  { key: 'phone', label: 'Phone', aliases: ['phone', 'phonenumber', 'mobile', 'mobilenumber', 'tel', 'telephone', 'cell', 'number', 'contactno'] },
  { key: 'whatsapp', label: 'WhatsApp', aliases: ['whatsapp', 'wa', 'whatsappnumber'] },
  { key: 'email', label: 'Email', aliases: ['email', 'emailaddress', 'mail', 'workemail'] },
  { key: 'website', label: 'Website', aliases: ['website', 'url', 'site', 'domain'] },
  { key: 'city', label: 'City', aliases: ['city', 'town', 'location'] },
  { key: 'state', label: 'State', aliases: ['state', 'province', 'region'] },
  { key: 'postalCode', label: 'Pincode / ZIP', aliases: ['pincode', 'pin', 'zip', 'zipcode', 'postalcode', 'postcode'] },
  { key: 'country', label: 'Country', aliases: ['country', 'nation'] },
  { key: 'fullAddress', label: 'Address', aliases: ['address', 'fulladdress', 'streetaddress', 'street'] },
  { key: 'source', label: 'Lead source', aliases: ['source', 'leadsource', 'channel', 'origin'] },
  { key: 'industry', label: 'Industry', aliases: ['industry', 'sector', 'vertical'] },
  { key: 'productServiceRequired', label: 'Solution / Product', aliases: ['product', 'service', 'productservicerequired', 'solution', 'offering'] },
  { key: 'requirement', label: 'Requirement / Notes', aliases: ['requirement', 'requirements', 'notes', 'note', 'description', 'details', 'remarks'] },
  { key: 'priority', label: 'Priority', aliases: ['priority', 'urgency', 'heat'] },
  { key: 'stage', label: 'Pipeline stage', aliases: ['stage', 'pipelinestage'] },
  { key: 'status', label: 'Status', aliases: ['status', 'leadstatus'] },
  { key: 'dealValue', label: 'Deal value', aliases: ['dealvalue', 'value', 'amount', 'price', 'quote', 'quotedvalue', 'revenue'] },
  { key: 'estimatedBudget', label: 'Estimated budget', aliases: ['budget', 'estimatedbudget'] },
  { key: 'probability', label: 'Probability (%)', aliases: ['probability', 'winprobability', 'chance', 'likelihood'] },
];

export interface ParsedSheet {
  name: string;
  rows: string[][];
}

export type DuplicateReason =
  | { kind: 'existing'; by: 'phone' | 'email' | 'phone & email'; match: Lead }
  | { kind: 'file'; by: 'phone' | 'email' | 'phone & email'; firstRow: number };

export type PreparedRow = {
  rowNumber: number; // 1-based spreadsheet row (including header)
  raw: string[];
  data: Omit<Lead, 'id' | 'createdAt' | 'updatedAt' | 'ownerId' | 'ownerName'>;
  status: 'ready' | 'duplicate' | 'invalid';
  invalidReason?: string;
  duplicate?: DuplicateReason;
};

/** RFC-4180 CSV/TSV parser supporting BOM, quoted commas/newlines, and escaped quotes. */
export function parseDelimited(input: string, delimiter = ','): string[][] {
  const text = input.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r') {
      row.push(field.trim());
      field = '';
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      if (text[i + 1] === '\n') i++;
    } else if (ch === '\n') {
      row.push(field.trim());
      field = '';
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((c) => c !== '')) rows.push(row);
  return rows;
}

function cellToString(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) return localDateStr(val);
  return String(val).trim();
}

export async function parseSpreadsheetFile(file: File): Promise<ParsedSheet[]> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.xls')) {
    throw new Error('Legacy .xls files are not supported directly. Please save the file as .xlsx or .csv and upload again.');
  }
  if (lower.endsWith('.xlsx')) {
    const { default: readXlsxFile } = await import('read-excel-file/browser');
    const sheets = await readXlsxFile(file);
    const nonEmpty = sheets
      .map((s) => ({
        name: s.sheet || 'Sheet',
        rows: s.data
          .map((r) => r.map(cellToString))
          .filter((r) => r.some((c) => c !== '')),
      }))
      .filter((s) => s.rows.length > 0);
    if (!nonEmpty.length) throw new Error('This Excel file appears to be empty.');
    return nonEmpty;
  }

  if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt')) {
    const text = await file.text();
    const delimiter = lower.endsWith('.tsv') ? '\t' : ',';
    const rows = parseDelimited(text, delimiter);
    if (!rows.length) throw new Error('This file appears to be empty.');
    return [{ name: file.name, rows }];
  }

  throw new Error('Please upload a .csv, .tsv, or .xlsx file.');
}

const normHeader = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, '');

export function autoMapColumns(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  const usedCols = new Set<number>();
  const normHeaders = headers.map(normHeader);

  // Exact alias pass first
  for (const field of IMPORT_FIELDS) {
    const idx = normHeaders.findIndex((h, i) => !usedCols.has(i) && field.aliases.includes(h));
    if (idx !== -1) {
      mapping[field.key] = idx;
      usedCols.add(idx);
    }
  }
  // Fuzzy substring pass for remaining unmapped fields
  for (const field of IMPORT_FIELDS) {
    if (mapping[field.key] !== undefined) continue;
    const idx = normHeaders.findIndex(
      (h, i) => !usedCols.has(i) && h.length >= 3 && field.aliases.some((a) => a.length >= 4 && h.includes(a))
    );
    if (idx !== -1) {
      mapping[field.key] = idx;
      usedCols.add(idx);
    }
  }
  return mapping;
}

/** Normalize phone to comparable digits (last 10 digits when length >= 10 so +91/0 prefixes match). */
export function normalizePhone(raw: string | undefined): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

export function normalizeEmail(raw: string | undefined): string {
  return (raw || '').trim().toLowerCase();
}

const SOURCES: LeadSource[] = [
  'Website', 'Google', 'Instagram', 'Facebook', 'LinkedIn', 'WhatsApp',
  'Referral', 'Cold Call', 'Email', 'Advertisement', 'Exhibition/Event', 'Existing Client', 'Other',
];
const STATUSES: LeadStatus[] = [
  'New Lead', 'Contacted', 'Interested', 'Highly Interested', 'Waiting for Response',
  'Meeting Pending', 'Meeting Completed', 'Proposal Sent', 'Price Discussion',
  'Negotiation', 'Decision Pending', 'Won', 'Lost', 'On Hold',
];
const STAGE_MAP: Record<string, PipelineStage> = {
  new: 'NEW',
  newlead: 'NEW',
  contacted: 'CONTACTED',
  qualified: 'QUALIFIED',
  interested: 'QUALIFIED',
  meeting: 'MEETING_SCHEDULED',
  meetingscheduled: 'MEETING_SCHEDULED',
  meetings: 'MEETING_SCHEDULED',
  demo: 'MEETING_SCHEDULED',
  proposal: 'PROPOSAL_SENT',
  proposalsent: 'PROPOSAL_SENT',
  negotiation: 'NEGOTIATION',
  won: 'WON',
  closedwon: 'WON',
  lost: 'LOST',
  closedlost: 'LOST',
};
const STATUS_FOR_STAGE: Record<PipelineStage, LeadStatus> = {
  NEW: 'New Lead',
  CONTACTED: 'Contacted',
  QUALIFIED: 'Interested',
  MEETING_SCHEDULED: 'Meeting Pending',
  PROPOSAL_SENT: 'Proposal Sent',
  NEGOTIATION: 'Negotiation',
  WON: 'Won',
  LOST: 'Lost',
};

function parseAmount(raw: string): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/[^0-9.-]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

function parseProbability(raw: string, stage: PipelineStage): number {
  if (raw) {
    const cleaned = raw.replace(/[^0-9.]/g, '');
    const n = Number(cleaned);
    if (Number.isFinite(n)) {
      if (n > 0 && n < 1 && !raw.includes('%')) return Math.round(n * 100);
      return Math.min(100, Math.max(0, Math.round(n)));
    }
  }
  const defaults: Record<PipelineStage, number> = {
    NEW: 20, CONTACTED: 30, QUALIFIED: 45, MEETING_SCHEDULED: 55,
    PROPOSAL_SENT: 65, NEGOTIATION: 80, WON: 100, LOST: 0,
  };
  return defaults[stage];
}

function parsePriority(raw: string): LeadPriority {
  const k = raw.trim().toLowerCase();
  if (k === 'urgent' || k === 'hot' || k === 'critical') return 'URGENT';
  if (k === 'high') return 'HIGH';
  if (k === 'low') return 'LOW';
  return 'MEDIUM';
}

function parseSource(raw: string): LeadSource {
  const k = raw.trim().toLowerCase();
  return SOURCES.find((s) => s.toLowerCase() === k) || 'Other';
}

function parseStage(raw: string): PipelineStage {
  const k = raw.toLowerCase().replace(/[^a-z]/g, '');
  return STAGE_MAP[k] || 'NEW';
}

function parseStatus(raw: string, stage: PipelineStage): LeadStatus {
  const k = raw.trim().toLowerCase();
  return STATUSES.find((s) => s.toLowerCase() === k) || STATUS_FOR_STAGE[stage];
}

export function prepareImportRows(
  dataRows: string[][],
  mapping: ColumnMapping,
  existingLeads: Lead[]
): PreparedRow[] {
  // Build fast lookup maps for existing leads
  const existingByPhone = new Map<string, Lead>();
  const existingByEmail = new Map<string, Lead>();
  for (const l of existingLeads) {
    const p = normalizePhone(l.phone);
    if (p && !existingByPhone.has(p)) existingByPhone.set(p, l);
    const w = normalizePhone(l.whatsapp);
    if (w && !existingByPhone.has(w)) existingByPhone.set(w, l);
    const e = normalizeEmail(l.email);
    if (e && !existingByEmail.has(e)) existingByEmail.set(e, l);
  }

  // Track phones/emails already seen earlier in this file
  const fileByPhone = new Map<string, number>();
  const fileByEmail = new Map<string, number>();

  const get = (row: string[], key: ImportFieldKey) => {
    const col = mapping[key];
    return col === undefined ? '' : (row[col] ?? '').trim();
  };

  return dataRows.map((row, idx) => {
    const rowNumber = idx + 2; // row 1 is the header
    const rawCompany = get(row, 'company');
    const rawName = get(row, 'name');
    const company = rawCompany || rawName;
    const name = rawName || rawCompany;
    const phone = get(row, 'phone');
    const whatsapp = get(row, 'whatsapp') || phone;
    const email = get(row, 'email');
    const country = get(row, 'country') || 'India';
    const state = get(row, 'state') || undefined;
    const city = get(row, 'city');
    const postalCode = get(row, 'postalCode') || undefined;
    const fullAddress = get(row, 'fullAddress') || [city, state, postalCode, country].filter(Boolean).join(', ');
    const stage = parseStage(get(row, 'stage'));
    const status = parseStatus(get(row, 'status'), stage);
    const dealValue = parseAmount(get(row, 'dealValue'));
    const estimatedBudget = parseAmount(get(row, 'estimatedBudget'));
    const probability = parseProbability(get(row, 'probability'), stage);
    const tz = POPULAR_TIMEZONES.find((t) => t.country.toLowerCase() === country.toLowerCase())?.value || 'Asia/Kolkata';

    const data: Omit<Lead, 'id' | 'createdAt' | 'updatedAt' | 'ownerId' | 'ownerName'> = {
      company,
      name,
      contactPerson: name,
      phone,
      whatsapp,
      email,
      website: get(row, 'website') || undefined,
      country,
      state,
      city,
      postalCode,
      fullAddress,
      timezone: tz,
      source: get(row, 'source') ? parseSource(get(row, 'source')) : 'Other',
      industry: get(row, 'industry') || undefined,
      requirement: get(row, 'requirement') || 'To be discussed',
      productServiceRequired: get(row, 'productServiceRequired') || 'To be discussed',
      estimatedBudget,
      decisionMaker: name,
      priority: parsePriority(get(row, 'priority')),
      initialPricePitched: dealValue,
      latestPricePitched: dealValue,
      currency: 'INR',
      dealValue,
      expectedRevenue: Math.round(dealValue * (probability / 100)),
      discountOffered: 0,
      discountPercentage: 0,
      stage,
      status,
      probability,
      nextAction: 'Call',
      nextFollowUpDate: localDateStr(),
      nextFollowUpTime: '11:00',
    };

    if (!company && !name) {
      return { rowNumber, raw: row, data, status: 'invalid', invalidReason: 'Missing company and contact name' };
    }

    const pKey = normalizePhone(phone);
    const eKey = normalizeEmail(email);

    // Check against existing CRM leads first
    const pMatch = pKey ? existingByPhone.get(pKey) : undefined;
    const eMatch = eKey ? existingByEmail.get(eKey) : undefined;
    if (pMatch || eMatch) {
      const by = pMatch && eMatch ? 'phone & email' : pMatch ? 'phone' : 'email';
      return {
        rowNumber,
        raw: row,
        data,
        status: 'duplicate',
        duplicate: { kind: 'existing', by, match: (pMatch || eMatch)! },
      };
    }

    // Check against earlier rows in the same uploaded file
    const fpRow = pKey ? fileByPhone.get(pKey) : undefined;
    const feRow = eKey ? fileByEmail.get(eKey) : undefined;
    if (fpRow || feRow) {
      const by = fpRow && feRow ? 'phone & email' : fpRow ? 'phone' : 'email';
      return {
        rowNumber,
        raw: row,
        data,
        status: 'duplicate',
        duplicate: { kind: 'file', by, firstRow: (fpRow || feRow)! },
      };
    }

    if (pKey) fileByPhone.set(pKey, rowNumber);
    if (eKey) fileByEmail.set(eKey, rowNumber);

    return { rowNumber, raw: row, data, status: 'ready' };
  });
}

export function downloadImportTemplateCsv() {
  const headers = [
    'Company', 'Contact Name', 'Phone', 'WhatsApp', 'Email',
    'City', 'State', 'Pincode', 'Country', 'Source', 'Priority', 'Stage', 'Deal Value', 'Requirement',
  ];
  const sample = [
    ['Acme Logistics Pvt Ltd', 'Rohan Patel', '+91 98200 11223', '+91 98200 11223', 'rohan@acmelogistics.in', 'Ahmedabad', 'Gujarat', '380015', 'India', 'Website', 'HIGH', 'NEW', '150000', 'Sales CRM and fleet tracking'],
    ['Bright Retail LLP', 'Neha Shah', '+91 98765 43210', '', 'neha@brightretail.com', 'Mumbai', 'Maharashtra', '400001', 'India', 'Referral', 'MEDIUM', 'CONTACTED', '85000', 'Store inventory automation'],
  ];
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const csv = [headers.join(','), ...sample.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ston_lead_import_template.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
