import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Client as ColyseusClient, Room } from 'colyseus.js';
import {
  CheckCircle2,
  Copy,
  EyeOff,
  Globe,
  Link2,
  Lock,
  Play,
  RefreshCw,
  Shield,
  Swords,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  BattleObjective,
  CombatVector,
  DivisionStance,
  FormationShape,
  GraphicsQuality,
  PlacedDivision,
  SideId,
  TerrainFeature,
  TerrainType,
  WarZoneEra,
} from '../../types/warzone';
import { getUnitById, getUnitsForEra, TERRAIN_MODIFIERS } from '../../data/warzoneUnits';
import { WarZone3DViewport } from './three/WarZone3DViewport';
import { WarOfDotsCanvas } from './WarOfDotsCanvas';
import { DragUnitPayload, UnitInventoryPanel } from './UnitInventoryPanel';
import { Unit3DThumbnail } from './three/Unit3DThumbnail';
import { scrollBattlefieldIntoView } from '../../utils/battlefieldScroll';

const DEFAULT_SERVER_HTTP =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_WARZONE_SERVER_URL ||
  'http://localhost:2567';

interface PlayerMeta {
  sessionId: string;
  side: SideId;
  playerName: string;
  factionName: string;
  connected: boolean;
  ready: boolean;
}

interface RoomMetaPayload {
  roomId: string;
  roomCode: string;
  isPrivate: boolean;
  phase: 'waiting' | 'deployment' | 'countdown' | 'combat' | 'finished';
  scenarioTitle: string;
  era: WarZoneEra;
  primaryTerrain: TerrainType;
  fogOfWarEnabled: boolean;
  creditMode?: 'unlimited' | 'custom';
  creatorSessionId?: string;
  budget: number;
  budgets?: Record<SideId, number>;
  countdownSec: number;
  terrainFeatures: TerrainFeature[];
  objectives: BattleObjective[];
  players: PlayerMeta[];
}

interface OnlineWarfarePanelProps {
  graphicsQuality: GraphicsQuality;
  use2DFallback: boolean;
  onWebGLUnavailable: () => void;
}

const FORMATION_LIST: Array<{ value: FormationShape; label: string }> = [
  { value: 'line', label: 'Battle Line' },
  { value: 'column', label: 'March Column' },
  { value: 'defensive_line', label: 'Shield Wall' },
  { value: 'square', label: 'Square' },
  { value: 'wedge', label: 'Wedge' },
  { value: 'flanking', label: 'Flanking' },
];

const EMPTY_TERRITORY_FIELD: number[] = [];

export const OnlineWarfarePanel: React.FC<OnlineWarfarePanelProps> = ({
  graphicsQuality,
  use2DFallback,
  onWebGLUnavailable,
}) => {
  const [serverHttpUrl, setServerHttpUrl] = useState<string>(DEFAULT_SERVER_HTTP);
  const serverWsUrl = useMemo(
    () => serverHttpUrl.replace(/^http/i, 'ws').replace(/\/$/, ''),
    [serverHttpUrl]
  );

  const [playerName, setPlayerName] = useState<string>(
    () => `Commander_${Math.floor(100 + Math.random() * 899)}`
  );
  const [factionName, setFactionName] = useState<string>('Imperial Vanguard');
  const [createIsPrivate, setCreateIsPrivate] = useState<boolean>(true);
  const [createEra, setCreateEra] = useState<WarZoneEra>('ancient');
  const [createTerrain, setCreateTerrain] = useState<TerrainType>('plains');
  const [createFog, setCreateFog] = useState<boolean>(true);
  const [createCreditMode, setCreateCreditMode] = useState<'unlimited' | 'custom'>('unlimited');
  const [createRedBudget, setCreateRedBudget] = useState<number>(1000);
  const [createBlueBudget, setCreateBlueBudget] = useState<number>(1000);
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [publicRooms, setPublicRooms] = useState<Array<{ roomId: string; metadata?: Record<string, string>; clients: number }>>([]);

  const roomRef = useRef<Room | null>(null);
  const [connStatus, setConnStatus] = useState<'disconnected' | 'connecting' | 'connected' | 'error'>('disconnected');
  const [statusError, setStatusError] = useState<string | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);

  const [mySessionId, setMySessionId] = useState<string>('');
  const [mySide, setMySide] = useState<SideId>('red');
  const [roomMeta, setRoomMeta] = useState<RoomMetaPayload | null>(null);
  const [privateUnits, setPrivateUnits] = useState<PlacedDivision[]>([]);
  const [budgetTotal, setBudgetTotal] = useState<number>(1000);
  const [budgetSpent, setBudgetSpent] = useState<number>(0);
  const [budgetRemaining, setBudgetRemaining] = useState<number>(1000);

  // Authoritative combat snapshot state (strictly filtered by server Fog of War)
  const [combatUnits, setCombatUnits] = useState<PlacedDivision[]>([]);
  const [combatVectors, setCombatVectors] = useState<CombatVector[]>([]);
  const [lastKnownEnemies, setLastKnownEnemies] = useState<Array<{ id: string; name: string; side: SideId; x: number; y: number }>>([]);
  const [hiddenEnemyCount, setHiddenEnemyCount] = useState<number>(0);
  const [battleTick, setBattleTick] = useState<number>(0);
  const [matchResult, setMatchResult] = useState<{
    winner: SideId | 'draw';
    reason: string;
    redRemaining: number;
    blueRemaining: number;
  } | null>(null);

  // Deployment / Combat local interaction state
  const [selectedUnitIds, setSelectedUnitIds] = useState<string[]>([]);
  const [selectedInvUnitId, setSelectedInvUnitId] = useState<string | null>(null);
  const [stackQty, setStackQty] = useState<number>(2);
  const [dragPayload, setDragPayload] = useState<DragUnitPayload | null>(null);
  const [clickToPlace, setClickToPlace] = useState<boolean>(false);
  const [interactionMode, setInteractionMode] = useState<'move' | 'draw_path' | 'select_box'>('move');
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);
  const onlineBattlefieldRef = useRef<HTMLDivElement>(null);
  const prevPhaseRef = useRef<string | null>(null);

  useEffect(() => {
    const phase = roomMeta?.phase ?? null;
    if (phase === 'combat' && prevPhaseRef.current !== 'combat') {
      scrollBattlefieldIntoView(onlineBattlefieldRef.current);
    }
    prevPhaseRef.current = phase;
  }, [roomMeta?.phase]);

  const attachRoomListeners = (room: Room) => {
    roomRef.current = room;
    setConnStatus('connected');
    setStatusError(null);
    setMatchResult(null);

    room.onMessage('assigned_player', (data: { sessionId: string; side: SideId; roomCode: string }) => {
      setMySessionId(data.sessionId);
      setMySide(data.side);
    });

    room.onMessage('room_meta', (meta: RoomMetaPayload) => {
      setRoomMeta(meta);
    });

    room.onMessage(
      'private_army',
      (data: { side: SideId; units: PlacedDivision[]; budget?: number; budgetSpent?: number; budgetRemaining: number }) => {
        setPrivateUnits(
          data.units.map((u) => ({ ...u, supply: 100 }))
        );
        if (typeof data.budget === 'number') setBudgetTotal(data.budget);
        if (typeof data.budgetSpent === 'number') setBudgetSpent(data.budgetSpent);
        setBudgetRemaining(data.budgetRemaining);
      }
    );

    room.onMessage(
      'battle_snapshot',
      (snap: {
        tick: number;
        units: PlacedDivision[];
        lastKnownEnemies: Array<{ id: string; name: string; side: SideId; x: number; y: number }>;
        objectives: BattleObjective[];
        vectors: CombatVector[];
        hiddenEnemyCount: number;
      }) => {
        setCombatUnits(snap.units.map((u) => ({ ...u, supply: 100 })));
        setLastKnownEnemies(snap.lastKnownEnemies || []);
        setCombatVectors(snap.vectors || []);
        setHiddenEnemyCount(snap.hiddenEnemyCount || 0);
        setBattleTick(snap.tick || 0);
        setRoomMeta((prev) => (prev ? { ...prev, objectives: snap.objectives } : prev));
      }
    );

    room.onMessage('action_error', (err: { reason: string }) => {
      setActionToast(err.reason);
    });

    room.onMessage('match_finished', (res: { winner: SideId | 'draw'; reason: string; redRemaining: number; blueRemaining: number }) => {
      setMatchResult(res);
    });

    room.onLeave(() => {
      setConnStatus('disconnected');
      roomRef.current = null;
    });
  };

  useEffect(() => {
    return () => {
      roomRef.current?.leave();
    };
  }, []);

  const refreshPublicRooms = async () => {
    try {
      const r = await fetch(`${serverHttpUrl.replace(/\/$/, '')}/api/rooms/public`);
      const data = await r.json();
      if (data.ok && Array.isArray(data.rooms)) {
        setPublicRooms(data.rooms);
      }
    } catch {
      // Server offline
    }
  };

  const handleCreateMatch = async () => {
    setConnStatus('connecting');
    setStatusError(null);
    try {
      const client = new ColyseusClient(serverWsUrl);
      const room = await client.create('warzone_battle', {
        playerName,
        factionName,
        isPrivate: createIsPrivate,
        era: createEra,
        primaryTerrain: createTerrain,
        fogOfWarEnabled: createFog,
        creditMode: createCreditMode,
        redBudget: createRedBudget,
        blueBudget: createBlueBudget,
        scenarioTitle: `${factionName} Skirmish`,
      });
      attachRoomListeners(room);
    } catch (err) {
      setConnStatus('error');
      setStatusError(
        `Unable to connect to Colyseus server at ${serverWsUrl}. Start warzone-server (npm run dev) first. (${err instanceof Error ? err.message : String(err)})`
      );
    }
  };

  const handleJoinByCode = async (overrideCode?: string) => {
    const code = (overrideCode || joinCodeInput).trim().toUpperCase();
    if (!code) {
      setStatusError('Enter a valid 6-character room invite code.');
      return;
    }
    setConnStatus('connecting');
    setStatusError(null);
    try {
      const lookupRes = await fetch(`${serverHttpUrl.replace(/\/$/, '')}/api/rooms/by-code/${encodeURIComponent(code)}`);
      const lookup = await lookupRes.json();
      if (!lookupRes.ok || !lookup.roomId) {
        throw new Error(lookup.error || `Room ${code} not found`);
      }
      const client = new ColyseusClient(serverWsUrl);
      const room = await client.joinById(lookup.roomId, { playerName, factionName });
      attachRoomListeners(room);
    } catch (err) {
      setConnStatus('error');
      setStatusError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleJoinRoomId = async (roomId: string) => {
    setConnStatus('connecting');
    setStatusError(null);
    try {
      const client = new ColyseusClient(serverWsUrl);
      const room = await client.joinById(roomId, { playerName, factionName });
      attachRoomListeners(room);
    } catch (err) {
      setConnStatus('error');
      setStatusError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDisconnect = async () => {
    await roomRef.current?.leave();
    roomRef.current = null;
    setRoomMeta(null);
    setPrivateUnits([]);
    setCombatUnits([]);
    setBudgetSpent(0);
    setBattleTick(0);
    setConnStatus('disconnected');
  };

  const activeEraUnits = useMemo(
    () => getUnitsForEra(roomMeta?.era || createEra, false),
    [roomMeta?.era, createEra]
  );

  const visibleDivisions =
    roomMeta?.phase === 'combat' || roomMeta?.phase === 'finished' ? combatUnits : privateUnits;

  const selectedDivs = visibleDivisions.filter((d) => selectedUnitIds.includes(d.id));
  const primarySel = selectedDivs[0] || null;
  const myPlayerMeta = roomMeta?.players.find((p) => p.side === mySide);
  const opponentMeta = roomMeta?.players.find((p) => p.side !== mySide);

  const deployedCounts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const u of privateUnits) m[u.unitTypeId] = (m[u.unitTypeId] || 0) + u.quantity;
    return m;
  }, [privateUnits]);

  const clickPayload: DragUnitPayload | null = useMemo(() => {
    if (!clickToPlace || !selectedInvUnitId) return null;
    return { unitTypeId: selectedInvUnitId, side: mySide, quantity: stackQty };
  }, [clickToPlace, selectedInvUnitId, mySide, stackQty]);

  // LOBBY SCREEN WHEN DISCONNECTED
  if (connStatus !== 'connected' || !roomMeta) {
    return (
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs sm:text-sm" data-testid="online-warfare-lobby">
        <div className="p-4 sm:p-5 rounded-2xl bg-charcoal-950 border border-emerald-500/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-[10px] uppercase font-serif tracking-widest text-emerald-300 px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/30">
              Online Warfare — 1 vs 1 Authoritative Multiplayer
            </span>
            <h3 className="font-serif font-bold text-xl text-white mt-1.5">
              Private Room Matches, Hidden Deployments &amp; Server Fog of War
            </h3>
            <p className="text-xs text-parchment-300 mt-1 max-w-2xl">
              Powered by an authoritative <strong>Colyseus</strong> server: each player deploys their own army privately without leaking unsubmitted positions or orders. Once both commanders lock in, combat executes simultaneously in the shared 3D battlefield.
            </p>
          </div>
          <div className="px-3 py-2 rounded-xl bg-charcoal-900 border border-charcoal-700 text-xs flex items-center gap-2 shrink-0">
            <WifiOff className="w-4 h-4 text-parchment-400" />
            <span className="text-parchment-300">Server: {serverHttpUrl}</span>
          </div>
        </div>

        {statusError && (
          <div className="p-3.5 rounded-xl bg-red-950/60 border border-red-500/60 text-red-200 text-xs">
            <strong>Connection Status:</strong> {statusError}
          </div>
        )}

        {/* Commander Identity + Server Endpoint */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4 rounded-xl bg-charcoal-950 border border-charcoal-800 text-xs">
          <label className="space-y-1">
            <span className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold">Your Commander Name</span>
            <input
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded bg-charcoal-900 border border-charcoal-700 text-parchment-100"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold">Faction Banner Name</span>
            <input
              type="text"
              value={factionName}
              onChange={(e) => setFactionName(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded bg-charcoal-900 border border-charcoal-700 text-parchment-100"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold">Multiplayer Server URL</span>
            <input
              type="text"
              value={serverHttpUrl}
              onChange={(e) => setServerHttpUrl(e.target.value)}
              aria-label="Multiplayer server URL"
              className="w-full px-2.5 py-1.5 rounded bg-charcoal-900 border border-charcoal-700 text-parchment-200 font-mono"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Create Private / Public Match */}
          <div className="p-4 rounded-xl bg-charcoal-950 border border-gold/40 space-y-3 text-xs">
            <div className="font-serif font-bold text-sm text-[#E6EAF0] uppercase flex items-center gap-1.5">
              <Swords className="w-4 h-4 text-gold" />
              <span>Create 1v1 Strategy Room</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[10px] text-parchment-400">Historical Era</span>
                <select
                  value={createEra}
                  onChange={(e) => setCreateEra(e.target.value as WarZoneEra)}
                  className="w-full px-2 py-1.5 rounded bg-charcoal-900 border border-charcoal-700 text-parchment-100"
                >
                  <option value="ancient">Ancient (to 500 CE)</option>
                  <option value="medieval">Medieval (501–1500)</option>
                  <option value="early_modern">Early Modern (1501–1850)</option>
                  <option value="industrial_modern">Modern (1851–Present)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-parchment-400">Battlefield Terrain</span>
                <select
                  value={createTerrain}
                  onChange={(e) => setCreateTerrain(e.target.value as TerrainType)}
                  className="w-full px-2 py-1.5 rounded bg-charcoal-900 border border-charcoal-700 text-parchment-100"
                >
                  {Object.entries(TERRAIN_MODIFIERS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="space-y-1.5 pt-1 border-t border-charcoal-800/80">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-parchment-400 font-semibold">Credit System (Creator Option)</span>
                <span className="font-mono text-emerald-300 font-bold">
                  {createCreditMode === 'unlimited' ? '∞ Unlimited' : 'Custom Limit'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <button
                  type="button"
                  data-testid="online-create-credit-unlimited"
                  onClick={() => setCreateCreditMode('unlimited')}
                  className={`py-1.5 rounded-lg font-semibold border transition-colors ${
                    createCreditMode === 'unlimited'
                      ? 'bg-emerald-600/25 border-emerald-400 text-emerald-200'
                      : 'bg-charcoal-900 border-charcoal-700 text-parchment-400'
                  }`}
                >
                  ∞ Infinite Credits
                </button>
                <button
                  type="button"
                  data-testid="online-create-credit-custom"
                  onClick={() => setCreateCreditMode('custom')}
                  className={`py-1.5 rounded-lg font-semibold border transition-colors ${
                    createCreditMode === 'custom'
                      ? 'bg-amber-600/25 border-amber-400 text-amber-200'
                      : 'bg-charcoal-900 border-charcoal-700 text-parchment-400'
                  }`}
                >
                  Custom Credit Limit
                </button>
              </div>
            </div>

            {createCreditMode === 'custom' && (
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[10px] text-red-300 font-semibold">Red Army Budget (pts)</span>
                  <input
                    type="number"
                    min={200}
                    max={25000}
                    step={50}
                    aria-label="Online Red point budget"
                    value={createRedBudget}
                    onChange={(e) => setCreateRedBudget(Math.max(200, Math.min(25000, Number(e.target.value) || 200)))}
                    className="w-full px-2 py-1.5 rounded bg-charcoal-900 border border-red-500/40 text-amber-300 font-mono font-bold"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-sky-300 font-semibold">Blue Army Budget (pts)</span>
                  <input
                    type="number"
                    min={200}
                    max={25000}
                    step={50}
                    aria-label="Online Blue point budget"
                    value={createBlueBudget}
                    onChange={(e) => setCreateBlueBudget(Math.max(200, Math.min(25000, Number(e.target.value) || 200)))}
                    className="w-full px-2 py-1.5 rounded bg-charcoal-900 border border-sky-500/40 text-amber-300 font-mono font-bold"
                  />
                </label>
              </div>
            )}

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-parchment-200">
                <input
                  type="checkbox"
                  checked={createIsPrivate}
                  onChange={(e) => setCreateIsPrivate(e.target.checked)}
                  className="accent-gold"
                />
                <span>Private Match (Invite Code Only)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-parchment-200">
                <input
                  type="checkbox"
                  checked={createFog}
                  onChange={(e) => setCreateFog(e.target.checked)}
                  className="accent-emerald-400"
                />
                <span>Enforce Server Fog of War</span>
              </label>
            </div>

            <button
              type="button"
              data-testid="create-online-match-btn"
              disabled={connStatus === 'connecting'}
              onClick={handleCreateMatch}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-600 hover:from-emerald-600 hover:to-teal-500 text-white font-serif font-bold text-xs shadow-lg disabled:opacity-50"
            >
              {connStatus === 'connecting' ? 'Connecting...' : 'Create Match & Generate Room Code'}
            </button>
          </div>

          {/* Join Using Code + Public Room Browser */}
          <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-800 space-y-3 text-xs">
            <div className="font-serif font-bold text-sm text-sky-300 uppercase flex items-center gap-1.5">
              <Link2 className="w-4 h-4" />
              <span>Join Existing 1v1 Match</span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                placeholder="6-CHAR ROOM CODE (e.g. X7K9P2)"
                aria-label="Room invite code"
                className="flex-1 px-3 py-2 rounded-lg bg-charcoal-900 border border-charcoal-700 text-parchment-100 font-mono uppercase tracking-widest"
              />
              <button
                type="button"
                data-testid="join-online-code-btn"
                onClick={() => handleJoinByCode()}
                className="px-4 py-2 rounded-lg bg-sky-700 hover:bg-sky-600 text-white font-serif font-bold shrink-0"
              >
                Join Match
              </button>
            </div>

            <div className="pt-2 border-t border-charcoal-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-serif text-parchment-400 font-bold">
                  Open Public Lobbies
                </span>
                <button
                  type="button"
                  onClick={refreshPublicRooms}
                  className="text-[10px] text-gold hover:underline inline-flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" /> Refresh
                </button>
              </div>
              {publicRooms.length === 0 ? (
                <p className="text-[11px] text-parchment-500 italic">
                  No open public matches currently waiting. Create a Private or Public match above.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {publicRooms.map((r) => (
                    <div key={r.roomId} className="flex items-center justify-between p-2 rounded bg-charcoal-900 border border-charcoal-800">
                      <span className="text-parchment-100 font-medium">
                        {r.metadata?.scenarioTitle || r.roomId} ({r.clients}/2)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleJoinRoomId(r.roomId)}
                        className="px-2.5 py-1 rounded bg-sky-700 text-white text-[10px] font-bold"
                      >
                        Join
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // CONNECTED ROOM (DEPLOYMENT PHASE OR LIVE SYNCHRONIZED 3D BATTLE!)
  const isDeployment = roomMeta.phase === 'waiting' || roomMeta.phase === 'deployment';

  return (
    <div className="flex-1 flex flex-col overflow-hidden" data-testid="online-warfare-active">
      {/* Top Match & Privacy HUD */}
      <div className="px-4 py-2 bg-charcoal-950 border-b border-charcoal-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 font-mono text-[10px]">
            <Wifi className="w-3 h-3" /> LIVE 1v1
          </span>
          <span className="font-mono font-bold text-gold px-2 py-0.5 rounded bg-charcoal-900 border border-gold/40" data-testid="online-room-code">
            CODE: {roomMeta.roomCode}
          </span>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(roomMeta.roomCode).catch(() => {});
              setCopiedNotice('Code Copied');
              setTimeout(() => setCopiedNotice(null), 1800);
            }}
            className="text-[10px] px-2 py-0.5 rounded bg-charcoal-800 hover:bg-charcoal-700 text-parchment-200 inline-flex items-center gap-1"
          >
            <Copy className="w-3 h-3" /> {copiedNotice || 'Copy Invite Code'}
          </button>
          <span
            className={`px-2 py-0.5 rounded font-serif font-bold uppercase text-[10px] ${
              mySide === 'red'
                ? 'bg-red-950 text-red-200 border border-red-500/50'
                : 'bg-blue-950 text-blue-200 border border-blue-500/50'
            }`}
          >
            You: {mySide.toUpperCase()} ({mySide === 'red' ? 'West Zone' : 'East Zone'})
          </span>
          <span className="text-[11px] text-parchment-300 font-mono">
            Phase: <strong className="text-amber-300 uppercase">{roomMeta.phase}</strong>
            {roomMeta.phase === 'countdown' ? ` (${roomMeta.countdownSec}s)` : ''}
            {roomMeta.phase === 'combat' ? ` · Tick #${battleTick}` : ''}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {roomMeta.fogOfWarEnabled && (
            <span className="text-[10px] px-2 py-0.5 rounded bg-charcoal-900 border border-charcoal-700 text-parchment-300 inline-flex items-center gap-1">
              <EyeOff className="w-3 h-3 text-amber-300" />
              {isDeployment
                ? 'Private Deployment (Opponent Hidden)'
                : `Fog of War Active (${hiddenEnemyCount} hidden enemy squads)`}
            </span>
          )}
          <button
            type="button"
            onClick={handleDisconnect}
            className="px-2.5 py-1 rounded bg-red-950/60 hover:bg-red-900/70 text-red-200 border border-red-500/40 text-[10px]"
          >
            Leave Match
          </button>
        </div>
      </div>

      {/* Match Result Banner */}
      {matchResult && (
        <div
          data-testid="online-match-result"
          className="px-4 py-2.5 bg-amber-950/75 border-b border-gold text-xs flex items-center justify-between"
        >
          <div>
            <strong className="font-serif text-sm text-white uppercase">
              {matchResult.winner === 'draw'
                ? 'Match Ended in Draw'
                : `${matchResult.winner.toUpperCase()} Victory!`}
            </strong>{' '}
            <span className="text-parchment-200 ml-2">{matchResult.reason}</span>
          </div>
          <span className="font-mono text-parchment-300">
            Survivors — Red: {matchResult.redRemaining} · Blue: {matchResult.blueRemaining}
          </span>
        </div>
      )}

      {actionToast && (
        <div className="px-4 py-1.5 bg-red-950/80 border-b border-red-500/50 text-red-200 text-xs flex items-center justify-between">
          <span>{actionToast}</span>
          <button type="button" onClick={() => setActionToast(null)} className="underline text-[10px]">
            Dismiss
          </button>
        </div>
      )}

      <div className="flex-1 flex flex-col xl:flex-row overflow-hidden">
        {/* LEFT: PLAYERS, READY STATUS & DEPLOYMENT CONTROLS */}
        <aside className="w-full xl:w-72 border-b xl:border-b-0 xl:border-r border-charcoal-800 bg-charcoal-950/70 p-3.5 space-y-3 overflow-y-auto shrink-0 text-xs">
          <div className="p-2.5 rounded-xl bg-charcoal-900 border border-charcoal-800 space-y-2">
            <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-gold" /> Connected Commanders ({roomMeta.players.length}/2)
            </div>
            {(['red', 'blue'] as SideId[]).map((s) => {
              const p = roomMeta.players.find((pl) => pl.side === s);
              return (
                <div key={s} className="p-2 rounded-lg bg-charcoal-950 border border-charcoal-800 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className={`font-bold text-[11px] ${s === 'red' ? 'text-red-300' : 'text-blue-300'}`}>
                      {p ? p.playerName : `Waiting for ${s.toUpperCase()}...`}
                    </div>
                    <div className="text-[10px] text-parchment-500 truncate">
                      {p ? p.factionName : 'Invite code shareable'}
                    </div>
                  </div>
                  {p && (
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase ${
                        p.ready
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                          : 'bg-charcoal-800 text-parchment-400'
                      }`}
                    >
                      {p.ready ? 'Ready' : p.connected ? 'Planning' : 'Reconnecting'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {isDeployment && (() => {
            const roomCreditMode = roomMeta.creditMode ?? 'unlimited';
            const isCreator =
              Boolean(mySessionId) &&
              (roomMeta.creatorSessionId ? mySessionId === roomMeta.creatorSessionId : mySide === 'red');
            return (
              <div className="p-2.5 rounded-xl bg-charcoal-900 border border-gold/30 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold flex items-center gap-1">
                    <Lock className="w-3 h-3 text-gold" /> Private Army Setup
                  </span>
                  <span className="font-mono text-emerald-300 font-bold" data-testid="online-credit-status">
                    {roomCreditMode === 'unlimited' ? '∞ Unlimited' : `${budgetRemaining} left`}
                  </span>
                </div>
                {roomCreditMode === 'unlimited' ? (
                  <div className="text-[10px] font-mono bg-charcoal-950 px-2 py-1.5 rounded border border-emerald-500/30 text-emerald-300 flex items-center justify-between">
                    <span>Credits:</span>
                    <strong>∞ Unlimited Credits</strong>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-3 gap-1 text-center font-mono text-[10px] bg-charcoal-950 p-1.5 rounded border border-charcoal-800">
                      <div>
                        <span className="text-parchment-500 block text-[9px]">BUDGET</span>
                        <strong className="text-parchment-100">{budgetTotal}</strong>
                      </div>
                      <div>
                        <span className="text-parchment-500 block text-[9px]">SPENT</span>
                        <strong className="text-amber-300">{budgetSpent}</strong>
                      </div>
                      <div>
                        <span className="text-parchment-500 block text-[9px]">LEFT</span>
                        <strong className={budgetRemaining < 0 ? 'text-red-400' : 'text-emerald-300'}>
                          {budgetRemaining}
                        </strong>
                      </div>
                    </div>
                    {roomMeta.budgets && (
                      <div className="text-[10px] font-mono text-parchment-400 flex justify-between px-0.5">
                        <span>Red Cap: {roomMeta.budgets.red}</span>
                        <span>Blue Cap: {roomMeta.budgets.blue}</span>
                      </div>
                    )}
                  </>
                )}
                {isCreator && (
                  <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-charcoal-800/80 text-[10px]">
                    <span className="text-parchment-400">Host Credit Mode:</span>
                    <button
                      type="button"
                      data-testid="online-toggle-credit-mode"
                      onClick={() =>
                        roomRef.current?.send('update_config', {
                          creditMode: roomCreditMode === 'unlimited' ? 'custom' : 'unlimited',
                          redBudget: createRedBudget,
                          blueBudget: createBlueBudget,
                        })
                      }
                      className="px-2 py-0.5 rounded bg-charcoal-950 border border-gold/40 text-gold hover:bg-charcoal-800 font-semibold"
                    >
                      {roomCreditMode === 'unlimited' ? 'Set Custom Cap' : 'Switch to ∞'}
                    </button>
                  </div>
                )}
                <p className="text-[10px] text-parchment-400 leading-snug">
                  Your opponent cannot see your army until both players confirm Ready and combat begins. Deploy inside the{' '}
                  <strong>{mySide === 'red' ? 'Red Western Zone' : 'Blue Eastern Zone'}</strong>.
                </p>
                <button
                  type="button"
                  data-testid="online-confirm-ready-btn"
                  onClick={() =>
                    roomRef.current?.send('confirm_ready', { ready: !myPlayerMeta?.ready })
                  }
                  disabled={
                    (privateUnits.length === 0 || (roomCreditMode === 'custom' && budgetRemaining < 0)) &&
                    !myPlayerMeta?.ready
                  }
                  className={`w-full py-2 px-3 rounded-lg font-serif font-bold text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-45 ${
                    myPlayerMeta?.ready
                      ? 'bg-emerald-700 text-white border border-emerald-400'
                      : 'bg-amber-500 hover:bg-amber-400 text-charcoal-950'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {myPlayerMeta?.ready
                      ? opponentMeta?.ready
                        ? 'Starting Match...'
                        : 'Confirmed! Waiting Opponent...'
                      : 'Confirm Deployment & Ready'}
                  </span>
                </button>
              </div>
            );
          })()}

          {/* Live Combat Order Controls when in combat */}
          {roomMeta.phase === 'combat' && primarySel && primarySel.side === mySide && (
            <div className="p-2.5 rounded-xl bg-charcoal-900 border border-gold/40 space-y-2">
              <div className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold">
                Live Authoritative Command
              </div>
              <div className="text-xs font-semibold text-parchment-100">{primarySel.name}</div>
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    { st: 'attack' as DivisionStance, lb: 'Attack' },
                    { st: 'defensive' as DivisionStance, lb: 'Defend' },
                    { st: 'flank_left' as DivisionStance, lb: 'Flank N' },
                    { st: 'flank_right' as DivisionStance, lb: 'Flank S' },
                    { st: 'retreat_regroup' as DivisionStance, lb: 'Retreat' },
                  ] as const
                ).map((c) => (
                  <button
                    key={c.st}
                    type="button"
                    onClick={() =>
                      roomRef.current?.send('live_command', {
                        unitIds: selectedUnitIds,
                        stance: c.st,
                      })
                    }
                    className={`px-2 py-1 rounded text-[10px] border ${
                      primarySel.stance === c.st
                        ? 'bg-gold text-charcoal-950 border-gold font-bold'
                        : 'bg-charcoal-950 border-charcoal-700 text-parchment-200'
                    }`}
                  >
                    {c.lb}
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* CENTER: SHARED 3D BATTLEFIELD */}
        <div className="flex-1 flex flex-col p-3 sm:p-4 space-y-2.5 overflow-y-auto">
          <div className="flex items-center justify-between text-xs flex-wrap gap-2">
            <span className="font-serif font-bold text-parchment-100 flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-emerald-400" />
              {roomMeta.scenarioTitle} — {TERRAIN_MODIFIERS[roomMeta.primaryTerrain].label}
            </span>
            <div className="flex rounded-lg bg-charcoal-950 border border-charcoal-700 p-0.5 text-[10px]">
              {(['move', 'draw_path', 'select_box'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setInteractionMode(m)}
                  className={`px-2 py-1 rounded capitalize ${
                    interactionMode === m ? 'bg-amber-500 text-charcoal-950 font-bold' : 'text-parchment-300'
                  }`}
                >
                  {m.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          <div ref={onlineBattlefieldRef} data-testid="active-battlefield-online">
          {use2DFallback ? (
            <WarOfDotsCanvas
              primaryTerrain={roomMeta.primaryTerrain}
              terrainFeatures={roomMeta.terrainFeatures}
              objectives={roomMeta.objectives}
              divisions={visibleDivisions}
              territoryField={EMPTY_TERRITORY_FIELD}
              vectors={combatVectors}
              selectedDivisionIds={selectedUnitIds}
              interactive={roomMeta.phase !== 'finished'}
              interactionMode={interactionMode}
              isPlaying={roomMeta.phase === 'combat'}
              onSelectDivisions={setSelectedUnitIds}
              onMoveDivision={(unitId, x, y) => {
                if (isDeployment) {
                  roomRef.current?.send('update_unit', { unitId, x, y });
                } else if (roomMeta.phase === 'combat') {
                  roomRef.current?.send('live_command', { unitIds: [unitId], waypoints: [{ x, y }] });
                }
              }}
              onSetDivisionWaypoints={(unitId, waypoints) => {
                if (isDeployment) {
                  roomRef.current?.send('update_unit', { unitId, waypoints });
                } else if (roomMeta.phase === 'combat') {
                  roomRef.current?.send('live_command', { unitIds: [unitId], waypoints });
                }
              }}
              onDropUnit={(unitTypeId, _side, quantity, x, y) => {
                roomRef.current?.send('deploy_unit', { unitTypeId, quantity, x, y, formation: 'line' });
              }}
              onPlacementRejected={setActionToast}
              draggedUnitPayload={dragPayload}
            />
          ) : (
            <WarZone3DViewport
              primaryTerrain={roomMeta.primaryTerrain}
              terrainFeatures={roomMeta.terrainFeatures}
              objectives={roomMeta.objectives}
              divisions={visibleDivisions}
              territoryField={EMPTY_TERRITORY_FIELD}
              vectors={combatVectors}
              selectedDivisionIds={selectedUnitIds}
              interactive={roomMeta.phase !== 'finished'}
              interactionMode={interactionMode}
              isPlaying={roomMeta.phase === 'combat'}
              onSelectDivisions={setSelectedUnitIds}
              onMoveDivision={(unitId, x, y) => {
                if (isDeployment) {
                  roomRef.current?.send('update_unit', { unitId, x, y });
                } else if (roomMeta.phase === 'combat') {
                  roomRef.current?.send('live_command', { unitIds: [unitId], waypoints: [{ x, y }] });
                }
              }}
              onSetDivisionWaypoints={(unitId, waypoints) => {
                if (isDeployment) {
                  roomRef.current?.send('update_unit', { unitId, waypoints });
                } else if (roomMeta.phase === 'combat') {
                  roomRef.current?.send('live_command', { unitIds: [unitId], waypoints });
                }
              }}
              draggedUnitPayload={dragPayload}
              clickToPlacePayload={isDeployment ? clickPayload : null}
              onDropUnit={(unitTypeId, _side, quantity, x, y) => {
                setDragPayload(null);
                roomRef.current?.send('deploy_unit', { unitTypeId, quantity, x, y, formation: 'line' });
              }}
              onPlacementRejected={(msg) => {
                setDragPayload(null);
                setActionToast(msg);
              }}
              quality={graphicsQuality}
              era={roomMeta.era}
              regionHint={roomMeta.scenarioTitle || ''}
              deploymentZoneHighlight={isDeployment ? mySide : null}
              enforcedDeploymentSide={isDeployment ? mySide : null}
              fogLastKnown={lastKnownEnemies}
              onWebGLUnavailable={onWebGLUnavailable}
            />
          )}
          </div>

          {/* Selected Unit Inspector during Private Deployment */}
          {isDeployment && primarySel && (
            <div className="p-2.5 rounded-xl bg-charcoal-950 border border-gold/30 flex flex-wrap items-center gap-2 text-xs">
              <Unit3DThumbnail
                unitTypeId={primarySel.unitTypeId}
                category={getUnitById(primarySel.unitTypeId)?.category || 'infantry'}
                side={primarySel.side}
                size={32}
              />
              <span className="font-semibold text-parchment-100">{primarySel.name}</span>
              <select
                value={primarySel.formation || 'line'}
                onChange={(e) =>
                  roomRef.current?.send('update_unit', {
                    unitId: primarySel.id,
                    formation: e.target.value,
                  })
                }
                className="px-2 py-1 rounded bg-charcoal-900 border border-charcoal-700 text-parchment-200"
              >
                {FORMATION_LIST.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  roomRef.current?.send('update_unit', {
                    unitId: primarySel.id,
                    facingDeg: ((primarySel.facingDeg ?? 90) + 45) % 360,
                  })
                }
                className="px-2 py-1 rounded bg-charcoal-800 border border-charcoal-700 text-parchment-200"
              >
                Rotate +45° ({primarySel.facingDeg ?? 90}°)
              </button>
              <button
                type="button"
                onClick={() => roomRef.current?.send('remove_unit', { unitId: primarySel.id })}
                className="ml-auto px-2.5 py-1 rounded bg-red-950/60 text-red-200 border border-red-500/40"
              >
                Remove
              </button>
            </div>
          )}
        </div>

        {/* RIGHT: PRIVATE VISUAL INVENTORY DURING DEPLOYMENT */}
        {isDeployment && (
          <UnitInventoryPanel
            availableUnits={activeEraUnits}
            placementSide={mySide}
            lockedSide={mySide}
            onChangeSide={() => {}}
            selectedUnitId={selectedInvUnitId}
            onSelectUnit={setSelectedInvUnitId}
            stackQuantity={stackQty}
            onChangeQuantity={setStackQty}
            deployedCountsByUnitId={deployedCounts}
            creditMode={roomMeta.creditMode ?? 'unlimited'}
            factionBudgetRemaining={
              (roomMeta.creditMode ?? 'unlimited') === 'unlimited' ? undefined : budgetRemaining
            }
            factionCommanderName={playerName}
            clickToPlaceMode={clickToPlace}
            onToggleClickToPlace={() => setClickToPlace((c) => !c)}
            onQuickDeploy={(u, _s, qty) => {
              let x = mySide === 'red' ? 180 + (privateUnits.length % 3) * 65 : 820 - (privateUnits.length % 3) * 65;
              let y = 110 + ((privateUnits.length * 95) % 380);
              if (u.category === 'naval') {
                const waterPoly = roomMeta.terrainFeatures.find(
                  (f) => (f.kind === 'coast' || f.kind === 'lake') && f.points.length >= 3
                );
                if (waterPoly) {
                  const ys = waterPoly.points.map((p) => p.y);
                  const minY = Math.min(...ys);
                  const maxY = Math.max(...ys);
                  x = mySide === 'red' ? 160 + (privateUnits.length % 3) * 65 : 840 - (privateUnits.length % 3) * 65;
                  y = Math.round(minY + Math.max(35, (maxY - minY) * 0.45));
                }
              }
              roomRef.current?.send('deploy_unit', { unitTypeId: u.id, quantity: qty, x, y, formation: 'line' });
            }}
            onDragUnitStart={setDragPayload}
            onDragUnitEnd={() => setDragPayload(null)}
          />
        )}
      </div>
    </div>
  );
};
