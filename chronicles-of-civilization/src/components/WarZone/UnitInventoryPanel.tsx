import React, { useMemo, useState } from 'react';
import type { SideId, WarZoneUnitType } from '../../types/warzone';
import { Unit3DThumbnail } from './three/Unit3DThumbnail';

export interface DragUnitPayload {
  unitTypeId: string;
  side: SideId;
  quantity: number;
}

export interface UnitInventoryPanelProps {
  availableUnits: WarZoneUnitType[];
  placementSide: SideId;
  onChangeSide: (side: SideId) => void;
  selectedUnitId: string | null;
  onSelectUnit: (unitId: string) => void;
  stackQuantity: number;
  onChangeQuantity: (qty: number) => void;
  onQuickDeploy: (unit: WarZoneUnitType, side: SideId, quantity: number) => void;
  onDragUnitStart?: (payload: DragUnitPayload) => void;
  onDragUnitEnd?: () => void;
  deployedCountsByUnitId?: Record<string, number>;
  factionBudgetRemaining?: number;
  creditMode?: 'unlimited' | 'custom';
  factionCommanderName?: string;
  lockedSide?: SideId;
  clickToPlaceMode?: boolean;
  onToggleClickToPlace?: () => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  infantry: 'INF',
  spearmen: 'PIK',
  ranged: 'ARC',
  cavalry: 'CAV',
  elephants: 'ELP',
  chariots: 'CHR',
  siege: 'SIE',
  artillery: 'ART',
  naval: 'NAV',
  armor: 'TNK',
  air: 'AIR',
};

export const UnitInventoryPanel: React.FC<UnitInventoryPanelProps> = ({
  availableUnits,
  placementSide,
  onChangeSide,
  selectedUnitId,
  onSelectUnit,
  stackQuantity,
  onChangeQuantity,
  onQuickDeploy,
  onDragUnitStart,
  onDragUnitEnd,
  deployedCountsByUnitId = {},
  factionBudgetRemaining,
  creditMode = 'unlimited',
  factionCommanderName,
  lockedSide,
  clickToPlaceMode = false,
  onToggleClickToPlace,
}) => {
  const [hoveredUnitId, setHoveredUnitId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const categories = useMemo(() => {
    const set = new Set(availableUnits.map((u) => u.category));
    return ['all', ...Array.from(set)];
  }, [availableUnits]);

  const filteredUnits = useMemo(
    () =>
      categoryFilter === 'all'
        ? availableUnits
        : availableUnits.filter((u) => u.category === categoryFilter),
    [availableUnits, categoryFilter]
  );

  const inspectedUnit = useMemo(() => {
    const id = hoveredUnitId || selectedUnitId || filteredUnits[0]?.id;
    return availableUnits.find((u) => u.id === id) ?? filteredUnits[0] ?? null;
  }, [hoveredUnitId, selectedUnitId, filteredUnits, availableUnits]);

  return (
    <div
      className="w-full xl:w-[300px] border-t xl:border-t-0 xl:border-l border-charcoal-800 bg-charcoal-950/90 p-2.5 flex flex-col gap-2.5 overflow-y-auto max-h-80 xl:max-h-none shrink-0 text-xs"
      data-testid="warzone-unit-inventory"
    >
      {/* Header + Faction Toggle */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="text-[10px] uppercase font-serif text-[#E6EAF0] font-bold tracking-wider block">
            Military Inventory ({filteredUnits.length})
          </span>
          <span className="text-[10px] text-parchment-500">
            Drag onto map or click slot to deploy
          </span>
        </div>

        {!lockedSide ? (
          <div className="flex rounded-lg bg-charcoal-900 border border-charcoal-700 p-0.5 text-[10px] shrink-0">
            <button
              type="button"
              onClick={() => onChangeSide('red')}
              className={`px-2 py-1 rounded font-semibold transition-colors ${
                placementSide === 'red'
                  ? 'bg-red-700 text-white shadow'
                  : 'text-parchment-400 hover:text-parchment-100'
              }`}
            >
              Red Force
            </button>
            <button
              type="button"
              onClick={() => onChangeSide('blue')}
              className={`px-2 py-1 rounded font-semibold transition-colors ${
                placementSide === 'blue'
                  ? 'bg-blue-700 text-white shadow'
                  : 'text-parchment-400 hover:text-parchment-100'
              }`}
            >
              Blue Force
            </button>
          </div>
        ) : (
          <span
            className={`px-2 py-1 rounded font-semibold text-[10px] border ${
              lockedSide === 'red'
                ? 'bg-red-950/70 text-red-200 border-red-500/40'
                : 'bg-blue-950/70 text-blue-200 border-blue-500/40'
            }`}
          >
            {lockedSide === 'red' ? 'Red Army Only' : 'Blue Army Only'}
          </span>
        )}
      </div>

      {/* Commander & Supply Bar + Stack Size */}
      <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-charcoal-900/90 border border-charcoal-800 text-[10px]">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              placementSide === 'red' ? 'bg-red-500' : 'bg-blue-500'
            }`}
          />
          <span className="text-parchment-300 truncate" title={factionCommanderName || 'Field Commander'}>
            Cmdr: <strong className="text-parchment-100">{factionCommanderName || 'Commander'}</strong>
          </span>
          {typeof factionBudgetRemaining === 'number' && (
            <span className="text-amber-300 font-mono shrink-0">· {factionBudgetRemaining} pts</span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span className="text-parchment-500 uppercase text-[9px]">Stack:</span>
          {[1, 2, 4, 6].map((qty) => (
            <button
              key={qty}
              type="button"
              onClick={() => onChangeQuantity(qty)}
              className={`px-1.5 py-0.5 rounded font-mono text-[10px] border transition-colors ${
                stackQuantity === qty
                  ? 'bg-amber-600/30 border-gold text-gold font-bold'
                  : 'bg-charcoal-950 border-charcoal-700 text-parchment-400 hover:text-parchment-100'
              }`}
              title={`Deploy ×${qty} formations per drop`}
            >
              ×{qty}
            </button>
          ))}
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-1 flex-wrap">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-2 py-0.5 rounded text-[10px] uppercase border transition-colors ${
              categoryFilter === cat
                ? 'bg-gold/20 border-gold text-gold font-semibold'
                : 'bg-charcoal-900 border-charcoal-800 text-parchment-400 hover:border-charcoal-700'
            }`}
          >
            {cat === 'all' ? 'All' : cat}
          </button>
        ))}
      </div>

      {/* Minecraft-Style Visual Inventory Slot Grid */}
      <div className="grid grid-cols-3 gap-1.5" role="listbox" aria-label="Military unit inventory">
        {filteredUnits.map((unit) => {
          const isSelected = selectedUnitId === unit.id;
          const deployedQty = deployedCountsByUnitId[unit.id] ?? 0;
          const totalCost = unit.cost * stackQuantity;
          const canAfford =
            creditMode === 'unlimited' ||
            typeof factionBudgetRemaining !== 'number' ||
            factionBudgetRemaining >= totalCost;

          return (
            <div
              key={unit.id}
              role="option"
              aria-selected={isSelected}
              tabIndex={0}
              draggable={canAfford}
              data-unit-id={unit.id}
              data-insufficient-budget={!canAfford ? 'true' : 'false'}
              onClick={() => onSelectUnit(unit.id)}
              onMouseEnter={() => setHoveredUnitId(unit.id)}
              onMouseLeave={() => setHoveredUnitId((cur) => (cur === unit.id ? null : cur))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectUnit(unit.id);
                }
              }}
              onDragStart={(e) => {
                onSelectUnit(unit.id);
                const payload: DragUnitPayload = {
                  unitTypeId: unit.id,
                  side: placementSide,
                  quantity: stackQuantity,
                };
                try {
                  e.dataTransfer.setData('application/x-warzone-unit', JSON.stringify(payload));
                  e.dataTransfer.setData('text/plain', unit.name);
                  e.dataTransfer.effectAllowed = 'copy';
                } catch {
                  // Ignore synthetic drag environments without DataTransfer mutability
                }
                onDragUnitStart?.(payload);
              }}
              onDragEnd={() => onDragUnitEnd?.()}
              title={`${unit.name} — ATK ${unit.attack} · DEF ${unit.defense} · MOV ${unit.movement} · Cost ${unit.cost}\nDrag onto battlefield to deploy ×${stackQuantity}`}
              className={`group relative flex flex-col items-center justify-between p-1.5 rounded-lg border-2 select-none transition-all ${
                canAfford ? 'cursor-grab active:cursor-grabbing' : 'cursor-not-allowed'
              } ${
                isSelected
                  ? placementSide === 'red'
                    ? 'bg-red-950/45 border-red-400 shadow-[inset_0_0_10px_rgba(239,68,68,0.28)]'
                    : 'bg-blue-950/45 border-blue-400 shadow-[inset_0_0_10px_rgba(59,130,246,0.28)]'
                  : !canAfford
                  ? 'bg-[#1f1315] border-red-800/70'
                  : 'bg-[#17171f] border-[#2e303f] hover:border-amber-400/70 hover:bg-[#1e1f2c]'
              } ${!canAfford ? 'opacity-65' : ''}`}
            >
              {/* Top corner badges */}
              <div className="w-full flex items-center justify-between text-[9px] leading-none px-0.5">
                <span className="font-mono font-bold text-parchment-400">
                  {CATEGORY_LABELS[unit.category] ?? unit.category.slice(0, 3).toUpperCase()}
                </span>
                <span
                  className={`font-mono ${
                    creditMode === 'unlimited'
                      ? 'text-emerald-300 font-bold'
                      : canAfford
                      ? 'text-amber-300'
                      : 'text-red-400 font-bold'
                  }`}
                >
                  {creditMode === 'unlimited' ? '∞' : totalCost}
                </span>
              </div>

              {/* Crisp 3D Model Preview */}
              <div className="my-0.5 transition-transform group-hover:scale-110">
                <Unit3DThumbnail
                  unitTypeId={unit.id}
                  category={unit.category}
                  side={placementSide}
                  size={42}
                />
              </div>

              {/* Unit short name */}
              <div className="w-full text-center text-[10px] leading-tight text-parchment-100 font-medium truncate px-0.5">
                {unit.name.split('/')[0].split('&')[0].trim()}
              </div>

              {/* Minecraft-style corner stack count */}
              {deployedQty > 0 && (
                <span
                  className="absolute -bottom-1 -right-1 px-1 py-0.5 rounded bg-charcoal-950 border border-gold/70 text-[9px] font-mono font-bold text-gold leading-none shadow"
                  title={`${deployedQty} deployed on field`}
                >
                  {deployedQty}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Live Hover / Selected Unit Inspector Card */}
      {inspectedUnit && (
        <div
          className="mt-auto p-2.5 rounded-xl bg-charcoal-900 border border-charcoal-700/90 space-y-2"
          data-testid="inventory-tooltip-card"
        >
          <div className="flex items-start gap-2.5">
            <div className="p-1 rounded-lg bg-charcoal-950 border border-charcoal-800 shrink-0">
              <Unit3DThumbnail
                unitTypeId={inspectedUnit.id}
                category={inspectedUnit.category}
                side={placementSide}
                size={46}
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <span className="font-semibold text-parchment-100 text-xs truncate">
                  {inspectedUnit.name}
                </span>
                <span className="text-[10px] font-mono text-gold shrink-0">
                  {creditMode === 'unlimited' ? '∞ Unlimited' : `${inspectedUnit.cost * stackQuantity} pts`}
                </span>
              </div>
              <div className="text-[10px] text-parchment-400">
                {inspectedUnit.historicalAvailability} · ~{inspectedUnit.abstractStrength.toLocaleString()} troops/unit
              </div>
            </div>
          </div>

          <p className="text-[11px] text-parchment-300 leading-snug">{inspectedUnit.description}</p>

          <div className="grid grid-cols-4 gap-1 text-center font-mono text-[10px]">
            <div className="px-1.5 py-1 rounded bg-charcoal-950 border border-charcoal-800">
              <div className="text-[9px] text-parchment-500">ATK</div>
              <div className="text-red-300 font-bold">{inspectedUnit.attack}</div>
            </div>
            <div className="px-1.5 py-1 rounded bg-charcoal-950 border border-charcoal-800">
              <div className="text-[9px] text-parchment-500">DEF</div>
              <div className="text-blue-300 font-bold">{inspectedUnit.defense}</div>
            </div>
            <div className="px-1.5 py-1 rounded bg-charcoal-950 border border-charcoal-800">
              <div className="text-[9px] text-parchment-500">SPD</div>
              <div className="text-emerald-300 font-bold">{inspectedUnit.movement}</div>
            </div>
            <div className="px-1.5 py-1 rounded bg-charcoal-950 border border-charcoal-800">
              <div className="text-[9px] text-parchment-500">RNG</div>
              <div className="text-amber-300 font-bold">{inspectedUnit.range}</div>
            </div>
          </div>

          <div className="flex gap-1.5">
            {onToggleClickToPlace && (
              <button
                type="button"
                onClick={onToggleClickToPlace}
                className={`px-2.5 py-1.5 rounded-lg font-semibold text-[11px] border transition-colors shrink-0 ${
                  clickToPlaceMode
                    ? 'bg-emerald-600 text-white border-emerald-400 shadow'
                    : 'bg-charcoal-950 border-charcoal-700 text-parchment-300 hover:border-gold/40'
                }`}
                title="Accessibility fallback: select unit & click 3D ground to place"
              >
                {clickToPlaceMode ? 'Click Terrain: ON' : 'Click-to-Place'}
              </button>
            )}
            <button
              type="button"
              disabled={
                typeof factionBudgetRemaining === 'number' &&
                factionBudgetRemaining < inspectedUnit.cost * stackQuantity
              }
              onClick={() => onQuickDeploy(inspectedUnit, placementSide, stackQuantity)}
              className={`flex-1 py-1.5 px-3 rounded-lg font-semibold text-xs transition-colors border disabled:opacity-45 disabled:cursor-not-allowed ${
                placementSide === 'red'
                  ? 'bg-red-700/85 hover:bg-red-600 text-white border-red-400/50'
                  : 'bg-blue-700/85 hover:bg-blue-600 text-white border-blue-400/50'
              }`}
            >
              {typeof factionBudgetRemaining === 'number' &&
              factionBudgetRemaining < inspectedUnit.cost * stackQuantity
                ? `Budget Insufficient (${inspectedUnit.cost * stackQuantity} pts, need ${inspectedUnit.cost * stackQuantity - Math.max(0, factionBudgetRemaining)} more)`
                : `Deploy ×${stackQuantity} ${inspectedUnit.name.split('/')[0].trim()} (${placementSide === 'red' ? 'Red' : 'Blue'})`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
