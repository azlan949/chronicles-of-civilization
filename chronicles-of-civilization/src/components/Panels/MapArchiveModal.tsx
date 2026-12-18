import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ExternalLink,
  Search,
  X,
  Compass,
  Filter,
  ArrowUpDown,
  ChevronRight,
  Database,
} from 'lucide-react';
import { POLITIES } from '../../data/polities';
import { POLITY_TERRITORIES } from '../../data/territoriesGeoJson';
import { WARS } from '../../data/wars';
import { BATTLES } from '../../data/battles';
import { RULERS } from '../../data/rulers';
import { EVENTS } from '../../data/events';
import { CAPITALS } from '../../data/capitals';
import { HISTORICAL_SOURCES } from '../../data/sources';
import {
  loadSupplementalEvents,
  WhoRuledEntry,
} from '../../services/historicalDataService';
import {
  AncientPlace,
  CliopatriaPolityMeta,
  EnrichedWarRecord,
  SupplementalEventRecord,
  WikidataBattleRecord,
} from '../../types';
import { astroToYearString } from '../../utils/dateUtils';

type ArchiveCategory =
  | 'all'
  | 'polities'
  | 'territories'
  | 'wars'
  | 'battles'
  | 'rulers'
  | 'events'
  | 'capitals'
  | 'ancient-places';

interface NormalizedArchiveItem {
  key: string;
  id: string;
  category: Exclude<ArchiveCategory, 'all'>;
  title: string;
  subtitle: string;
  startYear: number | null;
  endYear: number | null;
  dateLabel: string;
  region: string;
  coords?: [number, number];
  summary: string;
  sourceLabel: string;
  provenanceUrl?: string;
  externalIds?: string[];
  rawRef: unknown;
}

interface MapArchiveModalProps {
  currentYear: number;
  onClose: () => void;
  cliopatriaPolities?: CliopatriaPolityMeta[];
  ancientPlaces?: AncientPlace[];
  wikidataBattles?: WikidataBattleRecord[];
  enrichedWars?: EnrichedWarRecord[];
  whoRuledByQid?: Record<string, WhoRuledEntry>;
  onSelectYear?: (year: number) => void;
  onFlyTo?: (coords: [number, number], zoom?: number) => void;
  onOpenEntity?: (polityId: string) => void;
  onOpenCliopatriaPolity?: (polity: CliopatriaPolityMeta) => void;
  onOpenAncientPlace?: (place: AncientPlace) => void;
  onOpenBattle?: (battleId: string) => void;
  onOpenWikidataBattle?: (battle: WikidataBattleRecord) => void;
  onOpenWar?: (warId: string) => void;
  onOpenEnrichedWar?: (war: EnrichedWarRecord) => void;
  onOpenRuler?: (rulerId: string) => void;
  onOpenEvent?: (eventId: string) => void;
  onOpenCapital?: (capitalId: string) => void;
}

const ARCHIVE_CATEGORIES: Array<{ id: ArchiveCategory; label: string }> = [
  { id: 'all', label: 'All Records' },
  { id: 'polities', label: 'Polities & Empires' },
  { id: 'territories', label: 'Territories' },
  { id: 'wars', label: 'Wars' },
  { id: 'battles', label: 'Battles' },
  { id: 'rulers', label: 'Rulers' },
  { id: 'events', label: 'Events' },
  { id: 'capitals', label: 'Capitals' },
  { id: 'ancient-places', label: 'Ancient Places' },
];

const PERIOD_PRESETS: Array<{ id: string; label: string; min?: number; max?: number }> = [
  { id: 'all', label: 'All Historical Periods' },
  { id: 'ancient', label: 'Ancient World (to 500 CE)', min: -4000, max: 500 },
  { id: 'medieval', label: 'Medieval Era (500–1500 CE)', min: 500, max: 1500 },
  { id: 'early_modern', label: 'Early Modern (1500–1815)', min: 1500, max: 1815 },
  { id: 'modern', label: 'Modern Era (1815–Present)', min: 1815, max: 2026 },
];

export const MapArchiveModal: React.FC<MapArchiveModalProps> = ({
  currentYear,
  onClose,
  cliopatriaPolities = [],
  ancientPlaces = [],
  wikidataBattles = [],
  enrichedWars = [],
  whoRuledByQid = {},
  onSelectYear,
  onFlyTo,
  onOpenEntity,
  onOpenCliopatriaPolity,
  onOpenAncientPlace,
  onOpenBattle,
  onOpenWikidataBattle,
  onOpenWar,
  onOpenEnrichedWar,
  onOpenRuler,
  onOpenEvent,
  onOpenCapital,
}) => {
  // --- REPOSITORY ARCHIVE STATE ---
  const [archiveQuery, setArchiveQuery] = useState('');
  const [category, setCategory] = useState<ArchiveCategory>('all');
  const [periodPreset, setPeriodPreset] = useState<string>('all');
  const [regionFilter, setRegionFilter] = useState<string>('all');
  const [minYearInput, setMinYearInput] = useState<string>('');
  const [maxYearInput, setMaxYearInput] = useState<string>('');
  const [sortBy, setSortBy] = useState<'chronological' | 'alpha' | 'category'>('chronological');
  const [selectedItemKey, setSelectedItemKey] = useState<string | null>(null);
  const [supplementalEvents, setSupplementalEvents] = useState<SupplementalEventRecord[]>([]);

  useEffect(() => {
    loadSupplementalEvents().then(setSupplementalEvents);
  }, []);

  // --- BUILD NORMALIZED CATALOG WITHOUT DUPLICATING UNDERLYING STORES ---
  const catalog = useMemo<NormalizedArchiveItem[]>(() => {
    const items: NormalizedArchiveItem[] = [];

    for (const p of Object.values(POLITIES)) {
      items.push({
        key: `polity_${p.id}`,
        id: p.id,
        category: 'polities',
        title: p.name,
        subtitle: `${p.type} · ${p.capitalName}`,
        startYear: p.startDate,
        endYear: p.endDate,
        dateLabel: p.displayPeriod || `${astroToYearString(p.startDate)} – ${astroToYearString(p.endDate)}`,
        region: p.region.replace(/_/g, ' '),
        coords: p.capitalCoords,
        summary: p.overview,
        sourceLabel:
          (p.sourceIds || [])
            .map((s) => HISTORICAL_SOURCES[s]?.title || s)
            .slice(0, 2)
            .join('; ') || 'Curated Historical Polities',
        rawRef: { kind: 'polity', id: p.id },
      });
    }

    for (const cp of cliopatriaPolities) {
      items.push({
        key: `clio_${cp.id}`,
        id: cp.id,
        category: 'polities',
        title: cp.name,
        subtitle:
          cp.maxAreaKm2 !== undefined
            ? `Cliopatria Polity Snapshot · Peak ${cp.maxAreaKm2.toLocaleString()} km²`
            : 'Cliopatria Polity Snapshot',
        startYear: cp.startYear,
        endYear: cp.endYear,
        dateLabel: `${astroToYearString(cp.startYear)} – ${astroToYearString(cp.endYear)}`,
        region: 'Global GIS Coverage',
        summary: cp.source || 'UC Merced Cliopatria aligned historical polity dataset.',
        sourceLabel: HISTORICAL_SOURCES.seshat_cliopatria?.title || 'Cliopatria (CC BY 4.0)',
        provenanceUrl: HISTORICAL_SOURCES.seshat_cliopatria?.doiOrUrl,
        externalIds: [
          cp.wikidataId ? `Wikidata: ${cp.wikidataId}` : '',
          cp.seshatId ? `Seshat: ${cp.seshatId}` : '',
        ].filter(Boolean),
        rawRef: { kind: 'cliopatria', data: cp },
      });
    }

    for (const t of POLITY_TERRITORIES) {
      const pol = POLITIES[t.polityId];
      items.push({
        key: `terr_${t.id}`,
        id: t.id,
        category: 'territories',
        title: `${pol?.name || t.polityId} Territory (${t.controlType.replace(/_/g, ' ')})`,
        subtitle: `${t.geometry.type} boundary · Certainty: ${t.certainty.replace(/_/g, ' ')}`,
        startYear: t.validFrom,
        endYear: t.validUntil,
        dateLabel: `${astroToYearString(t.validFrom)} – ${astroToYearString(t.validUntil)}`,
        region: pol?.region.replace(/_/g, ' ') || 'Global',
        coords: t.labelPosition || pol?.capitalCoords,
        summary: t.notes || `Historical territory layer for ${pol?.name || t.polityId}.`,
        sourceLabel:
          (t.sourceIds || [])
            .map((s) => HISTORICAL_SOURCES[s]?.title || s)
            .slice(0, 2)
            .join('; ') || 'Historical Borders',
        rawRef: { kind: 'polity', id: t.polityId, year: t.validFrom },
      });
    }

    for (const w of Object.values(WARS)) {
      items.push({
        key: `war_${w.id}`,
        id: w.id,
        category: 'wars',
        title: w.name,
        subtitle: `${w.combatants.length} documented belligerents · ${w.battleIds.length} major battles`,
        startYear: w.startDate,
        endYear: w.endDate,
        dateLabel: `${astroToYearString(w.startDate)} – ${astroToYearString(w.endDate)}`,
        region: w.region.replace(/_/g, ' '),
        coords: w.campaignMapVectors?.[0]?.points?.[0],
        summary: `${w.causes.map((c) => c.description).join(' ')} Outcome: ${w.outcome}`,
        sourceLabel:
          (w.sourceIds || [])
            .map((s) => HISTORICAL_SOURCES[s]?.title || s)
            .slice(0, 2)
            .join('; ') || 'Curated Military Campaigns',
        rawRef: { kind: 'war', id: w.id },
      });
    }

    for (const ew of enrichedWars) {
      items.push({
        key: `ewar_${ew.id}`,
        id: ew.id,
        category: 'wars',
        title: ew.name,
        subtitle: `${ew.battleCount} battles · ${ew.participants.length} belligerents`,
        startYear: ew.startYear,
        endYear: ew.endYear,
        dateLabel: `${astroToYearString(ew.startYear)} – ${astroToYearString(ew.endYear)}`,
        region: ew.region || 'Global',
        summary:
          `Indexed multi-source conflict (${ew.sources.map((s) => s.title).join(', ')})${
            ew.participants.length > 0
              ? ` involving ${ew.participants.slice(0, 4).map((p) => p.name).join(', ')}`
              : ''
          }.`,
        sourceLabel: ew.sources.map((s) => s.title).join(' + '),
        externalIds: [ew.qid ? `Wikidata: ${ew.qid}` : ''].filter(Boolean),
        rawRef: { kind: 'enriched-war', data: ew },
      });
    }

    for (const b of Object.values(BATTLES)) {
      items.push({
        key: `battle_${b.id}`,
        id: b.id,
        category: 'battles',
        title: b.name,
        subtitle: `${b.locationName} · ${b.combatants.map((c) => c.label).join(' vs. ')}`,
        startYear: b.year,
        endYear: b.year,
        dateLabel: b.dateString,
        region: b.locationName,
        coords: b.coordinates,
        summary: b.background || b.significance,
        sourceLabel:
          (b.sourceIds || [])
            .map((s) => HISTORICAL_SOURCES[s]?.title || s)
            .slice(0, 2)
            .join('; ') || 'Curated Battles Archive',
        rawRef: { kind: 'battle', id: b.id },
      });
    }

    // Index top well-documented / sitelinked Wikidata battles cleanly without blocking UI render
    const curatedBattleNames = new Set(Object.values(BATTLES).map((b) => b.name.toLowerCase()));
    for (const wb of wikidataBattles) {
      if (curatedBattleNames.has(wb.name.toLowerCase())) continue;
      items.push({
        key: `wb_${wb.id}`,
        id: wb.id,
        category: 'battles',
        title: wb.name,
        subtitle: [wb.war, wb.location || wb.country].filter(Boolean).join(' · ') || 'Documented Battle',
        startYear: wb.year,
        endYear: wb.year,
        dateLabel: wb.yearText,
        region: wb.country || wb.location || 'Global',
        coords: wb.coordinates,
        summary:
          wb.winningSide
            ? `${wb.winningSide} Victory (${wb.outcomeValue || 'Victory'})${wb.outcomeSummary ? ` — ${wb.outcomeSummary}` : ''}`
            : wb.outcomeSummary || `Documented battle (${wb.yearText}) indexed from ${wb.source}.`,
        sourceLabel: wb.source,
        externalIds: [wb.qid ? `Wikidata: ${wb.qid}` : ''].filter(Boolean),
        rawRef: { kind: 'wikidata-battle', data: wb },
      });
    }

    for (const r of Object.values(RULERS)) {
      const pol = POLITIES[r.polityId];
      items.push({
        key: `ruler_${r.id}`,
        id: r.id,
        category: 'rulers',
        title: r.name,
        subtitle: `${r.dynasty || 'Sovereign'} · ${pol?.name || 'Historic Realm'}`,
        startYear: r.reignStart,
        endYear: r.reignEnd,
        dateLabel: `${astroToYearString(r.reignStart)} – ${astroToYearString(r.reignEnd)}`,
        region: pol?.region.replace(/_/g, ' ') || r.capital || 'Global',
        coords: pol?.capitalCoords,
        summary: r.historicalLegacy,
        sourceLabel:
          (r.sources || [])
            .map((s) => HISTORICAL_SOURCES[s]?.title || s)
            .slice(0, 2)
            .join('; ') || 'Curated Rulers',
        rawRef: { kind: 'ruler', id: r.id },
      });
    }

    // Add WhoRuled sovereign records keyed by QID where distinct
    const curatedRulerNames = new Set(Object.values(RULERS).map((r) => r.name.toLowerCase()));
    let wrAdded = 0;
    for (const [qid, wr] of Object.entries(whoRuledByQid)) {
      if (wrAdded >= 500) break;
      if (curatedRulerNames.has(wr.name.toLowerCase())) continue;
      const firstRuler = wr.rulers[0];
      const startY = firstRuler?.from ?? null;
      const endY = firstRuler?.to ?? null;
      items.push({
        key: `wr_${qid}`,
        id: qid,
        category: 'rulers',
        title: wr.name,
        subtitle:
          firstRuler
            ? `${firstRuler.title}: ${firstRuler.name}`
            : `WhoRuled Sovereign Record (${wr.rulers.length} officeholders)`,
        startYear: startY,
        endYear: endY,
        dateLabel:
          startY !== null
            ? `${astroToYearString(startY)}${endY !== null ? ` – ${astroToYearString(endY)}` : ''}`
            : `${wr.rulers.length} officeholder records`,
        region: wr.name,
        summary: wr.summary || `Documented historical ruler timeline (${wr.name}) from WhoRuled.`,
        sourceLabel: HISTORICAL_SOURCES.whoruled_dataset?.title || wr.source || 'WhoRuled',
        provenanceUrl: firstRuler?.source?.url,
        externalIds: [`Wikidata: ${qid}`],
        rawRef: { kind: 'whoruled', year: startY },
      });
      wrAdded++;
    }

    for (const ev of Object.values(EVENTS)) {
      items.push({
        key: `event_${ev.id}`,
        id: ev.id,
        category: 'events',
        title: ev.name,
        subtitle: `${ev.category.toUpperCase()} · ${ev.locationName}`,
        startYear: ev.year,
        endYear: ev.year,
        dateLabel: ev.dateString,
        region: ev.locationName,
        coords: ev.coordinates,
        summary: ev.description,
        sourceLabel:
          (ev.sourceIds || [])
            .map((s) => HISTORICAL_SOURCES[s]?.title || s)
            .slice(0, 2)
            .join('; ') || 'Historical Events Chronicle',
        rawRef: { kind: 'event', id: ev.id },
      });
    }

    const curatedEvNames = new Set(Object.values(EVENTS).map((e) => e.name.toLowerCase()));
    for (const sev of supplementalEvents) {
      if (curatedEvNames.has(sev.name.toLowerCase())) continue;
      items.push({
        key: `sev_${sev.id}`,
        id: sev.id,
        category: 'events',
        title: sev.name,
        subtitle: `${sev.category.toUpperCase()} · ${sev.locationName}`,
        startYear: sev.year,
        endYear: sev.year,
        dateLabel: sev.dateString,
        region: sev.locationName,
        coords: sev.coordinates,
        summary: sev.description,
        sourceLabel: sev.attribution,
        provenanceUrl: sev.sources[0],
        rawRef: { kind: 'supplemental-event', data: sev },
      });
    }

    for (const c of Object.values(CAPITALS)) {
      const start = c.periods[0]?.validFrom ?? null;
      const end = c.periods[c.periods.length - 1]?.validUntil ?? null;
      items.push({
        key: `cap_${c.id}`,
        id: c.id,
        category: 'capitals',
        title: c.name,
        subtitle: c.ancientNames.map((a) => a.name).join(', ') || 'Imperial Capital',
        startYear: start,
        endYear: end,
        dateLabel:
          start !== null ? `${astroToYearString(start)} – ${end !== null ? astroToYearString(end) : 'Present'}` : 'Historical',
        region: 'Imperial Capital',
        coords: c.coordinates,
        summary: c.significance,
        sourceLabel:
          (c.sourceIds || [])
            .map((s) => HISTORICAL_SOURCES[s]?.title || s)
            .slice(0, 2)
            .join('; ') || 'Verified Capitals Registry',
        rawRef: { kind: 'capital', id: c.id },
      });
    }

    for (const ap of ancientPlaces) {
      items.push({
        key: `pleiades_${ap.id}`,
        id: `pleiades:${ap.pleiadesId}`,
        category: 'ancient-places',
        title: ap.title,
        subtitle: `${ap.placeTypes.slice(0, 2).join(', ') || 'Ancient Place'} · Precision: ${ap.locationPrecision}`,
        startYear: ap.minYear ?? null,
        endYear: ap.maxYear ?? null,
        dateLabel:
          ap.minYear !== undefined && ap.maxYear !== undefined
            ? `${astroToYearString(ap.minYear)} – ${astroToYearString(ap.maxYear)}`
            : 'Attested in Antiquity',
        region: 'Pleiades Mediterranean / Near East / Eurasia',
        coords: ap.coordinates,
        summary: ap.description || 'Attested ancient place indexed in Pleiades Gazetteer.',
        sourceLabel: HISTORICAL_SOURCES.pleiades_gazetteer?.title || 'Pleiades (CC BY 3.0)',
        provenanceUrl: ap.uri,
        externalIds: [`Pleiades: ${ap.pleiadesId}`],
        rawRef: { kind: 'ancient-place', data: ap },
      });
    }

    return items;
  }, [cliopatriaPolities, ancientPlaces, wikidataBattles, enrichedWars, whoRuledByQid, supplementalEvents]);

  const filteredItems = useMemo(() => {
    const q = archiveQuery.trim().toLowerCase();
    const preset = PERIOD_PRESETS.find((p) => p.id === periodPreset);
    const minY = minYearInput.trim() !== '' ? parseInt(minYearInput, 10) : preset?.min;
    const maxY = maxYearInput.trim() !== '' ? parseInt(maxYearInput, 10) : preset?.max;

    const matched = catalog.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (regionFilter !== 'all') {
        const reg = item.region.toLowerCase();
        if (!reg.includes(regionFilter.toLowerCase())) return false;
      }
      if (minY !== undefined && !Number.isNaN(minY)) {
        const itemEnd = item.endYear ?? item.startYear;
        if (itemEnd === null || itemEnd < minY) return false;
      }
      if (maxY !== undefined && !Number.isNaN(maxY)) {
        const itemStart = item.startYear ?? item.endYear;
        if (itemStart === null || itemStart > maxY) return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.region.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q)
      );
    });

    matched.sort((a, b) => {
      if (sortBy === 'alpha') return a.title.localeCompare(b.title);
      if (sortBy === 'category') return a.category.localeCompare(b.category) || a.title.localeCompare(b.title);
      const ay = a.startYear ?? 99999;
      const by = b.startYear ?? 99999;
      return ay - by || a.title.localeCompare(b.title);
    });

    return matched;
  }, [catalog, archiveQuery, category, periodPreset, regionFilter, minYearInput, maxYearInput, sortBy]);

  const visibleSlice = useMemo(() => filteredItems.slice(0, 120), [filteredItems]);
  const selectedItem = useMemo(
    () => visibleSlice.find((i) => i.key === selectedItemKey) || visibleSlice[0] || null,
    [visibleSlice, selectedItemKey]
  );

  const handleOpenRecord = (item: NormalizedArchiveItem) => {
    const ref = item.rawRef as { kind: string; id?: string; data?: unknown; year?: number };
    if (item.startYear !== null) onSelectYear?.(item.startYear);
    if (item.coords) onFlyTo?.(item.coords, 5);
    onClose();

    if (ref.kind === 'polity' && ref.id) onOpenEntity?.(ref.id);
    if (ref.kind === 'cliopatria' && ref.data) onOpenCliopatriaPolity?.(ref.data as CliopatriaPolityMeta);
    if (ref.kind === 'war' && ref.id) onOpenWar?.(ref.id);
    if (ref.kind === 'enriched-war' && ref.data) onOpenEnrichedWar?.(ref.data as EnrichedWarRecord);
    if (ref.kind === 'battle' && ref.id) onOpenBattle?.(ref.id);
    if (ref.kind === 'wikidata-battle' && ref.data) onOpenWikidataBattle?.(ref.data as WikidataBattleRecord);
    if (ref.kind === 'ruler' && ref.id) onOpenRuler?.(ref.id);
    if (ref.kind === 'event' && ref.id) onOpenEvent?.(ref.id);
    if (ref.kind === 'capital' && ref.id) onOpenCapital?.(ref.id);
    if (ref.kind === 'ancient-place' && ref.data) onOpenAncientPlace?.(ref.data as AncientPlace);
  };

  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="map-archive-title"
        className="w-full max-w-6xl h-[92vh] bg-charcoal-900 border border-gold/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        <header className="p-4 sm:p-5 border-b border-charcoal-700 bg-charcoal-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gold/15 border border-gold/40 flex items-center justify-center shrink-0">
              <Archive className="w-5 h-5 text-gold" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-serif tracking-widest text-[#E6EAF0] px-2 py-0.5 rounded bg-charcoal-800 border border-gold/20">
                  Archive Experience
                </span>
                <span className="text-xs text-parchment-400">
                  {catalog.length.toLocaleString()} normalized historical records · Current Year: {astroToYearString(currentYear)}
                </span>
              </div>
              <h2 id="map-archive-title" className="font-serif font-bold text-lg text-white mt-0.5">
                Historical Knowledge Archive &amp; Map Repository
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-charcoal-900 border border-gold/30 text-gold text-xs font-serif font-bold">
              <Database className="w-3.5 h-3.5" />
              <span>Knowledge Records</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close historical archive"
              className="p-1.5 rounded-lg text-parchment-400 hover:text-parchment-50 hover:bg-charcoal-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* UNIFIED ARCHIVE REPOSITORY */}
        <div className="flex-1 flex flex-col overflow-hidden">
            {/* Search & Filters */}
            <div className="p-3.5 sm:px-5 border-b border-charcoal-800 bg-charcoal-950/60 space-y-2.5">
              <div className="flex flex-wrap gap-1.5">
                {ARCHIVE_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`px-2.5 py-1 rounded text-xs font-serif border transition-colors ${
                      category === cat.id
                        ? 'bg-gold text-charcoal-950 border-gold font-bold'
                        : 'bg-charcoal-900 text-parchment-300 border-charcoal-700 hover:border-charcoal-500'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
                <div className="md:col-span-5 relative">
                  <Search className="w-3.5 h-3.5 text-parchment-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={archiveQuery}
                    onChange={(e) => setArchiveQuery(e.target.value)}
                    placeholder="Global search across IDs, names, places, sources..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-charcoal-900 border border-charcoal-700 text-xs text-parchment-100 placeholder-parchment-500 focus:outline-none focus:border-gold/50"
                  />
                </div>
                <div className="md:col-span-3 flex items-center gap-1">
                  <Filter className="w-3.5 h-3.5 text-gold shrink-0" />
                  <select
                    value={periodPreset}
                    onChange={(e) => setPeriodPreset(e.target.value)}
                    aria-label="Filter by period"
                    className="w-full px-2 py-1.5 rounded-lg bg-charcoal-900 border border-charcoal-700 text-xs text-parchment-100"
                  >
                    {PERIOD_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <select
                    value={regionFilter}
                    onChange={(e) => setRegionFilter(e.target.value)}
                    aria-label="Filter by region"
                    className="w-full px-2 py-1.5 rounded-lg bg-charcoal-900 border border-charcoal-700 text-xs text-parchment-100"
                  >
                    <option value="all">All Regions</option>
                    <option value="europe">Europe</option>
                    <option value="middle">Middle East</option>
                    <option value="asia">Asia</option>
                    <option value="africa">Africa</option>
                    <option value="america">Americas</option>
                  </select>
                </div>
                <div className="md:col-span-2 flex items-center gap-1">
                  <ArrowUpDown className="w-3.5 h-3.5 text-parchment-400 shrink-0" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as 'chronological' | 'alpha' | 'category')}
                    aria-label="Sort archive"
                    className="w-full px-2 py-1.5 rounded-lg bg-charcoal-900 border border-charcoal-700 text-xs text-parchment-100"
                  >
                    <option value="chronological">Chronological</option>
                    <option value="alpha">A–Z Name</option>
                    <option value="category">Category</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-parchment-400">
                <div className="flex items-center gap-2">
                  <span>Custom year range:</span>
                  <input
                    type="number"
                    placeholder="From (e.g. -500)"
                    value={minYearInput}
                    onChange={(e) => setMinYearInput(e.target.value)}
                    className="w-28 px-2 py-0.5 rounded bg-charcoal-900 border border-charcoal-700 text-parchment-100"
                  />
                  <span>to</span>
                  <input
                    type="number"
                    placeholder="To (e.g. 1500)"
                    value={maxYearInput}
                    onChange={(e) => setMaxYearInput(e.target.value)}
                    className="w-28 px-2 py-0.5 rounded bg-charcoal-900 border border-charcoal-700 text-parchment-100"
                  />
                </div>
                <div>
                  Showing {visibleSlice.length.toLocaleString()} of {filteredItems.length.toLocaleString()} matching records
                </div>
              </div>
            </div>

            {/* Split List & Provenance Detail */}
            <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
              <div className="w-full md:w-[46%] border-b md:border-b-0 md:border-r border-charcoal-800 overflow-y-auto p-3 space-y-1.5 max-h-60 md:max-h-none">
                {visibleSlice.map((item) => {
                  const active = selectedItem?.key === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setSelectedItemKey(item.key)}
                      className={`w-full text-left p-2.5 rounded-lg border transition-all ${
                        active
                          ? 'bg-gold/15 border-gold/60'
                          : 'bg-charcoal-950/60 border-charcoal-800 hover:border-charcoal-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-parchment-400">
                        <span className="text-gold">{item.category}</span>
                        <span>{item.dateLabel}</span>
                      </div>
                      <div className="font-serif font-bold text-xs text-white mt-0.5">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-parchment-400 line-clamp-1 mt-0.5">
                        {item.subtitle}
                      </div>
                    </button>
                  );
                })}
                {visibleSlice.length === 0 && (
                  <div className="text-xs text-parchment-500 p-6 text-center italic">
                    No historical archive records matched your filters.
                  </div>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-charcoal-900/40">
                {selectedItem ? (
                  <>
                    <div className="flex items-start justify-between gap-3 border-b border-charcoal-800 pb-4">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap text-[10px] uppercase font-serif tracking-wider">
                          <span className="px-2 py-0.5 rounded bg-gold/15 text-gold border border-gold/30">
                            {selectedItem.category}
                          </span>
                          <span className="font-mono text-parchment-400">
                            ID: {selectedItem.id}
                          </span>
                        </div>
                        <h3 className="font-serif font-bold text-xl text-white mt-1.5">
                          {selectedItem.title}
                        </h3>
                        <p className="text-xs text-parchment-300 mt-0.5">{selectedItem.subtitle}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenRecord(selectedItem)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gold hover:bg-gold-light text-charcoal-950 font-serif font-bold text-xs shrink-0"
                      >
                        <span>Open Full Record</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded-lg bg-charcoal-950 border border-charcoal-800">
                        <div className="text-[10px] uppercase text-parchment-500 font-serif">
                          Chronological Span
                        </div>
                        <div className="text-parchment-100 mt-0.5 font-medium">
                          {selectedItem.dateLabel}
                        </div>
                      </div>
                      <div className="p-3 rounded-lg bg-charcoal-950 border border-charcoal-800">
                        <div className="text-[10px] uppercase text-parchment-500 font-serif">
                          Geographic Scope
                        </div>
                        <div className="text-parchment-100 mt-0.5 font-medium">
                          {selectedItem.region}
                          {selectedItem.coords
                            ? ` (${selectedItem.coords[0].toFixed(2)}°, ${selectedItem.coords[1].toFixed(2)}°)`
                            : ''}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[10px] uppercase font-serif tracking-wider text-[#E6EAF0]">
                        Archival Summary
                      </div>
                      <p className="text-sm text-parchment-200 leading-relaxed">
                        {selectedItem.summary}
                      </p>
                    </div>

                    {selectedItem.coords && onFlyTo && (
                      <div>
                        <button
                          type="button"
                          onClick={() => {
                            if (selectedItem.startYear !== null) onSelectYear?.(selectedItem.startYear);
                            onFlyTo(selectedItem.coords!, 5.5);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 border border-gold/40 text-xs text-gold font-serif"
                        >
                          <Compass className="w-3.5 h-3.5" />
                          <span>Locate on Map &amp; Sync Timeline</span>
                        </button>
                      </div>
                    )}

                    <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800 space-y-1.5 text-xs">
                      <div className="text-[10px] uppercase font-serif tracking-wider text-parchment-400">
                        Source Provenance &amp; Identifiers
                      </div>
                      <div className="text-parchment-200">{selectedItem.sourceLabel}</div>
                      {selectedItem.externalIds && selectedItem.externalIds.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {selectedItem.externalIds.map((ext) => (
                            <span
                              key={ext}
                              className="px-2 py-0.5 rounded bg-charcoal-800 border border-charcoal-700 font-mono text-[10px] text-sky-300"
                            >
                              {ext}
                            </span>
                          ))}
                        </div>
                      )}
                      {selectedItem.provenanceUrl && (
                        <a
                          href={selectedItem.provenanceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-gold hover:underline pt-1"
                        >
                          Inspect external dataset source <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="text-xs text-parchment-500 italic">
                    Select any archived record on the left to inspect provenance and navigate.
                  </div>
                )}
              </div>
            </div>
          </div>
      </section>
    </div>
  );
};
