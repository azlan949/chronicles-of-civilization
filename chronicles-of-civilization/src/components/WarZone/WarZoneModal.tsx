import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Swords,
  Play,
  Pause,
  RotateCcw,
  Undo2,
  Redo2,
  Save,
  Copy,
  Download,
  Trash2,
  Compass,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Crosshair,
  Sliders,
} from 'lucide-react';
import {
  DivisionStance,
  FormationShape,
  GraphicsQuality,
  PlacedDivision,
  SideId,
  TerrainType,
  WarZoneEra,
  WarZoneScenario,
  WarZoneSimulationResult,
} from '../../types/warzone';
import { EnrichedWarRecord } from '../../types';
import { WARS } from '../../data/wars';
import { BATTLES } from '../../data/battles';
import { POLITIES } from '../../data/polities';
import {
  getUnitById,
  getUnitsForEra,
  TERRAIN_MODIFIERS,
} from '../../data/warzoneUnits';
import {
  BUDGET_PRESETS,
  calculateArmyBudgetSummary,
  MAX_SIDE_BUDGET,
  MIN_SIDE_BUDGET,
  validateMatchBudgetsAndArmies,
} from '../../data/warzoneUnitCosts';
import {
  buildBattlefieldGrid,
  buildTerrainFeatures,
  createCustomBlankScenario,
  createStarterArmy,
  inferEraFromYear,
  PRESET_WARZONE_SCENARIOS,
} from '../../data/warzoneScenarios';
import {
  computeTerritoryField,
  findBestNavalSpawnPoint,
  runWarZoneSimulation,
  validateDivisionPlacement,
} from '../../services/warSimulationEngine';
import { buildHistoricalReplayPackage } from '../../services/historicalBattleScenarioBuilder';
import { resolveBattlefieldGeography } from '../../services/battleGeographyBuilder';
import { WarOfDotsCanvas } from './WarOfDotsCanvas';
import { WarZone3DViewport } from './three/WarZone3DViewport';
import { scrollBattlefieldIntoView } from '../../utils/battlefieldScroll';
import {
  createSharedSimulationClock,
  evaluateTacticalPhase,
  formatSimulatedClockLabel,
  getSimulatedDayHour,
  PLAYBACK_SPEED_OPTIONS,
  SharedSimulationClock,
} from '../../utils/battleClock';
import { Unit3DThumbnail } from './three/Unit3DThumbnail';
import { DragUnitPayload, UnitInventoryPanel } from './UnitInventoryPanel';
import { HistoricalWarArchivePanel } from './HistoricalWarArchivePanel';
import { OnlineWarfarePanel } from './OnlineWarfarePanel';
import { astroToYearString } from '../../utils/dateUtils';

const STORAGE_KEY = 'chronicles_warzone_scenarios_v1';

interface WarZoneModalProps {
  onClose: () => void;
  initialWarId?: string;
  initialTab?: 'archive' | 'replay' | 'sandbox' | 'online';
  enrichedWars?: EnrichedWarRecord[];
  onSelectYear?: (year: number) => void;
  onFlyTo?: (coords: [number, number], zoom?: number) => void;
  onOpenBattle?: (battleId: string) => void;
}

const STANCE_OPTIONS: { value: DivisionStance; label: string }[] = [
  { value: 'offensive', label: 'Offensive Advance' },
  { value: 'attack', label: 'Direct Attack' },
  { value: 'defensive', label: 'Defensive Line' },
  { value: 'hold_position', label: 'Hold Position / Fire' },
  { value: 'flank_left', label: 'Flank North (Left)' },
  { value: 'flank_right', label: 'Flank South (Right)' },
  { value: 'encircle', label: 'Encircle Envelope' },
  { value: 'pursue', label: 'Pursue Routing Units' },
  { value: 'capture_objective', label: 'Capture Objectives' },
  { value: 'protect_supply', label: 'Protect Supply' },
  { value: 'regroup', label: 'Regroup Formation' },
  { value: 'reinforce', label: 'Reinforce Allied Line' },
  { value: 'retreat_regroup', label: 'Retreat & Regroup' },
  { value: 'withdraw', label: 'Ordered Withdrawal' },
];

const ERA_LABELS: { value: WarZoneEra; label: string }[] = [
  { value: 'ancient', label: 'Ancient (to 500 CE)' },
  { value: 'medieval', label: 'Medieval (501–1500)' },
  { value: 'early_modern', label: 'Early Modern / Gunpowder (1501–1850)' },
  { value: 'industrial_modern', label: 'Industrial & Modern (1851–Present)' },
];

const FORMATION_OPTIONS: { value: FormationShape; label: string }[] = [
  { value: 'line', label: 'Battle Line' },
  { value: 'column', label: 'March Column' },
  { value: 'defensive_line', label: 'Shield Wall / Def. Line' },
  { value: 'square', label: 'Infantry Square' },
  { value: 'wedge', label: 'Spearhead Wedge' },
  { value: 'flanking', label: 'Crescent Flanking' },
  { value: 'scattered', label: 'Skirmish Loose' },
];

export const WarZoneModal: React.FC<WarZoneModalProps> = ({
  onClose,
  initialWarId,
  initialTab = 'replay',
  enrichedWars = [],
  onSelectYear,
  onFlyTo,
  onOpenBattle,
}) => {
  const curatedWars = useMemo(() => Object.values(WARS), []);
  const topGlobalWars = useMemo(
    () =>
      enrichedWars
        .filter((ew) => ew.battleCount >= 2)
        .slice(0, 60),
    [enrichedWars]
  );

  const [modeTab, setModeTab] = useState<'archive' | 'replay' | 'sandbox' | 'online' | 'results'>(initialTab);
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>('medium');
  const [use2DAccessibilityFallback, setUse2DAccessibilityFallback] = useState<boolean>(false);
  const [focusBattleId, setFocusBattleId] = useState<string | undefined>(undefined);
  const [clickToPlaceMode, setClickToPlaceMode] = useState<boolean>(false);
  const [showDeploymentZones, setShowDeploymentZones] = useState<boolean>(true);
  const [showMatchSummaryModal, setShowMatchSummaryModal] = useState<boolean>(false);

  // ==========================
  // 1. HISTORICAL WAR REPLAY STATE
  // ==========================
  const [selectedReplayKey, setSelectedReplayKey] = useState<string>(
    initialWarId && WARS[initialWarId]
      ? `cur:${initialWarId}`
      : `cur:${curatedWars[0]?.id || 'greco_persian_wars'}`
  );

  const activeReplay = useMemo(() => {
    if (selectedReplayKey.startsWith('cur:')) {
      const w = WARS[selectedReplayKey.slice(4)] || curatedWars[0];
      if (!w) return null;
      const battles = w.battleIds.map((id) => BATTLES[id]).filter(Boolean);
      const timeline: Array<{
        year: number;
        dateLabel: string;
        title: string;
        detail: string;
        coords?: [number, number];
        battleId?: string;
      }> = [
        {
          year: w.startDate,
          dateLabel: astroToYearString(w.startDate),
          title: `Outbreak: ${w.name}`,
          detail: w.causes.map((c) => c.description).join(' '),
          coords: w.campaignMapVectors?.[0]?.points?.[0],
        },
        ...w.phases.map((p) => ({
          year: p.startYear,
          dateLabel: `${astroToYearString(p.startYear)} – ${astroToYearString(p.endYear)}`,
          title: `Phase ${p.phase}: ${p.title}`,
          detail: p.description,
          coords: undefined as [number, number] | undefined,
        })),
        ...battles.map((b) => ({
          year: b.year,
          dateLabel: b.dateString,
          title: `Battle: ${b.name}`,
          detail: `${b.result} · ${b.forces}`,
          coords: b.coordinates,
          battleId: b.id,
        })),
        {
          year: w.endDate,
          dateLabel: astroToYearString(w.endDate),
          title: `Conclusion & Outcome`,
          detail: `${w.outcome} ${w.consequences}`,
          coords: undefined as [number, number] | undefined,
        },
      ].sort((a, b) => a.year - b.year);
      const focusB = focusBattleId && w.battleIds.includes(focusBattleId) ? BATTLES[focusBattleId] : undefined;
      return {
        isCurated: true as const,
        rawWar: w,
        title: w.name,
        spanLabel: `${astroToYearString(w.startDate)} – ${astroToYearString(w.endDate)}`,
        region: w.region.replace(/_/g, ' '),
        startYear: w.startDate,
        combatants: w.combatants.map((c) => ({
          name: POLITIES[c.polityId]?.name || c.polityId,
          side: c.side === 'side_a' ? 'Coalition A' : 'Coalition B',
          role: c.role.replace(/_/g, ' '),
        })),
        commanders: w.commanders.map((c) => c.name),
        outcome: focusB
          ? `Focus Battle (${focusB.name}): ${focusB.result} · Overall War Outcome: ${w.outcome}`
          : w.outcome,
        consequences: focusB ? `${focusB.consequences} ${w.consequences}` : w.consequences,
        casualties: w.casualtiesEstimated || 'Not reliably documented across entire war',
        timeline,
      };
    }
    const ew = enrichedWars.find((x) => `enr:${x.id}` === selectedReplayKey);
    if (!ew) return null;
    const timeline: Array<{
      year: number;
      dateLabel: string;
      title: string;
      detail: string;
      coords?: [number, number];
      battleId?: string;
    }> = [
      {
        year: ew.startYear,
        dateLabel: astroToYearString(ew.startYear),
        title: `Start of ${ew.name}`,
        detail: `${ew.conflictType || 'Historical Conflict'} in ${ew.region || 'Global Theater'}.`,
      },
      ...ew.participants.slice(0, 6).map((p) => ({
        year: p.entryYear ?? ew.startYear,
        dateLabel: `${astroToYearString(p.entryYear ?? ew.startYear)} – ${astroToYearString(p.exitYear ?? ew.endYear)}`,
        title: `${p.name} (${p.side})`,
        detail: `Role: ${p.role}${p.viaCoalition ? ' via coalition' : ''}.`,
      })),
      {
        year: ew.endYear,
        dateLabel: astroToYearString(ew.endYear),
        title: `End of Conflict`,
        detail: `Indexed ${ew.battleCount} constituent battles across ${ew.sources.map((s) => s.title).join(', ')}.`,
      },
    ].sort((a, b) => a.year - b.year);
    return {
      isCurated: false as const,
      title: ew.name,
      spanLabel: `${astroToYearString(ew.startYear)} – ${astroToYearString(ew.endYear)}`,
      region: ew.region || 'Global',
      startYear: ew.startYear,
      combatants: ew.participants.map((p) => ({
        name: p.name,
        side: p.side,
        role: p.role,
      })),
      commanders: [],
      outcome:
        ew.outcomeSummary ||
        `Multi-source indexed conflict (${ew.battleCount} recorded battles). Individual battle outcomes vary; see constituent dossiers.`,
      consequences: ew.parentConflict
        ? `Parent conflict: ${ew.parentConflict}. Sub-battle victories remain distinct from overall conflict outcome.`
        : 'Documented in HistWarDB & War Atlas metadata (sub-battle victories remain distinct from overall conflict outcome).',
      casualties: 'See constituent battle dossiers where available.',
      timeline,
    };
  }, [selectedReplayKey, curatedWars, enrichedWars, focusBattleId]);

  const [replayTurnView, setReplayTurnView] = useState(0);
  const [isReplayPlaying, setIsReplayPlaying] = useState(false);
  const [replaySpeed, setReplaySpeed] = useState<number>(1);
  const replayClockRef = useRef<SharedSimulationClock>(createSharedSimulationClock(0, 1, 12));

  const historicalReplayPackage = useMemo(() => {
    if (selectedReplayKey.startsWith('cur:')) {
      const w = WARS[selectedReplayKey.slice(4)] || curatedWars[0];
      if (!w) return null;
      const focusB = focusBattleId ? BATTLES[focusBattleId] : undefined;
      return buildHistoricalReplayPackage({ kind: 'curated', war: w, focusBattle: focusB });
    }
    const ew = enrichedWars.find((x) => `enr:${x.id}` === selectedReplayKey);
    if (!ew) return null;
    return buildHistoricalReplayPackage({ kind: 'enriched', war: ew });
  }, [selectedReplayKey, curatedWars, enrichedWars, focusBattleId]);

  const replayGeographyMeta = useMemo(() => {
    if (!historicalReplayPackage) return undefined;
    const isCur = selectedReplayKey.startsWith('cur:');
    const w = isCur ? WARS[selectedReplayKey.slice(4)] : undefined;
    const ew = !isCur ? enrichedWars.find((x) => `enr:${x.id}` === selectedReplayKey) : undefined;
    const b = focusBattleId ? BATTLES[focusBattleId] : w?.battleIds[0] ? BATTLES[w.battleIds[0]] : undefined;
    return resolveBattlefieldGeography({
      title: historicalReplayPackage.scenario.title,
      region: w?.region || ew?.region,
      fallbackTerrain: historicalReplayPackage.scenario.primaryTerrain,
      war: w,
      enrichedWar: ew,
      battle: b,
    }).meta;
  }, [historicalReplayPackage, selectedReplayKey, enrichedWars, focusBattleId]);

  const activeReplayPhaseIdx = useMemo(() => {
    if (!historicalReplayPackage || historicalReplayPackage.phases.length === 0) return 0;
    let bestIdx = 0;
    for (let i = 0; i < historicalReplayPackage.phases.length; i++) {
      if (replayTurnView >= historicalReplayPackage.phases[i].turnIndex) {
        bestIdx = i;
      }
    }
    return bestIdx;
  }, [historicalReplayPackage, replayTurnView]);

  useEffect(() => {
    setReplayTurnView(0);
    setIsReplayPlaying(false);
    const turns = historicalReplayPackage?.simulation.totalTurns ?? 12;
    replayClockRef.current = createSharedSimulationClock(0, replaySpeed, turns);
  }, [selectedReplayKey, focusBattleId]);

  // ==========================
  // 2. STRATEGY SANDBOX STATE (SEPARATE FROM HISTORY)
  // ==========================
  const [savedScenarios, setSavedScenarios] = useState<WarZoneScenario[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as WarZoneScenario[]) : [];
    } catch {
      return [];
    }
  });

  const persistSaved = (list: WarZoneScenario[]) => {
    setSavedScenarios(list);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      // ignore storage quota errors gracefully
    }
  };

  const [scenario, setScenario] = useState<WarZoneScenario>(() => ({
    ...PRESET_WARZONE_SCENARIOS[0],
    terrainFeatures: PRESET_WARZONE_SCENARIOS[0].terrainFeatures.map((tf) => ({
      ...tf,
      points: tf.points.map((p) => ({ ...p })),
      bridges: tf.bridges?.map((b) => ({ ...b })),
    })),
    objectives: PRESET_WARZONE_SCENARIOS[0].objectives.map((o) => ({ ...o })),
    tiles: PRESET_WARZONE_SCENARIOS[0].tiles.map((t) => ({ ...t })),
    divisions: PRESET_WARZONE_SCENARIOS[0].divisions.map((d) => ({
      ...d,
      waypoints: d.waypoints.map((w) => ({ ...w })),
    })),
  }));

  const sandboxGeographyMeta = useMemo(
    () =>
      resolveBattlefieldGeography({
        title: scenario.title,
        fallbackTerrain: scenario.primaryTerrain,
        war: scenario.basedOnWarId ? WARS[scenario.basedOnWarId] : undefined,
        battle: scenario.basedOnBattleId ? BATTLES[scenario.basedOnBattleId] : undefined,
        isFictionalSandbox: !scenario.basedOnBattleId && !scenario.basedOnWarId,
      }).meta,
    [scenario.title, scenario.primaryTerrain, scenario.basedOnWarId, scenario.basedOnBattleId]
  );

  const [interactionMode, setInteractionMode] = useState<'draw_path' | 'move' | 'select_box'>('draw_path');
  const [simSpeed, setSimSpeed] = useState<number>(1);
  const [undoStack, setUndoStack] = useState<WarZoneScenario[]>([]);
  const [redoStack, setRedoStack] = useState<WarZoneScenario[]>([]);
  const [selectedDivisionIds, setSelectedDivisionIds] = useState<string[]>(() =>
    PRESET_WARZONE_SCENARIOS[0].divisions[0]?.id ? [PRESET_WARZONE_SCENARIOS[0].divisions[0].id] : []
  );
  const selectedDivisionId = selectedDivisionIds[0] || null;
  const setSelectedDivisionId = (id: string | null) =>
    setSelectedDivisionIds(id ? [id] : []);
  const [editingSide, setEditingSide] = useState<SideId>('red');
  const [selectedInventoryUnitId, setSelectedInventoryUnitId] = useState<string | null>(null);
  const [stackQuantity, setStackQuantity] = useState<number>(2);
  const [draggedUnitPayload, setDraggedUnitPayload] = useState<DragUnitPayload | null>(null);
  const [placementToast, setPlacementToast] = useState<{ message: string; isError: boolean } | null>(null);

  const pushUndoUpdate = (updater: (prev: WarZoneScenario) => WarZoneScenario) => {
    setUndoStack((u) => [...u.slice(-19), scenario]);
    setRedoStack([]);
    setScenario((prev) => ({ ...updater(prev), isUserModified: true }));
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, scenario]);
    setUndoStack((u) => u.slice(0, -1));
    setScenario(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, scenario]);
    setRedoStack((r) => r.slice(0, -1));
    setScenario(next);
  };

  const availableUnits = useMemo(
    () => getUnitsForEra(scenario.era, scenario.allowCrossEraUnits),
    [scenario.era, scenario.allowCrossEraUnits]
  );

  const selectedDivisions = useMemo(
    () => scenario.divisions.filter((d) => selectedDivisionIds.includes(d.id)),
    [scenario.divisions, selectedDivisionIds]
  );

  const selectedDivision = selectedDivisions[0] || null;

  const deployedCountsByUnitId = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const d of scenario.divisions) {
      if (d.side === editingSide && d.currentIntegrity > 0) {
        counts[d.unitTypeId] = (counts[d.unitTypeId] || 0) + d.quantity;
      }
    }
    return counts;
  }, [scenario.divisions, editingSide]);

  const effectiveCreditMode = scenario.creditMode ?? 'unlimited';

  const redBudgetSummary = useMemo(
    () =>
      calculateArmyBudgetSummary(
        scenario.divisions,
        'red',
        scenario.redSide.budget,
        getUnitById,
        effectiveCreditMode
      ),
    [scenario.divisions, scenario.redSide.budget, effectiveCreditMode]
  );

  const blueBudgetSummary = useMemo(
    () =>
      calculateArmyBudgetSummary(
        scenario.divisions,
        'blue',
        scenario.blueSide.budget,
        getUnitById,
        effectiveCreditMode
      ),
    [scenario.divisions, scenario.blueSide.budget, effectiveCreditMode]
  );

  const matchValidation = useMemo(
    () => validateMatchBudgetsAndArmies(scenario, getUnitById),
    [scenario]
  );

  const factionBudgetRemaining =
    editingSide === 'red' ? redBudgetSummary.remaining : blueBudgetSummary.remaining;

  // Convert active replay war directly into a modifiable Sandbox Scenario preserving forces & terrain
  const handleCreateSandboxFromReplay = () => {
    if (historicalReplayPackage) {
      const base = historicalReplayPackage.scenario;
      const created: WarZoneScenario = {
        ...base,
        id: `sandbox_from_${base.id}_${Date.now()}`,
        title: `${base.title} (Custom Sandbox)`,
        isUserModified: false,
        terrainFeatures: base.terrainFeatures.map((tf) => ({
          ...tf,
          points: tf.points.map((p) => ({ ...p })),
          bridges: tf.bridges?.map((b) => ({ ...b })),
        })),
        objectives: base.objectives.map((o) => ({ ...o })),
        tiles: base.tiles.map((t) => ({ ...t })),
        divisions: base.divisions.map((d, idx) => ({
          ...d,
          id: `sbx_${d.side}_${idx}_${Date.now()}`,
          waypoints: d.waypoints.map((w) => ({ ...w })),
        })),
      };
      setUndoStack([]);
      setRedoStack([]);
      setScenario(created);
      setSelectedDivisionId(created.divisions[0]?.id || null);
      setModeTab('sandbox');
      return;
    }
    if (!activeReplay) return;
    const era = inferEraFromYear(activeReplay.startYear);
    const sideA = activeReplay.combatants[0]?.name || 'Red Army';
    const sideB = activeReplay.combatants[1]?.name || 'Blue Army';
    const created = createCustomBlankScenario(
      `${activeReplay.title} (Custom Sandbox)`,
      era,
      era === 'medieval' ? 'fortified_city' : 'hills',
      activeReplay.startYear,
      {
        warId: activeReplay.isCurated ? activeReplay.rawWar.id : undefined,
        redName: sideA,
        blueName: sideB,
        redCmd: activeReplay.commanders[0] || 'Commander A',
        blueCmd: activeReplay.commanders[1] || 'Commander B',
      }
    );
    setUndoStack([]);
    setRedoStack([]);
    setScenario(created);
    setSelectedDivisionId(created.divisions[0]?.id || null);
    setModeTab('sandbox');
  };

  const handleLoadScenarioPreset = (template: WarZoneScenario) => {
    setUndoStack([]);
    setRedoStack([]);
    setScenario({
      ...template,
      terrainFeatures: (template.terrainFeatures || []).map((tf) => ({
        ...tf,
        points: tf.points.map((p) => ({ ...p })),
        bridges: tf.bridges?.map((b) => ({ ...b })),
      })),
      objectives: (template.objectives || []).map((o) => ({ ...o })),
      tiles: (template.tiles || []).map((t) => ({ ...t })),
      divisions: (template.divisions || []).map((d) => ({
        ...d,
        x: typeof d.x === 'number' ? d.x : d.side === 'red' ? 240 : 760,
        y: typeof d.y === 'number' ? d.y : 300,
        waypoints: Array.isArray(d.waypoints) ? d.waypoints.map((w) => ({ ...w })) : [],
        status: d.status || 'ready',
      })),
    });
    setSelectedDivisionId(template.divisions[0]?.id || null);
  };

  const sandboxTerritoryField = useMemo(
    () => computeTerritoryField(scenario.divisions, scenario.objectives || []),
    [scenario.divisions, scenario.objectives]
  );

  const handleDeployDivisionAt = (
    unitTypeId: string,
    side: SideId,
    quantity: number,
    explicitX?: number,
    explicitY?: number
  ) => {
    const unit = getUnitById(unitTypeId);
    if (!unit) return;

    const qty = Math.max(1, Math.min(8, quantity));
    const deployCost = unit.cost * qty;
    const summary = side === 'red' ? redBudgetSummary : blueBudgetSummary;
    if (effectiveCreditMode === 'custom' && summary.spent + deployCost > summary.budget) {
      setPlacementToast({
        message: `Budget exceeded for ${side === 'red' ? 'Red' : 'Blue'} Army: need ${deployCost} pts, only ${Math.max(0, summary.remaining)} pts remaining.`,
        isError: true,
      });
      return;
    }

    let spawnX = explicitX;
    let spawnY = explicitY;

    if (typeof spawnX !== 'number' || typeof spawnY !== 'number') {
      if (unit.category === 'naval') {
        const bestSeaPt = findBestNavalSpawnPoint(
          side,
          scenario.terrainFeatures || [],
          scenario.primaryTerrain,
          scenario.divisions
        );
        if (!bestSeaPt) {
          setPlacementToast({
            message:
              'Blocked: Naval fleets require a navigable sea bay, strait, or lake theater and cannot be deployed inland.',
            isError: true,
          });
          return;
        }
        spawnX = bestSeaPt.x;
        spawnY = bestSeaPt.y;
      } else {
        const sameSideCount = scenario.divisions.filter((d) => d.side === side).length;
        let candidateX = side === 'red' ? 200 + (sameSideCount % 3) * 48 : 800 - (sameSideCount % 3) * 48;
        let candidateY = 95 + ((sameSideCount * 88) % 410);
        let foundValid = false;
        // Scan offsets across safe side zone if initial grid cell hits mountain, water, or wall
        for (let attempt = 0; attempt < 24; attempt++) {
          const chk = validateDivisionPlacement(
            candidateX,
            candidateY,
            unit.category,
            scenario.terrainFeatures || [],
            scenario.primaryTerrain,
            scenario.divisions
          );
          if (chk.valid) {
            foundValid = true;
            break;
          }
          candidateX = side === 'red' ? 140 + ((attempt * 42) % 270) : 860 - ((attempt * 42) % 270);
          candidateY = 85 + ((candidateY + 65) % 445);
        }
        if (!foundValid) {
          const finalChk = validateDivisionPlacement(
            candidateX,
            candidateY,
            unit.category,
            scenario.terrainFeatures || [],
            scenario.primaryTerrain,
            scenario.divisions
          );
          if (!finalChk.valid) {
            setPlacementToast({
              message: finalChk.reason,
              isError: true,
            });
            return;
          }
        }
        spawnX = candidateX;
        spawnY = candidateY;
      }
    } else {
      const explicitChk = validateDivisionPlacement(
        spawnX,
        spawnY,
        unit.category,
        scenario.terrainFeatures || [],
        scenario.primaryTerrain,
        scenario.divisions
      );
      if (!explicitChk.valid) {
        setPlacementToast({
          message: explicitChk.reason,
          isError: true,
        });
        return;
      }
    }

    const newDiv: PlacedDivision = {
      id: `${side}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      name: `${side === 'red' ? 'Red' : 'Blue'} ${unit.name.split('/')[0].trim()}`,
      side,
      unitTypeId,
      quantity: Math.max(1, Math.min(8, quantity)),
      x: Math.round(spawnX),
      y: Math.round(spawnY),
      waypoints: [],
      stance:
        side === 'red'
          ? scenario.redSide.overallStrategy
          : scenario.blueSide.overallStrategy,
      status: 'ready',
      currentIntegrity: 100,
      morale: 92,
      fatigue: 5,
      supply: 100,
    };

    pushUndoUpdate((prev) => ({ ...prev, divisions: [...prev.divisions, newDiv] }));
    setSelectedDivisionIds([newDiv.id]);
    setEditingSide(side);
    setPlacementToast({
      message: `Deployed ×${newDiv.quantity} ${unit.name} (${side === 'red' ? 'Red' : 'Blue'})`,
      isError: false,
    });
  };

  const handleMoveDivision = (divisionId: string, x: number, y: number) => {
    setScenario((prev) => ({
      ...prev,
      isUserModified: true,
      divisions: prev.divisions.map((d) => (d.id === divisionId ? { ...d, x, y } : d)),
    }));
  };

  const handleMoveDivisions = (moves: Array<{ id: string; x: number; y: number }>) => {
    const moveMap = new Map(moves.map((m) => [m.id, m]));
    setScenario((prev) => ({
      ...prev,
      isUserModified: true,
      divisions: prev.divisions.map((d) => {
        const m = moveMap.get(d.id);
        return m ? { ...d, x: m.x, y: m.y } : d;
      }),
    }));
  };

  const handleSetDivisionWaypoints = (divisionId: string, waypoints: { x: number; y: number }[]) => {
    pushUndoUpdate((prev) => ({
      ...prev,
      divisions: prev.divisions.map((d) =>
        d.id === divisionId ? { ...d, waypoints } : d
      ),
    }));
  };

  // ==========================
  // 3. DETERMINISTIC SIMULATION & REPLAY STATE (60 FPS rAF in Canvas)
  // ==========================
  const [simResult, setSimResult] = useState<WarZoneSimulationResult | null>(null);
  const [simTurnView, setSimTurnView] = useState(0);
  const [isSimPlaying, setIsSimPlaying] = useState(false);
  const simClockRef = useRef<SharedSimulationClock>(createSharedSimulationClock(0, 1, 10));

  // Refs & one-shot battle-start counters for smooth auto-scroll to active battlefield
  const resultsBattlefieldRef = useRef<HTMLDivElement>(null);
  const replayBattlefieldRef = useRef<HTMLDivElement>(null);
  const [simScrollNonce, setSimScrollNonce] = useState(0);
  const [replayScrollNonce, setReplayScrollNonce] = useState(0);

  useEffect(() => {
    if (modeTab === 'results' && simResult && simScrollNonce > 0) {
      scrollBattlefieldIntoView(resultsBattlefieldRef.current);
    }
  }, [modeTab, simScrollNonce]);

  useEffect(() => {
    if (modeTab === 'replay' && replayScrollNonce > 0) {
      scrollBattlefieldIntoView(replayBattlefieldRef.current);
    }
  }, [modeTab, replayScrollNonce]);

  const handleRequestSimulationSummary = () => {
    const check = validateMatchBudgetsAndArmies(scenario, getUnitById);
    if (!check.valid) {
      setPlacementToast({
        message: check.violations[0] || 'Resolve army budget violations before generating the match.',
        isError: true,
      });
      return;
    }
    setShowMatchSummaryModal(true);
  };

  const handleConfirmGenerateMatch = () => {
    const check = validateMatchBudgetsAndArmies(scenario, getUnitById);
    if (!check.valid) {
      setShowMatchSummaryModal(false);
      setPlacementToast({
        message: check.violations[0] || 'Budget violation detected.',
        isError: true,
      });
      return;
    }
    setShowMatchSummaryModal(false);
    const res = runWarZoneSimulation(scenario);
    simClockRef.current = createSharedSimulationClock(0, simSpeed, res.totalTurns);
    setSimResult(res);
    setSimTurnView(0);
    setIsSimPlaying(true);
    setModeTab('results');
    setSimScrollNonce((n) => n + 1);
  };

  const handleSaveCurrentScenario = () => {
    const copy: WarZoneScenario = {
      ...scenario,
      id: scenario.id.startsWith('saved_') ? scenario.id : `saved_${Date.now()}`,
      updatedAt: new Date().toISOString(),
    };
    const nextList = [copy, ...savedScenarios.filter((s) => s.id !== copy.id)];
    persistSaved(nextList);
    setScenario(copy);
  };

  const handleDuplicateScenario = () => {
    const copy: WarZoneScenario = {
      ...scenario,
      id: `saved_${Date.now()}`,
      title: `${scenario.title} (Copy)`,
      updatedAt: new Date().toISOString(),
    };
    persistSaved([copy, ...savedScenarios]);
    setScenario(copy);
  };

  const handleExportScenarioJson = () => {
    const blob = new Blob([JSON.stringify(scenario, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${scenario.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const currentSimFrame = simResult?.turnHistory[simTurnView] || null;

  return (
    <div className="fixed inset-0 z-[320] flex items-center justify-center p-2 sm:p-5 bg-black/85 backdrop-blur-md animate-fadeIn select-none">
      <section
        role="dialog"
        aria-modal="true"
        aria-label="War Zone Historical Replay and Strategy Sandbox"
        className="w-full max-w-[97vw] 2xl:max-w-[1680px] h-[94vh] bg-charcoal-900 border border-red-500/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <header className="p-3.5 sm:p-4 border-b border-charcoal-700 bg-charcoal-950 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-950/70 border border-red-500/50 flex items-center justify-center shrink-0">
              <Swords className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] uppercase font-serif tracking-widest text-red-300 px-2 py-0.5 rounded bg-red-950/50 border border-red-500/30">
                  War Zone Theater
                </span>
                <span className="text-[11px] text-parchment-400">
                  Historical War Replay grounded in sources · Fictional Tactical Strategy Sandbox separated
                </span>
              </div>
              <h2 className="font-serif font-bold text-lg text-white mt-0.5">
                War Zone — Historical Conflict Replay &amp; Strategy Sandbox
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex rounded-lg bg-charcoal-900 border border-charcoal-700 p-0.5 text-xs font-serif flex-wrap">
              <button
                type="button"
                onClick={() => setModeTab('archive')}
                className={`px-2.5 py-1.5 rounded-md transition-colors ${
                  modeTab === 'archive'
                    ? 'bg-amber-700 text-white font-bold'
                    : 'text-parchment-300 hover:text-parchment-100'
                }`}
              >
                Historical War Archive
              </button>
              <button
                type="button"
                onClick={() => setModeTab('replay')}
                className={`px-2.5 py-1.5 rounded-md transition-colors ${
                  modeTab === 'replay'
                    ? 'bg-red-700 text-white font-bold'
                    : 'text-parchment-300 hover:text-parchment-100'
                }`}
              >
                Historical War Replay
              </button>
              <button
                type="button"
                onClick={() => setModeTab('sandbox')}
                className={`px-2.5 py-1.5 rounded-md transition-colors ${
                  modeTab === 'sandbox'
                    ? 'bg-amber-500 text-charcoal-950 font-bold'
                    : 'text-parchment-300 hover:text-parchment-100'
                }`}
              >
                Strategy Sandbox
              </button>
              <button
                type="button"
                onClick={() => setModeTab('online')}
                className={`px-2.5 py-1.5 rounded-md transition-colors ${
                  modeTab === 'online'
                    ? 'bg-emerald-600 text-white font-bold'
                    : 'text-parchment-300 hover:text-parchment-100'
                }`}
              >
                Online Warfare 1v1
              </button>
              <button
                type="button"
                disabled={!simResult}
                onClick={() => simResult && setModeTab('results')}
                className={`px-2.5 py-1.5 rounded-md transition-colors disabled:opacity-40 ${
                  modeTab === 'results'
                    ? 'bg-gold text-charcoal-950 font-bold'
                    : 'text-parchment-300 hover:text-parchment-100'
                }`}
              >
                Simulation Results {simResult ? `(T${simResult.totalTurns})` : ''}
              </button>
            </div>
            {/* 3D Graphics Quality & Accessibility 2D Fallback */}
            <div className="flex items-center gap-1 rounded-lg bg-charcoal-900 border border-charcoal-700 p-0.5 text-[10px]">
              {!use2DAccessibilityFallback && (
                <>
                  {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setGraphicsQuality(q)}
                      aria-label={`Set 3D graphics ${q}`}
                      className={`px-1.5 py-1 rounded uppercase font-mono transition-colors ${
                        graphicsQuality === q
                          ? 'bg-emerald-600 text-white font-bold'
                          : 'text-parchment-400 hover:text-parchment-100'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                  <span className="w-px h-4 bg-charcoal-700 mx-0.5" />
                </>
              )}
              <button
                type="button"
                onClick={() => setUse2DAccessibilityFallback((f) => !f)}
                title="Switch between primary Three.js 3D Battlefield and optional 2D accessibility schematic"
                className={`px-2 py-1 rounded font-semibold transition-colors ${
                  use2DAccessibilityFallback
                    ? 'bg-amber-600 text-charcoal-950'
                    : 'text-parchment-400 hover:text-parchment-100'
                }`}
              >
                {use2DAccessibilityFallback ? 'Return to 3D' : '2D Fallback'}
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close War Zone"
              className="p-1.5 rounded-lg text-parchment-400 hover:text-parchment-50 hover:bg-charcoal-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* TAB 0: HISTORICAL WAR ARCHIVE (EVERY WAR IN CHRONICLES RETRIEVABLE) */}
        {modeTab === 'archive' && (
          <HistoricalWarArchivePanel
            enrichedWars={enrichedWars}
            selectedReplayKey={selectedReplayKey}
            onLaunch3DReplay={(warKey, battleId) => {
              setSelectedReplayKey(warKey);
              setFocusBattleId(battleId);
              setReplayTurnView(0);
              setIsReplayPlaying(false);
              setModeTab('replay');
              setReplayScrollNonce((n) => n + 1);
            }}
            onCenterOnWorldMap={(year, coords) => {
              onSelectYear?.(year);
              onFlyTo?.(coords, 5);
              onClose();
            }}
            onOpenBattleDossier={(battleId) => {
              onOpenBattle?.(battleId);
            }}
          />
        )}

        {/* TAB 1: HISTORICAL WAR REPLAY (5.1 - GROUNDED IN REAL HISTORY) */}
        {modeTab === 'replay' && (
          <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
            {/* Conflict Selector */}
            <aside className="w-full lg:w-80 border-b lg:border-b-0 lg:border-r border-charcoal-800 bg-charcoal-950/60 p-3.5 space-y-3 overflow-y-auto max-h-56 lg:max-h-none shrink-0">
              <div className="text-[10px] uppercase font-serif tracking-wider text-red-300 font-bold">
                Select Documented War
              </div>
              <select
                value={selectedReplayKey}
                onChange={(e) => setSelectedReplayKey(e.target.value)}
                aria-label="Select historical war for replay"
                className="w-full bg-charcoal-900 border border-charcoal-700 rounded-lg px-2.5 py-2 text-xs text-parchment-100"
              >
                <optgroup label="Curated War Campaigns">
                  {curatedWars.map((w) => (
                    <option key={`cur:${w.id}`} value={`cur:${w.id}`}>
                      {w.name} ({astroToYearString(w.startDate)}–{astroToYearString(w.endDate)})
                    </option>
                  ))}
                </optgroup>
                {selectedReplayKey.startsWith('enr:') &&
                  !topGlobalWars.some((ew) => `enr:${ew.id}` === selectedReplayKey) &&
                  activeReplay && (
                    <optgroup label="Selected from War Archive">
                      <option value={selectedReplayKey}>
                        {activeReplay.title} ({activeReplay.spanLabel})
                      </option>
                    </optgroup>
                  )}
                {topGlobalWars.length > 0 && (
                  <optgroup label="Global Conflicts (HistWarDB & War Atlas)">
                    {topGlobalWars.map((ew) => (
                      <option key={`enr:${ew.id}`} value={`enr:${ew.id}`}>
                        {ew.name} ({astroToYearString(ew.startYear)})
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>

              {activeReplay && (
                <div className="space-y-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-charcoal-900 border border-charcoal-800 space-y-1">
                    <div className="font-serif font-bold text-sm text-parchment-100">
                      {activeReplay.title}
                    </div>
                    <div className="text-parchment-400">
                      {activeReplay.spanLabel} · <span className="capitalize">{activeReplay.region}</span>
                    </div>
                  </div>

                  {activeReplay.timeline[0] && onFlyTo && (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectYear?.(activeReplay.startYear);
                        const pt = activeReplay.timeline.find((t) => t.coords)?.coords;
                        if (pt) onFlyTo(pt, 5);
                        onClose();
                      }}
                      className="w-full py-2 px-3 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-parchment-100 border border-charcoal-600 font-serif font-bold text-xs flex items-center justify-center gap-1.5"
                    >
                      <Compass className="w-3.5 h-3.5 text-gold" />
                      <span>Center Conflict on World Map</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleCreateSandboxFromReplay}
                    className="w-full py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-charcoal-950 font-serif font-bold text-xs flex items-center justify-center gap-1.5"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Open as Fictional Sandbox Scenario →</span>
                  </button>

                  <div className="p-3 rounded-xl bg-charcoal-900 border border-charcoal-800 space-y-1.5">
                    <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold">
                      Opposing Belligerents ({activeReplay.combatants.length})
                    </div>
                    {activeReplay.combatants.slice(0, 8).map((c, i) => (
                      <div key={i} className="flex justify-between gap-2 text-[11px] border-b border-charcoal-800/70 pb-1 last:border-none">
                        <span className="text-parchment-100 font-medium">{c.name}</span>
                        <span className="text-parchment-400 shrink-0">{c.side}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </aside>

            {/* Replay Timeline & Live Executed Historical Simulation */}
            {activeReplay && historicalReplayPackage && (() => {
              const sim = historicalReplayPackage.simulation;
              const scen = historicalReplayPackage.scenario;
              const phases = historicalReplayPackage.phases;
              const curPhase = phases[activeReplayPhaseIdx] || phases[0];
              const curFrame = sim.turnHistory[replayTurnView] || sim.turnHistory[0];

              return (
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
                <div className="p-4 rounded-xl bg-charcoal-950 border border-red-500/30 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <div className="text-[10px] uppercase font-serif tracking-wider text-emerald-300">
                      {historicalReplayPackage.provenanceLabel}
                    </div>
                    <h3 className="font-serif font-bold text-lg text-white">
                      Phase {activeReplayPhaseIdx + 1} of {phases.length}: {curPhase?.title}
                    </h3>
                    <div className="text-xs text-gold flex flex-wrap items-center gap-2">
                      <span>Documented Date: {curPhase?.dateLabel}</span>
                      <span>·</span>
                      <span>
                        Turn {curFrame.turn} / {sim.totalTurns}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-charcoal-900 border border-amber-500/40 text-amber-200 font-mono text-[10px]">
                        Simulated: {formatSimulatedClockLabel(getSimulatedDayHour(replayClockRef.current)).clockText}{' '}
                        ({formatSimulatedClockLabel(getSimulatedDayHour(replayClockRef.current)).periodLabel}) ·{' '}
                        {evaluateTacticalPhase(curFrame.divisions, replayClockRef.current.continuousTurn, sim.totalTurns)}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                    <div className="flex rounded bg-charcoal-900 border border-charcoal-700 p-0.5 text-[10px] font-mono">
                      {PLAYBACK_SPEED_OPTIONS.map((spd) => (
                        <button
                          key={spd}
                          type="button"
                          onClick={() => setReplaySpeed(spd)}
                          className={`px-2 py-1 rounded ${
                            replaySpeed === spd ? 'bg-red-600 text-white font-bold' : 'text-parchment-300'
                          }`}
                        >
                          {spd}x
                        </button>
                      ))}
                    </div>
                    {replaySpeed !== 1 && (
                      <button
                        type="button"
                        onClick={() => setReplaySpeed(1)}
                        className="px-2 py-1 rounded bg-charcoal-800 hover:bg-charcoal-700 text-amber-300 border border-amber-500/40 text-[10px] font-mono"
                        title="Return to Normal 1x Speed"
                      >
                        1x Normal
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={activeReplayPhaseIdx === 0}
                      onClick={() => {
                        setIsReplayPlaying(false);
                        const prevPhase = phases[Math.max(0, activeReplayPhaseIdx - 1)];
                        if (prevPhase) {
                          replayClockRef.current.glideTargetTurn = prevPhase.turnIndex;
                          setReplayTurnView(prevPhase.turnIndex);
                        }
                      }}
                      className="p-2 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 disabled:opacity-40 text-parchment-200"
                      aria-label="Previous phase"
                      title="Smooth Transition to Previous Historical Phase"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const willPlay = !isReplayPlaying;
                        if (replayTurnView >= sim.turnHistory.length - 1) {
                          replayClockRef.current.continuousTurn = 0;
                          replayClockRef.current.glideTargetTurn = null;
                          replayClockRef.current.seekVersion++;
                          setReplayTurnView(0);
                        }
                        setIsReplayPlaying(willPlay);
                        if (willPlay) setReplayScrollNonce((n) => n + 1);
                      }}
                      className="px-3.5 py-2 rounded-lg bg-red-700 hover:bg-red-600 text-white text-xs font-serif font-bold inline-flex items-center gap-1.5"
                    >
                      {isReplayPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{isReplayPlaying ? 'Pause' : replayTurnView > 0 && replayTurnView < sim.turnHistory.length - 1 ? 'Resume' : 'Start Battle'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        replayClockRef.current.continuousTurn = 0;
                        replayClockRef.current.glideTargetTurn = null;
                        replayClockRef.current.seekVersion++;
                        setReplayTurnView(0);
                        setIsReplayPlaying(true);
                        setReplayScrollNonce((n) => n + 1);
                      }}
                      className="p-2 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-parchment-200"
                      aria-label="Replay historical battle from start"
                      title="Replay from Initial Deployment"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={activeReplayPhaseIdx >= phases.length - 1}
                      onClick={() => {
                        setIsReplayPlaying(false);
                        const nextPhase = phases[Math.min(phases.length - 1, activeReplayPhaseIdx + 1)];
                        if (nextPhase) {
                          replayClockRef.current.glideTargetTurn = nextPhase.turnIndex;
                          setReplayTurnView(nextPhase.turnIndex);
                        }
                      }}
                      className="p-2 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 disabled:opacity-40 text-parchment-200"
                      aria-label="Next phase"
                      title="Next Historical Phase"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Highlighted Historical Phase Card */}
                {curPhase && (
                  <div className="p-4 rounded-xl bg-charcoal-950 border border-gold/40 space-y-2">
                    <p className="text-sm text-parchment-100 leading-relaxed">
                      {curPhase.summary}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1 items-center">
                      {curPhase.coords && onFlyTo && (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectYear?.(activeReplay.startYear);
                            onFlyTo(curPhase.coords!, 5.5);
                            onClose();
                          }}
                          className="text-xs px-2.5 py-1 rounded bg-charcoal-800 hover:bg-charcoal-700 text-gold border border-gold/30 inline-flex items-center gap-1"
                        >
                          <Crosshair className="w-3.5 h-3.5" />
                          <span>Locate Theater on Map</span>
                        </button>
                      )}
                      {curPhase.battleId && onOpenBattle && (
                        <button
                          type="button"
                          onClick={() => {
                            onOpenBattle(curPhase.battleId!);
                          }}
                          className="text-xs px-2.5 py-1 rounded bg-red-950/60 hover:bg-red-900/60 text-red-200 border border-red-500/40"
                        >
                          Open Full Battle Dossier →
                        </button>
                      )}
                      <span className="text-[11px] text-parchment-400 ml-auto">
                        Red ({scen.redSide.factionName}): {curFrame.redControlPct}% · Blue ({scen.blueSide.factionName}): {curFrame.blueControlPct}%
                      </span>
                    </div>
                  </div>
                )}

                {/* Executed Historical Battle Simulation Canvas (Smooth 60 FPS Interpolated) */}
                <div
                  ref={replayBattlefieldRef}
                  data-testid="active-battlefield-replay"
                  className="space-y-2"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded-lg px-3 py-2">
                    <span>
                      <strong>{historicalReplayPackage.compositionSourceNote}</strong>
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-parchment-200">
                        Turn {curFrame.turn}/{sim.totalTurns}
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(0, sim.turnHistory.length - 1)}
                        value={replayTurnView}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setIsReplayPlaying(false);
                          replayClockRef.current.continuousTurn = v;
                          replayClockRef.current.glideTargetTurn = null;
                          replayClockRef.current.seekVersion++;
                          setReplayTurnView(v);
                        }}
                        aria-label="Historical replay timeline scrubber"
                        className="accent-red-500 w-28"
                      />
                    </div>
                  </div>
                  {use2DAccessibilityFallback ? (
                    <WarOfDotsCanvas
                      primaryTerrain={scen.primaryTerrain}
                      terrainFeatures={scen.terrainFeatures}
                      objectives={curFrame.objectives}
                      divisions={curFrame.divisions}
                      territoryField={curFrame.territoryField}
                      vectors={curFrame.vectors}
                      interactive={false}
                      playbackSnapshots={sim.turnHistory}
                      playbackTurn={replayTurnView}
                      isPlaying={isReplayPlaying}
                      playbackSpeed={replaySpeed}
                      sharedClockRef={replayClockRef}
                      onPlaybackTurnChange={setReplayTurnView}
                      onPlaybackComplete={() => setIsReplayPlaying(false)}
                    />
                  ) : (
                    <WarZone3DViewport
                      primaryTerrain={scen.primaryTerrain}
                      terrainFeatures={scen.terrainFeatures}
                      objectives={curFrame.objectives}
                      divisions={curFrame.divisions}
                      territoryField={curFrame.territoryField}
                      vectors={curFrame.vectors}
                      interactive={false}
                      playbackSnapshots={sim.turnHistory}
                      playbackTurn={replayTurnView}
                      isPlaying={isReplayPlaying}
                      playbackSpeed={replaySpeed}
                      sharedClockRef={replayClockRef}
                      onPlaybackTurnChange={setReplayTurnView}
                      onPlaybackComplete={() => setIsReplayPlaying(false)}
                      quality={graphicsQuality}
                      allowCinematicReplay={true}
                      geographyMeta={replayGeographyMeta}
                      era={historicalReplayPackage.scenario.era}
                      regionHint={`${historicalReplayPackage.scenario.title} ${replayGeographyMeta?.regionLabel || ''} ${historicalReplayPackage.scenario.redSide.factionName}`}
                      onWebGLUnavailable={() => setUse2DAccessibilityFallback(true)}
                    />
                  )}
                </div>

                {/* Synchronized Historical Phase List */}
                <div className="space-y-1.5">
                  <div className="text-[10px] uppercase font-serif tracking-wider text-parchment-400 font-bold">
                    Historical Phases &amp; Military Engagement Arc ({phases.length} Phases)
                  </div>
                  {phases.map((phase, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setIsReplayPlaying(false);
                        replayClockRef.current.glideTargetTurn = phase.turnIndex;
                        setReplayTurnView(phase.turnIndex);
                        setReplayScrollNonce((n) => n + 1);
                      }}
                      className={`w-full text-left p-2.5 rounded-lg border transition-colors flex items-center justify-between gap-2 text-xs ${
                        activeReplayPhaseIdx === i
                          ? 'bg-red-950/40 border-red-500 text-parchment-50'
                          : 'bg-charcoal-950/70 border-charcoal-800 text-parchment-300 hover:border-charcoal-600'
                      }`}
                    >
                      <span className="font-serif font-semibold">{phase.title}</span>
                      <span className="text-[11px] font-mono text-gold shrink-0">
                        {phase.dateLabel} · T{phase.turnIndex}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Historical Result & Casualties */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800">
                    <div className="text-[10px] uppercase text-[#E6EAF0] font-serif font-bold mb-1 flex items-center justify-between gap-2">
                      <span>Verified Historical Outcome (Archival Record)</span>
                      <span className="text-[9px] font-normal text-parchment-400">Fixed · Separate from Sim</span>
                    </div>
                    <p className="text-parchment-200 leading-relaxed">{activeReplay.outcome}</p>
                    <p className="text-parchment-400 mt-1 leading-relaxed">{activeReplay.consequences}</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800">
                    <div className="text-[10px] uppercase text-[#E6EAF0] font-serif font-bold mb-1">
                      Documented Casualties &amp; Commanders
                    </div>
                    <p className="text-parchment-300 leading-relaxed">{activeReplay.casualties}</p>
                    {activeReplay.commanders.length > 0 && (
                      <div className="text-parchment-400 mt-2">
                        Commanders: {activeReplay.commanders.join(', ')}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              );
            })()}
          </div>
        )}

        {/* TAB 2: STRATEGY SANDBOX (6.1 - 6.12) */}
        {modeTab === 'sandbox' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Strict Historical Separation Banner */}
            <div className="px-4 py-2 bg-amber-950/50 border-b border-amber-500/40 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
              <span className="flex items-center gap-1.5 font-medium">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  <strong>FICTIONAL STRATEGY SANDBOX:</strong> Illustrative simulation theater — scenario edits and battles do not alter historical records.
                </span>
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  disabled={undoStack.length === 0}
                  onClick={handleUndo}
                  className="px-2 py-1 rounded bg-charcoal-900 border border-charcoal-700 disabled:opacity-40 inline-flex items-center gap-1 text-[11px]"
                >
                  <Undo2 className="w-3 h-3" /> Undo
                </button>
                <button
                  type="button"
                  disabled={redoStack.length === 0}
                  onClick={handleRedo}
                  className="px-2 py-1 rounded bg-charcoal-900 border border-charcoal-700 disabled:opacity-40 inline-flex items-center gap-1 text-[11px]"
                >
                  <Redo2 className="w-3 h-3" /> Redo
                </button>
                <button
                  type="button"
                  onClick={handleSaveCurrentScenario}
                  className="px-2 py-1 rounded bg-charcoal-900 hover:bg-charcoal-800 border border-gold/40 text-gold inline-flex items-center gap-1 text-[11px]"
                >
                  <Save className="w-3 h-3" /> Save
                </button>
                <button
                  type="button"
                  onClick={handleDuplicateScenario}
                  className="px-2 py-1 rounded bg-charcoal-900 hover:bg-charcoal-800 border border-charcoal-700 inline-flex items-center gap-1 text-[11px]"
                >
                  <Copy className="w-3 h-3" /> Duplicate
                </button>
                <button
                  type="button"
                  onClick={handleExportScenarioJson}
                  className="px-2 py-1 rounded bg-charcoal-900 hover:bg-charcoal-800 border border-charcoal-700 inline-flex items-center gap-1 text-[11px]"
                >
                  <Download className="w-3 h-3" /> Export JSON
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadScenarioPreset(PRESET_WARZONE_SCENARIOS[0])}
                  className="px-2 py-1 rounded bg-charcoal-900 hover:bg-charcoal-800 border border-charcoal-700 inline-flex items-center gap-1 text-[11px]"
                >
                  <RotateCcw className="w-3 h-3" /> Reset
                </button>
              </div>
            </div>

            <div className="flex-1 flex flex-col xl:flex-row overflow-hidden">
              {/* LEFT: SCENARIO CONFIG + RED/BLUE CONTROL + SAVED LIST */}
              <div className="w-full xl:w-72 border-b xl:border-b-0 xl:border-r border-charcoal-800 bg-charcoal-950/60 p-3 space-y-3 overflow-y-auto max-h-64 xl:max-h-none shrink-0 text-xs">
                <div className="space-y-1.5">
                  <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold">
                    Preset &amp; Saved Scenarios
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {PRESET_WARZONE_SCENARIOS.map((pr) => (
                      <button
                        key={pr.id}
                        type="button"
                        onClick={() => handleLoadScenarioPreset(pr)}
                        className={`px-2 py-1 rounded text-[10px] border ${
                          scenario.id === pr.id
                            ? 'bg-gold text-charcoal-950 border-gold font-bold'
                            : 'bg-charcoal-900 text-parchment-300 border-charcoal-700 hover:border-charcoal-500'
                        }`}
                      >
                        {pr.title.split('(')[0].trim()}
                      </button>
                    ))}
                  </div>
                  {savedScenarios.length > 0 && (
                    <div className="space-y-1 pt-1">
                      <div className="text-[10px] text-parchment-400">Saved Local Scenarios:</div>
                      {savedScenarios.map((sc) => (
                        <div key={sc.id} className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleLoadScenarioPreset(sc)}
                            className="flex-1 text-left px-2 py-1 rounded bg-charcoal-900 border border-charcoal-800 hover:border-gold/40 truncate text-[11px]"
                          >
                            {sc.title}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              persistSaved(savedScenarios.filter((x) => x.id !== sc.id))
                            }
                            aria-label={`Delete ${sc.title}`}
                            className="p-1 text-red-400 hover:text-red-300"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Theater Era & Terrain */}
                <div className="space-y-2 p-2.5 rounded-xl bg-charcoal-900 border border-charcoal-800">
                  <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold">
                    Theater &amp; Battlefield Map
                  </div>
                  <input
                    type="text"
                    value={scenario.title}
                    onChange={(e) =>
                      pushUndoUpdate((prev) => ({ ...prev, title: e.target.value }))
                    }
                    className="w-full px-2 py-1 rounded bg-charcoal-950 border border-charcoal-700 text-parchment-100"
                    placeholder="Scenario Title"
                  />
                  <label className="block space-y-1">
                    <span className="text-[10px] text-parchment-400">Historical Period (Gates Units)</span>
                    <select
                      value={scenario.era}
                      onChange={(e) => {
                        const era = e.target.value as WarZoneEra;
                        pushUndoUpdate((prev) => ({
                          ...prev,
                          era,
                          divisions: prev.allowCrossEraUnits
                            ? prev.divisions
                            : [
                                ...createStarterArmy('red', era, false),
                                ...createStarterArmy('blue', era, false),
                              ],
                        }));
                      }}
                      className="w-full px-2 py-1 rounded bg-charcoal-950 border border-charcoal-700 text-parchment-100"
                    >
                      {ERA_LABELS.map((el) => (
                        <option key={el.value} value={el.value}>
                          {el.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[10px] text-parchment-400">Battlefield Terrain Map</span>
                    <select
                      value={scenario.primaryTerrain}
                      onChange={(e) => {
                        const terr = e.target.value as TerrainType;
                        const nextBuilt = buildTerrainFeatures(terr);
                        pushUndoUpdate((prev) => ({
                          ...prev,
                          primaryTerrain: terr,
                          terrainFeatures: nextBuilt.terrainFeatures,
                          objectives: nextBuilt.objectives,
                          tiles: buildBattlefieldGrid(terr),
                        }));
                      }}
                      className="w-full px-2 py-1 rounded bg-charcoal-950 border border-charcoal-700 text-parchment-100"
                    >
                      {Object.entries(TERRAIN_MODIFIERS).map(([key, mod]) => (
                        <option key={key} value={key}>
                          {mod.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-center gap-2 text-[11px] text-parchment-300 cursor-pointer pt-0.5">
                    <input
                      type="checkbox"
                      checked={scenario.allowCrossEraUnits}
                      onChange={(e) =>
                        pushUndoUpdate((prev) => ({
                          ...prev,
                          allowCrossEraUnits: e.target.checked,
                        }))
                      }
                      className="accent-amber-400"
                    />
                    <span>Unlock Cross-Era Units (Custom Fantasy)</span>
                  </label>
                </div>

                {/* Credit Mode Selector (Match Creator Controls) */}
                <div className="p-3 rounded-xl bg-charcoal-950 border border-charcoal-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold tracking-wider">
                      Credit System
                    </span>
                    <span
                      data-testid="credit-mode-indicator"
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-bold ${
                        effectiveCreditMode === 'unlimited'
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                          : 'bg-amber-950 text-amber-300 border border-amber-500/40'
                      }`}
                    >
                      {effectiveCreditMode === 'unlimited' ? '∞ Unlimited' : 'Custom Limit'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                    <button
                      type="button"
                      data-testid="credit-mode-unlimited-btn"
                      onClick={() =>
                        pushUndoUpdate((prev) => ({
                          ...prev,
                          creditMode: 'unlimited',
                        }))
                      }
                      className={`py-1.5 px-2 rounded-lg font-semibold border transition-colors ${
                        effectiveCreditMode === 'unlimited'
                          ? 'bg-emerald-600/25 border-emerald-400 text-emerald-200'
                          : 'bg-charcoal-900 border-charcoal-700 text-parchment-400 hover:text-parchment-200'
                      }`}
                    >
                      ∞ Infinite Credits
                    </button>
                    <button
                      type="button"
                      data-testid="credit-mode-custom-btn"
                      onClick={() =>
                        pushUndoUpdate((prev) => ({
                          ...prev,
                          creditMode: 'custom',
                        }))
                      }
                      className={`py-1.5 px-2 rounded-lg font-semibold border transition-colors ${
                        effectiveCreditMode === 'custom'
                          ? 'bg-amber-600/25 border-amber-400 text-amber-200'
                          : 'bg-charcoal-900 border-charcoal-700 text-parchment-400 hover:text-parchment-200'
                      }`}
                    >
                      Custom Limit
                    </button>
                  </div>
                </div>

                {/* Red & Blue Sides Configuration + Manual Point Budgets */}
                {(['red', 'blue'] as SideId[]).map((sid) => {
                  const cfg = sid === 'red' ? scenario.redSide : scenario.blueSide;
                  const summary = sid === 'red' ? redBudgetSummary : blueBudgetSummary;
                  const borderCls = sid === 'red' ? 'border-red-500/40' : 'border-sky-500/40';
                  const titleCls = sid === 'red' ? 'text-red-300' : 'text-sky-300';
                  const updateBudget = (rawVal: number) => {
                    const clamped = Math.max(
                      MIN_SIDE_BUDGET,
                      Math.min(MAX_SIDE_BUDGET, Math.round(rawVal || MIN_SIDE_BUDGET))
                    );
                    pushUndoUpdate((prev) => ({
                      ...prev,
                      [sid === 'red' ? 'redSide' : 'blueSide']: {
                        ...cfg,
                        budget: clamped,
                      },
                    }));
                  };
                  return (
                    <div
                      key={sid}
                      className={`p-2.5 rounded-xl bg-charcoal-900 border ${borderCls} space-y-1.5`}
                      data-testid={`side-config-${sid}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`font-serif font-bold uppercase text-[10px] ${titleCls}`}>
                          {sid === 'red' ? 'Red Side' : 'Blue Side'}
                        </span>
                        <select
                          value={cfg.controller}
                          onChange={(e) =>
                            pushUndoUpdate((prev) => ({
                              ...prev,
                              [sid === 'red' ? 'redSide' : 'blueSide']: {
                                ...cfg,
                                controller: e.target.value as 'human' | 'ai',
                              },
                            }))
                          }
                          aria-label={`${sid} controller`}
                          className="px-1.5 py-0.5 rounded bg-charcoal-950 border border-charcoal-700 text-[10px] text-parchment-200"
                        >
                          <option value="human">Human Player</option>
                          <option value="ai">AI Opponent</option>
                        </select>
                      </div>
                      <input
                        type="text"
                        value={cfg.factionName}
                        onChange={(e) =>
                          pushUndoUpdate((prev) => ({
                            ...prev,
                            [sid === 'red' ? 'redSide' : 'blueSide']: {
                              ...cfg,
                              factionName: e.target.value,
                            },
                          }))
                        }
                        className="w-full px-2 py-1 rounded bg-charcoal-950 border border-charcoal-700 text-parchment-100 text-[11px]"
                        placeholder="Custom Faction Name"
                      />
                      <select
                        value={cfg.overallStrategy}
                        onChange={(e) =>
                          pushUndoUpdate((prev) => ({
                            ...prev,
                            [sid === 'red' ? 'redSide' : 'blueSide']: {
                              ...cfg,
                              overallStrategy: e.target.value as DivisionStance,
                            },
                          }))
                        }
                        className="w-full px-2 py-1 rounded bg-charcoal-950 border border-charcoal-700 text-parchment-200 text-[11px]"
                      >
                        {STANCE_OPTIONS.map((st) => (
                          <option key={st.value} value={st.value}>
                            Plan: {st.label}
                          </option>
                        ))}
                      </select>

                      {/* Credit Status / Custom Point-Budget Input + Live Spent/Remaining */}
                      {effectiveCreditMode === 'unlimited' ? (
                        <div className="pt-1.5 border-t border-charcoal-800 flex items-center justify-between text-[10px] font-mono">
                          <span className="text-parchment-400">Credits:</span>
                          <span className="text-emerald-300 font-bold">∞ (Unlimited)</span>
                        </div>
                      ) : (
                        <div className="pt-1.5 border-t border-charcoal-800 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <label className="text-[10px] text-parchment-400 shrink-0">
                              Points Budget:
                            </label>
                            <input
                              type="number"
                              min={MIN_SIDE_BUDGET}
                              max={MAX_SIDE_BUDGET}
                              step={50}
                              aria-label={`${sid === 'red' ? 'Red' : 'Blue'} Army point budget`}
                              data-testid={`budget-input-${sid}`}
                              value={cfg.budget}
                              onChange={(e) => updateBudget(Number(e.target.value))}
                              className="w-24 px-2 py-0.5 rounded bg-charcoal-950 border border-gold/40 text-right font-mono text-xs text-amber-300 font-bold"
                            />
                          </div>
                          <div className="flex items-center gap-1 flex-wrap">
                            {BUDGET_PRESETS.slice(0, 4).map((bp) => (
                              <button
                                key={bp}
                                type="button"
                                onClick={() => updateBudget(bp)}
                                className={`px-1.5 py-0.5 rounded text-[9px] font-mono border ${
                                  cfg.budget === bp
                                    ? 'bg-gold/25 border-gold text-gold font-bold'
                                    : 'bg-charcoal-950 border-charcoal-700 text-parchment-400 hover:text-parchment-100'
                                }`}
                              >
                                {bp}
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center justify-between text-[10px] font-mono pt-0.5">
                            <span className="text-parchment-400">
                              Spent: <strong className="text-parchment-100">{summary.spent.toLocaleString()}</strong>
                            </span>
                            <span
                              className={
                                summary.isOverBudget
                                  ? 'text-red-400 font-bold'
                                  : 'text-emerald-300 font-semibold'
                              }
                            >
                              {summary.isOverBudget
                                ? `Over by ${summary.overBy.toLocaleString()}`
                                : `Rem: ${summary.remaining.toLocaleString()}`}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* CENTER: WAR OF DOTS CONTINUOUS TACTICAL CANVAS + RUN SIMULATION */}
              <div className="flex-1 flex flex-col p-3.5 sm:p-4 space-y-2.5 overflow-y-auto">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-serif font-bold text-white">
                      Tactical Theater — {TERRAIN_MODIFIERS[scenario.primaryTerrain].label}
                    </div>
                    <div className="text-[11px] text-parchment-400">
                      {scenario.mapIllustrationNote}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex rounded-lg bg-charcoal-950 border border-charcoal-700 p-0.5 text-[10px]">
                      <button
                        type="button"
                        onClick={() => setInteractionMode('draw_path')}
                        className={`px-2 py-1 rounded ${
                          interactionMode === 'draw_path'
                            ? 'bg-amber-500 text-charcoal-950 font-bold'
                            : 'text-parchment-300'
                        }`}
                      >
                        Draw Path
                      </button>
                      <button
                        type="button"
                        onClick={() => setInteractionMode('move')}
                        className={`px-2 py-1 rounded ${
                          interactionMode === 'move'
                            ? 'bg-amber-500 text-charcoal-950 font-bold'
                            : 'text-parchment-300'
                        }`}
                      >
                        Move Units
                      </button>
                      <button
                        type="button"
                        onClick={() => setInteractionMode('select_box')}
                        className={`px-2 py-1 rounded ${
                          interactionMode === 'select_box'
                            ? 'bg-amber-500 text-charcoal-950 font-bold'
                            : 'text-parchment-300'
                        }`}
                        title="Drag rectangle to select a formation of multiple units (or hold Shift + drag)"
                      >
                        Select Box
                      </button>
                    </div>
                    {selectedDivision && selectedDivision.waypoints.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleSetDivisionWaypoints(selectedDivision.id, [])}
                        className="px-2 py-1 rounded bg-charcoal-800 hover:bg-charcoal-700 text-[10px] text-parchment-200 border border-charcoal-600"
                      >
                        Clear Path
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowDeploymentZones((z) => !z)}
                      className={`px-2 py-1 rounded text-[10px] border transition-colors ${
                        showDeploymentZones
                          ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/50 font-semibold'
                          : 'bg-charcoal-900 text-parchment-400 border-charcoal-700'
                      }`}
                      title="Toggle West/East Deployment Zone Boundaries"
                    >
                      {showDeploymentZones ? 'Zones: ON' : 'Zones: OFF'}
                    </button>
                    <button
                      type="button"
                      data-testid="launch-match-btn"
                      onClick={handleRequestSimulationSummary}
                      title={
                        matchValidation.valid
                          ? 'Review army budgets & generate match simulation'
                          : matchValidation.violations.join(' ')
                      }
                      className={`px-4 py-2 rounded-xl font-serif font-bold text-xs shadow-lg inline-flex items-center gap-1.5 shrink-0 transition-all ${
                        matchValidation.valid
                          ? 'bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white'
                          : 'bg-charcoal-800 border border-red-500/60 text-red-300 opacity-85'
                      }`}
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Run Battle Simulation</span>
                    </button>
                  </div>
                </div>

                {/* Live Dual-Army Point-Budget Strip (Blue & Red Independent Spent/Remaining) */}
                <div
                  data-testid="warzone-budget-bar"
                  className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]"
                >
                  {(
                    [
                      { side: 'red' as SideId, label: scenario.redSide.factionName || 'Red Army', sum: redBudgetSummary },
                      { side: 'blue' as SideId, label: scenario.blueSide.factionName || 'Blue Army', sum: blueBudgetSummary },
                    ] as const
                  ).map(({ side, label, sum }) => (
                    <div
                      key={side}
                      data-testid={`budget-card-${side}`}
                      className={`px-3 py-2 rounded-lg border flex flex-col gap-1 ${
                        sum.isOverBudget
                          ? 'bg-red-950/75 border-red-500/80'
                          : side === 'red'
                          ? 'bg-red-950/30 border-red-500/35'
                          : 'bg-blue-950/30 border-sky-500/35'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`font-serif font-bold uppercase text-[10px] shrink-0 ${
                              side === 'red' ? 'text-red-300' : 'text-sky-300'
                            }`}
                          >
                            {side.toUpperCase()}
                          </span>
                          <span className="text-parchment-200 truncate font-medium">{label}</span>
                        </div>
                        <span
                          data-testid={`budget-remaining-${side}`}
                          className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold shrink-0 ${
                            sum.creditMode === 'unlimited'
                              ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/40'
                              : sum.isOverBudget
                              ? 'bg-red-600 text-white'
                              : 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/40'
                          }`}
                        >
                          {sum.creditMode === 'unlimited'
                            ? '∞ Unlimited'
                            : sum.isOverBudget
                            ? `-${sum.overBy.toLocaleString()} OVER`
                            : `${sum.remaining.toLocaleString()} left`}
                        </span>
                      </div>
                      <div className="flex items-center justify-between font-mono text-[10px] text-parchment-400">
                        {sum.creditMode === 'unlimited' ? (
                          <>
                            <span>
                              Credits: <strong className="text-emerald-300">∞ (Unlimited)</strong>
                            </span>
                            <span>
                              Deployed: <strong className="text-parchment-100">{sum.unitCount} div</strong>
                            </span>
                          </>
                        ) : (
                          <>
                            <span>
                              Budget: <strong className="text-parchment-100">{sum.budget.toLocaleString()}</strong>
                            </span>
                            <span>
                              Spent: <strong className="text-amber-300">{sum.spent.toLocaleString()}</strong> ({sum.unitCount} div)
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {!matchValidation.valid && (
                  <div
                    data-testid="budget-violation-banner"
                    className="px-3 py-1.5 rounded-lg bg-red-950/80 border border-red-500/70 text-red-200 text-[11px] flex items-center gap-2"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                    <span>Match generation blocked: {matchValidation.violations[0]}</span>
                  </div>
                )}

                {placementToast && (
                  <div
                    data-testid="placement-toast"
                    className={`px-3 py-1.5 rounded-lg text-[11px] flex items-center justify-between border ${
                      placementToast.isError
                        ? 'bg-red-950/70 border-red-500/60 text-red-200'
                        : 'bg-emerald-950/60 border-emerald-500/50 text-emerald-200'
                    }`}
                  >
                    <span>{placementToast.message}</span>
                    <button
                      type="button"
                      onClick={() => setPlacementToast(null)}
                      className="ml-3 text-[10px] underline opacity-80 hover:opacity-100"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

                {/* Primary Three.js 3D Tactical Battlefield (or Optional 2D Accessibility Fallback) */}
                {use2DAccessibilityFallback ? (
                  <WarOfDotsCanvas
                    primaryTerrain={scenario.primaryTerrain}
                    terrainFeatures={scenario.terrainFeatures || []}
                    objectives={scenario.objectives || []}
                    divisions={scenario.divisions}
                    territoryField={sandboxTerritoryField.field}
                    selectedDivisionId={selectedDivisionId}
                    selectedDivisionIds={selectedDivisionIds}
                    interactive={true}
                    interactionMode={interactionMode}
                    onSelectDivision={(id) => {
                      const found = scenario.divisions.find((d) => d.id === id);
                      if (found) setEditingSide(found.side);
                    }}
                    onSelectDivisions={(ids) => {
                      setSelectedDivisionIds(ids);
                    }}
                    onMoveDivision={handleMoveDivision}
                    onMoveDivisions={handleMoveDivisions}
                    onSetDivisionWaypoints={handleSetDivisionWaypoints}
                    draggedUnitPayload={draggedUnitPayload}
                    onDropUnit={(unitTypeId, side, quantity, x, y) => {
                      setDraggedUnitPayload(null);
                      handleDeployDivisionAt(unitTypeId, side, quantity, x, y);
                    }}
                    onPlacementRejected={(reason) => {
                      setDraggedUnitPayload(null);
                      setPlacementToast({ message: reason, isError: true });
                    }}
                  />
                ) : (
                  <WarZone3DViewport
                    primaryTerrain={scenario.primaryTerrain}
                    terrainFeatures={scenario.terrainFeatures || []}
                    objectives={scenario.objectives || []}
                    divisions={scenario.divisions}
                    territoryField={sandboxTerritoryField.field}
                    selectedDivisionId={selectedDivisionId}
                    selectedDivisionIds={selectedDivisionIds}
                    interactive={true}
                    interactionMode={interactionMode}
                    onSelectDivision={(id) => {
                      const found = scenario.divisions.find((d) => d.id === id);
                      if (found) setEditingSide(found.side);
                    }}
                    onSelectDivisions={(ids) => {
                      setSelectedDivisionIds(ids);
                    }}
                    onMoveDivision={handleMoveDivision}
                    onMoveDivisions={handleMoveDivisions}
                    onSetDivisionWaypoints={handleSetDivisionWaypoints}
                    draggedUnitPayload={draggedUnitPayload}
                    onDropUnit={(unitTypeId, side, quantity, x, y) => {
                      setDraggedUnitPayload(null);
                      handleDeployDivisionAt(unitTypeId, side, quantity, x, y);
                    }}
                    onPlacementRejected={(reason) => {
                      setDraggedUnitPayload(null);
                      setPlacementToast({ message: reason, isError: true });
                    }}
                    quality={graphicsQuality}
                    geographyMeta={sandboxGeographyMeta}
                    era={scenario.era}
                    regionHint={`${scenario.title} ${sandboxGeographyMeta?.regionLabel || ''} ${scenario.redSide.factionName}`}
                    deploymentZoneHighlight={showDeploymentZones ? 'both' : null}
                    clickToPlacePayload={
                      clickToPlaceMode && selectedInventoryUnitId
                        ? { unitTypeId: selectedInventoryUnitId, side: editingSide, quantity: stackQuantity }
                        : null
                    }
                    onWebGLUnavailable={() => setUse2DAccessibilityFallback(true)}
                  />
                )}

                <div className="flex items-center justify-between text-[11px] text-parchment-400 px-1 flex-wrap gap-2">
                  <span>
                    {interactionMode === 'draw_path'
                      ? 'Tip: Drag a unit or click map to draw its path · Hold Shift+Drag to marquee-select a formation · Drag inventory slots onto map.'
                      : interactionMode === 'select_box'
                      ? 'Tip: Drag a rectangle across multiple units to select and move/command an entire formation together.'
                      : 'Tip: Drag selected unit(s) cleanly across the map (multi-selected formations preserve their shape).'}
                  </span>
                  <span className="font-mono text-parchment-200">
                    Territory Share: Red {sandboxTerritoryField.redControlPct}% · Blue {sandboxTerritoryField.blueControlPct}%
                  </span>
                </div>

                {/* Rich Single / Multi-Unit Inspector */}
                {selectedDivisions.length > 0 ? (() => {
                  const primary = selectedDivisions[0];
                  const primaryUnit = getUnitById(primary.unitTypeId);
                  const totalGroupStrength = selectedDivisions.reduce((acc, d) => {
                    const u = getUnitById(d.unitTypeId);
                    return acc + Math.round((u?.abstractStrength || 500) * d.quantity * (d.currentIntegrity / 100));
                  }, 0);

                  return (
                  <div
                    className="p-3 rounded-xl bg-charcoal-950 border border-gold/30 space-y-2.5 text-xs"
                    data-testid="selected-unit-inspector"
                  >
                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="p-1 rounded-lg bg-charcoal-900 border border-charcoal-800 shrink-0">
                        <Unit3DThumbnail
                          unitTypeId={primary.unitTypeId}
                          category={primaryUnit?.category || 'infantry'}
                          side={primary.side}
                          size={38}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded font-serif font-bold uppercase text-[10px] ${
                              primary.side === 'red'
                                ? 'bg-red-950 text-red-300 border border-red-500/40'
                                : 'bg-sky-950 text-sky-300 border border-sky-500/40'
                            }`}
                          >
                            {selectedDivisions.length > 1
                              ? `${selectedDivisions.length} Units Selected`
                              : `${primary.side} · ${primaryUnit?.category || 'unit'}`}
                          </span>
                          <span className="text-[11px] font-mono text-emerald-300">
                            Status: {primary.status}
                          </span>
                          <span className="text-[11px] font-mono text-amber-300">
                            Strength: {totalGroupStrength.toLocaleString()} troops · Morale: {primary.morale}%
                          </span>
                        </div>
                        <div className="text-[10px] text-parchment-400 mt-0.5 flex flex-wrap gap-3 font-mono">
                          {primaryUnit && (
                            <>
                              <span>ATK:{primaryUnit.attack}</span>
                              <span>DEF:{primaryUnit.defense}</span>
                              <span>SPD:{primaryUnit.movement}</span>
                              <span>RNG:{primaryUnit.range}</span>
                            </>
                          )}
                          <span>
                            Waypoints: {primary.waypoints.length > 0 ? `${primary.waypoints.length} pts` : 'Auto / Stance'}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const idSet = new Set(selectedDivisions.map((d) => d.id));
                          pushUndoUpdate((prev) => ({
                            ...prev,
                            divisions: prev.divisions.filter((d) => !idSet.has(d.id)),
                          }));
                          setSelectedDivisionIds([]);
                        }}
                        className="px-2.5 py-1 rounded bg-red-950/60 hover:bg-red-900/70 text-red-200 border border-red-500/40 shrink-0"
                      >
                        Remove {selectedDivisions.length > 1 ? `(${selectedDivisions.length})` : 'Unit'}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-charcoal-800/80">
                      {selectedDivisions.length === 1 && (
                        <input
                          type="text"
                          value={primary.name}
                          onChange={(e) =>
                            pushUndoUpdate((prev) => ({
                              ...prev,
                              divisions: prev.divisions.map((d) =>
                                d.id === primary.id ? { ...d, name: e.target.value } : d
                              ),
                            }))
                          }
                          className="px-2 py-1 rounded bg-charcoal-900 border border-charcoal-700 text-parchment-100 font-semibold"
                        />
                      )}
                      <label className="flex items-center gap-1.5">
                        <span className="text-parchment-400">Qty:</span>
                        <input
                          type="number"
                          min={1}
                          max={8}
                          value={primary.quantity}
                          onChange={(e) => {
                            const qty = Math.max(1, Math.min(8, Number(e.target.value) || 1));
                            const idSet = new Set(selectedDivisions.map((d) => d.id));
                            // Enforce army point budget when increasing division quantities
                            const sideTotals: Record<SideId, number> = { red: 0, blue: 0 };
                            for (const div of scenario.divisions) {
                              if (!idSet.has(div.id)) continue;
                              const u = getUnitById(div.unitTypeId);
                              sideTotals[div.side] += (qty - div.quantity) * (u?.cost || 120);
                            }
                            if (sideTotals.red > redBudgetSummary.remaining) {
                              setPlacementToast({
                                message: `Cannot raise Red quantity: needs ${sideTotals.red} pts, only ${Math.max(0, redBudgetSummary.remaining)} pts left.`,
                                isError: true,
                              });
                              return;
                            }
                            if (sideTotals.blue > blueBudgetSummary.remaining) {
                              setPlacementToast({
                                message: `Cannot raise Blue quantity: needs ${sideTotals.blue} pts, only ${Math.max(0, blueBudgetSummary.remaining)} pts left.`,
                                isError: true,
                              });
                              return;
                            }
                            pushUndoUpdate((prev) => ({
                              ...prev,
                              divisions: prev.divisions.map((d) =>
                                idSet.has(d.id) ? { ...d, quantity: qty } : d
                              ),
                            }));
                          }}
                          className="w-14 px-2 py-1 rounded bg-charcoal-900 border border-charcoal-700 text-parchment-100"
                        />
                      </label>
                      <select
                        value={primary.formation || 'line'}
                        aria-label="Unit 3D formation shape"
                        onChange={(e) => {
                          const nextForm = e.target.value as FormationShape;
                          const idSet = new Set(selectedDivisions.map((d) => d.id));
                          pushUndoUpdate((prev) => ({
                            ...prev,
                            divisions: prev.divisions.map((d) =>
                              idSet.has(d.id) ? { ...d, formation: nextForm } : d
                            ),
                          }));
                        }}
                        className="px-2 py-1 rounded bg-charcoal-900 border border-charcoal-700 text-parchment-200"
                      >
                        {FORMATION_OPTIONS.map((fm) => (
                          <option key={fm.value} value={fm.value}>
                            {fm.label}
                          </option>
                        ))}
                      </select>
                      <select
                        value={primary.stance}
                        aria-label="Unit tactical command"
                        onChange={(e) => {
                          const nextStance = e.target.value as DivisionStance;
                          const idSet = new Set(selectedDivisions.map((d) => d.id));
                          pushUndoUpdate((prev) => ({
                            ...prev,
                            divisions: prev.divisions.map((d) =>
                              idSet.has(d.id) ? { ...d, stance: nextStance } : d
                            ),
                          }));
                        }}
                        className="px-2 py-1 rounded bg-charcoal-900 border border-charcoal-700 text-parchment-200"
                      >
                        {STANCE_OPTIONS.map((st) => (
                          <option key={st.value} value={st.value}>
                            {st.label}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => {
                          const idSet = new Set(selectedDivisions.map((d) => d.id));
                          pushUndoUpdate((prev) => ({
                            ...prev,
                            divisions: prev.divisions.map((d) =>
                              idSet.has(d.id)
                                ? { ...d, facingDeg: (((d.facingDeg ?? (d.side === 'red' ? 90 : 270)) + 45) % 360) }
                                : d
                            ),
                          }));
                        }}
                        className="px-2 py-1 rounded text-[11px] border bg-charcoal-900 border-charcoal-700 text-parchment-200 hover:border-gold/50"
                        title="Rotate selected formation facing direction by 45 degrees"
                      >
                        Rotate +45°
                      </button>
                      {selectedDivisions.length === 1 && primary.quantity >= 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            const halfA = Math.floor(primary.quantity / 2);
                            const halfB = primary.quantity - halfA;
                            const clone: PlacedDivision = {
                              ...primary,
                              id: `${primary.side}_split_${Date.now()}`,
                              name: `${primary.name} II`,
                              quantity: halfB,
                              x: Math.max(30, Math.min(970, primary.x + 28)),
                              y: Math.max(30, Math.min(570, primary.y + 28)),
                              waypoints: primary.waypoints.map((w) => ({ ...w })),
                            };
                            pushUndoUpdate((prev) => ({
                              ...prev,
                              divisions: [
                                ...prev.divisions.map((d) =>
                                  d.id === primary.id ? { ...d, quantity: halfA } : d
                                ),
                                clone,
                              ],
                            }));
                            setSelectedDivisionIds([primary.id, clone.id]);
                          }}
                          className="px-2 py-1 rounded text-[11px] border bg-charcoal-900 border-charcoal-700 text-amber-300 hover:border-amber-400"
                          title="Split stack into two independent tactical formations"
                        >
                          Split Stack
                        </button>
                      )}
                      {/* One-click tactical command quick buttons */}
                      {(
                        [
                          { stance: 'attack' as DivisionStance, label: 'Attack' },
                          { stance: 'defensive' as DivisionStance, label: 'Defend' },
                          { stance: 'flank_left' as DivisionStance, label: 'Flank' },
                          { stance: 'regroup' as DivisionStance, label: 'Regroup' },
                          { stance: 'retreat_regroup' as DivisionStance, label: 'Retreat' },
                        ] as const
                      ).map((cmd) => (
                        <button
                          key={cmd.stance}
                          type="button"
                          onClick={() => {
                            const idSet = new Set(selectedDivisions.map((d) => d.id));
                            pushUndoUpdate((prev) => ({
                              ...prev,
                              divisions: prev.divisions.map((d) =>
                                idSet.has(d.id) ? { ...d, stance: cmd.stance } : d
                              ),
                            }));
                          }}
                          className={`px-2 py-1 rounded text-[11px] border transition-colors ${
                            primary.stance === cmd.stance
                              ? 'bg-gold text-charcoal-950 border-gold font-bold'
                              : 'bg-charcoal-900 border-charcoal-700 text-parchment-300 hover:border-charcoal-500'
                          }`}
                        >
                          {cmd.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  );
                })() : (
                  <div className="p-2.5 rounded-xl bg-charcoal-950 border border-charcoal-800 text-xs text-parchment-400">
                    Click any deployed unit on the battlefield (or use Select Box / Shift+Drag) to inspect stats, adjust stack size, issue tactical commands, or draw movement paths.
                  </div>
                )}
              </div>

              {/* RIGHT: VISUAL MINECRAFT-STYLE MILITARY INVENTORY WITH DRAG & DROP */}
              <UnitInventoryPanel
                availableUnits={availableUnits}
                placementSide={editingSide}
                onChangeSide={setEditingSide}
                selectedUnitId={selectedInventoryUnitId}
                onSelectUnit={setSelectedInventoryUnitId}
                stackQuantity={stackQuantity}
                onChangeQuantity={setStackQuantity}
                deployedCountsByUnitId={deployedCountsByUnitId}
                creditMode={effectiveCreditMode}
                factionBudgetRemaining={effectiveCreditMode === 'unlimited' ? undefined : factionBudgetRemaining}
                factionCommanderName={
                  editingSide === 'red'
                    ? scenario.redSide.commanderName
                    : scenario.blueSide.commanderName
                }
                onQuickDeploy={(u, s, qty) => handleDeployDivisionAt(u.id, s, qty)}
                onDragUnitStart={setDraggedUnitPayload}
                onDragUnitEnd={() => setDraggedUnitPayload(null)}
                clickToPlaceMode={clickToPlaceMode}
                onToggleClickToPlace={() => setClickToPlaceMode((c) => !c)}
              />
            </div>
          </div>
        )}

        {/* TAB 4: ONLINE WARFARE — 1 VS 1 COLYSEUS MULTIPLAYER */}
        {modeTab === 'online' && (
          <OnlineWarfarePanel
            graphicsQuality={graphicsQuality}
            use2DFallback={use2DAccessibilityFallback}
            onWebGLUnavailable={() => setUse2DAccessibilityFallback(true)}
          />
        )}

        {/* TAB 3: SIMULATION RESULTS & TURN REPLAY (6.8 - 6.10) */}
        {modeTab === 'results' && simResult && currentSimFrame && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs sm:text-sm">
            {/* Mandatory Simulated Disclaimer */}
            <div className="p-4 rounded-xl bg-amber-950/60 border border-amber-400/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-serif font-black tracking-wider text-[#E6EAF0] uppercase">
                  {simResult.disclaimer}
                </div>
                <h3 className="font-serif font-bold text-xl text-white mt-0.5">
                  Simulated War Zone Outcome: {simResult.winnerFaction}
                </h3>
                {(scenario.basedOnBattleId && BATTLES[scenario.basedOnBattleId]) ||
                (scenario.basedOnWarId && WARS[scenario.basedOnWarId]) ? (
                  <div className="text-xs text-sky-200 mt-1 px-2.5 py-1 rounded bg-charcoal-950/75 border border-sky-500/35">
                    <strong>Verified Historical Outcome (Distinct from Simulation):</strong>{' '}
                    {scenario.basedOnBattleId && BATTLES[scenario.basedOnBattleId]
                      ? `${BATTLES[scenario.basedOnBattleId].name} — ${BATTLES[scenario.basedOnBattleId].result}`
                      : scenario.basedOnWarId && WARS[scenario.basedOnWarId]
                      ? `${WARS[scenario.basedOnWarId].name} — ${WARS[scenario.basedOnWarId].outcome}`
                      : ''}
                  </div>
                ) : null}
                <div className="text-xs text-parchment-300 flex flex-wrap items-center gap-2">
                  <span>
                    Deterministic Seed #{simResult.seed} · {simResult.totalTurns} turns simulated
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-charcoal-900 border border-amber-500/40 text-amber-200 font-mono text-[10px]">
                    {formatSimulatedClockLabel(getSimulatedDayHour(simClockRef.current)).clockText} (
                    {formatSimulatedClockLabel(getSimulatedDayHour(simClockRef.current)).periodLabel}) ·{' '}
                    {evaluateTacticalPhase(currentSimFrame.divisions, simClockRef.current.continuousTurn, simResult.totalTurns)}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <div className="flex rounded bg-charcoal-950 border border-charcoal-700 p-0.5 text-[10px] font-mono">
                  {PLAYBACK_SPEED_OPTIONS.map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setSimSpeed(spd)}
                      className={`px-2 py-1 rounded ${
                        simSpeed === spd ? 'bg-gold text-charcoal-950 font-bold' : 'text-parchment-300'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
                {simSpeed !== 1 && (
                  <button
                    type="button"
                    onClick={() => setSimSpeed(1)}
                    className="px-2 py-1 rounded bg-charcoal-800 hover:bg-charcoal-700 text-amber-300 border border-amber-500/40 text-[10px] font-mono"
                    title="Return to Normal 1x Speed"
                  >
                    1x Normal
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const willPlay = !isSimPlaying;
                    if (simTurnView >= simResult.turnHistory.length - 1) {
                      simClockRef.current.continuousTurn = 0;
                      simClockRef.current.glideTargetTurn = null;
                      simClockRef.current.seekVersion++;
                      setSimTurnView(0);
                    }
                    setIsSimPlaying(willPlay);
                    if (willPlay) setSimScrollNonce((n) => n + 1);
                  }}
                  className="px-3.5 py-2 rounded-lg bg-gold text-charcoal-950 font-serif font-bold text-xs inline-flex items-center gap-1.5"
                >
                  {isSimPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isSimPlaying ? 'Pause Replay' : 'Replay Turns'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setModeTab('sandbox')}
                  className="px-3.5 py-2 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-parchment-100 border border-charcoal-600 text-xs font-serif"
                >
                  Edit &amp; Re-Simulate
                </button>
              </div>
            </div>

            {/* Force & Losses Summary */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-4 rounded-xl bg-charcoal-950 border border-red-500/40 space-y-1">
                <div className="font-serif font-bold text-red-300 uppercase">
                  Red: {scenario.redSide.factionName}
                </div>
                <div className="text-parchment-100">
                  Remaining Strength: <strong>{simResult.redRemainingStrength.toLocaleString()}</strong> /{' '}
                  {simResult.redInitialStrength.toLocaleString()}
                </div>
                <div className="text-parchment-400">
                  Divisions Routed: {simResult.redUnitsLost} · Objectives Held: {simResult.objectivesRed} pts · Territory: {currentSimFrame.redControlPct}%
                </div>
                {typeof simResult.redBudget === 'number' && (
                  <div className="text-[11px] font-mono text-amber-300 pt-0.5">
                    Points Used: {simResult.redPointsSpent?.toLocaleString()} / {simResult.redBudget.toLocaleString()} ({simResult.redPointsRemaining?.toLocaleString()} remaining)
                  </div>
                )}
              </div>
              <div className="p-4 rounded-xl bg-charcoal-950 border border-sky-500/40 space-y-1">
                <div className="font-serif font-bold text-sky-300 uppercase">
                  Blue: {scenario.blueSide.factionName}
                </div>
                <div className="text-parchment-100">
                  Remaining Strength: <strong>{simResult.blueRemainingStrength.toLocaleString()}</strong> /{' '}
                  {simResult.blueInitialStrength.toLocaleString()}
                </div>
                <div className="text-parchment-400">
                  Divisions Routed: {simResult.blueUnitsLost} · Objectives Held: {simResult.objectivesBlue} pts · Territory: {currentSimFrame.blueControlPct}%
                </div>
                {typeof simResult.blueBudget === 'number' && (
                  <div className="text-[11px] font-mono text-amber-300 pt-0.5">
                    Points Used: {simResult.bluePointsSpent?.toLocaleString()} / {simResult.blueBudget.toLocaleString()} ({simResult.bluePointsRemaining?.toLocaleString()} remaining)
                  </div>
                )}
              </div>
            </div>

            {/* Turn Scrubber + Simulated War of Dots Battlefield */}
            <div
              ref={resultsBattlefieldRef}
              data-testid="active-battlefield-results"
              className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-800 space-y-3"
            >
              <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                <span className="font-serif font-bold text-[#E6EAF0]">
                  Simulated Replay Snapshot: Turn {currentSimFrame.turn} of {simResult.totalTurns}
                </span>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, simResult.turnHistory.length - 1)}
                    value={simTurnView}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setIsSimPlaying(false);
                      simClockRef.current.continuousTurn = v;
                      simClockRef.current.glideTargetTurn = null;
                      simClockRef.current.seekVersion++;
                      setSimTurnView(v);
                    }}
                    aria-label="Simulation turn scrubber"
                    className="accent-gold"
                  />
                  <span className="font-mono text-parchment-300">
                    Obj R:{currentSimFrame.redScore} · B:{currentSimFrame.blueScore}
                  </span>
                </div>
              </div>

              {use2DAccessibilityFallback ? (
                <WarOfDotsCanvas
                  primaryTerrain={scenario.primaryTerrain}
                  terrainFeatures={scenario.terrainFeatures || []}
                  objectives={currentSimFrame.objectives}
                  divisions={currentSimFrame.divisions}
                  territoryField={currentSimFrame.territoryField}
                  vectors={currentSimFrame.vectors}
                  interactive={false}
                  playbackSnapshots={simResult.turnHistory}
                  playbackTurn={simTurnView}
                  isPlaying={isSimPlaying}
                  playbackSpeed={simSpeed}
                  sharedClockRef={simClockRef}
                  onPlaybackTurnChange={setSimTurnView}
                  onPlaybackComplete={() => setIsSimPlaying(false)}
                />
              ) : (
                <WarZone3DViewport
                  primaryTerrain={scenario.primaryTerrain}
                  terrainFeatures={scenario.terrainFeatures || []}
                  objectives={currentSimFrame.objectives}
                  divisions={currentSimFrame.divisions}
                  territoryField={currentSimFrame.territoryField}
                  vectors={currentSimFrame.vectors}
                  interactive={false}
                  playbackSnapshots={simResult.turnHistory}
                  playbackTurn={simTurnView}
                  isPlaying={isSimPlaying}
                  playbackSpeed={simSpeed}
                  sharedClockRef={simClockRef}
                  onPlaybackTurnChange={setSimTurnView}
                  onPlaybackComplete={() => setIsSimPlaying(false)}
                  quality={graphicsQuality}
                  allowCinematicReplay={false}
                  era={scenario.era}
                  regionHint={`${scenario.title} ${sandboxGeographyMeta?.regionLabel || ''} ${scenario.redSide.factionName}`}
                  onWebGLUnavailable={() => setUse2DAccessibilityFallback(true)}
                />
              )}
            </div>

            {/* Key Turning Points & Battle Log */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-800 space-y-2">
                <div className="font-serif font-bold text-[#E6EAF0] uppercase">
                  Simulation Key Turning Points
                </div>
                {simResult.turningPoints.length === 0 ? (
                  <p className="text-parchment-500 italic">Steady positional engagement without sudden collapse.</p>
                ) : (
                  <ul className="space-y-1.5 list-disc pl-4 text-parchment-200">
                    {simResult.turningPoints.map((tp, i) => (
                      <li key={i}>{tp}</li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-800 space-y-2 max-h-56 overflow-y-auto">
                <div className="font-serif font-bold text-[#E6EAF0] uppercase">
                  Chronological Action Log ({simResult.events.length} Events)
                </div>
                {simResult.events.map((ev, i) => (
                  <div
                    key={i}
                    className={`p-2 rounded bg-charcoal-900 border-l-2 ${
                      ev.actorSide === 'red'
                        ? 'border-red-500'
                        : ev.actorSide === 'blue'
                        ? 'border-sky-500'
                        : 'border-gold'
                    } text-parchment-200`}
                  >
                    {ev.summary}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      {/* Pre-Match Army & Budget Confirmation Summary Modal */}
      {showMatchSummaryModal && (
        <div
          data-testid="match-summary-modal"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-3xl rounded-2xl bg-charcoal-950 border border-gold/60 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            <div className="px-5 py-3.5 bg-charcoal-900 border-b border-charcoal-800 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-serif uppercase tracking-widest text-[#E6EAF0] font-bold">
                  Final Match Confirmation Summary
                </span>
                <h3 className="font-serif font-bold text-lg text-white">
                  {scenario.title} — {TERRAIN_MODIFIERS[scenario.primaryTerrain].label}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowMatchSummaryModal(false)}
                className="p-1.5 rounded-lg text-parchment-400 hover:text-white hover:bg-charcoal-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {(
                [
                  { side: 'red' as SideId, cfg: scenario.redSide, sum: redBudgetSummary },
                  { side: 'blue' as SideId, cfg: scenario.blueSide, sum: blueBudgetSummary },
                ] as const
              ).map(({ side, cfg, sum }) => (
                <div
                  key={side}
                  className={`p-4 rounded-xl bg-charcoal-900 border ${
                    side === 'red' ? 'border-red-500/45' : 'border-sky-500/45'
                  } space-y-2.5`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`font-serif font-bold uppercase ${
                        side === 'red' ? 'text-red-300' : 'text-sky-300'
                      }`}
                    >
                      {side === 'red' ? 'Red Army' : 'Blue Army'}: {cfg.factionName}
                    </span>
                    <span className="text-[10px] font-mono text-parchment-400">
                      {sum.unitCount} divisions ({sum.totalFormations} squads)
                    </span>
                  </div>
                  {sum.creditMode === 'unlimited' ? (
                    <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px] text-center">
                      <div className="p-1.5 rounded bg-charcoal-950 border border-charcoal-800">
                        <div className="text-parchment-500">CREDIT SYSTEM</div>
                        <div className="text-emerald-300 font-bold">∞ UNLIMITED</div>
                      </div>
                      <div className="p-1.5 rounded bg-charcoal-950 border border-charcoal-800">
                        <div className="text-parchment-500">FORCES READY</div>
                        <div className="text-parchment-100 font-bold">{sum.unitCount} divisions</div>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px] text-center">
                      <div className="p-1.5 rounded bg-charcoal-950 border border-charcoal-800">
                        <div className="text-parchment-500">TOTAL</div>
                        <div className="text-parchment-100 font-bold">{sum.budget.toLocaleString()}</div>
                      </div>
                      <div className="p-1.5 rounded bg-charcoal-950 border border-charcoal-800">
                        <div className="text-parchment-500">SPENT</div>
                        <div className="text-amber-300 font-bold">{sum.spent.toLocaleString()}</div>
                      </div>
                      <div className="p-1.5 rounded bg-charcoal-950 border border-charcoal-800">
                        <div className="text-parchment-500">REMAINING</div>
                        <div className="text-emerald-300 font-bold">{sum.remaining.toLocaleString()}</div>
                      </div>
                    </div>
                  )}
                  <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
                    {sum.items.map((it) => (
                      <div
                        key={it.divisionId}
                        className="flex items-center justify-between px-2 py-1 rounded bg-charcoal-950 border border-charcoal-800/80 text-[11px]"
                      >
                        <span className="text-parchment-200 truncate mr-2">
                          {it.name} <span className="text-parchment-500">×{it.quantity}</span>
                        </span>
                        <span className="font-mono text-amber-300 shrink-0">
                          {sum.creditMode === 'unlimited' ? `×${it.quantity}` : `${it.subtotal.toLocaleString()} pts`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="px-5 py-3.5 bg-charcoal-900 border-t border-charcoal-800 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowMatchSummaryModal(false)}
                className="px-4 py-2 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-parchment-200 text-xs font-semibold"
              >
                Back to Edit Armies
              </button>
              <button
                type="button"
                data-testid="confirm-generate-match-btn"
                onClick={handleConfirmGenerateMatch}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-serif font-bold text-xs shadow-lg inline-flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Confirm &amp; Generate Match</span>
              </button>
            </div>
          </div>
        </div>
      )}
      </section>
    </div>
  );
};
