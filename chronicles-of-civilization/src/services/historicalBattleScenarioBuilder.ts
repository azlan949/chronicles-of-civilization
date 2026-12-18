import { EnrichedWarRecord, War, Battle } from '../types';
import { BATTLES } from '../data/battles';
import { POLITIES } from '../data/polities';
import {
  buildBattlefieldGrid,
  buildTerrainFeatures,
  createStarterArmy,
  inferEraFromYear,
} from '../data/warzoneScenarios';
import {
  PlacedDivision,
  SideId,
  TerrainType,
  WarZoneEra,
  WarZoneScenario,
  WarZoneSimulationResult,
} from '../types/warzone';
import { runWarZoneSimulation } from './warSimulationEngine';
import { astroToYearString } from '../utils/dateUtils';

export interface HistoricalExecutionPhase {
  title: string;
  turnIndex: number;
  dateLabel: string;
  summary: string;
  coords?: [number, number];
  battleId?: string;
  isReconstructedMovement: boolean;
}

export interface HistoricalReplayPackage {
  scenario: WarZoneScenario;
  simulation: WarZoneSimulationResult;
  phases: HistoricalExecutionPhase[];
  provenanceLabel: string;
  compositionSourceNote: string;
}

function pickTerrainFromText(text: string, era: WarZoneEra): TerrainType {
  const t = text.toLowerCase();
  if (t.includes('siege') || t.includes('constantinople') || t.includes('citadel') || t.includes('fortress')) {
    return 'fortified_city';
  }
  if (t.includes('thermopylae') || t.includes('pass') || t.includes('mountain')) {
    return 'mountain_pass';
  }
  if (t.includes('nile') || t.includes('river') || t.includes('bridge') || t.includes('crossing')) {
    return 'river_crossing';
  }
  if (t.includes('lepanto') || t.includes('salamis') || t.includes('trafalgar') || t.includes('naval') || t.includes('sea')) {
    return 'coastal';
  }
  if (t.includes('teutoburg') || t.includes('forest') || t.includes('wood')) {
    return 'forest';
  }
  if (t.includes('desert') || t.includes('arabia') || t.includes('syria') || t.includes('egypt')) {
    return 'desert';
  }
  if (t.includes('plain') || t.includes('gaugamela') || t.includes('cannae') || t.includes('marathon')) {
    return 'plains';
  }
  return era === 'medieval' ? 'fortified_city' : 'hills';
}

function buildForcesFromHistoricalText(
  side: SideId,
  era: WarZoneEra,
  forceText: string,
  commanderName: string,
  defaultLabel: string
): { divisions: PlacedDivision[]; matchedDocumentedTypes: boolean } {
  const txt = forceText.toLowerCase();
  const baseX = side === 'red' ? 190 : 810;
  const dir = side === 'red' ? 1 : -1;
  const divs: PlacedDivision[] = [];

  const pushDiv = (
    unitTypeId: string,
    label: string,
    qty: number,
    offsetX: number,
    y: number,
    stance: PlacedDivision['stance'],
    waypoints: Array<{ x: number; y: number }> = []
  ) => {
    divs.push({
      id: `hist_${side}_${divs.length + 1}`,
      name: label,
      side,
      unitTypeId,
      quantity: Math.max(1, Math.min(6, qty)),
      x: baseX + dir * offsetX,
      y,
      waypoints,
      stance,
      status: 'ready',
      commanderName,
      currentIntegrity: 100,
      morale: 92,
      fatigue: 4,
      supply: 100,
    });
  };

  let matched = false;

  if (era === 'ancient') {
    if (txt.includes('phalanx') || txt.includes('hoplite') || txt.includes('pike')) {
      pushDiv('ancient_spearmen', `${defaultLabel} Phalanx`, 4, 55, 295, 'offensive');
      matched = true;
    } else {
      pushDiv('ancient_infantry', `${defaultLabel} Heavy Foot`, 4, 50, 300, 'offensive');
    }
    if (txt.includes('elephant')) {
      pushDiv('ancient_elephants', `${defaultLabel} War Elephants`, 2, 75, 225, 'attack');
      matched = true;
    }
    if (txt.includes('chariot')) {
      pushDiv('ancient_chariots', `${defaultLabel} Scythed Chariots`, 2, 70, 375, 'offensive');
      matched = true;
    }
    if (txt.includes('cavalry') || txt.includes('companion') || txt.includes('horse')) {
      const flankWaypoints =
        side === 'red'
          ? [
              { x: 430, y: 120 },
              { x: 690, y: 145 },
            ]
          : [
              { x: 560, y: 475 },
              { x: 310, y: 445 },
            ];
      pushDiv(
        'ancient_cavalry',
        `${defaultLabel} Cavalry Wing`,
        3,
        15,
        side === 'red' ? 140 : 455,
        side === 'red' ? 'flank_left' : 'flank_right',
        flankWaypoints
      );
      matched = true;
    }
    if (txt.includes('archer') || txt.includes('slinger') || txt.includes('skirmish')) {
      pushDiv('ancient_archers', `${defaultLabel} Skirmishers`, 2, -25, 295, 'hold_position');
      matched = true;
    }
    if (txt.includes('ship') || txt.includes('trireme') || txt.includes('galley') || txt.includes('fleet')) {
      pushDiv('ancient_naval', `${defaultLabel} War Fleet`, 3, 20, 440, 'offensive');
      matched = true;
    }
  } else if (era === 'medieval') {
    if (txt.includes('janissary') || txt.includes('heavy') || txt.includes('men-at-arms') || txt.includes('guard')) {
      pushDiv('medieval_heavy_infantry', `${defaultLabel} Heavy Infantry`, 4, 50, 295, 'offensive');
      matched = true;
    } else {
      pushDiv('medieval_light_infantry', `${defaultLabel} Infantry Center`, 3, 45, 295, 'offensive');
    }
    if (txt.includes('knight') || txt.includes('cataphract') || txt.includes('sipahi') || txt.includes('cavalry')) {
      pushDiv('medieval_knights', `${defaultLabel} Heavy Cavalry`, 3, 20, 145, 'flank_left');
      matched = true;
    }
    if (txt.includes('horse archer') || txt.includes('mongol') || txt.includes('steppe')) {
      pushDiv('medieval_horse_archers', `${defaultLabel} Horse Archers`, 3, 25, 450, 'encircle');
      matched = true;
    }
    if (txt.includes('archer') || txt.includes('longbow') || txt.includes('crossbow')) {
      pushDiv('medieval_longbowmen', `${defaultLabel} Archers`, 3, -15, 295, 'hold_position');
      matched = true;
    }
    if (txt.includes('bombard') || txt.includes('trebuchet') || txt.includes('cannon') || txt.includes('siege')) {
      pushDiv('medieval_trebuchet', `${defaultLabel} Siege Battery`, 2, -55, 315, 'hold_position');
      matched = true;
    }
  } else if (era === 'early_modern') {
    pushDiv('early_modern_musketeers', `${defaultLabel} Line Infantry`, 4, 50, 295, 'offensive');
    if (txt.includes('pike') || txt.includes('tercio')) {
      pushDiv('early_modern_pikemen', `${defaultLabel} Pike Square`, 3, 55, 215, 'defensive');
      matched = true;
    }
    if (txt.includes('cannon') || txt.includes('artillery') || txt.includes('battery')) {
      pushDiv('early_modern_field_cannon', `${defaultLabel} Artillery Battery`, 3, -40, 305, 'hold_position');
      matched = true;
    }
    if (txt.includes('cavalry') || txt.includes('cuirassier') || txt.includes('dragoon') || txt.includes('hussar')) {
      pushDiv('early_modern_cavalry', `${defaultLabel} Cavalry Wing`, 3, 20, 145, 'flank_left');
      matched = true;
    }
    if (txt.includes('fleet') || txt.includes('ship') || txt.includes('naval')) {
      pushDiv('early_modern_naval', `${defaultLabel} Fleet Squadron`, 3, 15, 460, 'offensive');
      matched = true;
    }
  } else {
    pushDiv('modern_infantry', `${defaultLabel} Infantry Corps`, 4, 45, 295, 'offensive');
    if (txt.includes('tank') || txt.includes('armor')) {
      pushDiv('modern_armor', `${defaultLabel} Armored Spearhead`, 3, 60, 175, 'flank_left');
      matched = true;
    }
    if (txt.includes('artillery') || txt.includes('howitzer')) {
      pushDiv('modern_artillery', `${defaultLabel} Artillery`, 3, -55, 305, 'hold_position');
      matched = true;
    }
    if (txt.includes('air') || txt.includes('aircraft')) {
      pushDiv('modern_aircraft', `${defaultLabel} Air Wing`, 2, -20, 120, 'attack');
      matched = true;
    }
  }

  if (!matched || divs.length < 2) {
    return {
      divisions: createStarterArmy(side, era, false).map((d, idx) => ({
        ...d,
        id: `hist_${side}_${idx + 1}`,
        name: `${defaultLabel} ${d.name.replace(/^(Red|Blue)\s+/i, '')}`,
        commanderName,
      })),
      matchedDocumentedTypes: matched,
    };
  }

  return { divisions: divs, matchedDocumentedTypes: matched };
}

/**
 * Compiles a curated War/Battle OR indexed EnrichedWarRecord into a real deterministic
 * WarZoneScenario executed via the shared runWarZoneSimulation(...) engine.
 */
export function buildHistoricalReplayPackage(
  source:
    | { kind: 'curated'; war: War; focusBattle?: Battle }
    | { kind: 'enriched'; war: EnrichedWarRecord }
): HistoricalReplayPackage {
  if (source.kind === 'curated') {
    const { war, focusBattle } = source;
    const battles = war.battleIds.map((id) => BATTLES[id]).filter(Boolean);
    const keyBattle = focusBattle || battles[0];
    const era = inferEraFromYear(war.startDate);
    const contextText = `${war.name} ${war.outcome} ${keyBattle?.name || ''} ${keyBattle?.forces || ''} ${keyBattle?.locationName || ''} ${keyBattle?.strategy || ''}`;
    const primaryTerrain = pickTerrainFromText(contextText, era);
    const { terrainFeatures, objectives } = buildTerrainFeatures(primaryTerrain);

    const sideACombatant = war.combatants.find((c) => c.side === 'side_a') || war.combatants[0];
    const sideBCombatant = war.combatants.find((c) => c.side === 'side_b') || war.combatants[1];
    const redName = (sideACombatant && POLITIES[sideACombatant.polityId]?.name) || sideACombatant?.polityId || 'Coalition A';
    const blueName = (sideBCombatant && POLITIES[sideBCombatant.polityId]?.name) || sideBCombatant?.polityId || 'Coalition B';
    const redCmd = war.commanders.find((c) => c.side === 'side_a')?.name || keyBattle?.combatants?.[0]?.commanders?.[0] || 'Commander A';
    const blueCmd = war.commanders.find((c) => c.side === 'side_b')?.name || keyBattle?.combatants?.[1]?.commanders?.[0] || 'Commander B';

    const forceText = `${keyBattle?.forces || ''} ${keyBattle?.course || ''} ${war.phases.map((p) => p.description).join(' ')}`;
    const redArmy = buildForcesFromHistoricalText('red', era, forceText, redCmd, redName.split(' ')[0]);
    const blueArmy = buildForcesFromHistoricalText('blue', era, forceText, blueCmd, blueName.split(' ')[0]);

    const scenario: WarZoneScenario = {
      id: `hist_replay_${war.id}`,
      title: keyBattle ? `${war.name} — ${keyBattle.name}` : war.name,
      basedOnWarId: war.id,
      basedOnBattleId: keyBattle?.id,
      historicalYear: keyBattle?.year ?? war.startDate,
      era,
      primaryTerrain,
      mapScaleLabel: `${war.region.replace(/_/g, ' ')} Theater (Historical Simulation Reconstruction)`,
      mapIllustrationNote:
        'Units and combat dynamics execute through the War Zone simulation engine; exact unit positions are illustrative.',
      isUserModified: false,
      allowCrossEraUnits: false,
      seed: Math.abs(war.startDate) + 101,
      maxTurns: 14,
      redSide: {
        side: 'red',
        factionName: redName,
        polityId: sideACombatant?.polityId,
        commanderName: redCmd,
        commandCapability: 4,
        controller: 'ai',
        overallStrategy: 'offensive',
        budget: 1400,
      },
      blueSide: {
        side: 'blue',
        factionName: blueName,
        polityId: sideBCombatant?.polityId,
        commanderName: blueCmd,
        commandCapability: 3,
        controller: 'ai',
        overallStrategy: keyBattle ? 'defensive' : 'offensive',
        budget: 1400,
      },
      terrainFeatures,
      objectives,
      tiles: buildBattlefieldGrid(primaryTerrain),
      divisions: [...redArmy.divisions, ...blueArmy.divisions],
    };

    const simulation = runWarZoneSimulation(scenario);
    const maxIdx = Math.max(1, simulation.turnHistory.length - 1);

    const rawEntries: Array<{
      year: number;
      dateLabel: string;
      title: string;
      summary: string;
      coords?: [number, number];
      battleId?: string;
    }> = [
      {
        year: war.startDate,
        dateLabel: astroToYearString(war.startDate),
        title: `Initial Deployment: ${war.name}`,
        summary: war.causes.map((c) => c.description).join(' ') || war.outcome,
        coords: war.campaignMapVectors?.[0]?.points?.[0],
      },
      ...war.phases.map((p) => ({
        year: p.startYear,
        dateLabel: `${astroToYearString(p.startYear)} – ${astroToYearString(p.endYear)}`,
        title: `Phase ${p.phase}: ${p.title}`,
        summary: p.description,
      })),
      ...battles.map((b) => ({
        year: b.year,
        dateLabel: b.dateString,
        title: `Battle: ${b.name}`,
        summary: `${b.outcomeClassification ? `[${b.outcomeClassification}] ` : ''}${b.result} · ${b.forces}`,
        coords: b.coordinates,
        battleId: b.id,
      })),
      {
        year: war.endDate,
        dateLabel: astroToYearString(war.endDate),
        title: 'Outcome & Consequences',
        summary: `${war.outcome} ${war.consequences}`,
      },
    ].sort((a, b) => a.year - b.year);

    const phases: HistoricalExecutionPhase[] = rawEntries.map((entry, idx) => ({
      title: entry.title,
      turnIndex:
        rawEntries.length > 1
          ? Math.round((idx / (rawEntries.length - 1)) * maxIdx)
          : 0,
      dateLabel: entry.dateLabel,
      summary: entry.summary,
      coords: entry.coords,
      battleId: entry.battleId,
      isReconstructedMovement: idx > 0,
    }));

    return {
      scenario,
      simulation,
      phases,
      provenanceLabel:
        redArmy.matchedDocumentedTypes || blueArmy.matchedDocumentedTypes
          ? 'Historically Documented Force Mix · Illustrative Tactical Simulation'
          : 'Illustrative Era Reconstruction (exact unit breakdown undocumented)',
      compositionSourceNote: keyBattle
        ? `Force composition derived from documented records (${keyBattle.name}: ${keyBattle.forces}). Positions & turn dynamics are simulated reconstructions.`
        : `Force composition derived from era doctrine (${astroToYearString(war.startDate)}). Exact battlefield coordinates are illustrative.`,
    };
  }

  // Enriched multi-source war record
  const ew = source.war;
  const era = inferEraFromYear(ew.startYear);
  const primaryTerrain = pickTerrainFromText(`${ew.name} ${ew.region || ''}`, era);
  const { terrainFeatures, objectives } = buildTerrainFeatures(primaryTerrain);
  const sideA = ew.participants.find((p) => p.side === 'Side A') || ew.participants[0];
  const sideB = ew.participants.find((p) => p.side === 'Side B') || ew.participants[1];
  const redName = sideA?.name || 'Coalition A';
  const blueName = sideB?.name || 'Coalition B';

  const redDivs = createStarterArmy('red', era, false).map((d, i) => ({
    ...d,
    id: `enr_red_${i + 1}`,
    name: `${redName.split(' ')[0]} ${d.name.replace(/^Red\s+/i, '')}`,
  }));
  const blueDivs = createStarterArmy('blue', era, false).map((d, i) => ({
    ...d,
    id: `enr_blue_${i + 1}`,
    name: `${blueName.split(' ')[0]} ${d.name.replace(/^Blue\s+/i, '')}`,
  }));

  const scenario: WarZoneScenario = {
    id: `hist_replay_enr_${ew.id}`,
    title: ew.name,
    historicalYear: ew.startYear,
    era,
    primaryTerrain,
    mapScaleLabel: `${ew.region || 'Global Theater'} (Historical Simulation Reconstruction)`,
    mapIllustrationNote:
      'Simulated reconstruction from multi-source historical conflict index. Exact unit positions are illustrative.',
    isUserModified: false,
    allowCrossEraUnits: false,
    seed: Math.abs(ew.startYear) + 211,
    maxTurns: 12,
    redSide: {
      side: 'red',
      factionName: redName,
      commanderName: `${redName} Command`,
      commandCapability: 3,
      controller: 'ai',
      overallStrategy: 'offensive',
      budget: 1400,
    },
    blueSide: {
      side: 'blue',
      factionName: blueName,
      commanderName: `${blueName} Command`,
      commandCapability: 3,
      controller: 'ai',
      overallStrategy: 'defensive',
      budget: 1400,
    },
    terrainFeatures,
    objectives,
    tiles: buildBattlefieldGrid(primaryTerrain),
    divisions: [...redDivs, ...blueDivs],
  };

  const simulation = runWarZoneSimulation(scenario);
  const maxIdx = Math.max(1, simulation.turnHistory.length - 1);

  const phases: HistoricalExecutionPhase[] = [
    {
      title: `Initial Deployment: ${ew.name}`,
      turnIndex: 0,
      dateLabel: astroToYearString(ew.startYear),
      summary: `${ew.conflictType || 'Historical conflict'} in ${ew.region || 'recorded theater'}. ${ew.battleCount} indexed battles.`,
      isReconstructedMovement: false,
    },
    {
      title: 'Main Campaign Engagement',
      turnIndex: Math.round(maxIdx * 0.4),
      dateLabel: astroToYearString(Math.round((ew.startYear + ew.endYear) / 2)),
      summary: `Opposing coalitions (${redName} vs ${blueName}) contest key theater objectives.`,
      isReconstructedMovement: true,
    },
    {
      title: 'Decisive Climax & Turning Point',
      turnIndex: Math.round(maxIdx * 0.75),
      dateLabel: astroToYearString(ew.endYear),
      summary: simulation.turningPoints[0] || `Front line shifts between ${redName} and ${blueName}.`,
      isReconstructedMovement: true,
    },
    {
      title: 'Conclusion & Conflict Summary',
      turnIndex: maxIdx,
      dateLabel: `${astroToYearString(ew.startYear)} – ${astroToYearString(ew.endYear)}`,
      summary: ew.outcomeSummary
        ? `${ew.outcomeSummary}${ew.parentConflict ? ` (Part of ${ew.parentConflict})` : ''}`
        : ew.parentConflict
        ? `Recorded within ${ew.parentConflict}. See individual battle dossiers for documented casualties and commanders.`
        : `Recorded in HistWarDB & War Atlas metadata across ${ew.battleCount} battles.`,
      isReconstructedMovement: true,
    },
  ];

  return {
    scenario,
    simulation,
    phases,
    provenanceLabel: 'Illustrative Era Reconstruction (indexed metadata)',
    compositionSourceNote: `Force compositions are illustrative for the ${era.replace(/_/g, ' ')} era because exact unit strengths are not fully itemized in the global conflict summary.`,
  };
}
