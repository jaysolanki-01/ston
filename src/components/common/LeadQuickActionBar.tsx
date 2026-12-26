import React, { useState } from 'react';
import {
  Phone,
  MessageCircle,
  Mail,
  Calendar,
  Clock,
  MapPin,
  TrendingUp,
  FileText,
} from 'lucide-react';
import { Lead } from '../../types';
import { QuickLogModal } from './QuickLogModal';

interface LeadQuickActionBarProps {
  lead: Lead;
  onScheduleMeeting: () => void;
  onAddFollowUp: () => void;
  onUpdatePricing: () => void;
  onAddActivity: () => void;
}

export const LeadQuickActionBar: React.FC<LeadQuickActionBarProps> = ({
  lead,
  onScheduleMeeting,
  onAddFollowUp,
  onUpdatePricing,
}) => {
  const [showQuickLog, setShowQuickLog] = useState(false);
  const [activeChannel, setActiveChannel] = useState<'CALL' | 'WHATSAPP' | 'EMAIL' | 'NOTE'>('CALL');

  const cleanPhone = lead.phone?.replace(/[^0-9+]/g, '');
  const cleanWhatsApp = (lead.whatsapp || lead.phone)?.replace(/[^0-9+]/g, '');
  const mapsQuery = lead.mapsLocationUrl || `https://maps.google.com/?q=${encodeURIComponent(`${lead.company}, ${lead.city}, ${lead.country}`)}`;

  const handlePhoneClick = () => {
    setActiveChannel('CALL');
    setShowQuickLog(true);
  };

  const handleWhatsAppClick = () => {
    setActiveChannel('WHATSAPP');
    setShowQuickLog(true);
  };

  const handleEmailClick = () => {
    setActiveChannel('EMAIL');
    setShowQuickLog(true);
  };

  const handleNoteClick = () => {
    setActiveChannel('NOTE');
    setShowQuickLog(true);
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5 p-2 bg-white rounded-xl border border-slate-200/90 shadow-2xs">
        {/* Quick Log Interaction Trigger */}
        <button
          type="button"
          onClick={handleNoteClick}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-brand hover:bg-brand-dark transition-colors cursor-pointer shadow-2xs"
          title="Log communication outcome immediately"
        >
          <FileText className="w-3.5 h-3.5 text-white" />
          <span>Quick Log</span>
        </button>

        <div className="h-4 w-px bg-slate-200 mx-1" />

        {/* Direct Call with prompt */}
        {cleanPhone && (
          <a
            href={`tel:${cleanPhone}`}
            onClick={handlePhoneClick}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 transition-colors"
            title={`Call ${lead.name} (${lead.phone})`}
          >
            <Phone className="w-3.5 h-3.5 text-blue-600" />
            <span>Call</span>
          </a>
        )}

        {/* WhatsApp Button */}
        {cleanWhatsApp && (
          <a
            href={`https://wa.me/${cleanWhatsApp.replace('+', '')}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleWhatsAppClick}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 transition-colors"
            title="Open WhatsApp chat"
          >
            <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
            <span>WhatsApp</span>
          </a>
        )}

        {/* Email Button */}
        {lead.email && (
          <a
            href={`mailto:${lead.email}?subject=Sarvopaya%20-%20Follow-up%20re:%20${encodeURIComponent(lead.company)}`}
            onClick={handleEmailClick}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 transition-colors"
            title={`Email ${lead.email}`}
          >
            <Mail className="w-3.5 h-3.5 text-indigo-600" />
            <span>Email</span>
          </a>
        )}

        {/* Google Maps / Directions */}
        <a
          href={mapsQuery}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 transition-colors"
          title="Open in Google Maps"
        >
          <MapPin className="w-3.5 h-3.5 text-brand" />
          <span>Map</span>
        </a>

        <div className="h-4 w-px bg-slate-200 mx-1 hidden sm:block" />

        {/* Meeting */}
        <button
          type="button"
          onClick={onScheduleMeeting}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 transition-colors cursor-pointer"
        >
          <Calendar className="w-3.5 h-3.5 text-violet-600" />
          <span>Meeting</span>
        </button>

        {/* Follow-up */}
        <button
          type="button"
          onClick={onAddFollowUp}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 transition-colors cursor-pointer"
        >
          <Clock className="w-3.5 h-3.5 text-amber-600" />
          <span>Follow-up</span>
        </button>

        {/* Pricing Pitch Revision */}
        <button
          type="button"
          onClick={onUpdatePricing}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
        >
          <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
          <span>Pricing</span>
        </button>
      </div>

      {/* Quick Log Modal */}
      {showQuickLog && (
        <QuickLogModal
          lead={lead}
          isOpen={showQuickLog}
          defaultChannel={activeChannel}
          onClose={() => setShowQuickLog(false)}
          onOpenScheduleMeeting={onScheduleMeeting}
          onOpenScheduleFollowUp={onAddFollowUp}
        />
      )}
    </>
  );
};
