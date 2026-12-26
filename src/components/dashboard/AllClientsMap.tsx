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
import type * as Leaflet from 'leaflet';
import { loadLeaflet, makeTileLayer, pinIcon } from '../../utils/maps';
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
  const mapInstanceRef = useRef<Leaflet.Map | null>(null);
  const leafletRef = useRef<typeof Leaflet | null>(null);
  const markerLayerRef = useRef<Leaflet.LayerGroup | null>(null);
  const tileLayerRef = useRef<Leaflet.TileLayer | null>(null);

  const [mapReady, setMapReady] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [tilesFailed, setTilesFailed] = useState(false);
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

  // Latest data for effects that should only re-run when the markers actually change
  const filteredRef = useRef(filteredLeads);
  filteredRef.current = filteredLeads;
  const markerSig = filteredLeads.map((l) => `${l.id}:${l.latitude}:${l.longitude}:${l.stage}`).join('|');

  // 1. Create the map (OpenStreetMap via Leaflet: no API key, no quota)
  useEffect(() => {
    let cancelled = false;
    loadLeaflet()
      .then((L) => {
        if (cancelled || !mapContainerRef.current || mapInstanceRef.current) return;
        const map = L.map(mapContainerRef.current, {
          center: [21, 76],
          zoom: 4,
          zoomControl: false,
          scrollWheelZoom: false, // so scrolling the page never gets stuck on the map
          dragging: !L.Browser.mobile, // phones: two fingers pan/zoom, one finger keeps scrolling the page
          worldCopyJump: true,
        });
        map.on('click', () => map.scrollWheelZoom.enable());
        map.on('mouseout', () => map.scrollWheelZoom.disable());
        leafletRef.current = L;
        mapInstanceRef.current = map;
        markerLayerRef.current = L.layerGroup().addTo(map);
        setMapReady((n) => n + 1);
      })
      .catch(() => { if (!cancelled) setLoadError(true); });

    return () => {
      cancelled = true;
      mapInstanceRef.current?.remove();
      mapInstanceRef.current = null;
      markerLayerRef.current = null;
      tileLayerRef.current = null;
    };
  }, []);

  // 2. Map / satellite tiles
  useEffect(() => {
    const map = mapInstanceRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;
    tileLayerRef.current?.remove();
    setTilesFailed(false);
    tileLayerRef.current = makeTileLayer(L, mapType, () => setTilesFailed(true)).addTo(map);
  }, [mapReady, mapType]);

  const fitAll = (animate = false) => {
    const map = mapInstanceRef.current;
    const L = leafletRef.current;
    const pts = filteredRef.current.map((l) => [l.latitude!, l.longitude!] as [number, number]);
    if (!map || !L || pts.length === 0) return;
    map.fitBounds(L.latLngBounds(pts), { padding: [60, 60], maxZoom: pts.length === 1 ? 7 : 12, animate });
  };

  // 3. Pins for every client
  useEffect(() => {
    const map = mapInstanceRef.current;
    const L = leafletRef.current;
    const group = markerLayerRef.current;
    if (!map || !L || !group) return;
    group.clearLayers();
    filteredRef.current.forEach((lead) => {
      const pos: [number, number] = [lead.latitude!, lead.longitude!];
      const marker = L.marker(pos, {
        icon: pinIcon(L, getMarkerColor(lead.stage).bg),
        title: `${lead.company} (${lead.city})`,
        alt: `${lead.company}, ${lead.city}`,
        keyboard: true,
      }).addTo(group);
      marker.on('click', () => {
        setSelectedLead(lead);
        map.flyTo(pos, Math.max(map.getZoom(), 8), { duration: 0.5 });
      });
    });
    fitAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, markerSig]);

  const handleZoomIn = () => mapInstanceRef.current?.zoomIn();
  const handleZoomOut = () => mapInstanceRef.current?.zoomOut();
  const handleResetView = () => {
    fitAll(true);
    setSelectedLead(null);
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
                  OpenStreetMap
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
          <span className="text-xs font-bold text-slate-500 mr-1 flex items-center gap-1">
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
                    ? 'bg-brand text-white shadow-2xs'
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
        {/* Map canvas. isolate keeps Leaflet's layers below our floating panels */}
        <div ref={mapContainerRef} className="w-full h-full bg-slate-100 isolate" role="application" aria-label="Map of client locations" />

        {(loadError || tilesFailed) && (
          <div role="status" className="absolute top-4 left-4 right-16 sm:right-auto sm:max-w-sm z-10 bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-xl px-3 py-2 shadow-sm">
            {loadError
              ? 'The map could not be loaded. Check your connection and refresh the page.'
              : 'Map tiles are not loading. Check your connection; your pins will appear once they do.'}
          </div>
        )}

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
                  <span className="text-xs tabular-nums font-bold text-slate-500">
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
                className="flex-1 py-1.5 px-3 bg-brand hover:bg-brand-dark text-white text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <span>Open Lead Workspace</span>
                <ExternalLink className="w-3 h-3" />
              </button>

              <a
                href={selectedLead.mapsLocationUrl || `https://maps.google.com/?q=${encodeURIComponent(`${selectedLead.company}, ${selectedLead.city}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors"
                title="Open in Google Maps (new tab)"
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
