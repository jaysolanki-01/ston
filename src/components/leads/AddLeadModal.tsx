import { localDateStr } from '../../utils/dates';
import React, { useState } from 'react';
import {
  X,
  Building,
  User as UserIcon,
  Phone,
  Mail,
  Globe,
  MapPin,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Navigation,
  Loader2,
} from 'lucide-react';
import { useCRMData } from '../../contexts/CRMDataContext';
import { LeadPriority, LeadSource, PipelineStage, LeadStatus } from '../../types';
import { POPULAR_TIMEZONES } from '../../utils/timezone';
import { geocodeAddress } from '../../utils/googleMaps';

interface AddLeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLeadCreated?: (leadId: string) => void;
}

export const AddLeadModal: React.FC<AddLeadModalProps> = ({
  isOpen,
  onClose,
  onLeadCreated,
}) => {
  const { addLead, checkDuplicateLead } = useCRMData();

  // Form State
  const [activeTab, setActiveTab] = useState<'basic' | 'qualification' | 'sales'>('basic');

  // Basic info
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [country, setCountry] = useState('India');
  const [state, setState] = useState('Maharashtra');
  const [city, setCity] = useState('Mumbai');
  const [postalCode, setPostalCode] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [latitude, setLatitude] = useState<number | undefined>(undefined);
  const [longitude, setLongitude] = useState<number | undefined>(undefined);
  const [mapsLocationUrl, setMapsLocationUrl] = useState('');
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [source, setSource] = useState<LeadSource>('Website');

  // Qualification
  const [industry, setIndustry] = useState('B2B Technology / SaaS');
  const [businessType, setBusinessType] = useState('B2B Enterprise');
  const [clientType, setClientType] = useState('Corporate');
  const [requirement, setRequirement] = useState('');
  const [productServiceRequired, setProductServiceRequired] = useState('Custom Sales CRM Suite');
  const [estimatedBudget, setEstimatedBudget] = useState<number>(500000);
  const [decisionMaker, setDecisionMaker] = useState('');
  const [numberOfDecisionMakers, setNumberOfDecisionMakers] = useState<number>(1);
  const [expectedPurchaseTimeline, setExpectedPurchaseTimeline] = useState('Within 30 Days');
  const [priority, setPriority] = useState<LeadPriority>('HIGH');

  // Sales Info
  const [initialPricePitched, setInitialPricePitched] = useState<number>(500000);
  const [currency, setCurrency] = useState('INR');
  const [discountOffered, setDiscountOffered] = useState<number>(0);
  const [competitorInvolved, setCompetitorInvolved] = useState(false);
  const [competitorName, setCompetitorName] = useState('');
  const [stage, setStage] = useState<PipelineStage>('NEW');
  const [status, setStatus] = useState<LeadStatus>('New Lead');
  const [probability, setProbability] = useState<number>(40);
  const [expectedClosingDate, setExpectedClosingDate] = useState(
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );
  const [paymentTerms, setPaymentTerms] = useState('50% advance, 50% delivery');

  // Duplicate state
  const [duplicateWarning, setDuplicateWarning] = useState<{
    exists: boolean;
    leadName?: string;
    leadCompany?: string;
    ownerName?: string;
  } | null>(null);

  if (!isOpen) return null;

  // Real-time duplicate check
  const handleContactBlur = () => {
    if (phone.length > 5 || email.length > 5 || company.length > 2) {
      const match = checkDuplicateLead(phone, email, company);
      if (match) {
        setDuplicateWarning({
          exists: true,
          leadName: match.name,
          leadCompany: match.company,
          ownerName: match.ownerName,
        });
        return;
      }
    }
    setDuplicateWarning(null);
  };

  const handleCountryChange = (selectedCountry: string) => {
    setCountry(selectedCountry);
    const tzMatch = POPULAR_TIMEZONES.find((t) => t.country === selectedCountry);
    if (tzMatch) {
      setTimezone(tzMatch.value);
    }
  };

  const handleAutoGeocode = async () => {
    const query = fullAddress || `${city}, ${state} ${postalCode}, ${country}`;
    if (!query.trim()) return;

    setIsGeocoding(true);
    try {
      const geo = await geocodeAddress(query);
      if (geo) {
        setLatitude(geo.lat);
        setLongitude(geo.lng);
        if (geo.pincode && !postalCode) setPostalCode(geo.pincode);
        if (geo.city && !city) setCity(geo.city);
        if (geo.state && !state) setState(geo.state);
        if (geo.country && !country) setCountry(geo.country);
        if (!mapsLocationUrl) {
          setMapsLocationUrl(`https://maps.google.com/?q=${geo.lat},${geo.lng}`);
        }
      }
    } finally {
      setIsGeocoding(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!company.trim() || !name.trim() || !phone.trim()) {
      alert('Please fill in required fields: Company Name, Contact Name, and Phone Number.');
      return;
    }

    const discountPercentage = initialPricePitched > 0 ? (discountOffered / initialPricePitched) * 100 : 0;
    const finalDealValue = Math.max(0, initialPricePitched - discountOffered);
    const expectedRevenue = Math.round(finalDealValue * (probability / 100));

    const newLead = addLead({
      name,
      company,
      contactPerson: contactPerson || name,
      phone,
      whatsapp: whatsapp || phone,
      email,
      website,
      country,
      state,
      city,
      postalCode: postalCode || undefined,
      fullAddress: fullAddress || `${city}, ${state} ${postalCode}, ${country}`,
      latitude,
      longitude,
      mapsLocationUrl: mapsLocationUrl || (latitude && longitude ? `https://maps.google.com/?q=${latitude},${longitude}` : undefined),
      timezone,
      source,
      industry,
      businessType,
      clientType,
      requirement: requirement || 'Custom Solution Required',
      productServiceRequired,
      estimatedBudget,
      decisionMaker: decisionMaker || name,
      numberOfDecisionMakers,
      expectedPurchaseTimeline,
      priority,
      initialPricePitched,
      latestPricePitched: initialPricePitched,
      currency,
      dealValue: finalDealValue,
      expectedRevenue,
      discountOffered,
      discountPercentage: Math.round(discountPercentage * 10) / 10,
      competitorInvolved,
      competitorName: competitorInvolved ? competitorName : undefined,
      stage,
      status,
      probability,
      expectedClosingDate,
      paymentTerms,
      nextAction: 'Call',
      nextFollowUpDate: localDateStr(),
      nextFollowUpTime: '11:00',
    });

    onClose();
    if (onLeadCreated) {
      onLeadCreated(newLead.id);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50/50 rounded-t-2xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand/10 text-brand flex items-center justify-center font-bold">
              <Building className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 tracking-tight">Create New Sales Lead</h2>
              <p className="text-xs text-slate-500">Record inbound prospect, qualification & initial pricing</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Duplicate Warning Banner */}
        {duplicateWarning && (
          <div className="px-6 py-3 bg-amber-50 border-b border-amber-200 flex items-center gap-3 text-amber-900 text-xs">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <div>
              <span className="font-semibold">Possible Duplicate Lead Detected:</span> Record matching &quot;{duplicateWarning.leadCompany}&quot; ({duplicateWarning.leadName}) already exists under {duplicateWarning.ownerName}.
            </div>
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex border-b border-slate-200 px-6 bg-white shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('basic')}
            className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'basic'
                ? 'border-brand text-brand'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            1. Basic & Contact Info
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('qualification')}
            className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'qualification'
                ? 'border-brand text-brand'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            2. Qualification & Needs
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sales')}
            className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'sales'
                ? 'border-brand text-brand'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            3. Pricing & Sales Stage
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {activeTab === 'basic' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Company Name <span className="text-brand">*</span>
                  </label>
                  <div className="relative">
                    <Building className="w-4 h-4 absolute left-3 top-3 text-slate-500" />
                    <input
                      type="text"
                      required
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      onBlur={handleContactBlur}
                      placeholder="e.g. Reliance Retail / BlueWave Inc."
                      className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Primary Contact Person <span className="text-brand">*</span>
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 absolute left-3 top-3 text-slate-500" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (!contactPerson) setContactPerson(e.target.value);
                      }}
                      onBlur={handleContactBlur}
                      placeholder="e.g. Vikram Singhania"
                      className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phone Number <span className="text-brand">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 absolute left-3 top-3 text-slate-500" />
                    <input
                      type="text"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      onBlur={handleContactBlur}
                      placeholder="+91 98200 00000"
                      className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    WhatsApp Number
                  </label>
                  <input
                    type="text"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="Defaults to Phone"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3 top-3 text-slate-500" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onBlur={handleContactBlur}
                      placeholder="contact@company.com"
                      className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Company Website
                  </label>
                  <div className="relative">
                    <Globe className="w-4 h-4 absolute left-3 top-3 text-slate-500" />
                    <input
                      type="text"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      placeholder="https://company.com"
                      className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Lead Source <span className="text-brand">*</span>
                  </label>
                  <select
                    value={source}
                    onChange={(e) => setSource(e.target.value as LeadSource)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand bg-white"
                  >
                    {[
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
                    ].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Geographic & International Timezone Section */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-brand" />
                  <span>Location & Client Timezone</span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Country</label>
                    <select
                      value={country}
                      onChange={(e) => handleCountryChange(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="India">India</option>
                      <option value="United States">United States</option>
                      <option value="United Kingdom">United Kingdom</option>
                      <option value="UAE">United Arab Emirates</option>
                      <option value="Singapore">Singapore</option>
                      <option value="Australia">Australia</option>
                      <option value="Canada">Canada</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">State / Province</label>
                    <input
                      type="text"
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      placeholder="e.g. Maharashtra, California"
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">City</label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Mumbai, New York"
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Pincode / Postal <span className="text-brand">*</span>
                    </label>
                    <input
                      type="text"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="e.g. 400021, 94111"
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Full Office Address</label>
                    <input
                      type="text"
                      value={fullAddress}
                      onChange={(e) => setFullAddress(e.target.value)}
                      placeholder="Floor, Building, Road, Landmark"
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={handleAutoGeocode}
                      disabled={isGeocoding}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#0F1115] hover:bg-black text-white text-xs font-bold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {isGeocoding ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Locating...</span>
                        </>
                      ) : (
                        <>
                          <Navigation className="w-3.5 h-3.5 text-brand" />
                          <span>Locate on Map</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {latitude && longitude && (
                  <div className="p-2.5 bg-emerald-50 rounded-lg border border-emerald-200 flex items-center justify-between text-xs text-emerald-800">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>GPS Coordinates Pinpointed:</span>
                      <strong className="tabular-nums">{latitude.toFixed(4)}, {longitude.toFixed(4)}</strong>
                    </div>
                    <span className="text-xs text-emerald-700">Verified via Google Maps API</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'qualification' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Industry</label>
                  <input
                    type="text"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    placeholder="e.g. Logistics, Healthcare, Retail"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Lead Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as LeadPriority)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-semibold"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent (Hot Deal)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Product / Service Scope Required
                </label>
                <input
                  type="text"
                  value={productServiceRequired}
                  onChange={(e) => setProductServiceRequired(e.target.value)}
                  placeholder="e.g. Sarvopaya Custom ERP + Mobile Sales App"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Detailed Client Requirement & Pain Points
                </label>
                <textarea
                  rows={3}
                  value={requirement}
                  onChange={(e) => setRequirement(e.target.value)}
                  placeholder="Summarize what the client is trying to solve, existing tools, expected outcomes..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Estimated Client Budget (₹)
                  </label>
                  <input
                    type="number"
                    value={estimatedBudget}
                    onChange={(e) => setEstimatedBudget(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Purchase Timeline
                  </label>
                  <select
                    value={expectedPurchaseTimeline}
                    onChange={(e) => setExpectedPurchaseTimeline(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Immediate (This week)">Immediate (This week)</option>
                    <option value="Within 30 Days">Within 30 Days</option>
                    <option value="Within 60 Days">Within 60 Days</option>
                    <option value="Next Quarter">Next Quarter</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Key Decision Maker
                  </label>
                  <input
                    type="text"
                    value={decisionMaker}
                    onChange={(e) => setDecisionMaker(e.target.value)}
                    placeholder="e.g. Managing Director & Board"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'sales' && (
            <div className="space-y-4">
              <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-900 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Commercial & Deal Value Setup</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Initial Price Pitched
                    </label>
                    <input
                      type="number"
                      value={initialPricePitched}
                      onChange={(e) => setInitialPricePitched(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm tabular-nums font-bold text-slate-900 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Discount Concession (₹)
                    </label>
                    <input
                      type="number"
                      value={discountOffered}
                      onChange={(e) => setDiscountOffered(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm tabular-nums font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Final Net Deal Value
                    </label>
                    <div className="w-full px-3 py-2 text-sm tabular-nums font-black text-emerald-700 bg-emerald-100/50 border border-emerald-300 rounded-lg">
                      ₹{Math.max(0, initialPricePitched - discountOffered).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Initial Pipeline Stage
                  </label>
                  <select
                    value={stage}
                    onChange={(e) => setStage(e.target.value as PipelineStage)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-semibold"
                  >
                    <option value="NEW">1. New</option>
                    <option value="CONTACTED">2. Contacted</option>
                    <option value="QUALIFIED">3. Qualified</option>
                    <option value="MEETING_SCHEDULED">4. Meeting Scheduled</option>
                    <option value="PROPOSAL_SENT">5. Proposal Sent</option>
                    <option value="NEGOTIATION">6. Negotiation</option>
                    <option value="WON">7. Won</option>
                    <option value="LOST">8. Lost</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Probability % ({probability}%)
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={probability}
                    onChange={(e) => setProbability(Number(e.target.value))}
                    className="w-full accent-brand mt-2"
                  />
                  <div className="flex justify-between text-xs text-slate-500 tabular-nums mt-1">
                    <span>0% (Low)</span>
                    <span>Weighted: ₹{Math.round(Math.max(0, initialPricePitched - discountOffered) * (probability / 100)).toLocaleString('en-IN')}</span>
                    <span>100% (Certain)</span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Target Closing Date
                  </label>
                  <input
                    type="date"
                    value={expectedClosingDate}
                    onChange={(e) => setExpectedClosingDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <input
                    type="checkbox"
                    id="compCheck"
                    checked={competitorInvolved}
                    onChange={(e) => setCompetitorInvolved(e.target.checked)}
                    className="w-4 h-4 text-brand rounded-sm accent-brand"
                  />
                  <label htmlFor="compCheck" className="text-xs font-semibold text-slate-800 cursor-pointer">
                    Competitor Vendor Involved in Evaluation
                  </label>
                </div>

                {competitorInvolved && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Competitor Name
                    </label>
                    <input
                      type="text"
                      value={competitorName}
                      onChange={(e) => setCompetitorName(e.target.value)}
                      placeholder="e.g. SAP / Zoho / Local Vendor"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Modal Footer */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between shrink-0">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>Auto-alerts employee email via Firebase Cloud Functions</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>

              {activeTab !== 'sales' && company.trim().length > 0 && (
                <button
                  type="submit"
                  className="px-3.5 py-2 text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
                  title="Save lead immediately with standard defaults"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Quick Create Now</span>
                </button>
              )}

              {activeTab !== 'sales' ? (
                <button
                  type="button"
                  onClick={() => setActiveTab(activeTab === 'basic' ? 'qualification' : 'sales')}
                  className="px-4 py-2 text-xs font-bold text-white bg-[#111215] hover:bg-black rounded-lg transition-colors cursor-pointer"
                >
                  Continue →
                </button>
              ) : (
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-brand hover:bg-[#D32F2F] rounded-lg shadow-sm transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Save & Open Lead
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
