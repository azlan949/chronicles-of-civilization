import React, { useEffect, useState } from 'react';
import { PolityFlagIdentity, resolvePolityFlagIdentity } from '../../data/polityFlags';
import {
  loadPolityFlagsRegistry,
  peekPolityFlagRegistryEntry,
  subscribePolityFlagsRegistry,
} from '../../services/historicalDataService';

interface PolityFlagEmblemProps {
  polityName: string;
  polityType?: string | null;
  fallbackColor?: string | null;
  polityId?: string | null;
  wikidataId?: string | null;
  year?: number | null;
  size?: 'sm' | 'md' | 'lg';
  showBadge?: boolean;
  onResolve?: (id: PolityFlagIdentity) => void;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-9 h-7 rounded-md border border-[#8f7141]/70',
  md: 'w-14 h-11 rounded-lg border-2 border-[#a8864b]/80',
  lg: 'w-16 h-12 sm:w-20 sm:h-14 rounded-xl border-2 border-[#a8864b]/85',
};

export const PolityFlagEmblem: React.FC<PolityFlagEmblemProps> = ({
  polityName,
  polityType,
  fallbackColor,
  polityId,
  wikidataId,
  year,
  size = 'lg',
  showBadge = false,
}) => {
  const [, setRegistryVersion] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    loadPolityFlagsRegistry();
    return subscribePolityFlagsRegistry(() => setRegistryVersion((v) => v + 1));
  }, []);

  useEffect(() => {
    setImgFailed(false);
  }, [polityId, wikidataId, year]);

  const spec = resolvePolityFlagIdentity({
    polityName,
    polityType,
    customColor: fallbackColor,
    polityId,
    wikidataId,
    year,
  });

  const regEntry = peekPolityFlagRegistryEntry(polityId, wikidataId);
  const isRegPeriodValid =
    !!regEntry &&
    (year == null ||
      !Number.isFinite(year) ||
      ((regEntry.startYear == null || year >= regEntry.startYear - 10) &&
        (regEntry.endYear == null || year <= regEntry.endYear + 10)));
  // Prefer high-craft custom period SVG for documented ancient/early dynasties where registry only has modern/uncertain image,
  // or render verified Wikimedia Commons flag/arms/seal when matched cleanly to canonical polityId & period.
  const useRegistryMedia =
    Boolean(regEntry?.thumbUrl) &&
    isRegPeriodValid &&
    !imgFailed &&
    (spec.authenticity === 'typological_crest' ||
      regEntry!.authenticity === 'documented_flag' ||
      regEntry!.imageKind !== 'flag');

  const renderSvgContent = () => {
    switch (spec.kind) {
      case 'roman_labarum_chirho':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <rect x="2" y="2" width="56" height="38" fill="none" stroke={spec.fg} strokeWidth="1.2" opacity="0.7" />
            <line x1="30" y1="8" x2="30" y2="34" stroke={spec.fg} strokeWidth="2.4" />
            <path d="M30 8 C37 8 37 16 30 16" fill="none" stroke={spec.fg} strokeWidth="2.2" />
            <line x1="21" y1="14" x2="39" y2="30" stroke={spec.fg} strokeWidth="2.2" />
            <line x1="39" y1="14" x2="21" y2="30" stroke={spec.fg} strokeWidth="2.2" />
          </>
        );
      case 'parthian_sun_banner':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <circle cx="30" cy="21" r="8" fill={spec.fg} />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
              <line
                key={a}
                x1={30 + Math.cos((a * Math.PI) / 180) * 9}
                y1={21 + Math.sin((a * Math.PI) / 180) * 9}
                x2={30 + Math.cos((a * Math.PI) / 180) * 14}
                y2={21 + Math.sin((a * Math.PI) / 180) * 14}
                stroke={spec.accent}
                strokeWidth="1.8"
              />
            ))}
          </>
        );
      case 'qajar_lion_sun':
        return (
          <>
            <rect x="0" y="0" width="60" height="8" fill={spec.fg} />
            <rect x="0" y="8" width="60" height="26" fill={spec.bg} />
            <rect x="0" y="34" width="60" height="8" fill="#b91c1c" />
            <circle cx="30" cy="19" r="5" fill={spec.accent} />
            <rect x="23" y="21" width="14" height="5" rx="2" fill={spec.accent} />
          </>
        );
      case 'ottoman_early_beylik':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <rect x="3" y="3" width="54" height="36" fill="none" stroke={spec.fg} strokeWidth="1.2" opacity="0.6" />
            <circle cx="29" cy="21" r="9.5" fill={spec.fg} />
            <circle cx="33" cy="21" r="7.5" fill={spec.bg} />
            <polygon points="40,18 41.5,20.5 44,21 41.5,22 40,24.5 38.5,22 36,21 38.5,20.5" fill={spec.accent} />
          </>
        );
      case 'union_jack_1606':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <line x1="0" y1="0" x2="60" y2="42" stroke={spec.fg} strokeWidth="5.5" />
            <line x1="60" y1="0" x2="0" y2="42" stroke={spec.fg} strokeWidth="5.5" />
            <rect x="24" y="0" width="12" height="42" fill={spec.fg} />
            <rect x="0" y="15" width="60" height="12" fill={spec.fg} />
            <rect x="26.5" y="0" width="7" height="42" fill={spec.accent} />
            <rect x="0" y="17.5" width="60" height="7" fill={spec.accent} />
          </>
        );
      case 'zhou_qin_seal':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <circle cx="30" cy="21" r="12" fill="none" stroke={spec.fg} strokeWidth="2.2" />
            <path d="M23 16 H37 M23 21 H37 M23 26 H37 M30 13 V29" stroke={spec.fg} strokeWidth="2" />
          </>
        );
      case 'song_imperial_seal':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <rect x="4" y="4" width="52" height="34" fill="none" stroke={spec.fg} strokeWidth="1.5" />
            <circle cx="30" cy="21" r="10" fill={spec.fg} opacity="0.22" stroke={spec.fg} strokeWidth="1.8" />
            <text x="30" y="25.5" textAnchor="middle" fill={spec.fg} fontSize="13" fontWeight="bold">宋</text>
          </>
        );
      case 'venetian_st_mark':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            {[6, 12, 18, 24, 30, 36].map((y) => (
              <rect key={y} x="46" y={y} width="14" height="3" fill={spec.fg} />
            ))}
            <rect x="4" y="4" width="40" height="34" fill="none" stroke={spec.fg} strokeWidth="1.5" />
            <path d="M12 24 C16 14 28 14 34 22 L38 28 H14 Z" fill={spec.fg} />
          </>
        );
      case 'genoese_st_george':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <rect x="25.5" y="0" width="9" height="42" fill={spec.fg} />
            <rect x="0" y="16.5" width="60" height="9" fill={spec.fg} />
          </>
        );
      case 'polish_eagle_white':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <path d="M18 14 L26 17 L30 11 L34 17 L42 14 L38 24 L30 33 L22 24 Z" fill={spec.fg} />
            <rect x="27" y="8" width="6" height="3" fill={spec.accent} />
          </>
        );
      case 'dutch_princevlag':
        return (
          <>
            <rect x="0" y="0" width="60" height="14" fill={spec.bg} />
            <rect x="0" y="14" width="60" height="14" fill={spec.fg} />
            <rect x="0" y="28" width="60" height="14" fill={spec.accent} />
          </>
        );
      case 'kalmar_nordic_cross':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <rect x="18" y="0" width="9" height="42" fill={spec.fg} />
            <rect x="0" y="16.5" width="60" height="9" fill={spec.fg} />
          </>
        );
      case 'kievan_trident':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <path d="M21 10 V27 Q30 32 39 27 V10 M30 8 V34" fill="none" stroke={spec.fg} strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="30" cy="21" r="2.2" fill={spec.accent} />
          </>
        );
      case 'seljuk_double_eagle':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <path d="M15 16 L24 18 L30 13 L36 18 L45 16 L37 28 L30 34 L23 28 Z" fill={spec.fg} />
            <circle cx="25" cy="11" r="2.2" fill={spec.fg} />
            <circle cx="35" cy="11" r="2.2" fill={spec.fg} />
          </>
        );
      case 'mamluk_blazon':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <circle cx="30" cy="21" r="13" fill={spec.fg} stroke={spec.accent} strokeWidth="1.4" />
            <path d="M23 16 H37 L33 24 L30 30 L27 24 Z" fill={spec.accent} />
          </>
        );
      case 'almohad_checkered_banner':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            {[0, 1, 2, 3].map((r) =>
              [0, 1, 2, 3, 4].map((c) => (
                <rect
                  key={`${r}-${c}`}
                  x={8 + c * 8.8}
                  y={5 + r * 8}
                  width="7"
                  height="6"
                  fill={(r + c) % 2 === 0 ? spec.fg : spec.accent}
                  opacity="0.9"
                />
              ))
            )}
          </>
        );
      case 'maratha_bhagwa_dhwaj':
        return (
          <>
            <rect width="60" height="42" fill="#211811" />
            <polygon points="4,4 56,12 42,21 56,30 4,38" fill={spec.bg} stroke={spec.fg} strokeWidth="1.4" />
          </>
        );
      case 'sikh_nishan_sahib':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <circle cx="30" cy="21" r="9" fill="none" stroke={spec.fg} strokeWidth="2.2" />
            <line x1="30" y1="7" x2="30" y2="35" stroke={spec.fg} strokeWidth="2.2" />
            <path d="M18 28 Q24 14 30 21 Q36 14 42 28" fill="none" stroke={spec.accent} strokeWidth="1.8" />
          </>
        );
      case 'majapahit_getah_getih':
        return (
          <>
            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <rect key={i} x="0" y={i * 4.66} width="60" height="4.8" fill={i % 2 === 0 ? spec.bg : spec.fg} />
            ))}
          </>
        );
      case 'khmer_angkor_banner':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <polygon points="15,31 45,31 41,24 35,24 35,14 30,8 25,14 25,24 19,24" fill={spec.fg} />
          </>
        );
      case 'joseon_royal_emblem':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <circle cx="30" cy="21" r="9.5" fill={spec.fg} />
            <path d="M30 11.5 A9.5 9.5 0 0 1 30 30.5 A4.75 4.75 0 0 1 30 21 A4.75 4.75 0 0 0 30 11.5 Z" fill="#1e40af" />
            <circle cx="30" cy="21" r="12.5" fill="none" stroke={spec.accent} strokeWidth="1.4" />
          </>
        );
      case 'carthage_tanit_crescent':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <polygon points="30,17 40,34 20,34" fill={spec.fg} />
            <line x1="18" y1="20" x2="42" y2="20" stroke={spec.fg} strokeWidth="2.2" />
            <circle cx="30" cy="12" r="4.2" fill={spec.accent} />
          </>
        );
      case 'benin_edo_standard':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <rect x="4" y="4" width="52" height="34" fill="none" stroke={spec.fg} strokeWidth="1.4" />
            <line x1="20" y1="32" x2="40" y2="10" stroke={spec.fg} strokeWidth="2.5" />
            <line x1="40" y1="32" x2="20" y2="10" stroke={spec.fg} strokeWidth="2.5" />
            <circle cx="30" cy="21" r="4" fill={spec.accent} />
          </>
        );
      case 'kongo_cross_emblem':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <rect x="26" y="7" width="8" height="28" fill={spec.fg} />
            <rect x="16" y="17" width="28" height="8" fill={spec.fg} />
          </>
        );
      case 'ethiopia_solomonic_lion':
        return (
          <>
            <rect x="0" y="0" width="60" height="14" fill={spec.bg} />
            <rect x="0" y="14" width="60" height="14" fill={spec.fg} />
            <rect x="0" y="28" width="60" height="14" fill={spec.accent} />
            <circle cx="30" cy="21" r="5" fill="#7c2d12" />
          </>
        );
      case 'tonga_tui_banner':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <rect x="0" y="0" width="28" height="22" fill={spec.fg} />
            <rect x="11.5" y="4" width="5" height="14" fill={spec.bg} />
            <rect x="7" y="8.5" width="14" height="5" fill={spec.bg} />
          </>
        );
      case 'spqr_aquila':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <rect x="2" y="2" width="56" height="38" fill="none" stroke={spec.fg} strokeWidth="1.2" opacity="0.65" />
            <path d="M18 14 Q30 9 42 14 Q39 22 30 25 Q21 22 18 14 Z" fill={spec.fg} />
            <circle cx="30" cy="11" r="2.2" fill={spec.accent} />
            <text x="30" y="34" textAnchor="middle" fill={spec.accent} fontSize="7.5" fontFamily="serif" fontWeight="bold" letterSpacing="1.5">
              SPQR
            </text>
          </>
        );
      case 'byzantine_tetragram':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <rect x="27" y="4" width="6" height="34" fill={spec.fg} />
            <rect x="10" y="18" width="40" height="6" fill={spec.fg} />
            <text x="19" y="15" textAnchor="middle" fill={spec.accent} fontSize="9" fontFamily="serif" fontWeight="bold">B</text>
            <text x="41" y="15" textAnchor="middle" fill={spec.accent} fontSize="9" fontFamily="serif" fontWeight="bold">B</text>
            <text x="19" y="34" textAnchor="middle" fill={spec.accent} fontSize="9" fontFamily="serif" fontWeight="bold">B</text>
            <text x="41" y="34" textAnchor="middle" fill={spec.accent} fontSize="9" fontFamily="serif" fontWeight="bold">B</text>
          </>
        );
      case 'derafsh_shahbaz':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <rect x="0" y="0" width="60" height="5" fill={spec.fg} opacity="0.85" />
            <rect x="0" y="37" width="60" height="5" fill={spec.fg} opacity="0.85" />
            <path d="M12 18 Q22 11 30 16 Q38 11 48 18 Q40 24 34 23 L30 33 L26 23 Q20 24 12 18 Z" fill={spec.fg} />
            <circle cx="30" cy="14" r="3" fill={spec.accent} />
          </>
        );
      case 'derafsh_kaviani':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <rect x="3" y="3" width="54" height="36" fill="none" stroke={spec.fg} strokeWidth="1.5" strokeDasharray="3 2" />
            <polygon points="30,7 35,17 46,21 35,25 30,35 25,25 14,21 25,17" fill={spec.fg} />
            <circle cx="30" cy="21" r="4" fill={spec.accent} />
          </>
        );
      case 'vergina_sun':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            {Array.from({ length: 12 }).map((_, i) => {
              const ang = (i * 30 * Math.PI) / 180;
              const x2 = 30 + Math.cos(ang) * 15;
              const y2 = 21 + Math.sin(ang) * 15;
              return <line key={i} x1="30" y1="21" x2={x2} y2={y2} stroke={spec.fg} strokeWidth="1.5" />;
            })}
            <circle cx="30" cy="21" r="4.5" fill={spec.accent} />
          </>
        );
      case 'egypt_winged_disk':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <path d="M5 17 Q18 11 26 20 L10 25 Z" fill={spec.fg} />
            <path d="M55 17 Q42 11 34 20 L50 25 Z" fill={spec.fg} />
            <circle cx="30" cy="20" r="6" fill={spec.accent} stroke={spec.fg} strokeWidth="1.5" />
            <line x1="8" y1="32" x2="52" y2="32" stroke={spec.fg} strokeWidth="1.2" opacity="0.6" />
          </>
        );
      case 'ottoman_imperial':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <circle cx="26" cy="21" r="10.5" fill={spec.fg} />
            <circle cx="29.5" cy="21" r="8.4" fill={spec.bg} />
            <polygon points="41,15 42.8,19.2 47,19.5 43.8,22.3 44.8,26.5 41,24.2 37.2,26.5 38.2,22.3 35,19.5 39.2,19.2" fill={spec.fg} />
          </>
        );
      case 'mughal_alam':
      case 'safavid_lion_sun':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <rect x="2" y="2" width="56" height="38" fill="none" stroke={spec.fg} strokeWidth="1.2" opacity="0.6" />
            <circle cx="30" cy="18" r="7.5" fill={spec.accent} />
            <path d="M18 30 Q26 23 36 25 Q43 26 45 31 L20 32 Z" fill={spec.fg} />
          </>
        );
      case 'maurya_chakra':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <circle cx="30" cy="21" r="12" fill="none" stroke={spec.fg} strokeWidth="2" />
            <circle cx="30" cy="21" r="3" fill={spec.accent} />
            {Array.from({ length: 8 }).map((_, i) => {
              const ang = (i * 45 * Math.PI) / 180;
              return (
                <line
                  key={i}
                  x1="30"
                  y1="21"
                  x2={30 + Math.cos(ang) * 12}
                  y2={21 + Math.sin(ang) * 12}
                  stroke={spec.fg}
                  strokeWidth="1.2"
                />
              );
            })}
          </>
        );
      case 'qing_dragon':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <circle cx="15" cy="14" r="5" fill={spec.accent} />
            <path d="M18 28 Q27 14 38 22 Q45 27 51 16" fill="none" stroke={spec.fg} strokeWidth="4" strokeLinecap="round" />
            <circle cx="48" cy="15" r="2.2" fill={spec.fg} />
          </>
        );
      case 'han_imperial_seal':
      case 'tang_imperial_seal':
      case 'ming_imperial_seal':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <circle cx="30" cy="21" r="14" fill="none" stroke={spec.fg} strokeWidth="1.5" />
            <text x="30" y="26.5" textAnchor="middle" fill={spec.fg} fontSize="18" fontFamily="serif" fontWeight="bold">
              {spec.sealChar || '華'}
            </text>
          </>
        );
      case 'mongol_sulde':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <line x1="30" y1="6" x2="30" y2="36" stroke={spec.accent} strokeWidth="2.2" />
            <path d="M22 14 Q30 6 38 14 L34 28 L26 28 Z" fill={spec.fg} />
            <circle cx="30" cy="8" r="2.5" fill={spec.accent} />
          </>
        );
      case 'abbasid_black_standard':
      case 'umayyad_white_standard':
      case 'rashidun_standard':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <rect x="3" y="3" width="54" height="36" fill="none" stroke={spec.accent} strokeWidth="1.2" opacity="0.7" />
            <polygon points="30,10 34,17 42,17 37,21 42,25 34,25 30,32 26,25 18,25 23,21 18,17 26,17" fill="none" stroke={spec.fg} strokeWidth="1.4" />
            <circle cx="30" cy="21" r="3" fill={spec.fg} />
          </>
        );
      case 'hre_imperial_eagle':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <path d="M20 12 L25 16 L35 16 L40 12 L44 22 L35 28 L30 35 L25 28 L16 22 Z" fill={spec.fg} />
            <circle cx="24" cy="11" r="2" fill={spec.accent} />
            <circle cx="36" cy="11" r="2" fill={spec.accent} />
          </>
        );
      case 'france_fleur_de_lis':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            {[[30, 14], [19, 27], [41, 27]].map(([x, y], i) => (
              <path key={i} d={`M${x} ${y - 6} C${x - 3} ${y - 1} ${x - 5} ${y + 3} ${x} ${y + 5} C${x + 5} ${y + 3} ${x + 3} ${y - 1} ${x} ${y - 6} Z`} fill={spec.fg} />
            ))}
          </>
        );
      case 'french_tricolour_eagle':
        return (
          <>
            <rect x="0" y="0" width="20" height="42" fill={spec.bg} />
            <rect x="20" y="0" width="20" height="42" fill={spec.fg} />
            <rect x="40" y="0" width="20" height="42" fill={spec.accent} />
          </>
        );
      case 'british_union_jack':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <line x1="0" y1="0" x2="60" y2="42" stroke={spec.fg} strokeWidth="6" />
            <line x1="60" y1="0" x2="0" y2="42" stroke={spec.fg} strokeWidth="6" />
            <line x1="0" y1="0" x2="60" y2="42" stroke={spec.accent} strokeWidth="2" />
            <line x1="60" y1="0" x2="0" y2="42" stroke={spec.accent} strokeWidth="2" />
            <rect x="24" y="0" width="12" height="42" fill={spec.fg} />
            <rect x="0" y="15" width="60" height="12" fill={spec.fg} />
            <rect x="26.5" y="0" width="7" height="42" fill={spec.accent} />
            <rect x="0" y="17.5" width="60" height="7" fill={spec.accent} />
          </>
        );
      case 'england_lions':
        return (
          <>
            <rect width="60" height="42" fill={spec.fg} />
            <rect x="26" y="0" width="8" height="42" fill={spec.bg} />
            <rect x="0" y="17" width="60" height="8" fill={spec.bg} />
          </>
        );
      case 'spanish_burgundy':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <line x1="4" y1="4" x2="56" y2="38" stroke={spec.fg} strokeWidth="5.5" strokeDasharray="7 2" />
            <line x1="56" y1="4" x2="4" y2="38" stroke={spec.fg} strokeWidth="5.5" strokeDasharray="7 2" />
          </>
        );
      case 'portuguese_armillary':
        return (
          <>
            <rect x="0" y="0" width="24" height="42" fill={spec.bg} />
            <rect x="24" y="0" width="36" height="42" fill={spec.fg} />
            <rect x="18" y="14" width="12" height="14" rx="2" fill={spec.accent} stroke="#d4af37" strokeWidth="1.5" />
          </>
        );
      case 'soviet_red_banner':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <polygon points="16,7 17.5,11 21.5,11 18.2,13.5 19.4,17.5 16,15 12.6,17.5 13.8,13.5 10.5,11 14.5,11" fill="none" stroke={spec.fg} strokeWidth="1.3" />
            <circle cx="16" cy="24" r="5" fill="none" stroke={spec.fg} strokeWidth="1.6" />
          </>
        );
      case 'russian_imperial':
        return (
          <>
            <rect x="0" y="0" width="60" height="14" fill={spec.fg} />
            <rect x="0" y="14" width="60" height="14" fill={spec.bg} />
            <rect x="0" y="28" width="60" height="14" fill={spec.accent} />
          </>
        );
      case 'usa_stars_stripes':
        return (
          <>
            <rect width="60" height="42" fill={spec.fg} />
            {[0, 6, 12, 18, 24, 30, 36].map((y) => (
              <rect key={y} x="0" y={y} width="60" height="3.2" fill={spec.accent} />
            ))}
            <rect x="0" y="0" width="26" height="22" fill={spec.bg} />
            <circle cx="9" cy="8" r="1.4" fill={spec.fg} />
            <circle cx="17" cy="8" r="1.4" fill={spec.fg} />
            <circle cx="13" cy="14" r="1.4" fill={spec.fg} />
          </>
        );
      case 'japan_chrysanthemum':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <circle cx="30" cy="21" r="10.5" fill={spec.fg} />
          </>
        );
      case 'prussian_german_imperial':
        return (
          <>
            <rect x="0" y="0" width="60" height="14" fill={spec.bg} />
            <rect x="0" y="14" width="60" height="14" fill={spec.fg} />
            <rect x="0" y="28" width="60" height="14" fill={spec.accent} />
          </>
        );
      case 'davidic_menorah_seal':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <line x1="30" y1="8" x2="30" y2="33" stroke={spec.fg} strokeWidth="2.2" />
            <path d="M16 14 Q30 28 44 14" fill="none" stroke={spec.fg} strokeWidth="1.8" />
            <path d="M21 12 Q30 24 39 12" fill="none" stroke={spec.fg} strokeWidth="1.5" />
            <rect x="23" y="32" width="14" height="3" fill={spec.fg} />
          </>
        );
      case 'aksum_disc_crescent':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <circle cx="30" cy="17" r="6" fill={spec.fg} />
            <path d="M19 25 Q30 35 41 25" fill="none" stroke={spec.fg} strokeWidth="2.4" strokeLinecap="round" />
          </>
        );
      case 'aztec_chimalli':
      case 'inca_unancha':
      case 'mali_mansa_banner':
      case 'chola_tiger':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <circle cx="30" cy="21" r="13" fill="none" stroke={spec.fg} strokeWidth="2" />
            <polygon points="30,10 38,21 30,32 22,21" fill={spec.accent} opacity="0.85" />
            <circle cx="30" cy="21" r="4.5" fill={spec.fg} />
          </>
        );
      case 'typological_caliphate':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <rect x="21" y="12" width="18" height="18" fill="none" stroke={spec.fg} strokeWidth="1.6" />
            <rect x="21" y="12" width="18" height="18" fill="none" stroke={spec.fg} strokeWidth="1.6" transform="rotate(45 30 21)" />
            <circle cx="30" cy="21" r="3" fill={spec.accent} />
          </>
        );
      case 'typological_republic':
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <circle cx="30" cy="21" r="12" fill="none" stroke={spec.fg} strokeWidth="2" strokeDasharray="4 2" />
            <text x="30" y="25" textAnchor="middle" fill={spec.fg} fontSize="13" fontFamily="serif" fontWeight="bold">
              {polityName.charAt(0).toUpperCase()}
            </text>
          </>
        );
      default:
        return (
          <>
            <rect width="60" height="42" fill={spec.bg} />
            <rect x="3" y="3" width="54" height="36" fill="none" stroke={spec.fg} strokeWidth="1" opacity="0.45" />
            <path d="M20 11 H40 V22 C40 29 30 34 30 34 C30 34 20 29 20 22 Z" fill="none" stroke={spec.fg} strokeWidth="1.8" />
            <text x="30" y="25" textAnchor="middle" fill={spec.fg} fontSize="11.5" fontFamily="serif" fontWeight="bold">
              {polityName.charAt(0).toUpperCase()}
            </text>
          </>
        );
    }
  };

  const activeLabel = useRegistryMedia
    ? `${regEntry!.name} (${regEntry!.imageKind.replace(/_/g, ' ')})`
    : spec.label;
  const activeAuthLabel = useRegistryMedia
    ? regEntry!.authenticity === 'documented_flag'
      ? 'Historical Flag (Wikimedia Commons)'
      : 'Verified State Banner / Seal'
    : spec.authenticityLabel;
  const activeAttr = useRegistryMedia
    ? `Source: Wikimedia Commons (${regEntry!.license || 'Public / Open'})${regEntry!.artist ? ` • ${regEntry!.artist}` : ''}`
    : spec.sourceAttribution
      ? `Source: ${spec.sourceAttribution}${spec.license ? ` (${spec.license})` : ''}`
      : null;

  const titleText = [
    `${activeLabel} — ${activeAuthLabel}`,
    spec.historicalNote,
    activeAttr,
  ]
    .filter(Boolean)
    .join(' • ');

  return (
    <div className="flex flex-col items-center shrink-0 gap-1">
      <div
        className={`${SIZE_CLASSES[size]} overflow-hidden shadow-md bg-charcoal-950 flex items-center justify-center`}
        title={titleText}
      >
        {useRegistryMedia ? (
          <img
            src={regEntry!.thumbUrl}
            alt={activeLabel}
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain bg-charcoal-900/80"
            loading="lazy"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <svg viewBox="0 0 60 42" className="w-full h-full block" role="img" aria-label={spec.label}>
            {renderSvgContent()}
          </svg>
        )}
      </div>
      {showBadge && (
        <span
          className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-charcoal-900 border border-[#8f7141]/40 text-parchment-300 font-serif text-center max-w-[6.5rem] truncate"
          title={titleText}
        >
          {useRegistryMedia
            ? regEntry!.imageKind === 'coat_of_arms'
              ? 'Coat of Arms'
              : regEntry!.imageKind === 'seal'
              ? 'Historical Seal'
              : 'Historical Flag'
            : spec.authenticity === 'documented_flag'
            ? 'Historical Flag'
            : spec.authenticity === 'historical_banner'
            ? 'State Banner'
            : spec.authenticity === 'numismatic_emblem'
            ? 'Coin / Relief Seal'
            : spec.authenticity === 'reconstructed_standard'
            ? 'Period Standard'
            : 'Archival Crest'}
        </span>
      )}
    </div>
  );
};
