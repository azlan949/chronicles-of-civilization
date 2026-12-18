import React from 'react';
import type { SideId, UnitCategory } from '../../types/warzone';

export interface UnitSpriteProps {
  unitTypeId?: string;
  category: UnitCategory;
  side?: SideId;
  size?: number;
  className?: string;
}

const FACTION_PALETTE: Record<SideId, { primary: string; trim: string; accent: string; glow: string }> = {
  red: {
    primary: '#dc2626',
    trim: '#fecaca',
    accent: '#fbbf24',
    glow: 'rgba(220,38,38,0.28)',
  },
  blue: {
    primary: '#2563eb',
    trim: '#bfdbfe',
    accent: '#93c5fd',
    glow: 'rgba(37,99,235,0.28)',
  },
};

function resolveSpriteKey(unitTypeId: string | undefined, category: UnitCategory): string {
  const id = (unitTypeId ?? '').toLowerCase();
  if (id.includes('elephant') || category === 'elephants') return 'elephants';
  if (id.includes('chariot') || category === 'chariots') return 'chariots';
  if (id.includes('horse_archers')) return 'horse_archers';
  if (id.includes('knights') || id.includes('cuirassiers')) return 'heavy_cavalry';
  if (category === 'cavalry') return 'cavalry';
  if (id.includes('longbowmen')) return 'longbow';
  if (category === 'ranged') return 'archers';
  if (id.includes('musketeers') || id === 'modern_infantry') return 'musket_rifle';
  if (id.includes('heavy_infantry') || id === 'ancient_infantry') return 'heavy_infantry';
  if (category === 'infantry') return 'infantry';
  if (category === 'spearmen') return 'spearmen';
  if (id.includes('siege_cannon') || id === 'modern_artillery') return 'heavy_cannon';
  if (category === 'artillery') return 'field_cannon';
  if (id.includes('trebuchet')) return 'trebuchet';
  if (category === 'siege') return 'siege';
  if (category === 'naval') return 'naval';
  if (category === 'armor') return 'armor';
  if (category === 'air') return 'air';
  return 'infantry';
}

/**
 * Custom recognizable military silhouette SVGs for every unit class in War Zone.
 * Faction color accents clearly distinguish Red vs Blue armies.
 */
export const UnitSprite: React.FC<UnitSpriteProps> = ({
  unitTypeId,
  category,
  side = 'red',
  size = 40,
  className = '',
}) => {
  const pal = FACTION_PALETTE[side];
  const key = resolveSpriteKey(unitTypeId, category);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Subtle ground shadow */}
      <ellipse cx="24" cy="41.5" rx="14" ry="2.8" fill={pal.glow} />

      {key === 'heavy_infantry' && (
        <g>
          {/* Crested helmet */}
          <path d="M19 8 C22 5, 27 5, 29 9 L26 11 L20 11 Z" fill={pal.accent} />
          <circle cx="24" cy="14" r="4.5" fill="#e5e7eb" stroke="#1f2937" strokeWidth="1.2" />
          {/* Armored torso */}
          <rect x="18" y="19" width="12" height="13" rx="2.5" fill={pal.primary} stroke="#e5e7eb" strokeWidth="1.2" />
          {/* Legs */}
          <path d="M21 32 L19 40 M27 32 L29 40" stroke="#cbd5e1" strokeWidth="2.6" strokeLinecap="round" />
          {/* Tower/scutum shield */}
          <path d="M10 17 L18 17 L18 33 C14 35, 11 33, 10 31 Z" fill={pal.primary} stroke={pal.accent} strokeWidth="1.4" />
          <line x1="14" y1="19" x2="14" y2="32" stroke={pal.accent} strokeWidth="1.4" />
          {/* Raised blade */}
          <path d="M31 24 L38 11 L39.5 12.5 L33 26 Z" fill="#f8fafc" stroke="#1f2937" strokeWidth="0.9" />
          <line x1="30" y1="24" x2="34.5" y2="26.5" stroke={pal.accent} strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {key === 'infantry' && (
        <g>
          <circle cx="23" cy="13" r="4.2" fill="#e5e7eb" stroke="#1f2937" strokeWidth="1.2" />
          <path d="M18.5 11.5 C21 8.5, 25 8.5, 27.5 11.5" fill="#9ca3af" />
          <rect x="18" y="18" width="10" height="13" rx="2" fill={pal.primary} stroke="#cbd5e1" strokeWidth="1.2" />
          <path d="M20.5 31 L18.5 40 M25.5 31 L27.5 40" stroke="#d1d5db" strokeWidth="2.5" strokeLinecap="round" />
          {/* Round buckler shield */}
          <circle cx="14.5" cy="24.5" r="5.5" fill={pal.primary} stroke={pal.accent} strokeWidth="1.5" />
          <circle cx="14.5" cy="24.5" r="1.6" fill={pal.accent} />
          {/* Short sword */}
          <path d="M29 24 L37 14" stroke="#f8fafc" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="28.5" y1="23" x2="31.5" y2="25.5" stroke={pal.accent} strokeWidth="1.8" />
        </g>
      )}

      {key === 'musket_rifle' && (
        <g>
          {/* Bicorne / military cap */}
          <path d="M16 11 L24 7 L31 11 L28 13 L19 13 Z" fill={pal.primary} stroke={pal.accent} strokeWidth="1" />
          <circle cx="23.5" cy="14.5" r="3.8" fill="#fde68a" stroke="#1f2937" strokeWidth="1" />
          {/* Tunic with cross-belt */}
          <rect x="18" y="19" width="11" height="13" rx="2" fill={pal.primary} stroke="#f8fafc" strokeWidth="1.1" />
          <line x1="19" y1="20" x2="28" y2="30" stroke="#f8fafc" strokeWidth="1.6" />
          <path d="M21 32 L19.5 40 M26 32 L27.5 40" stroke="#e5e7eb" strokeWidth="2.4" strokeLinecap="round" />
          {/* Long musket / rifle with bayonet */}
          <line x1="14" y1="27" x2="41" y2="16" stroke="#78350f" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="23" y1="23.5" x2="43" y2="15" stroke="#e2e8f0" strokeWidth="1.6" strokeLinecap="round" />
          {/* Muzzle spark */}
          <circle cx="43.5" cy="14.5" r="1.8" fill="#fbbf24" />
        </g>
      )}

      {key === 'spearmen' && (
        <g>
          {/* Helmet & crest */}
          <circle cx="21" cy="13.5" r="4" fill="#d1d5db" stroke="#1f2937" strokeWidth="1.1" />
          <rect x="16" y="18.5" width="10" height="13" rx="2" fill={pal.primary} stroke="#e2e8f0" strokeWidth="1.2" />
          <path d="M18.5 31.5 L17 40 M23.5 31.5 L25 40" stroke="#cbd5e1" strokeWidth="2.4" strokeLinecap="round" />
          {/* Hoplon shield */}
          <ellipse cx="14" cy="24" rx="4.5" ry="6" fill={pal.primary} stroke={pal.accent} strokeWidth="1.4" />
          {/* Long angled sarissa / pike */}
          <line x1="12" y1="36" x2="42" y2="7" stroke="#92400e" strokeWidth="2.2" strokeLinecap="round" />
          <polygon points="43,6 38,8.5 40.5,11" fill="#f8fafc" stroke="#1f2937" strokeWidth="0.7" />
        </g>
      )}

      {(key === 'archers' || key === 'longbow') && (
        <g>
          {/* Hood / cap */}
          <path d="M16 14 C16 8, 24 8, 25 14 Z" fill={pal.primary} stroke={pal.accent} strokeWidth="1" />
          <circle cx="20.5" cy="15" r="3.6" fill="#fde68a" />
          <rect x="16" y="19" width="9" height="12" rx="2" fill={pal.primary} stroke="#cbd5e1" strokeWidth="1.1" />
          <path d="M18.5 31 L17 40 M23 31 L24.5 40" stroke="#d1d5db" strokeWidth="2.3" strokeLinecap="round" />
          {/* Quiver */}
          <line x1="13" y1="17" x2="17" y2="25" stroke="#b45309" strokeWidth="3" strokeLinecap="round" />
          {/* Large curved bow */}
          <path
            d={key === 'longbow' ? 'M30 8 Q39 22 30 37' : 'M29 11 Q37 22 29 33'}
            stroke="#d97706"
            strokeWidth="2.6"
            fill="none"
            strokeLinecap="round"
          />
          <line x1="30" y1={key === 'longbow' ? 8 : 11} x2="24" y2="22" stroke="#f8fafc" strokeWidth="1" />
          <line x1="24" y1="22" x2="30" y2={key === 'longbow' ? 37 : 33} stroke="#f8fafc" strokeWidth="1" />
          {/* Nocked arrow */}
          <line x1="23" y1="22" x2="41" y2="22" stroke="#fef3c7" strokeWidth="1.7" />
          <polygon points="43,22 38,19.5 38,24.5" fill="#f8fafc" />
        </g>
      )}

      {(key === 'cavalry' || key === 'heavy_cavalry' || key === 'horse_archers') && (
        <g>
          {/* Horse body, neck & head */}
          <path
            d="M11 26 C14 22, 26 22, 30 25 L35 16 L40 18 L37 24 L33 29 C32 32, 28 32, 24 32 L14 32 Z"
            fill={key === 'heavy_cavalry' ? '#94a3b8' : '#b45309'}
            stroke="#1f2937"
            strokeWidth="1"
          />
          {/* Caparison saddle cloth */}
          <path d="M17 24 L27 24 L27 31 L17 31 Z" fill={pal.primary} stroke={pal.accent} strokeWidth="1" />
          {/* Galloping legs */}
          <path d="M14 31 L10 40 M18 31 L16 39 M28 31 L31 40 M31 30 L36 38" stroke="#78350f" strokeWidth="2.3" strokeLinecap="round" />
          {/* Tail */}
          <path d="M11 26 Q6 28 7 34" stroke="#451a03" strokeWidth="2.2" strokeLinecap="round" />
          {/* Rider */}
          <circle cx="22" cy="12" r="3.6" fill="#e5e7eb" stroke="#1f2937" strokeWidth="1" />
          <rect x="19" y="16" width="6.5" height="9" rx="1.5" fill={pal.primary} stroke={pal.trim} strokeWidth="1" />
          {/* Weapon differentiation */}
          {key === 'horse_archers' ? (
            <g>
              <path d="M29 10 Q35 16 29 22" stroke="#fbbf24" strokeWidth="2" fill="none" />
              <line x1="23" y1="16" x2="36" y2="16" stroke="#f8fafc" strokeWidth="1.4" />
              <polygon points="37,16 34,14.5 34,17.5" fill="#f8fafc" />
            </g>
          ) : (
            <g>
              {/* Raised lance/blade */}
              <line x1="24" y1="22" x2="43" y2="7" stroke={key === 'heavy_cavalry' ? '#f8fafc' : '#fde68a'} strokeWidth="2.1" strokeLinecap="round" />
              {key === 'heavy_cavalry' && <polygon points="33,15 38,14 35,19" fill={pal.primary} />}
            </g>
          )}
        </g>
      )}

      {key === 'elephants' && (
        <g>
          {/* Massive body */}
          <ellipse cx="23" cy="27" rx="12" ry="9" fill="#64748b" stroke="#1e293b" strokeWidth="1.2" />
          {/* Head & trunk */}
          <circle cx="34" cy="23" r="5.5" fill="#64748b" stroke="#1e293b" strokeWidth="1.1" />
          <path d="M38 24 Q42 30 37 36" stroke="#64748b" strokeWidth="3.2" strokeLinecap="round" fill="none" />
          {/* Tusks */}
          <path d="M36 27 Q43 26 44 22" stroke="#fef3c7" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          {/* Ear */}
          <ellipse cx="31" cy="22" rx="2.8" ry="4.2" fill="#475569" />
          {/* Pillar legs */}
          <rect x="14" y="32" width="4" height="8" rx="1" fill="#475569" />
          <rect x="20" y="33" width="4" height="7" rx="1" fill="#475569" />
          <rect x="27" y="32" width="4" height="8" rx="1" fill="#475569" />
          {/* War Howdah turret & banner */}
          <rect x="16" y="13" width="12" height="7" rx="1.5" fill={pal.primary} stroke={pal.accent} strokeWidth="1.3" />
          <line x1="18" y1="7" x2="18" y2="14" stroke={pal.accent} strokeWidth="1.5" />
          <polygon points="18,7 25,9 18,11" fill={pal.primary} />
        </g>
      )}

      {key === 'chariots' && (
        <g>
          {/* Horse */}
          <path d="M27 24 L37 22 L41 16 L44 18 L40 28 L29 29 Z" fill="#b45309" stroke="#1f2937" strokeWidth="1" />
          <path d="M31 29 L29 38 M38 28 L42 38" stroke="#78350f" strokeWidth="2.1" strokeLinecap="round" />
          {/* Yoke pole */}
          <line x1="19" y1="31" x2="36" y2="26" stroke="#d97706" strokeWidth="2" />
          {/* Chariot cab */}
          <path d="M9 21 L22 21 L21 32 L10 32 Z" fill={pal.primary} stroke={pal.accent} strokeWidth="1.3" />
          {/* Warrior & spear */}
          <circle cx="15" cy="14" r="3.4" fill="#e5e7eb" />
          <line x1="18" y1="20" x2="29" y2="9" stroke="#f8fafc" strokeWidth="1.8" strokeLinecap="round" />
          {/* Spoked wheel */}
          <circle cx="16" cy="34" r="6.2" stroke={pal.accent} strokeWidth="2.2" fill="#1e293b" />
          <line x1="10" y1="34" x2="22" y2="34" stroke={pal.accent} strokeWidth="1.2" />
          <line x1="16" y1="28" x2="16" y2="40" stroke={pal.accent} strokeWidth="1.2" />
        </g>
      )}

      {(key === 'field_cannon' || key === 'heavy_cannon') && (
        <g>
          {/* Wooden trail carriage */}
          <path d="M8 36 L25 27 L27 31 L10 38 Z" fill="#92400e" stroke="#451a03" strokeWidth="1" />
          {/* Cannon barrel */}
          <path
            d={
              key === 'heavy_cannon'
                ? 'M16 20 L39 14 L40 22 L17 27 Z'
                : 'M17 22 L38 17 L39 22 L18 27 Z'
            }
            fill={key === 'heavy_cannon' ? '#475569' : '#d97706'}
            stroke={pal.accent}
            strokeWidth="1.2"
          />
          <circle cx="39.5" cy="17.5" r="2.2" fill="#f59e0b" />
          {/* Large spoked artillery wheel */}
          <circle cx="24" cy="32" r="7.5" stroke="#b45309" strokeWidth="2.6" fill="#0f172a" />
          <circle cx="24" cy="32" r="2.2" fill={pal.primary} />
          <line x1="17" y1="32" x2="31" y2="32" stroke="#d97706" strokeWidth="1.3" />
          <line x1="24" y1="25" x2="24" y2="39" stroke="#d97706" strokeWidth="1.3" />
          {/* Stacked cannonballs */}
          <circle cx="9" cy="39" r="2" fill="#94a3b8" />
          <circle cx="13" cy="39" r="2" fill="#94a3b8" />
          <circle cx="11" cy="36" r="2" fill="#cbd5e1" />
        </g>
      )}

      {(key === 'trebuchet' || key === 'siege') && (
        <g>
          {/* Base frame */}
          <rect x="8" y="34" width="30" height="4" rx="1" fill="#78350f" stroke="#451a03" strokeWidth="1" />
          {/* A-frame upright */}
          <path d="M14 34 L22 14 L30 34" stroke="#b45309" strokeWidth="2.8" strokeLinejoin="round" fill="none" />
          {/* Throwing arm */}
          <line x1="10" y1="22" x2="38" y2="10" stroke="#d97706" strokeWidth="2.8" strokeLinecap="round" />
          {/* Counterweight */}
          <polygon points="10,22 15,29 7,29" fill={pal.primary} stroke={pal.accent} strokeWidth="1.1" />
          {/* Boulder sling */}
          <circle cx="39" cy="11" r="3" fill="#e2e8f0" stroke="#334155" strokeWidth="1" />
          {/* Wheels */}
          <circle cx="12" cy="39" r="2.5" fill="#451a03" stroke="#d97706" strokeWidth="1" />
          <circle cx="34" cy="39" r="2.5" fill="#451a03" stroke="#d97706" strokeWidth="1" />
        </g>
      )}

      {key === 'naval' && (
        <g>
          {/* Water waves */}
          <path d="M5 36 Q11 33 17 36 T29 36 T41 36" stroke="#38bdf8" strokeWidth="2" fill="none" strokeLinecap="round" />
          {/* Hull */}
          <path d="M8 29 L40 29 L35 35 L13 35 Z" fill="#78350f" stroke="#fbbf24" strokeWidth="1.2" />
          {/* Ram / bow */}
          <polygon points="40,29 45,32 37,33" fill={pal.accent} />
          {/* Mast & billowing faction sail */}
          <line x1="23" y1="8" x2="23" y2="29" stroke="#e2e8f0" strokeWidth="2" />
          <path d="M13 11 Q23 14 33 11 Q30 22 33 26 Q23 23 13 26 Q16 18 13 11 Z" fill={pal.primary} stroke={pal.trim} strokeWidth="1.1" />
          {/* Pennant */}
          <polygon points="23,7 31,9 23,11" fill={pal.accent} />
        </g>
      )}

      {key === 'armor' && (
        <g>
          {/* Gun barrel */}
          <line x1="28" y1="19" x2="44" y2="17" stroke="#cbd5e1" strokeWidth="3.2" strokeLinecap="round" />
          {/* Turret */}
          <path d="M15 16 L30 16 L33 23 L13 23 Z" fill={pal.primary} stroke="#e2e8f0" strokeWidth="1.3" />
          {/* Upper hull */}
          <path d="M7 23 L38 23 L41 29 L6 29 Z" fill="#475569" stroke={pal.accent} strokeWidth="1.2" />
          {/* Tracks & road wheels */}
          <rect x="7" y="29" width="33" height="8" rx="4" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.6" />
          <circle cx="13" cy="33" r="2.2" fill="#cbd5e1" />
          <circle cx="20" cy="33" r="2.2" fill="#cbd5e1" />
          <circle cx="27" cy="33" r="2.2" fill="#cbd5e1" />
          <circle cx="34" cy="33" r="2.2" fill="#cbd5e1" />
        </g>
      )}

      {key === 'air' && (
        <g>
          {/* Aircraft fuselage & swept wings */}
          <polygon points="24,6 28,20 42,29 42,32 27,28 26,37 32,41 32,43 24,41 16,43 16,41 22,37 21,28 6,32 6,29 20,20" fill={pal.primary} stroke="#f8fafc" strokeWidth="1.3" strokeLinejoin="round" />
          {/* Canopy */}
          <ellipse cx="24" cy="16" rx="2.2" ry="4.5" fill="#bae6fd" />
        </g>
      )}
    </svg>
  );
};

/**
 * Draws a crisp mini vector glyph directly inside a canvas battlefield division token
 * so infantry, spears, archers, cavalry, elephants, chariots, cannons, ships, tanks, and aircraft
 * are immediately distinguishable right on the battlefield.
 */
export function drawUnitTokenGlyph(
  ctx: CanvasRenderingContext2D,
  unitTypeId: string,
  category: UnitCategory,
  cx: number,
  cy: number,
  radius: number,
  strokeColor = '#ffffff'
): void {
  const key = resolveSpriteKey(unitTypeId, category);
  const s = Math.max(5.5, radius * 0.56);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = strokeColor;
  ctx.lineWidth = 1.65;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (key) {
    case 'spearmen': {
      // Diagonal long pike + small round shield
      ctx.beginPath();
      ctx.moveTo(-s * 0.75, s * 0.75);
      ctx.lineTo(s * 0.85, -s * 0.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-s * 0.25, s * 0.2, s * 0.34, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'archers':
    case 'longbow':
    case 'horse_archers': {
      // Drawn bow + arrow
      ctx.beginPath();
      ctx.arc(-s * 0.1, 0, s * 0.72, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, 0);
      ctx.lineTo(s * 0.85, 0);
      ctx.moveTo(s * 0.55, -s * 0.28);
      ctx.lineTo(s * 0.85, 0);
      ctx.lineTo(s * 0.55, s * 0.28);
      ctx.stroke();
      break;
    }
    case 'cavalry':
    case 'heavy_cavalry': {
      // NATO-style cavalry diagonal slash + horse-head chevron
      ctx.beginPath();
      ctx.moveTo(-s * 0.7, s * 0.65);
      ctx.lineTo(s * 0.7, -s * 0.65);
      ctx.moveTo(s * 0.15, -s * 0.65);
      ctx.lineTo(s * 0.7, -s * 0.65);
      ctx.lineTo(s * 0.7, -s * 0.1);
      ctx.stroke();
      if (key === 'heavy_cavalry') {
        ctx.beginPath();
        ctx.moveTo(-s * 0.65, -s * 0.25);
        ctx.lineTo(s * 0.25, s * 0.65);
        ctx.stroke();
      }
      break;
    }
    case 'elephants': {
      // Elephant silhouette: body + curved trunk + tusk
      ctx.beginPath();
      ctx.ellipse(-s * 0.1, s * 0.05, s * 0.55, s * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(s * 0.35, -s * 0.15);
      ctx.quadraticCurveTo(s * 0.85, s * 0.1, s * 0.6, s * 0.65);
      ctx.stroke();
      break;
    }
    case 'chariots': {
      // Wheel + twin axle bars
      ctx.beginPath();
      ctx.arc(-s * 0.1, s * 0.18, s * 0.46, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.1, s * 0.18);
      ctx.lineTo(s * 0.8, -s * 0.2);
      ctx.stroke();
      break;
    }
    case 'field_cannon':
    case 'heavy_cannon':
    case 'trebuchet':
    case 'siege': {
      // Cannon wheel + angled barrel
      ctx.beginPath();
      ctx.arc(-s * 0.2, s * 0.28, s * 0.38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = key === 'heavy_cannon' ? 2.6 : 2.1;
      ctx.beginPath();
      ctx.moveTo(-s * 0.35, s * 0.05);
      ctx.lineTo(s * 0.82, -s * 0.55);
      ctx.stroke();
      break;
    }
    case 'naval': {
      // Anchor / warship hull + sail
      ctx.beginPath();
      ctx.moveTo(-s * 0.72, s * 0.25);
      ctx.lineTo(s * 0.72, s * 0.25);
      ctx.lineTo(s * 0.45, s * 0.62);
      ctx.lineTo(-s * 0.45, s * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, s * 0.2);
      ctx.lineTo(0, -s * 0.75);
      ctx.lineTo(s * 0.52, -s * 0.2);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'armor': {
      // Oval tank tracks + turret gun
      ctx.beginPath();
      ctx.roundRect(-s * 0.68, -s * 0.25, s * 1.15, s * 0.68, s * 0.32);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(s * 0.1, -s * 0.05);
      ctx.lineTo(s * 0.85, -s * 0.05);
      ctx.stroke();
      break;
    }
    case 'air': {
      // Swept aircraft delta silhouette
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.8);
      ctx.lineTo(s * 0.72, s * 0.45);
      ctx.lineTo(0, s * 0.15);
      ctx.lineTo(-s * 0.72, s * 0.45);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'musket_rifle':
    case 'heavy_infantry':
    case 'infantry':
    default: {
      // Crossed infantry sword/rifle saltire
      ctx.beginPath();
      ctx.moveTo(-s * 0.65, -s * 0.65);
      ctx.lineTo(s * 0.65, s * 0.65);
      ctx.moveTo(s * 0.65, -s * 0.65);
      ctx.lineTo(-s * 0.65, s * 0.65);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}
