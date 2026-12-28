import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Pencil, X } from 'lucide-react';
import { useCRMData } from '../../contexts/CRMDataContext';
import { Lead, LeadPriority, LeadSource, LeadStatus } from '../../types';
import { formatCurrency, POPULAR_TIMEZONES } from '../../utils/timezone';

interface EditLeadModalProps {
  lead: Lead;
  isOpen: boolean;
  onClose: () => void;
}

type Tab = 'contact' | 'details';
const TABS: { id: Tab; label: string }[] = [
  { id: 'contact', label: 'Contact' },
  { id: 'details', label: 'Needs & details' },
];

const SOURCES: LeadSource[] = [
  'Website',
  'Google',
  'Instagram',
  'Facebook',
  'LinkedIn',
  'WhatsApp',
  'Referral',
  'Cold Call',
  'Email',
  'Advertisement',
  'Exhibition/Event',
  'Existing Client',
  'Other',
];

const STATUSES: LeadStatus[] = [
  'New Lead',
  'Contacted',
  'Interested',
  'Highly Interested',
  'Waiting for Response',
  'Meeting Pending',
  'Meeting Completed',
  'Proposal Sent',
  'Price Discussion',
  'Negotiation',
  'Decision Pending',
  'Won',
  'Lost',
  'On Hold',
];

const COUNTRIES = ['India', 'United States', 'United Kingdom', 'UAE', 'Singapore', 'Australia', 'Canada', 'Other'];
const TIMELINES = ['Immediate (This week)', 'Within 30 Days', 'Within 60 Days', 'Next Quarter'];
const PRIORITIES: { id: LeadPriority; label: string; on: string }[] = [
  { id: 'LOW', label: 'Low', on: 'bg-slate-700 border-slate-700' },
  { id: 'MEDIUM', label: 'Medium', on: 'bg-brand border-brand' },
  { id: 'HIGH', label: 'High', on: 'bg-amber-600 border-amber-600' },
  { id: 'URGENT', label: 'Hot', on: 'bg-red-600 border-red-600' },
];

const num = (s: string) => (s.trim() === '' ? 0 : Math.max(0, Number(s) || 0));

export const EditLeadModal: React.FC<EditLeadModalProps> = ({ lead, isOpen, onClose }) => {
  const { updateLead, checkDuplicateLead } = useCRMData();
  const [tab, setTab] = useState<Tab>('contact');
  const [submitted, setSubmitted] = useState(false);
  const firstField = useRef<HTMLInputElement>(null);

  // Contact fields
  const [company, setCompany] = useState(lead.company);
  const [name, setName] = useState(lead.name);
  const [phone, setPhone] = useState(lead.phone);
  const [whatsapp, setWhatsapp] = useState(lead.whatsapp || '');
  const [email, setEmail] = useState(lead.email || '');
  const [website, setWebsite] = useState(lead.website || '');
  const [source, setSource] = useState<LeadSource>(lead.source || 'Website');
  const [country, setCountry] = useState(lead.country || 'India');
  const [timezone, setTimezone] = useState(lead.timezone || 'Asia/Kolkata');

  // Needs & details fields
  const [priority, setPriority] = useState<LeadPriority>(lead.priority || 'MEDIUM');
  const [status, setStatus] = useState<LeadStatus>(lead.status || 'New Lead');
  const [industry, setIndustry] = useState(lead.industry || '');
  const [productService, setProductService] = useState(lead.productServiceRequired || '');
  const [requirement, setRequirement] = useState(lead.requirement || '');
  const [budget, setBudget] = useState(lead.estimatedBudget ? String(lead.estimatedBudget) : '');
  const [timeline, setTimeline] = useState(lead.expectedPurchaseTimeline || '');
  const [decisionMaker, setDecisionMaker] = useState(lead.decisionMaker || '');
  const [closing, setClosing] = useState(lead.expectedClosingDate || '');
  const [probability, setProbability] = useState(lead.probability ?? 0);
  const [paymentTerms, setPaymentTerms] = useState(lead.paymentTerms || '');
  const [competitor, setCompetitor] = useState(!!lead.competitorInvolved);
  const [competitorName, setCompetitorName] = useState(lead.competitorName || '');

  // Reset form state only when the modal opens or switches to a different lead
  useEffect(() => {
    if (!isOpen) return;
    setTab('contact');
    setSubmitted(false);
    setCompany(lead.company);
    setName(lead.name);
    setPhone(lead.phone);
    setWhatsapp(lead.whatsapp || '');
    setEmail(lead.email || '');
    setWebsite(lead.website || '');
    setSource(lead.source || 'Website');
    setCountry(lead.country || 'India');
    setTimezone(lead.timezone || 'Asia/Kolkata');
    setPriority(lead.priority || 'MEDIUM');
    setStatus(lead.status || 'New Lead');
    setIndustry(lead.industry || '');
    setProductService(lead.productServiceRequired || '');
    setRequirement(lead.requirement || '');
    setBudget(lead.estimatedBudget ? String(lead.estimatedBudget) : '');
    setTimeline(lead.expectedPurchaseTimeline || '');
    setDecisionMaker(lead.decisionMaker || '');
    setClosing(lead.expectedClosingDate || '');
    setProbability(lead.probability ?? 0);
    setPaymentTerms(lead.paymentTerms || '');
    setCompetitor(!!lead.competitorInvolved);
    setCompetitorName(lead.competitorName || '');
    const t = setTimeout(() => firstField.current?.focus(), 20);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, lead.id]);

  useEffect(() => {
    if (!isOpen) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const phoneDigits = phone.replace(/\D/g, '');
  const errors = {
    company: company.trim() ? '' : 'Enter the company name.',
    name: name.trim() ? '' : 'Enter a contact name.',
    phone: phoneDigits.length >= 7 ? '' : 'Enter a phone number with at least 7 digits.',
    email: !email.trim() || /^\S+@\S+\.\S+$/.test(email.trim()) ? '' : 'That email address looks incomplete.',
  };
  const contactOk = !errors.company && !errors.name && !errors.phone && !errors.email;
  const show = (k: keyof typeof errors) => (submitted ? errors[k] : '');

  const dup =
    company.trim().length > 2 || phoneDigits.length > 5 || email.trim().length > 5
      ? checkDuplicateLead(phone, email, company, lead.id)
      : undefined;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!contactOk) {
      setTab('contact');
      return;
    }

    const trimmedName = name.trim();
    const keepSeparateContactPerson = lead.contactPerson && lead.contactPerson !== lead.name;
    const weighted = Math.round((lead.dealValue || 0) * (probability / 100));

    updateLead(lead.id, {
      company: company.trim(),
      name: trimmedName,
      contactPerson: keepSeparateContactPerson ? lead.contactPerson : trimmedName,
      phone: phone.trim(),
      whatsapp: whatsapp.trim() || phone.trim(),
      email: email.trim(),
      website: website.trim() || undefined,
      source,
      country,
      timezone,
      priority,
      status,
      industry: industry.trim() || undefined,
      productServiceRequired: productService.trim() || 'To be discussed',
      requirement: requirement.trim() || 'To be discussed',
      estimatedBudget: num(budget),
      expectedPurchaseTimeline: timeline || undefined,
      decisionMaker: decisionMaker.trim() || trimmedName,
      expectedClosingDate: closing || undefined,
      probability,
      expectedRevenue: weighted,
      paymentTerms: paymentTerms.trim() || undefined,
      competitorInvolved: competitor,
      competitorName: competitor ? competitorName.trim() || undefined : undefined,
    });
    onClose();
  };

  const err = (id: string, msg: string) =>
    msg ? (
      <p id={id} className="text-sm text-red-600 mt-1">
        {msg}
      </p>
    ) : null;

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal max-w-2xl" role="dialog" aria-modal="true" aria-labelledby="el-title">
        <div className="modal-header">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-10 h-10 rounded-xl bg-brand-light text-brand flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <Pencil className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 id="el-title" className="text-base font-semibold text-ink truncate">
                Edit lead
              </h2>
              <p className="text-sm text-slate-600 truncate">{lead.company}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div role="tablist" aria-label="Edit sections" className="flex border-b border-line px-3 shrink-0">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`el-tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls="el-panel"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-3 text-sm font-medium border-b-2 -mb-px cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:bg-slate-50 ${
                tab === t.id ? 'border-brand text-brand font-semibold' : 'border-transparent text-slate-600 hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {dup && (
          <div
            role="status"
            className="px-6 py-3 bg-amber-50 border-b border-amber-200 flex items-start gap-3 text-sm text-amber-900 shrink-0"
          >
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <span className="font-semibold">Possible duplicate:</span> {dup.company} ({dup.name}), owned by{' '}
              {dup.ownerName}. You can still save changes.
            </div>
          </div>
        )}

        <form id="el-form" onSubmit={save} noValidate className="modal-body" aria-labelledby={`el-tab-${tab}`}>
          <div id="el-panel" role="tabpanel" aria-labelledby={`el-tab-${tab}`} className="space-y-4">
            {tab === 'contact' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="el-company" className="label">
                      Company <span className="text-red-600" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="el-company"
                      ref={firstField}
                      type="text"
                      required
                      aria-required="true"
                      aria-invalid={!!show('company')}
                      aria-describedby={show('company') ? 'el-company-e' : undefined}
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      className="input"
                      autoComplete="organization"
                    />
                    {err('el-company-e', show('company'))}
                  </div>
                  <div>
                    <label htmlFor="el-name" className="label">
                      Contact person <span className="text-red-600" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="el-name"
                      type="text"
                      required
                      aria-required="true"
                      aria-invalid={!!show('name')}
                      aria-describedby={show('name') ? 'el-name-e' : undefined}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="input"
                      autoComplete="off"
                    />
                    {err('el-name-e', show('name'))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="el-phone" className="label">
                      Phone <span className="text-red-600" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="el-phone"
                      type="tel"
                      required
                      aria-required="true"
                      aria-invalid={!!show('phone')}
                      aria-describedby={show('phone') ? 'el-phone-e' : undefined}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="input tabular-nums"
                      autoComplete="off"
                    />
                    {err('el-phone-e', show('phone'))}
                  </div>
                  <div>
                    <label htmlFor="el-wa" className="label">
                      WhatsApp <span className="text-slate-500 font-normal">(if different)</span>
                    </label>
                    <input
                      id="el-wa"
                      type="tel"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      className="input tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="el-email" className="label">
                      Email
                    </label>
                    <input
                      id="el-email"
                      type="email"
                      aria-invalid={!!show('email')}
                      aria-describedby={show('email') ? 'el-email-e' : undefined}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.com"
                      className="input"
                    />
                    {err('el-email-e', show('email'))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="el-web" className="label">
                      Website
                    </label>
                    <input
                      id="el-web"
                      type="text"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      placeholder="company.com"
                      className="input"
                    />
                  </div>
                  <div>
                    <label htmlFor="el-source" className="label">
                      Lead source
                    </label>
                    <select
                      id="el-source"
                      value={source}
                      onChange={(e) => setSource(e.target.value as LeadSource)}
                      className="select"
                    >
                      {SOURCES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="el-country" className="label">
                      Country
                    </label>
                    <select
                      id="el-country"
                      value={COUNTRIES.includes(country) ? country : 'Other'}
                      onChange={(e) => setCountry(e.target.value)}
                      className="select"
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="el-tz" className="label">
                      Client&rsquo;s timezone
                    </label>
                    <select
                      id="el-tz"
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      className="select"
                    >
                      {!POPULAR_TIMEZONES.some((t) => t.value === timezone) && (
                        <option value={timezone}>{timezone}</option>
                      )}
                      {POPULAR_TIMEZONES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="text-xs text-slate-600">
                  To update the street address, city, pincode, or map pin, use the Location card on the lead overview.
                </p>
              </>
            )}

            {tab === 'details' && (
              <>
                <fieldset>
                  <legend className="label">Priority</legend>
                  <div className="grid grid-cols-4 gap-2" role="radiogroup">
                    {PRIORITIES.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        role="radio"
                        aria-checked={priority === p.id}
                        onClick={() => setPriority(p.id)}
                        className={`py-2 text-sm font-medium rounded-lg border cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                          priority === p.id ? `${p.on} text-white` : 'bg-white text-slate-700 border-line hover:border-slate-400'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="el-status" className="label">
                      Status
                    </label>
                    <select
                      id="el-status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as LeadStatus)}
                      className="select"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="el-ind" className="label">
                      Industry
                    </label>
                    <input
                      id="el-ind"
                      type="text"
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      placeholder="e.g. Logistics, Retail"
                      className="input"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="el-prod" className="label">
                    Solution pitched
                  </label>
                  <input
                    id="el-prod"
                    type="text"
                    value={productService}
                    onChange={(e) => setProductService(e.target.value)}
                    placeholder="e.g. ERP and mobile sales app"
                    className="input"
                  />
                </div>

                <div>
                  <label htmlFor="el-req" className="label">
                    Requirement
                  </label>
                  <textarea
                    id="el-req"
                    rows={3}
                    value={requirement}
                    onChange={(e) => setRequirement(e.target.value)}
                    placeholder="Current tools, pain points, expected outcome…"
                    className="textarea"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="el-budget" className="label">
                      Estimated budget (₹)
                    </label>
                    <input
                      id="el-budget"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                      placeholder="Not known"
                      className="input tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="el-time" className="label">
                      Purchase timeline
                    </label>
                    <select
                      id="el-time"
                      value={timeline}
                      onChange={(e) => setTimeline(e.target.value)}
                      className="select"
                    >
                      <option value="">Not known</option>
                      {timeline && !TIMELINES.includes(timeline) && <option value={timeline}>{timeline}</option>}
                      {TIMELINES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="el-dm" className="label">
                      Decision maker
                    </label>
                    <input
                      id="el-dm"
                      type="text"
                      value={decisionMaker}
                      onChange={(e) => setDecisionMaker(e.target.value)}
                      className="input"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="el-close" className="label">
                      Expected close date
                    </label>
                    <input
                      id="el-close"
                      type="date"
                      value={closing}
                      onChange={(e) => setClosing(e.target.value)}
                      className="input tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="el-terms" className="label">
                      Payment terms
                    </label>
                    <input
                      id="el-terms"
                      type="text"
                      value={paymentTerms}
                      onChange={(e) => setPaymentTerms(e.target.value)}
                      placeholder="e.g. 50% advance, 50% on delivery"
                      className="input"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-line bg-slate-50 p-4 space-y-2">
                  <label htmlFor="el-prob" className="label">
                    Win probability: <span className="tabular-nums">{probability}%</span>
                  </label>
                  <input
                    id="el-prob"
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={probability}
                    onChange={(e) => setProbability(Number(e.target.value))}
                    className="w-full accent-brand"
                  />
                  <p className="text-xs text-slate-600">
                    Expected revenue:{' '}
                    <span className="font-semibold text-ink tabular-nums">
                      {lead.dealValue > 0
                        ? formatCurrency(Math.round(lead.dealValue * (probability / 100)), lead.currency)
                        : '—'}
                    </span>
                    . Use &ldquo;Update pricing&rdquo; to change the quoted price or discount.
                  </p>
                </div>

                <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={competitor}
                    onChange={(e) => setCompetitor(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 accent-brand"
                  />
                  A competitor is also being considered
                </label>
                {competitor && (
                  <div>
                    <label htmlFor="el-comp" className="label">
                      Competitor name
                    </label>
                    <input
                      id="el-comp"
                      type="text"
                      value={competitorName}
                      onChange={(e) => setCompetitorName(e.target.value)}
                      placeholder="e.g. Zoho, a local vendor"
                      className="input"
                    />
                  </div>
                )}
              </>
            )}
          </div>
          <button type="submit" className="hidden" tabIndex={-1} aria-hidden="true" />
        </form>

        <div className="modal-footer">
          {submitted && !contactOk && (
            <span role="alert" className="mr-auto text-sm text-red-600">
              Fix the highlighted fields on the Contact tab.
            </span>
          )}
          <button type="button" onClick={onClose} className="btn btn-ghost btn-md">
            Cancel
          </button>
          <button type="submit" form="el-form" className="btn btn-primary btn-md">
            Save changes
          </button>
        </div>
      </div>
    </div>
  );
};
