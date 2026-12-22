import React, { useEffect, useRef, useState } from 'react';
import {
  MapPin,
  Compass,
  Layers,
  ZoomIn,
  ZoomOut,
  ExternalLink,
  Building,
  TrendingUp,
  User as UserIcon,
  Phone,
  DollarSign,
  Maximize2,
  Filter,
  Globe,
  Navigation,
  CheckCircle2,
} from 'lucide-react';
import { Lead, PipelineStage } from '../../types';
import { loadGoogleMapsSDK, GOOGLE_MAPS_API_KEY } from '../../utils/googleMaps';
import { formatCurrency } from '../../utils/timezone';

interface AllClientsMapProps {
  leads: Lead[];
  onSelectLead: (leadId: string) => void;
  height?: string;
}

export const AllClientsMap: React.FC<AllClientsMapProps> = ({
  leads,
  onSelectLead,
  height = '500px',
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);

  const [mapLoaded, setMapLoaded] = useState(false);
  const [activeStageFilter, setActiveStageFilter] = useState<'ALL' | PipelineStage>('ALL');
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [mapType, setMapType] = useState<'roadmap' | 'satellite'>('roadmap');

  // Leads that have valid latitude & longitude
  const leadsWithCoords = leads.filter(
    (l) => typeof l.latitude === 'number' && typeof l.longitude === 'number' && l.latitude !== 0 && l.longitude !== 0
  );

  const filteredLeads = leadsWithCoords.filter((l) => {
    if (activeStageFilter === 'ALL') return true;
    return l.stage === activeStageFilter;
  });

  // Calculate quick metrics
  const totalVolume = filteredLeads.reduce((acc, l) => acc + (l.dealValue || 0), 0);
  const countriesCount = new Set(filteredLeads.map((l) => l.country)).size;
  const citiesCount = new Set(filteredLeads.map((l) => l.city)).size;

  // Color helper based on stage
  const getMarkerColor = (stage: string): { bg: string; border: string; hex: string } => {
    switch (stage) {
      case 'WON':
      case 'CLOSED_WON':
        return { bg: '#10B981', border: '#064E3B', hex: '#10B981' };
      case 'LOST':
      case 'CLOSED_LOST':
        return { bg: '#EF4444', border: '#7F1D1D', hex: '#EF4444' };
      case 'NEGOTIATION':
        return { bg: '#F59E0B', border: '#78350F', hex: '#F59E0B' };
      case 'PROPOSAL_SENT':
      case 'PROPOSAL':
        return { bg: '#8B5CF6', border: '#4C1D95', hex: '#8B5CF6' };
      case 'MEETING_SCHEDULED':
      case 'DEMO_SCHEDULED':
        return { bg: '#3B82F6', border: '#1E3A8A', hex: '#3B82F6' };
      case 'QUALIFIED':
        return { bg: '#06B6D4', border: '#164E63', hex: '#06B6D4' };
      default:
        return { bg: '#64748B', border: '#1E293B', hex: '#64748B' };
    }
  };

  // 1. Initialize Google Map
  useEffect(() => {
    let isMounted = true;

    loadGoogleMapsSDK(GOOGLE_MAPS_API_KEY)
      .then(() => {
        if (!isMounted || !mapContainerRef.current) return;

        // Custom Creative Dark/Silver theme styling for high-end SaaS Command Center
        const mapOptions: google.maps.MapOptions = {
          center: { lat: 21.0, lng: 76.0 }, // Centered over India / South Asia
          zoom: 4.8,
          mapTypeId: mapType,
          disableDefaultUI: true, // We provide modern bespoke controls
          clickableIcons: false,
          gestureHandling: 'cooperative',
          styles: [
            { elementType: 'geometry', stylers: [{ color: '#f5f7fb' }] },
            { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
            { elementType: 'labels.text.fill', stylers: [{ color: '#475569' }] },
            { elementType: 'labels.text.stroke', stylers: [{ color: '#ffffff' }, { weight: 2 }] },
            { featureType: 'administrative.country', elementType: 'geometry.stroke', stylers: [{ color: '#cbd5e1' }, { weight: 1.2 }] },
            { featureType: 'administrative.province', elementType: 'geometry.stroke', stylers: [{ color: '#e2e8f0' }, { weight: 0.8 }] },
            { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#e0f2fe' }] },
            { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#0284c7' }] },
            { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#ffffff' }] },
            { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#fed7aa' }] },
            { featureType: 'poi', stylers: [{ visibility: 'off' }] },
          ],
        };

        const map = new google.maps.Map(mapContainerRef.current, mapOptions);
        mapInstanceRef.current = map;
        infoWindowRef.current = new google.maps.InfoWindow();

        setMapLoaded(true);
      })
      .catch((err) => {
        console.warn('Google Maps loading notice in Command Center:', err);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Update map type
  useEffect(() => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setMapTypeId(mapType);
    }
  }, [mapType]);

  // 2. Render Markers for All Clients
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapLoaded) return;

    // Clear existing markers
    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];

    if (filteredLeads.length === 0) return;

    const bounds = new google.maps.LatLngBounds();

    filteredLeads.forEach((lead) => {
      const lat = lead.latitude!;
      const lng = lead.longitude!;
      const pos = { lat, lng };
      bounds.extend(pos);

      const color = getMarkerColor(lead.stage);

      // Creative Custom SVG Pin with glowing pulse effect
      const marker = new google.maps.Marker({
        position: pos,
        map,
        title: `${lead.company} (${lead.city})`,
        animation: google.maps.Animation.DROP,
        icon: {
          path: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z',
          fillColor: color.bg,
          fillOpacity: 1,
          strokeColor: '#FFFFFF',
          strokeWeight: 2,
          scale: 1.8,
          anchor: new google.maps.Point(12, 22),
        },
      });

      marker.addListener('click', () => {
        setSelectedLead(lead);

        // Smooth pan and gentle zoom
        map.panTo(pos);
        if (map.getZoom()! < 8) {
          map.setZoom(8);
        }

        const infoWindow = infoWindowRef.current;
        if (infoWindow) {
          const contentString = `
            <div style="font-family: 'Inter Variable', Inter, system-ui, sans-serif; padding: 12px 14px; max-width: 280px; color: #0f172a;">
              <div style="font-size: 10px; font-weight: 800; text-transform: uppercase; color: ${color.bg}; letter-spacing: 0.05em; margin-bottom: 2px;">
                ${lead.stage.replace(/_/g, ' ')} · ${lead.city}, ${lead.country}
              </div>
              <div style="font-size: 14px; font-weight: 800; color: #0f172a; line-height: 1.25; margin-bottom: 6px;">
                ${lead.company}
              </div>
              <div style="font-size: 11px; color: #475569; margin-bottom: 8px;">
                👤 <strong>${lead.name}</strong> · Rep: <strong>${lead.ownerName || 'Jay'}</strong>
              </div>
              <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 6px 10px; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center;">
                <span style="font-size: 11px; color: #64748b;">Deal Value:</span>
                <span style="font-size: 13px; font-weight: 800; color: #0f172a; font-variant-numeric: tabular-nums;">${formatCurrency(lead.dealValue, lead.currency)}</span>
              </div>
              <div style="font-size: 11px; color: #64748b; line-height: 1.4; margin-bottom: 10px;">
                📍 ${lead.fullAddress || `${lead.city}, ${lead.state}`}
              </div>
              <a href="#" id="view-lead-${lead.id}" style="display: block; text-align: center; background: #0f172a; color: #ffffff; padding: 7px 12px; border-radius: 8px; font-size: 11px; font-weight: 700; text-decoration: none;">
                Open Full Lead Workspace →
              </a>
            </div>
          `;

          infoWindow.setContent(contentString);
          infoWindow.open(map, marker);

          // Attach click listener for "Open Full Lead Workspace" button inside Google Maps InfoWindow
          setTimeout(() => {
            const btn = document.getElementById(`view-lead-${lead.id}`);
            if (btn) {
              btn.onclick = (e) => {
                e.preventDefault();
                onSelectLead(lead.id);
              };
            }
          }, 100);
        }
      });

      markersRef.current.push(marker);
    });

    // Fit map bounds to show all markers with comfortable margin
    if (filteredLeads.length > 1) {
      map.fitBounds(bounds, { top: 60, right: 60, bottom: 60, left: 60 });
    } else if (filteredLeads.length === 1) {
      map.setCenter({ lat: filteredLeads[0].latitude!, lng: filteredLeads[0].longitude! });
      map.setZoom(7);
    }
  }, [mapLoaded, filteredLeads, onSelectLead]);

  const handleZoomIn = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setZoom((mapInstanceRef.current.getZoom() || 5) + 1);
    }
  };

  const handleZoomOut = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setZoom((mapInstanceRef.current.getZoom() || 5) - 1);
    }
  };

  const handleResetView = () => {
    if (mapInstanceRef.current && filteredLeads.length > 0) {
      const bounds = new google.maps.LatLngBounds();
      filteredLeads.forEach((l) => bounds.extend({ lat: l.latitude!, lng: l.longitude! }));
      mapInstanceRef.current.fitBounds(bounds, { top: 60, right: 60, bottom: 60, left: 60 });
      setSelectedLead(null);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden space-y-0">
      {/* Top Header & Fast Metric Banner */}
      <div className="p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-50/50">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-violet-600 text-white flex items-center justify-center font-bold shadow-xs">
              <Compass className="w-4 h-4 animate-spin-slow" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 tracking-tight">
                  Global Client Geographic Footprint & Leads Map
                </h3>
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-violet-100 text-violet-800">
                  Google Maps Platform
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Interactive real-time visualization of all active client corporate locations, branch hubs & regional deal density
              </p>
            </div>
          </div>
        </div>

        {/* Global Summary Metric Badges */}
        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <div className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs flex items-center gap-2 shadow-2xs">
            <Globe className="w-3.5 h-3.5 text-blue-600" />
            <span className="text-slate-500">Regions:</span>
            <strong className="text-slate-800 font-bold">{citiesCount} Cities ({countriesCount} Countries)</strong>
          </div>

          <div className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs flex items-center gap-2 shadow-2xs">
            <Building className="w-3.5 h-3.5 text-violet-600" />
            <span className="text-slate-500">Mapped Clients:</span>
            <strong className="text-slate-800 font-bold">{filteredLeads.length} Leads</strong>
          </div>

          <div className="px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs flex items-center gap-2 shadow-2xs">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
            <span className="text-emerald-800 font-medium">Mapped Pipeline:</span>
            <strong className="text-emerald-950 tabular-nums font-black">{formatCurrency(totalVolume)}</strong>
          </div>
        </div>
      </div>

      {/* Stage Filters & Map Layer Switcher Bar */}
      <div className="px-5 py-3 border-b border-slate-100 bg-white flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mr-1 flex items-center gap-1">
            <Filter className="w-3 h-3" />
            <span>Filter By:</span>
          </span>

          {[
            { key: 'ALL', label: `All (${leadsWithCoords.length})` },
            { key: 'WON', label: 'Closed Won' },
            { key: 'NEGOTIATION', label: 'In Negotiation' },
            { key: 'PROPOSAL_SENT', label: 'Proposal Sent' },
            { key: 'MEETING_SCHEDULED', label: 'Meetings' },
            { key: 'QUALIFIED', label: 'Qualified' },
          ].map((tab) => {
            const isActive = activeStageFilter === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveStageFilter(tab.key as any)}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Satellite / Roadmap Toggle & Reset View */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
            <button
              onClick={() => setMapType('roadmap')}
              className={`px-2 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                mapType === 'roadmap' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
              }`}
            >
              Map
            </button>
            <button
              onClick={() => setMapType('satellite')}
              className={`px-2 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                mapType === 'satellite' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
              }`}
            >
              Satellite
            </button>
          </div>

          <button
            onClick={handleResetView}
            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg transition-colors cursor-pointer text-xs flex items-center gap-1"
            title="Reset map view to center on all leads"
          >
            <Compass className="w-3 h-3 text-slate-500" />
            <span>Reset View</span>
          </button>
        </div>
      </div>

      {/* Main Map Container with Interactive Overlay Panels */}
      <div className="relative w-full" style={{ height }}>
        {/* Google Map canvas element */}
        <div ref={mapContainerRef} className="w-full h-full bg-slate-100" />

        {/* Floating Custom Map Controls */}
        <div className="absolute top-4 right-4 z-10 flex flex-col gap-1.5 shadow-md rounded-xl overflow-hidden bg-white/95 backdrop-blur-xs border border-slate-200">
          <button
            onClick={handleZoomIn}
            className="p-2 hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <div className="h-px bg-slate-200" />
          <button
            onClick={handleZoomOut}
            className="p-2 hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
        </div>

        {/* Floating Lead Drawer Preview (when user clicks any pin) */}
        {selectedLead && (
          <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:max-w-md z-10 bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-slate-200 shadow-xl animate-in slide-in-from-bottom-3 duration-200">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: getMarkerColor(selectedLead.stage).bg }}
                  />
                  <span className="text-xs tabular-nums font-bold uppercase tracking-wider text-slate-500">
                    {selectedLead.stage.replace(/_/g, ' ')}
                  </span>
                </div>
                <h4 className="text-sm font-black text-slate-900 tracking-tight mt-0.5">
                  {selectedLead.company}
                </h4>
                <p className="text-xs text-slate-600 flex items-center gap-1.5 mt-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span className="truncate">{selectedLead.fullAddress || `${selectedLead.city}, ${selectedLead.country}`}</span>
                </p>
              </div>

              <button
                onClick={() => setSelectedLead(null)}
                className="text-slate-500 hover:text-slate-600 text-xs p-1"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-slate-100 text-xs">
              <div className="p-2 bg-slate-50 rounded-lg">
                <span className="text-xs text-slate-500 block">Deal Volume</span>
                <span className="tabular-nums font-bold text-slate-900">
                  {formatCurrency(selectedLead.dealValue, selectedLead.currency)}
                </span>
              </div>
              <div className="p-2 bg-slate-50 rounded-lg">
                <span className="text-xs text-slate-500 block">Key Contact</span>
                <span className="font-semibold text-slate-800 truncate block">
                  {selectedLead.name}
                </span>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <button
                onClick={() => onSelectLead(selectedLead.id)}
                className="flex-1 py-1.5 px-3 bg-[#0F1115] hover:bg-black text-white text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <span>Open Lead Workspace</span>
                <ExternalLink className="w-3 h-3" />
              </button>

              <a
                href={selectedLead.mapsLocationUrl || `https://maps.google.com/?q=${encodeURIComponent(`${selectedLead.company}, ${selectedLead.city}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors"
                title="Open in Google Maps external app"
              >
                <Navigation className="w-4 h-4 text-violet-600" />
              </a>
            </div>
          </div>
        )}

        {/* Legend Pills in Bottom Right */}
        <div className="hidden sm:flex absolute bottom-4 right-4 z-10 bg-white/90 backdrop-blur-xs px-3 py-2 rounded-xl border border-slate-200 shadow-sm items-center gap-3 text-xs font-semibold text-slate-700">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span>Won</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <span>Negotiation</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
            <span>Meeting</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-violet-500" />
            <span>Proposal</span>
          </div>
        </div>
      </div>
    </div>
  );
};
