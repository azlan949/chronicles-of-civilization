import { Client, Room } from 'colyseus';
import {
  BattleObjective,
  buildServerTerrainFeatures,
  MAP_HEIGHT,
  MAP_WIDTH,
  Point2D,
  SERVER_UNITS,
  SideId,
  TerrainFeature,
  TerrainType,
  WarZoneEra,
} from './battleCatalog';

export interface ServerDivision {
  id: string;
  name: string;
  side: SideId;
  unitTypeId: string;
  quantity: number;
  x: number;
  y: number;
  waypoints: Point2D[];
  stance: string;
  formation: string;
  facingDeg: number;
  status: string;
  currentIntegrity: number;
  morale: number;
  fatigue: number;
}

export interface CombatVectorMsg {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  side: SideId;
  kind: 'melee' | 'arrow' | 'artillery' | 'retreat';
}

interface PlayerMeta {
  sessionId: string;
  side: SideId;
  playerName: string;
  factionName: string;
  connected: boolean;
  ready: boolean;
}

interface RoomCreateOptions {
  playerName?: string;
  factionName?: string;
  isPrivate?: boolean;
  era?: WarZoneEra;
  primaryTerrain?: TerrainType;
  scenarioTitle?: string;
  fogOfWarEnabled?: boolean;
  creditMode?: 'unlimited' | 'custom';
  budget?: number;
  redBudget?: number;
  blueBudget?: number;
}

const roomCodeRegistry = new Map<string, string>();
export function lookupRoomIdByCode(code: string): string | undefined {
  return roomCodeRegistry.get(code.trim().toUpperCase());
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return roomCodeRegistry.has(code) ? generateRoomCode() : code;
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

function pointInPoly(x: number, y: number, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const inter = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (inter) inside = !inside;
  }
  return inside;
}

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export class WarZoneRoom extends Room {
  maxClients = 2;

  private roomCode = '';
  private isPrivateRoom = true;
  private phase: 'waiting' | 'deployment' | 'countdown' | 'combat' | 'finished' = 'waiting';
  private scenarioTitle = 'Online 1v1 Historical Clash';
  private era: WarZoneEra = 'ancient';
  private primaryTerrain: TerrainType = 'plains';
  private fogOfWarEnabled = true;
  private creditMode: 'unlimited' | 'custom' = 'unlimited';
  private creatorSessionId = '';
  private budgets: Record<SideId, number> = { red: 1500, blue: 1500 };
  private countdownSec = 0;
  private matchTick = 0;

  private terrainFeatures: TerrainFeature[] = [];
  private objectives: BattleObjective[] = [];
  private players = new Map<string, PlayerMeta>();
  private clientBySession = new Map<string, Client>();

  // STRICT SERVER-PRIVATE STORAGE: opponent NEVER sees unsubmitted/private units!
  private privateArmies: Record<SideId, ServerDivision[]> = { red: [], blue: [] };
  private lastKnownBySide: Record<SideId, Map<string, { id: string; name: string; side: SideId; x: number; y: number }>> = {
    red: new Map(),
    blue: new Map(),
  };

  private simTimer: NodeJS.Timeout | null = null;
  private countdownTimer: NodeJS.Timeout | null = null;

  private isNavigableWaterPoint(x: number, y: number): boolean {
    return this.terrainFeatures.some(
      (f) => (f.kind === 'coast' || f.kind === 'lake') && f.points.length >= 3 && pointInPoly(x, y, f.points)
    );
  }

  private hasNavigableWaterMap(): boolean {
    return this.terrainFeatures.some((f) => (f.kind === 'coast' || f.kind === 'lake') && f.points.length >= 3);
  }

  private isUnbridgedRiverPoint(x: number, y: number): boolean {
    for (const f of this.terrainFeatures) {
      if (f.kind !== 'river') continue;
      const hasBridge = f.bridges?.some((br) => dist(x, y, br.x, br.y) <= 24);
      if (hasBridge) continue;
      for (let i = 0; i < f.points.length - 1; i++) {
        if (distToSegment(x, y, f.points[i].x, f.points[i].y, f.points[i + 1].x, f.points[i + 1].y) <= (f.width || 24) * 0.55) {
          return true;
        }
      }
    }
    return false;
  }

  private isPointBlockedByWall(nx: number, ny: number): boolean {
    for (const f of this.terrainFeatures) {
      if (f.kind === 'seawall' && f.points.length >= 2) {
        const halfW = (f.width || 12) * 0.65;
        for (let i = 0; i < f.points.length - 1; i++) {
          if (distToSegment(nx, ny, f.points[i].x, f.points[i].y, f.points[i + 1].x, f.points[i + 1].y) <= halfW) {
            return true;
          }
        }
      }
      if ((f.kind === 'city' || f.kind === 'fortress') && f.points.length >= 3) {
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const p of f.points) {
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        }
        const cy = (minY + maxY) * 0.5;
        const cx = (minX + maxX) * 0.5;
        const inGate =
          ((Math.abs(nx - minX) <= 18 || Math.abs(nx - maxX) <= 18) && Math.abs(ny - cy) <= 34) ||
          ((Math.abs(ny - minY) <= 16 || Math.abs(ny - maxY) <= 16) && Math.abs(nx - cx) <= 22);
        if (inGate) continue;
        const nearHWall = (Math.abs(ny - minY) <= 10 || Math.abs(ny - maxY) <= 10) && nx >= minX - 8 && nx <= maxX + 8;
        const nearVWall = (Math.abs(nx - minX) <= 10 || Math.abs(nx - maxX) <= 10) && ny >= minY - 8 && ny <= maxY + 8;
        if (nearHWall || nearVWall) return true;
      }
    }
    return false;
  }

  onCreate(options: RoomCreateOptions) {
    this.roomCode = generateRoomCode();
    roomCodeRegistry.set(this.roomCode, this.roomId);
    this.isPrivateRoom = options.isPrivate !== false;
    this.era = options.era || 'ancient';
    this.primaryTerrain = options.primaryTerrain || 'plains';
    this.scenarioTitle = options.scenarioTitle || 'Private Online 1v1 Battle';
    this.fogOfWarEnabled = options.fogOfWarEnabled !== false;
    this.creditMode = options.creditMode === 'custom' ? 'custom' : 'unlimited';
    const baseB = Number(options.budget) || 1500;
    const clampB = (v: number) => Math.max(200, Math.min(25000, Math.round(Number.isFinite(v) ? v : baseB)));
    this.budgets = {
      red: clampB(options.redBudget ?? baseB),
      blue: clampB(options.blueBudget ?? baseB),
    };

    if (this.isPrivateRoom) {
      this.setPrivate(true);
    }

    const built = buildServerTerrainFeatures(this.primaryTerrain);
    this.terrainFeatures = built.terrainFeatures;
    this.objectives = built.objectives;

    this.setMetadata({
      roomCode: this.roomCode,
      scenarioTitle: this.scenarioTitle,
      era: this.era,
      primaryTerrain: this.primaryTerrain,
      isPrivate: this.isPrivateRoom,
    });

    this.registerHandlers();
  }

  onJoin(client: Client, options: RoomCreateOptions) {
    const takenRed = Array.from(this.players.values()).some((p) => p.side === 'red');
    const assignedSide: SideId = takenRed ? 'blue' : 'red';
    if (!this.creatorSessionId && assignedSide === 'red') {
      this.creatorSessionId = client.sessionId;
    }

    const meta: PlayerMeta = {
      sessionId: client.sessionId,
      side: assignedSide,
      playerName: (options.playerName || (assignedSide === 'red' ? 'Commander Red' : 'Commander Blue')).slice(0, 32),
      factionName:
        (options.factionName || (assignedSide === 'red' ? 'Red Coalition' : 'Blue Coalition')).slice(0, 40),
      connected: true,
      ready: false,
    };

    this.players.set(client.sessionId, meta);
    this.clientBySession.set(client.sessionId, client);

    if (this.players.size === 2 && this.phase === 'waiting') {
      this.phase = 'deployment';
    }

    // Tell ONLY this player their assigned side & strictly their own private army
    client.send('assigned_player', {
      sessionId: client.sessionId,
      side: assignedSide,
      roomCode: this.roomCode,
    });
    this.sendPrivateArmy(client, assignedSide);
    this.broadcastRoomMeta();
  }

  async onLeave(client: Client, consented: boolean) {
    const p = this.players.get(client.sessionId);
    if (!p) return;
    p.connected = false;
    this.clientBySession.delete(client.sessionId);
    this.broadcastRoomMeta();

    if (!consented && this.phase !== 'finished') {
      try {
        const reconnected = await this.allowReconnection(client, 30);
        p.connected = true;
        this.clientBySession.set(reconnected.sessionId, reconnected);
        reconnected.send('assigned_player', {
          sessionId: reconnected.sessionId,
          side: p.side,
          roomCode: this.roomCode,
        });
        if (this.phase === 'deployment' || this.phase === 'waiting') {
          this.sendPrivateArmy(reconnected, p.side);
        } else if (this.phase === 'combat') {
          this.sendFilteredCombatSnapshot(reconnected, p.side, []);
        }
        this.broadcastRoomMeta();
        return;
      } catch {
        // Reconnection window expired
      }
    }

    if (this.phase === 'combat') {
      const winnerSide: SideId = p.side === 'red' ? 'blue' : 'red';
      this.finishMatch(winnerSide, `${p.playerName} disconnected from match.`);
    }
  }

  onDispose() {
    if (this.simTimer) clearInterval(this.simTimer);
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    roomCodeRegistry.delete(this.roomCode);
  }

  private registerHandlers() {
    this.onMessage('update_config', (client, data: RoomCreateOptions & { playerName?: string; factionName?: string }) => {
      const player = this.players.get(client.sessionId);
      if (!player) return;
      if (data.playerName) player.playerName = String(data.playerName).slice(0, 32);
      if (data.factionName) player.factionName = String(data.factionName).slice(0, 40);

      // Only match creator/host can alter terrain/era/credit settings prior to combat start
      const isCreator = client.sessionId === this.creatorSessionId || (player.side === 'red' && !this.creatorSessionId);
      if (isCreator && (this.phase === 'waiting' || this.phase === 'deployment')) {
        if (data.era) {
          this.era = data.era;
          this.privateArmies = { red: [], blue: [] };
        }
        if (data.primaryTerrain) {
          this.primaryTerrain = data.primaryTerrain;
          const built = buildServerTerrainFeatures(this.primaryTerrain);
          this.terrainFeatures = built.terrainFeatures;
          this.objectives = built.objectives;
        }
        if (data.creditMode === 'unlimited' || data.creditMode === 'custom') {
          this.creditMode = data.creditMode;
        }
        const clampB = (v: number) => Math.max(200, Math.min(25000, Math.round(v)));
        if (typeof data.budget === 'number' && Number.isFinite(data.budget)) {
          const b = clampB(data.budget);
          this.budgets = { red: b, blue: b };
        }
        if (typeof data.redBudget === 'number' && Number.isFinite(data.redBudget)) {
          this.budgets.red = clampB(data.redBudget);
        }
        if (typeof data.blueBudget === 'number' && Number.isFinite(data.blueBudget)) {
          this.budgets.blue = clampB(data.blueBudget);
        }
        if (typeof data.fogOfWarEnabled === 'boolean') this.fogOfWarEnabled = data.fogOfWarEnabled;
        if (data.scenarioTitle) this.scenarioTitle = String(data.scenarioTitle).slice(0, 60);
        for (const pm of this.players.values()) pm.ready = false;
        this.sendAllPrivateArmies();
      } else if (!isCreator && (data.creditMode || data.budget || data.redBudget || data.blueBudget)) {
        client.send('action_error', { reason: 'Only the match creator can modify credit settings.' });
      }
      this.broadcastRoomMeta();
    });

    this.onMessage('deploy_unit', (client, payload: { unitTypeId: string; quantity: number; x: number; y: number; formation?: string }) => {
      const player = this.players.get(client.sessionId);
      if (!player || (this.phase !== 'waiting' && this.phase !== 'deployment') || player.ready) {
        client.send('action_error', { reason: 'Deployment locked or not active.' });
        return;
      }
      const stats = SERVER_UNITS[payload.unitTypeId];
      if (!stats || stats.era !== this.era) {
        client.send('action_error', { reason: 'Unit not valid for selected match era.' });
        return;
      }

      const qty = Math.max(1, Math.min(6, Math.round(Number(payload.quantity) || 1)));
      const spent = this.computeSpentBudget(player.side);
      const sideBudget = this.budgets[player.side];
      if (this.creditMode === 'custom' && spent + stats.cost * qty > sideBudget) {
        client.send('action_error', {
          reason: `Insufficient ${player.side} budget (${stats.cost * qty} pts needed, ${Math.max(0, sideBudget - spent)} left).`,
        });
        return;
      }

      const validation = this.validateServerPlacement(player.side, payload.x, payload.y, stats.category);
      if (!validation.valid) {
        client.send('action_error', { reason: validation.reason });
        return;
      }

      const unit: ServerDivision = {
        id: `srv_${player.side}_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        name: `${player.side === 'red' ? 'Red' : 'Blue'} ${stats.name}`,
        side: player.side,
        unitTypeId: stats.id,
        quantity: qty,
        x: Math.round(payload.x),
        y: Math.round(payload.y),
        waypoints: [],
        stance: 'offensive',
        formation: payload.formation || 'line',
        facingDeg: player.side === 'red' ? 90 : 270,
        status: 'ready',
        currentIntegrity: 100,
        morale: 94,
        fatigue: 0,
      };
      this.privateArmies[player.side].push(unit);
      this.sendPrivateArmy(client, player.side);
    });

    this.onMessage('update_unit', (client, payload: { unitId: string; x?: number; y?: number; facingDeg?: number; formation?: string; stance?: string; waypoints?: Point2D[]; quantity?: number }) => {
      const player = this.players.get(client.sessionId);
      if (!player || (this.phase !== 'waiting' && this.phase !== 'deployment') || player.ready) return;

      const list = this.privateArmies[player.side];
      const target = list.find((u) => u.id === payload.unitId);
      if (!target) return; // Ownership check

      const stats = SERVER_UNITS[target.unitTypeId];
      if (typeof payload.x === 'number' && typeof payload.y === 'number') {
        const chk = this.validateServerPlacement(player.side, payload.x, payload.y, stats.category, target.id);
        if (!chk.valid) {
          client.send('action_error', { reason: chk.reason });
          return;
        }
        target.x = Math.round(payload.x);
        target.y = Math.round(payload.y);
      }
      if (typeof payload.quantity === 'number') {
        const nextQty = Math.max(1, Math.min(6, Math.round(payload.quantity)));
        const delta = (nextQty - target.quantity) * stats.cost;
        if (this.creditMode === 'unlimited' || this.computeSpentBudget(player.side) + delta <= this.budgets[player.side]) {
          target.quantity = nextQty;
        } else {
          client.send('action_error', { reason: 'Quantity exceeds remaining army point budget.' });
        }
      }
      if (typeof payload.facingDeg === 'number') target.facingDeg = ((payload.facingDeg % 360) + 360) % 360;
      if (payload.formation) target.formation = payload.formation;
      if (payload.stance) target.stance = payload.stance;
      if (Array.isArray(payload.waypoints)) {
        target.waypoints = payload.waypoints.slice(0, 8).map((p) => ({
          x: Math.max(25, Math.min(MAP_WIDTH - 25, Math.round(p.x))),
          y: Math.max(25, Math.min(MAP_HEIGHT - 25, Math.round(p.y))),
        }));
      }
      this.sendPrivateArmy(client, player.side);
    });

    this.onMessage('remove_unit', (client, payload: { unitId: string }) => {
      const player = this.players.get(client.sessionId);
      if (!player || (this.phase !== 'waiting' && this.phase !== 'deployment') || player.ready) return;
      this.privateArmies[player.side] = this.privateArmies[player.side].filter((u) => u.id !== payload.unitId);
      this.sendPrivateArmy(client, player.side);
    });

    this.onMessage('confirm_ready', (client, payload: { ready: boolean }) => {
      const player = this.players.get(client.sessionId);
      if (!player || (this.phase !== 'deployment' && this.phase !== 'waiting')) return;

      if (payload.ready && this.privateArmies[player.side].length === 0) {
        client.send('action_error', { reason: 'Deploy at least 1 division before confirming ready.' });
        return;
      }
      if (payload.ready && this.creditMode === 'custom' && this.computeSpentBudget(player.side) > this.budgets[player.side]) {
        client.send('action_error', { reason: 'Army exceeds configured point budget.' });
        return;
      }
      player.ready = Boolean(payload.ready);
      this.broadcastRoomMeta();

      const allPlayers = Array.from(this.players.values());
      if (allPlayers.length === 2 && allPlayers.every((p) => p.ready && p.connected)) {
        this.startMatchCountdown();
      }
    });

    this.onMessage('live_command', (client, payload: { unitIds: string[]; stance?: string; formation?: string; waypoints?: Point2D[] }) => {
      const player = this.players.get(client.sessionId);
      if (!player || this.phase !== 'combat') return;

      const myArmy = this.privateArmies[player.side];
      const idSet = new Set(payload.unitIds || []);
      for (const u of myArmy) {
        if (!idSet.has(u.id) || u.currentIntegrity <= 0) continue;
        if (payload.stance) u.stance = payload.stance;
        if (payload.formation) u.formation = payload.formation;
        if (Array.isArray(payload.waypoints)) {
          u.waypoints = payload.waypoints.slice(0, 6).map((w) => ({
            x: Math.max(25, Math.min(MAP_WIDTH - 25, Math.round(w.x))),
            y: Math.max(25, Math.min(MAP_HEIGHT - 25, Math.round(w.y))),
          }));
        }
      }
    });
  }

  private computeSpentBudget(side: SideId): number {
    return this.privateArmies[side].reduce(
      (sum, d) => sum + (SERVER_UNITS[d.unitTypeId]?.cost || 100) * d.quantity,
      0
    );
  }

  private validateServerPlacement(
    side: SideId,
    x: number,
    y: number,
    category: string,
    ignoreId?: string
  ): { valid: boolean; reason: string } {
    if (x < 30 || x > MAP_WIDTH - 30 || y < 30 || y > MAP_HEIGHT - 30) {
      return { valid: false, reason: 'Outside battlefield borders.' };
    }
    if (side === 'red' && x > 430) {
      return { valid: false, reason: 'Red must deploy inside Western deployment zone (x ≤ 430).' };
    }
    if (side === 'blue' && x < 570) {
      return { valid: false, reason: 'Blue must deploy inside Eastern deployment zone (x ≥ 570).' };
    }

    if (category !== 'air' && this.isPointBlockedByWall(x, y)) {
      return { valid: false, reason: 'Blocked: Solid fortress wall or seawall (deploy at gatehouse or open ground).' };
    }
    for (const f of this.terrainFeatures) {
      if (category !== 'air' && f.terrain === 'mountains' && f.points.length >= 3 && pointInPoly(x, y, f.points)) {
        return { valid: false, reason: 'Blocked: Impassable mountain peaks.' };
      }
    }

    const inWater = this.isNavigableWaterPoint(x, y);
    const inRiver = this.isUnbridgedRiverPoint(x, y);
    if (category === 'naval') {
      if (!this.hasNavigableWaterMap()) {
        return { valid: false, reason: 'Blocked: Naval fleets require a coastal or lake theater.' };
      }
      if (!inWater) {
        return { valid: false, reason: 'Blocked: Naval vessels must deploy strictly inside navigable sea or lake waters.' };
      }
    } else if (category !== 'air' && (inWater || inRiver)) {
      return { valid: false, reason: 'Blocked: Deep water is impassable for land forces.' };
    }

    const overlap = this.privateArmies[side].find((d) => d.id !== ignoreId && dist(x, y, d.x, d.y) < 25);
    if (overlap) {
      return { valid: false, reason: `Blocked: Overlaps ${overlap.name}` };
    }
    return { valid: true, reason: 'Valid' };
  }

  private startMatchCountdown() {
    if (this.phase === 'countdown' || this.phase === 'combat') return;
    this.phase = 'countdown';
    this.countdownSec = 3;
    this.broadcastRoomMeta();

    this.countdownTimer = setInterval(() => {
      this.countdownSec--;
      if (this.countdownSec <= 0) {
        if (this.countdownTimer) clearInterval(this.countdownTimer);
        this.countdownTimer = null;
        this.beginCombatLoop();
      } else {
        this.broadcastRoomMeta();
      }
    }, 1000);
  }

  private beginCombatLoop() {
    this.phase = 'combat';
    this.matchTick = 0;
    this.broadcastRoomMeta();

    for (const [sid, player] of this.players.entries()) {
      const cl = this.clientBySession.get(sid);
      if (cl) this.sendFilteredCombatSnapshot(cl, player.side, []);
    }

    this.simTimer = setInterval(() => {
      this.stepAuthoritativeCombat();
    }, 200);
  }

  private stepAuthoritativeCombat() {
    this.matchTick++;
    const allUnits = [...this.privateArmies.red, ...this.privateArmies.blue];
    const vectors: CombatVectorMsg[] = [];

    // 1. Movement Phase (fixed-step authoritative displacement)
    for (const u of allUnits) {
      if (u.currentIntegrity <= 0) {
        u.status = 'routed';
        continue;
      }
      const stats = SERVER_UNITS[u.unitTypeId];
      if (!stats) continue;

      const enemies = allUnits.filter((e) => e.side !== u.side && e.currentIntegrity > 0);
      let target: Point2D = { x: u.x, y: u.y };

      if (u.waypoints.length > 0) {
        target = u.waypoints[0];
      } else if (u.stance === 'retreat_regroup' || u.stance === 'withdraw' || u.morale < 22) {
        target = { x: u.side === 'red' ? 50 : MAP_WIDTH - 50, y: u.y };
        u.status = 'retreating';
      } else if (u.stance === 'defensive' || u.stance === 'hold_position') {
        const near = enemies.find((e) => dist(u.x, u.y, e.x, e.y) <= 130);
        target = near ? { x: near.x, y: near.y } : { x: u.x, y: u.y };
        u.status = 'defending';
      } else if (enemies.length > 0) {
        const nearest = [...enemies].sort((a, b) => dist(u.x, u.y, a.x, a.y) - dist(u.x, u.y, b.x, b.y))[0];
        if (stats.isArtillery && dist(u.x, u.y, nearest.x, nearest.y) <= stats.range * 72) {
          target = { x: u.x, y: u.y };
          u.status = 'engaging';
        } else {
          target = { x: nearest.x, y: nearest.y };
          u.status = u.stance.startsWith('flank') ? 'flanking' : 'advancing';
        }
      }

      // Smooth continuous multi-waypoint traversal + wall/mountain sliding (zero stutter on corner turns)
      let remStep = 5.5 + stats.movement * 3.8; // scaled cleanly for 200ms server tick
      for (let hop = 0; hop < 3 && remStep > 0.5; hop++) {
        const curTarget =
          u.waypoints.length > 0 ? u.waypoints[0] : target;
        const d = dist(u.x, u.y, curTarget.x, curTarget.y);
        if (d <= 6) {
          if (u.waypoints.length > 0) {
            u.waypoints.shift();
            continue;
          }
          break;
        }
        const ratio = Math.min(1, remStep / d);
        const nx = Math.max(28, Math.min(MAP_WIDTH - 28, u.x + (curTarget.x - u.x) * ratio));
        const ny = Math.max(28, Math.min(MAP_HEIGHT - 28, u.y + (curTarget.y - u.y) * ratio));
        const isPosBlocked = (tx: number, ty: number) => {
          if (stats.category === 'air') return false;
          if (this.isPointBlockedByWall(tx, ty)) return true;
          if (this.terrainFeatures.some((f) => f.terrain === 'mountains' && pointInPoly(tx, ty, f.points))) {
            return true;
          }
          if (stats.category === 'naval') {
            return !this.isNavigableWaterPoint(tx, ty);
          }
          return this.isNavigableWaterPoint(tx, ty) || this.isUnbridgedRiverPoint(tx, ty);
        };
        const blocked = isPosBlocked(nx, ny);
        if (!blocked) {
          const moved = dist(u.x, u.y, nx, ny);
          u.x = Math.round(nx * 10) / 10;
          u.y = Math.round(ny * 10) / 10;
          remStep = Math.max(0, remStep - moved);
        } else {
          if (!isPosBlocked(nx, u.y) && Math.abs(nx - u.x) > 0.5) {
            u.x = Math.round(nx * 10) / 10;
          } else if (!isPosBlocked(u.x, ny) && Math.abs(ny - u.y) > 0.5) {
            u.y = Math.round(ny * 10) / 10;
          }
          break;
        }
        if (u.waypoints.length > 0 && dist(u.x, u.y, u.waypoints[0].x, u.waypoints[0].y) <= 14) {
          u.waypoints.shift();
        } else {
          break;
        }
      }

      for (const obj of this.objectives) {
        if (dist(u.x, u.y, obj.x, obj.y) <= obj.radius + 12) {
          const enemyNear = enemies.some((e) => dist(e.x, e.y, obj.x, obj.y) <= obj.radius + 16);
          if (!enemyNear) obj.owner = u.side;
        }
      }
    }

    // 2. Combat Exchange Phase (every 3rd tick = 600ms combat pulse for clean readability)
    if (this.matchTick % 3 === 0) {
      for (const att of allUnits) {
        if (att.currentIntegrity <= 0) continue;
        const uAtt = SERVER_UNITS[att.unitTypeId];
        if (!uAtt) continue;
        const maxR = uAtt.range <= 1 ? 76 : uAtt.range * 74;
        const enemies = allUnits
          .filter((e) => e.side !== att.side && e.currentIntegrity > 0 && dist(att.x, att.y, e.x, e.y) <= maxR)
          .sort((a, b) => dist(att.x, att.y, a.x, a.y) - dist(att.x, att.y, b.x, b.y));
        if (enemies.length === 0) continue;

        const def = enemies[0];
        const uDef = SERVER_UNITS[def.unitTypeId];
        if (!uDef) continue;

        att.status = 'engaging';
        let fortMult = 1.0;
        for (const f of this.terrainFeatures) {
          if (
            (f.kind === 'fortress' ||
              f.kind === 'city' ||
              f.kind === 'watchtower' ||
              f.kind === 'harbor' ||
              f.kind === 'siege_camp' ||
              f.kind === 'trench') &&
            f.points.length >= 3 &&
            pointInPoly(def.x, def.y, f.points)
          ) {
            const b = f.defenseBonus ?? (f.kind === 'fortress' ? 1.28 : f.kind === 'city' ? 1.24 : 1.18);
            if (b > fortMult) fortMult = b;
          }
        }
        const attPow = uAtt.attack * att.quantity * (att.currentIntegrity / 100);
        const defPow = uDef.defense * def.quantity * (def.currentIntegrity / 100) * fortMult;
        const ratio = Math.max(0.4, Math.min(2.4, attPow / Math.max(10, defPow)));
        const dmg = Math.round(8 * ratio);
        def.currentIntegrity = Math.max(0, def.currentIntegrity - dmg);
        def.morale = Math.max(5, def.morale - Math.round(dmg * 0.4));
        if (def.currentIntegrity === 0) def.status = 'routed';

        vectors.push({
          fromX: att.x,
          fromY: att.y,
          toX: def.x,
          toY: def.y,
          side: att.side,
          kind: uAtt.isArtillery ? 'artillery' : uAtt.range > 1 ? 'arrow' : 'melee',
        });
      }
    }

    // Broadcast per-player filtered snapshots (Fog of War enforced server-side!)
    for (const [sid, player] of this.players.entries()) {
      const cl = this.clientBySession.get(sid);
      if (cl) this.sendFilteredCombatSnapshot(cl, player.side, vectors);
    }

    // Check Victory Conditions
    const redAlive = this.privateArmies.red.some((d) => d.currentIntegrity > 0);
    const blueAlive = this.privateArmies.blue.some((d) => d.currentIntegrity > 0);
    if (!redAlive || !blueAlive || this.matchTick >= 150) {
      const winner: SideId | 'draw' =
        redAlive && !blueAlive
          ? 'red'
          : blueAlive && !redAlive
          ? 'blue'
          : 'draw';
      const reason =
        !redAlive || !blueAlive
          ? 'Opposing forces routed from the battlefield.'
          : 'Match time limit reached.';
      this.finishMatch(winner, reason);
    }
  }

  private isEnemyVisibleToSide(enemy: ServerDivision, friendlySide: SideId): boolean {
    if (!this.fogOfWarEnabled) return true;
    const friendlies = this.privateArmies[friendlySide];
    const enemyInForest = this.terrainFeatures.some(
      (f) => f.terrain === 'forest' && pointInPoly(enemy.x, enemy.y, f.points)
    );

    for (const f of friendlies) {
      if (f.currentIntegrity <= 0) continue;
      const stats = SERVER_UNITS[f.unitTypeId];
      let los = stats?.sightRange || 220;
      const friendlyOnHill = this.terrainFeatures.some(
        (feat) => feat.terrain === 'hills' && pointInPoly(f.x, f.y, feat.points)
      );
      if (friendlyOnHill) los *= 1.25;
      if (enemyInForest) los *= 0.65;
      if (dist(f.x, f.y, enemy.x, enemy.y) <= los) return true;
    }
    return false;
  }

  private sendFilteredCombatSnapshot(client: Client, viewerSide: SideId, allVectors: CombatVectorMsg[]) {
    const enemySide: SideId = viewerSide === 'red' ? 'blue' : 'red';
    const myUnits = this.privateArmies[viewerSide];
    const visibleEnemies: ServerDivision[] = [];
    const lkMap = this.lastKnownBySide[viewerSide];

    for (const en of this.privateArmies[enemySide]) {
      if (en.currentIntegrity <= 0) {
        lkMap.delete(en.id);
        continue;
      }
      if (this.isEnemyVisibleToSide(en, viewerSide)) {
        visibleEnemies.push(en);
        lkMap.set(en.id, { id: en.id, name: en.name, side: en.side, x: en.x, y: en.y });
      }
    }

    const lastKnownEnemies = Array.from(lkMap.values()).filter(
      (lk) => !visibleEnemies.some((ve) => ve.id === lk.id)
    );

    // Filter combat vectors so opponent hidden positions aren't leaked through trajectories
    const visibleEnemyIds = new Set(visibleEnemies.map((e) => e.id));
    const filteredVectors = allVectors.filter((v) => {
      if (v.side === viewerSide) return true;
      return visibleEnemies.some((e) => Math.hypot(e.x - v.fromX, e.y - v.fromY) < 25) ||
        myUnits.some((m) => Math.hypot(m.x - v.toX, m.y - v.toY) < 40);
    });

    client.send('battle_snapshot', {
      tick: this.matchTick,
      units: [...myUnits, ...visibleEnemies],
      lastKnownEnemies,
      objectives: this.objectives,
      vectors: filteredVectors,
      fogActive: this.fogOfWarEnabled,
      hiddenEnemyCount: this.privateArmies[enemySide].filter((e) => e.currentIntegrity > 0).length - visibleEnemyIds.size,
    });
  }

  private finishMatch(winner: SideId | 'draw', reason: string) {
    if (this.phase === 'finished') return;
    if (this.simTimer) clearInterval(this.simTimer);
    this.simTimer = null;
    this.phase = 'finished';

    // Reveal full post-match armies & final score only AFTER match completes
    this.broadcast('match_finished', {
      winner,
      reason,
      redRemaining: this.privateArmies.red.filter((d) => d.currentIntegrity > 0).length,
      blueRemaining: this.privateArmies.blue.filter((d) => d.currentIntegrity > 0).length,
      objectives: this.objectives,
    });
    this.broadcastRoomMeta();
  }

  private sendPrivateArmy(client: Client, side: SideId) {
    const spent = this.computeSpentBudget(side);
    client.send('private_army', {
      side,
      units: this.privateArmies[side],
      creditMode: this.creditMode,
      budget: this.budgets[side],
      budgetSpent: spent,
      budgetRemaining: this.creditMode === 'unlimited' ? 999999 : this.budgets[side] - spent,
    });
  }

  private sendAllPrivateArmies() {
    for (const [sid, p] of this.players.entries()) {
      const cl = this.clientBySession.get(sid);
      if (cl) this.sendPrivateArmy(cl, p.side);
    }
  }

  private broadcastRoomMeta() {
    this.broadcast('room_meta', {
      roomId: this.roomId,
      roomCode: this.roomCode,
      isPrivate: this.isPrivateRoom,
      phase: this.phase,
      scenarioTitle: this.scenarioTitle,
      era: this.era,
      primaryTerrain: this.primaryTerrain,
      fogOfWarEnabled: this.fogOfWarEnabled,
      creditMode: this.creditMode,
      creatorSessionId: this.creatorSessionId,
      budget: this.budgets.red,
      budgets: this.budgets,
      countdownSec: this.countdownSec,
      terrainFeatures: this.terrainFeatures,
      objectives: this.objectives,
      players: Array.from(this.players.values()),
    });
  }
}
