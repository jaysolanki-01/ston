import React, { useEffect, useRef, useState } from 'react';
import {
  MapPin,
  Compass,
  ZoomIn,
  ZoomOut,
  ExternalLink,
  Navigation,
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

  const chip = (active: boolean) =>
    `px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
      active ? 'bg-brand text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
    }`;

  return (
    <section className="card overflow-hidden" aria-labelledby="clients-map-title">
      {/* Header */}
      <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <span className="w-9 h-9 rounded-lg bg-brand-light text-brand flex items-center justify-center shrink-0" aria-hidden="true">
            <Compass className="w-[18px] h-[18px]" />
          </span>
          <div className="min-w-0">
            <h2 id="clients-map-title" className="section-title">Where your clients are</h2>
            <p className="section-subtitle">Each pin is a lead, coloured by stage. Click one for details.</p>
          </div>
        </div>
        <dl className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <div><dt className="text-xs text-slate-600">Cities</dt><dd className="font-semibold text-ink tabular-nums">{citiesCount} <span className="font-normal text-slate-600">in {countriesCount} {countriesCount === 1 ? 'country' : 'countries'}</span></dd></div>
          <div><dt className="text-xs text-slate-600">Mapped clients</dt><dd className="font-semibold text-ink tabular-nums">{filteredLeads.length} <span className="font-normal text-slate-600">Leads</span></dd></div>
          <div><dt className="text-xs text-slate-600">Mapped pipeline</dt><dd className="font-semibold text-emerald-700 tabular-nums">{formatCurrency(totalVolume)}</dd></div>
        </dl>
      </div>

      {/* Filters and map type */}
      <div className="px-5 pb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter pins by stage">
          {[
            { key: 'ALL', label: `All (${leadsWithCoords.length})` },
            { key: 'WON', label: 'Closed Won' },
            { key: 'NEGOTIATION', label: 'In Negotiation' },
            { key: 'PROPOSAL_SENT', label: 'Proposal Sent' },
            { key: 'MEETING_SCHEDULED', label: 'Meetings' },
            { key: 'QUALIFIED', label: 'Qualified' },
          ].map((tab) => (
            <button key={tab.key} type="button" aria-pressed={activeStageFilter === tab.key} onClick={() => setActiveStageFilter(tab.key as any)} className={chip(activeStageFilter === tab.key)}>
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div role="group" aria-label="Map type" className="flex gap-0.5 p-1 bg-slate-100 rounded-lg">
            {(['roadmap', 'satellite'] as const).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={mapType === t}
                onClick={() => setMapType(t)}
                className={`px-2.5 py-1 rounded-md text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${mapType === t ? 'bg-white text-ink font-semibold shadow-[0_1px_2px_rgba(11,23,48,0.12)]' : 'text-slate-600 font-medium hover:text-ink'}`}
              >
                {t === 'roadmap' ? 'Map' : 'Satellite'}
              </button>
            ))}
          </div>
          <button type="button" onClick={handleResetView} className="btn btn-secondary btn-sm" title="Fit all pins on screen">
            <Compass className="w-3.5 h-3.5" aria-hidden="true" />
            Reset View
          </button>
        </div>
      </div>

      {/* Main Map Container with Interactive Overlay Panels */}
      <div className="relative w-full border-t border-line" style={{ height }}>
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
        <div className="absolute top-4 right-4 z-10 flex flex-col shadow-md rounded-xl overflow-hidden bg-white border border-line">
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
          <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:max-w-md z-10 bg-white p-4 rounded-xl border border-line shadow-xl animate-in fade-in slide-in-from-bottom-3 duration-200">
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
        <div className="hidden sm:flex absolute bottom-7 right-4 z-10 bg-white px-3 py-2 rounded-xl border border-line shadow-sm items-center gap-3 text-xs font-medium text-slate-700">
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
    </section>
  );
};
