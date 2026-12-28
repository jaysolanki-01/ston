import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, Loader2, MapPin, Navigation, UserPlus, X } from 'lucide-react';
import { useCRMData } from '../../contexts/CRMDataContext';
import { LeadPriority, LeadSource, LeadStatus, PipelineStage } from '../../types';
import { POPULAR_TIMEZONES } from '../../utils/timezone';
import { geocodeAddress } from '../../utils/geocode';
import { localDateStr } from '../../utils/dates';
import { STAGES } from '../../utils/stages';
import { citiesOf, hasPlaces, statesOf } from '../../data/places';
import { LocationPreviewMap } from './LocationPreviewMap';

interface AddLeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLeadCreated?: (leadId: string) => void;
}

type Step = 'contact' | 'needs' | 'deal';
const STEPS: { id: Step; label: string }[] = [
  { id: 'contact', label: 'Contact' },
  { id: 'needs', label: 'Needs' },
  { id: 'deal', label: 'Deal' },
];

const SOURCES: LeadSource[] = ['Website', 'Google', 'Instagram', 'Facebook', 'LinkedIn', 'WhatsApp', 'Referral', 'Cold Call', 'Email', 'Advertisement', 'Exhibition/Event', 'Existing Client', 'Other'];
const COUNTRIES = ['India', 'United States', 'United Kingdom', 'UAE', 'Singapore', 'Australia', 'Canada', 'Other'];
const TIMELINES = ['Immediate (This week)', 'Within 30 Days', 'Within 60 Days', 'Next Quarter'];
const PRIORITIES: { id: LeadPriority; label: string; on: string }[] = [
  { id: 'LOW', label: 'Low', on: 'bg-slate-700 border-slate-700' },
  { id: 'MEDIUM', label: 'Medium', on: 'bg-brand border-brand' },
  { id: 'HIGH', label: 'High', on: 'bg-amber-600 border-amber-600' },
  { id: 'URGENT', label: 'Hot', on: 'bg-red-600 border-red-600' },
];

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

const num = (s: string) => (s.trim() === '' ? 0 : Math.max(0, Number(s) || 0));
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

export const AddLeadModal: React.FC<AddLeadModalProps> = ({ isOpen, onClose, onLeadCreated }) => {
  const { addLead, checkDuplicateLead } = useCRMData();
  const [step, setStep] = useState<Step>('contact');
  const [submitted, setSubmitted] = useState(false);
  const firstField = useRef<HTMLInputElement>(null);

  // Contact
  const [company, setCompany] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [source, setSource] = useState<LeadSource>('Website');
  const [country, setCountry] = useState('India');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [stateOther, setStateOther] = useState(false);
  const [cityOther, setCityOther] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [pinZoom, setPinZoom] = useState(11);
  const [locating, setLocating] = useState(false);
  const [locateMsg, setLocateMsg] = useState('');

  // Needs
  const [priority, setPriority] = useState<LeadPriority>('MEDIUM');
  const [industry, setIndustry] = useState('');
  const [productService, setProductService] = useState('');
  const [requirement, setRequirement] = useState('');
  const [budget, setBudget] = useState('');
  const [timeline, setTimeline] = useState('');
  const [decisionMaker, setDecisionMaker] = useState('');

  // Deal
  const [stage, setStage] = useState<PipelineStage>('NEW');
  const [price, setPrice] = useState('');
  const [discount, setDiscount] = useState('');
  const [probability, setProbability] = useState(20);
  const [closing, setClosing] = useState(localDateStr(new Date(Date.now() + 30 * 864e5)));
  const [competitor, setCompetitor] = useState(false);
  const [competitorName, setCompetitorName] = useState('');

  useEffect(() => { if (isOpen) firstField.current?.focus(); }, [isOpen]);
  useEffect(() => {
    if (!isOpen) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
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

  const dup = company.trim().length > 2 || phoneDigits.length > 5 || email.trim().length > 5 ? checkDuplicateLead(phone, email, company) : undefined;

  const net = Math.max(0, num(price) - num(discount));
  const weighted = net * (probability / 100);

  const COUNTRY_VIEW: Record<string, { c: [number, number]; z: number }> = {
    India: { c: [22.6, 79.0], z: 4 }, 'United States': { c: [39.5, -98.35], z: 3 }, 'United Kingdom': { c: [54.0, -2.5], z: 5 },
    UAE: { c: [24.5, 54.5], z: 6 }, Singapore: { c: [1.35, 103.82], z: 11 }, Australia: { c: [-25.3, 134.0], z: 3 }, Canada: { c: [56.0, -96.0], z: 3 },
  };
  const view = COUNTRY_VIEW[country] || { c: [20, 0] as [number, number], z: 2 };
  const listed = hasPlaces(country);
  const states = statesOf(country);
  const cities = citiesOf(country, state);

  const changeCountry = (c: string) => {
    setCountry(c);
    const tz = POPULAR_TIMEZONES.find((t) => t.country === c);
    if (tz) setTimezone(tz.value);
    setState(''); setCity(''); setStateOther(false); setCityOther(false);
    setCoords(null); setLocateMsg('');
  };

  const changeState = (v: string) => {
    setCity(''); setCityOther(false); setCoords(null); setLocateMsg('');
    if (v === '__other') { setStateOther(true); setState(''); }
    else { setStateOther(false); setState(v); }
  };

  const changeCity = (v: string) => {
    setLocateMsg('');
    if (v === '__other') { setCityOther(true); setCity(''); return; }
    setCityOther(false);
    setCity(v);
    const hit = cities.find((c) => c.name === v);
    if (hit) { setCoords({ lat: hit.lat, lng: hit.lng }); setPinZoom(11); }
  };

  const movePin = (lat: number, lng: number) => { setCoords({ lat, lng }); setPinZoom((z) => Math.max(z, 14)); setLocateMsg(''); };

  const locate = async () => {
    const q = [fullAddress.trim(), city, state, postalCode, country].filter(Boolean).join(', ');
    if (!fullAddress.trim() && !city.trim() && !postalCode.trim()) return;
    setLocating(true);
    setLocateMsg('');
    try {
      const geo = await geocodeAddress(q);
      if (geo) {
        setCoords({ lat: geo.lat, lng: geo.lng });
        setPinZoom(fullAddress.trim() ? 16 : 12);
        if (geo.pincode && !postalCode) setPostalCode(geo.pincode);
        if (geo.city && !city) { setCity(geo.city); setCityOther(true); }
        if (geo.state && !state) { setState(geo.state); setStateOther(true); }
        if (geo.approximate && fullAddress.trim()) setLocateMsg('Could not find that exact address, so the pin is at the city centre. Drag it to the right spot.');
      } else {
        setLocateMsg(coords ? 'Could not find that exact address, so the pin stays where it is. Drag it to adjust.' : 'Could not find that place. Check the spelling, or click the map to place the pin yourself.');
      }
    } catch {
      setLocateMsg('Could not look that up right now. Click the map to place the pin, or add the location later.');
    } finally {
      setLocating(false);
    }
  };

  const save = (e?: React.FormEvent) => {
    e?.preventDefault();
    setSubmitted(true);
    if (!contactOk) { setStep('contact'); return; }
    const price0 = num(price);
    const disc = Math.min(num(discount), price0);
    const dealValue = Math.max(0, price0 - disc);
    const place = [city, state, postalCode, country].filter(Boolean).join(', ');
    const lead = addLead({
      name: name.trim(),
      company: company.trim(),
      contactPerson: name.trim(),
      phone: phone.trim(),
      whatsapp: whatsapp.trim() || phone.trim(),
      email: email.trim(),
      website: website.trim() || undefined,
      country,
      state: state.trim() || undefined,
      city: city.trim(),
      postalCode: postalCode.trim() || undefined,
      fullAddress: fullAddress.trim() || place,
      latitude: coords?.lat,
      longitude: coords?.lng,
      mapsLocationUrl: coords ? `https://www.openstreetmap.org/?mlat=${coords.lat}&mlon=${coords.lng}#map=16/${coords.lat}/${coords.lng}` : undefined,
      timezone,
      source,
      industry: industry.trim() || undefined,
      requirement: requirement.trim() || 'To be discussed',
      productServiceRequired: productService.trim() || 'To be discussed',
      estimatedBudget: num(budget),
      decisionMaker: decisionMaker.trim() || name.trim(),
      expectedPurchaseTimeline: timeline || undefined,
      priority,
      initialPricePitched: price0,
      latestPricePitched: price0,
      currency: 'INR',
      dealValue,
      expectedRevenue: Math.round(dealValue * (probability / 100)),
      discountOffered: disc,
      discountPercentage: price0 > 0 ? Math.round((disc / price0) * 1000) / 10 : 0,
      competitorInvolved: competitor,
      competitorName: competitor ? competitorName.trim() || undefined : undefined,
      stage,
      status: STATUS_FOR_STAGE[stage],
      probability,
      expectedClosingDate: closing,
      nextAction: 'Call',
      nextFollowUpDate: localDateStr(),
      nextFollowUpTime: '11:00',
    });
    onClose();
    onLeadCreated?.(lead.id);
  };

  const err = (id: string, msg: string) => msg ? <p id={id} className="text-sm text-red-600 mt-1">{msg}</p> : null;
  const stepDone = (s: Step) => (s === 'contact' ? contactOk : s === 'needs' ? !!(requirement || productService || budget) : !!price);
  const idx = STEPS.findIndex((s) => s.id === step);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal max-w-2xl" role="dialog" aria-modal="true" aria-labelledby="al-title">
        <div className="modal-header">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-brand-light text-brand flex items-center justify-center shrink-0" aria-hidden="true"><UserPlus className="w-5 h-5" /></span>
            <div className="min-w-0">
              <h2 id="al-title" className="text-base font-semibold text-ink">Add a lead</h2>
              <p className="text-sm text-slate-600">Only name, company and phone are needed. The rest can wait.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4" aria-hidden="true" /></button>
        </div>

        <div role="tablist" aria-label="Lead details" className="flex border-b border-line px-3 shrink-0">
          {STEPS.map((s, i) => (
            <button key={s.id} type="button" role="tab" id={`al-tab-${s.id}`} aria-selected={step === s.id} aria-controls="al-panel" onClick={() => setStep(s.id)}
              className={`flex items-center gap-2 px-3.5 py-3 text-sm font-medium border-b-2 -mb-px cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:bg-slate-50 ${step === s.id ? 'border-brand text-brand font-semibold' : 'border-transparent text-slate-600 hover:text-ink'}`}>
              <span className={`w-5 h-5 rounded-full text-xs font-semibold flex items-center justify-center ${stepDone(s.id) && step !== s.id ? 'bg-emerald-100 text-emerald-700' : step === s.id ? 'bg-brand text-white' : 'bg-slate-100 text-slate-700'}`}>
                {stepDone(s.id) && step !== s.id ? <Check className="w-3 h-3" aria-hidden="true" /> : i + 1}
              </span>
              {s.label}
            </button>
          ))}
        </div>

        {dup && (
          <div role="status" className="px-6 py-3 bg-amber-50 border-b border-amber-200 flex items-start gap-3 text-sm text-amber-900 shrink-0">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div><span className="font-semibold">This may already be in your CRM:</span> {dup.company} ({dup.name}), owned by {dup.ownerName}. You can still save it.</div>
          </div>
        )}

        <form id="al-form" onSubmit={save} noValidate className="modal-body" aria-labelledby={`al-tab-${step}`}>
          <div id="al-panel" role="tabpanel" aria-labelledby={`al-tab-${step}`} className="space-y-4">
            {step === 'contact' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="al-company" className="label">Company <span className="text-red-600" aria-hidden="true">*</span></label>
                    <input id="al-company" ref={firstField} type="text" required aria-required="true" aria-invalid={!!show('company')} aria-describedby={show('company') ? 'al-company-e' : undefined} value={company} onChange={(e) => setCompany(e.target.value)} placeholder="e.g. BlueWave Inc." className="input" autoComplete="organization" />
                    {err('al-company-e', show('company'))}
                  </div>
                  <div>
                    <label htmlFor="al-name" className="label">Contact person <span className="text-red-600" aria-hidden="true">*</span></label>
                    <input id="al-name" type="text" required aria-required="true" aria-invalid={!!show('name')} aria-describedby={show('name') ? 'al-name-e' : undefined} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Vikram Singhania" className="input" autoComplete="off" />
                    {err('al-name-e', show('name'))}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="al-phone" className="label">Phone <span className="text-red-600" aria-hidden="true">*</span></label>
                    <input id="al-phone" type="tel" required aria-required="true" aria-invalid={!!show('phone')} aria-describedby={show('phone') ? 'al-phone-e' : undefined} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98200 00000" className="input tabular-nums" autoComplete="off" />
                    {err('al-phone-e', show('phone'))}
                  </div>
                  <div>
                    <label htmlFor="al-wa" className="label">WhatsApp <span className="text-slate-500 font-normal">(if different)</span></label>
                    <input id="al-wa" type="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className="input tabular-nums" />
                  </div>
                  <div>
                    <label htmlFor="al-email" className="label">Email</label>
                    <input id="al-email" type="email" aria-invalid={!!show('email')} aria-describedby={show('email') ? 'al-email-e' : undefined} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" className="input" />
                    {err('al-email-e', show('email'))}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="al-web" className="label">Website</label>
                    <input id="al-web" type="text" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="company.com" className="input" />
                  </div>
                  <div>
                    <label htmlFor="al-source" className="label">Where did the lead come from?</label>
                    <select id="al-source" value={source} onChange={(e) => setSource(e.target.value as LeadSource)} className="select">
                      {SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                </div>

                <fieldset className="rounded-xl border border-line bg-slate-50 p-4 space-y-3">
                  <legend className="px-1 text-sm font-semibold text-ink flex items-center gap-1.5"><MapPin className="w-4 h-4 text-brand" aria-hidden="true" /> Location</legend>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label htmlFor="al-country" className="label">Country</label>
                      <select id="al-country" value={country} onChange={(e) => changeCountry(e.target.value)} className="select">
                        {COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="al-state" className="label">State</label>
                      {listed && !stateOther ? (
                        <select id="al-state" value={state} onChange={(e) => changeState(e.target.value)} className="select">
                          <option value="">Choose…</option>
                          {states.map((x) => <option key={x} value={x}>{x}</option>)}
                          <option value="__other">Other (type it)</option>
                        </select>
                      ) : (
                        <div className="flex gap-1.5">
                          <input id="al-state" type="text" value={state} onChange={(e) => setState(e.target.value)} className="input" />
                          {listed && <button type="button" onClick={() => { setStateOther(false); setState(''); setCity(''); setCityOther(false); }} className="btn btn-ghost btn-sm shrink-0" aria-label="Back to the state list">List</button>}
                        </div>
                      )}
                    </div>
                    <div>
                      <label htmlFor="al-city" className="label">City</label>
                      {listed && !stateOther && !cityOther ? (
                        <select id="al-city" value={city} onChange={(e) => changeCity(e.target.value)} disabled={!state} className="select disabled:bg-slate-100 disabled:cursor-not-allowed">
                          <option value="">{state ? 'Choose…' : 'Pick a state first'}</option>
                          {cities.map((x) => <option key={x.name} value={x.name}>{x.name}</option>)}
                          {state && <option value="__other">Other (type it)</option>}
                        </select>
                      ) : (
                        <div className="flex gap-1.5">
                          <input id="al-city" type="text" value={city} onChange={(e) => setCity(e.target.value)} className="input" />
                          {listed && !stateOther && <button type="button" onClick={() => { setCityOther(false); setCity(''); }} className="btn btn-ghost btn-sm shrink-0" aria-label="Back to the city list">List</button>}
                        </div>
                      )}
                    </div>
                    <div>
                      <label htmlFor="al-zip" className="label">Pincode</label>
                      <input id="al-zip" type="text" value={postalCode} onChange={(e) => setPostalCode(e.target.value)} className="input tabular-nums" />
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
                    <div className="flex-1">
                      <label htmlFor="al-addr" className="label">Street address <span className="text-slate-500 font-normal">(optional)</span></label>
                      <input id="al-addr" type="text" value={fullAddress} onChange={(e) => setFullAddress(e.target.value)} placeholder="Floor, building, road, landmark" className="input" />
                    </div>
                    <button type="button" onClick={locate} disabled={locating || !(fullAddress.trim() || city.trim() || postalCode.trim())} className="btn btn-secondary btn-md disabled:opacity-50 disabled:cursor-not-allowed">
                      {locating ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Navigation className="w-4 h-4" aria-hidden="true" />}
                      {locating ? 'Locating…' : 'Find address'}
                    </button>
                  </div>
                  <LocationPreviewMap coords={coords} zoom={pinZoom} fallbackCenter={view.c} fallbackZoom={view.z} onPick={movePin} />
                  <div aria-live="polite" className="text-sm">
                    {coords ? (
                      <p className="text-emerald-800 flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" /><span>Pin saved at <span className="tabular-nums font-medium">{coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}</span>. Drag it or click the map to adjust.</span></p>
                    ) : (
                      <p className="text-slate-600">Choose a city to drop a pin, or type a street address and press Find address. You can also click the map.</p>
                    )}
                    {locateMsg && <p className="text-amber-700 mt-1">{locateMsg}</p>}
                  </div>
                  <div>
                    <label htmlFor="al-tz" className="label">Client&rsquo;s timezone</label>
                    <select id="al-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)} className="select">
                      {!POPULAR_TIMEZONES.some((t) => t.value === timezone) && <option value={timezone}>{timezone}</option>}
                      {POPULAR_TIMEZONES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  </div>
                </fieldset>
              </>
            )}

            {step === 'needs' && (
              <>
                <fieldset>
                  <legend className="label">How hot is this lead?</legend>
                  <div className="grid grid-cols-4 gap-2" role="radiogroup">
                    {PRIORITIES.map((p) => (
                      <button key={p.id} type="button" role="radio" aria-checked={priority === p.id} onClick={() => setPriority(p.id)}
                        className={`py-2 text-sm font-medium rounded-lg border cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${priority === p.id ? `${p.on} text-white` : 'bg-white text-slate-700 border-line hover:border-slate-400'}`}>
                        {p.label}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="al-ind" className="label">Industry</label>
                    <input id="al-ind" type="text" value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="e.g. Logistics, Retail" className="input" />
                  </div>
                  <div>
                    <label htmlFor="al-prod" className="label">What do they want to buy?</label>
                    <input id="al-prod" type="text" value={productService} onChange={(e) => setProductService(e.target.value)} placeholder="e.g. ERP and a mobile sales app" className="input" />
                  </div>
                </div>
                <div>
                  <label htmlFor="al-req" className="label">What problem are they solving?</label>
                  <textarea id="al-req" rows={3} value={requirement} onChange={(e) => setRequirement(e.target.value)} placeholder="Current tools, pain points, what a good outcome looks like…" className="textarea" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="al-budget" className="label">Their budget (₹)</label>
                    <input id="al-budget" type="number" inputMode="numeric" min="0" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="Not known" className="input tabular-nums" />
                  </div>
                  <div>
                    <label htmlFor="al-time" className="label">Planning to buy</label>
                    <select id="al-time" value={timeline} onChange={(e) => setTimeline(e.target.value)} className="select">
                      <option value="">Not known</option>
                      {TIMELINES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="al-dm" className="label">Who decides?</label>
                    <input id="al-dm" type="text" value={decisionMaker} onChange={(e) => setDecisionMaker(e.target.value)} placeholder="Defaults to the contact" className="input" />
                  </div>
                </div>
              </>
            )}

            {step === 'deal' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="al-stage" className="label">Pipeline stage</label>
                    <select id="al-stage" value={stage} onChange={(e) => setStage(e.target.value as PipelineStage)} className="select">
                      {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="al-close" className="label">Expected close date</label>
                    <input id="al-close" type="date" value={closing} onChange={(e) => setClosing(e.target.value)} className="input tabular-nums" />
                  </div>
                </div>
                <div className="rounded-xl border border-line bg-slate-50 p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="al-price" className="label">Price you pitched (₹)</label>
                      <input id="al-price" type="number" inputMode="numeric" min="0" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Not pitched yet" className="input tabular-nums" />
                    </div>
                    <div>
                      <label htmlFor="al-disc" className="label">Discount (₹)</label>
                      <input id="al-disc" type="number" inputMode="numeric" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="0" className="input tabular-nums" />
                    </div>
                    <div>
                      <div className="label">Deal value</div>
                      <div className="h-10 flex items-center px-3 rounded-lg border border-line bg-white font-semibold tabular-nums text-ink" aria-live="polite">{net > 0 ? inr(net) : '—'}</div>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="al-prob" className="label">Chance of winning: <span className="tabular-nums">{probability}%</span></label>
                    <input id="al-prob" type="range" min="0" max="100" step="5" value={probability} onChange={(e) => setProbability(Number(e.target.value))} className="w-full accent-brand" />
                    <p className="text-sm text-slate-600 mt-1">Expected revenue: <span className="font-semibold text-ink tabular-nums">{net > 0 ? inr(weighted) : '—'}</span></p>
                  </div>
                </div>
                <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={competitor} onChange={(e) => setCompetitor(e.target.checked)} className="w-4 h-4 rounded border-slate-300 accent-brand" />
                  A competitor is also being considered
                </label>
                {competitor && (
                  <div>
                    <label htmlFor="al-comp" className="label">Competitor</label>
                    <input id="al-comp" type="text" value={competitorName} onChange={(e) => setCompetitorName(e.target.value)} placeholder="e.g. Zoho, a local vendor" className="input" />
                  </div>
                )}
              </>
            )}
          </div>
          <button type="submit" className="hidden" tabIndex={-1} aria-hidden="true" />
        </form>

        <div className="modal-footer">
          {submitted && !contactOk && <span role="alert" className="mr-auto text-sm text-red-600">Fix the highlighted fields on the Contact step.</span>}
          <button type="button" onClick={onClose} className="btn btn-ghost btn-md">Cancel</button>
          {idx > 0 && <button type="button" onClick={() => setStep(STEPS[idx - 1].id)} className="btn btn-secondary btn-md">Back</button>}
          {idx < STEPS.length - 1 ? (
            <>
              <button type="button" onClick={() => save()} className="btn btn-secondary btn-md">Save lead</button>
              <button type="button" onClick={() => setStep(STEPS[idx + 1].id)} className="btn btn-primary btn-md">Next</button>
            </>
          ) : (
            <button type="button" onClick={() => save()} className="btn btn-primary btn-md">Save lead</button>
          )}
        </div>
      </div>
    </div>
  );
};
