import React from 'react';

export type ArtKind =
  | 'order'
  | 'order_big'
  | 'furnace'
  | 'smelter'
  | 'foundry'
  | 'motor'
  | 'cable'
  | 'alloy'
  | 'mine'
  | 'upgrade_machine'
  | 'upgrade_factory'
  | 'overdrive'
  | 'event_power'
  | 'event_mine'
  | 'event_vendor'
  | 'event_orders'
  | 'event_contract'
  | 'material_raw'
  | 'material_product'
  | 'material_advanced'
  | 'iron_ore'
  | 'coal'
  | 'bauxite'
  | 'copper_ore'
  | 'steel'
  | 'aluminum'
  | 'bronze'
  | 'supply'
  | 'swap'
  | 'loan'
  | 'iou'
  | 'deed'
  | 'crate';

/**
 * Tactile 3D isometric illustrated miniature objects for every card and material.
 * Each object has a distinct silhouette, color palette, lit top face, shaded sides,
 * crisp ink linework, and grounded tabletop shadow.
 */
export function CardArt({
  kind,
  width = 80,
  height = 58,
}: {
  kind: ArtKind;
  width?: number;
  height?: number;
}) {
  const ink = '#1A1917';
  const strokeProps = {
    stroke: ink,
    strokeWidth: 1.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 96 72"
      aria-hidden="true"
      className="scf-art-3d"
    >
      {/* Grounded tabletop ambient shadow */}
      <ellipse cx="48" cy="61" rx="28" ry="6.5" fill="rgba(21,21,21,0.16)" />

      {/* Iron ore — metallic blue-grey jagged ore rock with bright silver veins */}
      {kind === 'iron_ore' && (
        <g {...strokeProps}>
          <polygon points="24,46 30,22 50,12 72,24 68,48 48,57" fill="#64748B" />
          <polygon points="30,22 50,12 72,24 52,33" fill="#94A3B8" />
          <polygon points="24,46 30,22 52,33 48,57" fill="#475569" />
          <polygon points="52,33 72,24 68,48 48,57" fill="#334155" />
          {/* Gleaming silver iron veins */}
          <path d="M35,24 L47,29 L43,43 M56,28 L65,36" fill="none" stroke="#E2E8F0" strokeWidth="2.4" />
          <polygon points="44,17 53,15 58,20 48,22" fill="#E2E8F0" stroke="none" opacity="0.7" />
        </g>
      )}

      {/* Coal — angular glossy obsidian anthracite chunks with warm glowing ember flecks */}
      {kind === 'coal' && (
        <g {...strokeProps}>
          {/* Back coal lump */}
          <polygon points="20,44 28,24 46,20 52,36 42,50" fill="#27272A" />
          <polygon points="28,24 46,20 44,30 26,32" fill="#52525B" />
          {/* Main front glossy anthracite crystal */}
          <polygon points="36,52 40,26 60,15 76,28 70,50 52,58" fill="#18181B" />
          <polygon points="40,26 60,15 76,28 56,36" fill="#3F3F46" />
          <polygon points="40,26 56,36 52,58 36,52" fill="#27272A" />
          <polygon points="56,36 76,28 70,50 52,58" fill="#09090B" />
          {/* Glossy obsidian highlight & subtle orange ember crack */}
          <polygon points="52,20 62,18 66,24 56,26" fill="#A1A1AA" stroke="none" opacity="0.55" />
          <path d="M44,41 L51,44 L48,50" fill="none" stroke="#F97316" strokeWidth="2" />
          <circle cx="62" cy="42" r="2" fill="#FBBF24" stroke="none" />
        </g>
      )}

      {/* Bauxite — reddish-terracotta layered clay-ore nodules */}
      {kind === 'bauxite' && (
        <g {...strokeProps}>
          {/* Base terracotta slab */}
          <polygon points="20,45 48,32 76,45 48,58" fill="#C25934" />
          <polygon points="20,45 48,58 48,62 20,49" fill="#9A3B1E" />
          <polygon points="48,58 76,45 76,49 48,62" fill="#712812" />
          {/* Middle rust terrace */}
          <polygon points="26,34 48,22 70,34 48,46" fill="#D97348" />
          <polygon points="26,34 48,46 48,53 26,41" fill="#B04B27" />
          <polygon points="48,46 70,34 70,41 48,53" fill="#823217" />
          {/* Top bauxite nodule cap */}
          <polygon points="34,23 48,14 62,23 48,31" fill="#F09A70" />
          <polygon points="34,23 48,31 48,37 34,29" fill="#C95E36" />
          <polygon points="48,31 62,23 62,29 48,37" fill="#963D1E" />
          {/* Mineral pebble spots */}
          <circle cx="44" cy="22" r="2.2" fill="#FDE1CE" stroke="none" opacity="0.7" />
          <circle cx="56" cy="36" r="2" fill="#F6B58F" stroke="none" opacity="0.6" />
        </g>
      )}

      {/* Copper ore — rich burnished orange-copper cluster with malachite teal patina */}
      {kind === 'copper_ore' && (
        <g {...strokeProps}>
          {/* Copper crystal cluster */}
          <polygon points="22,48 28,28 44,22 52,44 36,56" fill="#C86428" />
          <polygon points="28,28 44,22 48,32 32,37" fill="#F29B58" />
          <polygon points="42,54 46,20 62,12 74,26 68,50 54,58" fill="#B8521C" />
          <polygon points="46,20 62,12 74,26 58,33" fill="#F7AE72" />
          <polygon points="58,33 74,26 68,50 54,58" fill="#8A3910" />
          {/* Malachite turquoise-teal patina crystal accents */}
          <polygon points="33,38 43,32 49,42 39,49" fill="#2A9D8F" />
          <polygon points="33,38 43,32 45,38 37,43" fill="#64DFCB" stroke="none" opacity="0.8" />
          <polygon points="58,38 66,35 64,45 56,47" fill="#2A9D8F" />
        </g>
      )}

      {/* Steel — stacked cobalt-blue steel I-beams */}
      {kind === 'steel' && (
        <g {...strokeProps}>
          <polygon points="18,45 48,31 78,45 48,59" fill="#6090C4" />
          <polygon points="18,45 48,59 48,64 18,50" fill="#356294" />
          <polygon points="48,59 78,45 78,50 48,64" fill="#1F4269" />
          <polygon points="24,33 52,19 74,30 46,44" fill="#9BC2EB" />
          <polygon points="24,33 46,44 46,51 24,40" fill="#4A7CB0" />
          <polygon points="46,44 74,30 74,37 46,51" fill="#29527E" />
        </g>
      )}

      {/* Aluminum — bright silver-platinum gleaming ingots */}
      {kind === 'aluminum' && (
        <g {...strokeProps}>
          <polygon points="20,44 48,31 76,44 48,57" fill="#DCE4EC" />
          <polygon points="20,44 48,57 48,63 20,50" fill="#A6B4C2" />
          <polygon points="48,57 76,44 76,50 48,63" fill="#778696" />
          <polygon points="28,31 52,19 70,28 46,40" fill="#F8FAFC" />
          <polygon points="28,31 46,40 46,47 28,38" fill="#CBD5E1" />
          <polygon points="46,40 70,28 70,35 46,47" fill="#94A3B8" />
        </g>
      )}

      {/* Bronze — warm golden-ochre cast bronze bars */}
      {kind === 'bronze' && (
        <g {...strokeProps}>
          <polygon points="20,44 48,31 76,44 48,57" fill="#E3B354" />
          <polygon points="20,44 48,57 48,63 20,50" fill="#B8852A" />
          <polygon points="48,57 76,44 76,50 48,63" fill="#855C17" />
          <polygon points="28,31 52,19 70,28 46,40" fill="#FCE09B" />
          <polygon points="28,31 46,40 46,47 28,38" fill="#CFA042" />
          <polygon points="46,40 70,28 70,35 46,47" fill="#966A1E" />
        </g>
      )}

      {/* Blast Furnace — brick-and-iron isometric hearth with glowing molten core */}
      {kind === 'furnace' && (
        <g {...strokeProps}>
          <polygon points="56,14 66,18 66,38 56,34" fill="#8C4832" />
          <polygon points="66,18 72,14 72,34 66,38" fill="#5D2D1E" />
          <polygon points="56,14 62,10 72,14 66,18" fill="#B5654B" />
          <circle cx="66" cy="8" r="3.2" fill="#F4EFE6" stroke="none" opacity="0.9" />
          <circle cx="72" cy="5" r="2.4" fill="#F4EFE6" stroke="none" opacity="0.7" />
          <polygon points="22,30 48,18 74,30 48,42" fill="#D47E58" />
          <polygon points="22,30 48,42 48,60 22,48" fill="#B35B3A" />
          <polygon points="48,42 74,30 74,48 48,60" fill="#7D3B24" />
          <polygon points="29,28 48,19 67,28 48,37" fill="#E89D7A" />
          <path d="M30,52 V41 C30,37 39,41 39,45 V56 Z" fill="#FF9F2E" />
          <path d="M32.5,53 V44 C32.5,42 36.5,44 36.5,46 V55 Z" fill="#FFE27A" stroke="none" />
          <path d="M22,36 L48,48 L74,36" fill="none" stroke="#3D3A36" strokeWidth="2.2" />
        </g>
      )}

      {/* Smelter — brushed steel aluminum electrolytic cell with glowing amber vat */}
      {kind === 'smelter' && (
        <g {...strokeProps}>
          <polygon points="58,12 68,16 68,34 58,30" fill="#8A99A8" />
          <polygon points="68,16 74,12 74,30 68,34" fill="#5E6C7A" />
          <polygon points="58,12 64,8 74,12 68,16" fill="#C4D0DC" />
          <polygon points="20,30 48,17 76,30 48,43" fill="#B8C7D6" />
          <polygon points="20,30 48,43 48,60 20,47" fill="#899BAD" />
          <polygon points="48,43 76,30 76,47 48,60" fill="#5C6E80" />
          <polygon points="29,29 48,20 67,29 48,38" fill="#465564" />
          <polygon points="34,29 48,22.5 62,29 48,35.5" fill="#F5A623" />
          <polygon points="40,29 48,25 56,29 48,33" fill="#FFF0A6" stroke="none" />
          <circle cx="62" cy="46" r="4" fill="#E3EBF2" />
          <path d="M62,46 L64,44" fill="none" stroke="#C94A2B" strokeWidth="1.5" />
        </g>
      )}

      {/* Foundry — tilting bronze crucible pouring molten metal */}
      {kind === 'foundry' && (
        <g {...strokeProps}>
          <polygon points="24,48 48,38 72,48 48,58" fill="#8E867B" />
          <polygon points="24,48 48,58 48,63 24,53" fill="#6B645B" />
          <polygon points="48,58 72,48 72,53 48,63" fill="#4A453E" />
          <polygon points="26,24 48,15 70,24 64,46 48,53 32,46" fill="#5E5A54" />
          <polygon points="48,32 70,24 64,46 48,53" fill="#3F3C38" />
          <ellipse cx="48" cy="24" rx="22" ry="8.5" fill="#8C867C" />
          <ellipse cx="48" cy="24" rx="17" ry="6" fill="#E89A2D" />
          <ellipse cx="46" cy="23.5" rx="9" ry="3" fill="#FFE082" stroke="none" />
          <path d="M70,28 L80,23 L80,33" fill="none" stroke="#C88D48" strokeWidth="3" />
          <path d="M70,28 L80,23 L80,33" fill="none" stroke={ink} strokeWidth="1.2" />
          <path d="M41,13 Q43,9 41,6 M53,12 Q55,8 53,5" fill="none" stroke="#E89A2D" strokeWidth="1.8" />
        </g>
      )}

      {/* Motor — 3D isometric industrial electric motor with copper coils & brass shaft */}
      {kind === 'motor' && (
        <g {...strokeProps}>
          <polygon points="22,48 48,36 74,48 48,60" fill="#546E85" />
          <polygon points="22,48 48,60 48,64 22,52" fill="#3B5164" />
          <polygon points="48,60 74,48 74,52 48,64" fill="#2A3B4A" />
          <path d="M26,38 C26,26 42,20 54,23 L68,30 C60,27 44,33 44,45 L44,50 L26,42 Z" fill="#4E79A7" />
          <ellipse cx="56" cy="39" rx="14" ry="13" fill="#739CC7" />
          <ellipse cx="56" cy="39" rx="10" ry="9.5" fill="#D47F45" />
          <ellipse cx="56" cy="39" rx="5.5" ry="5.5" fill="#E8C068" />
          <circle cx="56" cy="39" r="2.2" fill="#3B5164" />
          <path d="M31,32 L45,38 M34,27 L48,33 M29,37 L43,43" fill="none" stroke="#243544" strokeWidth="1.6" />
          <polygon points="36,20 46,16 55,20 45,24" fill="#9BBCE0" />
          <polygon points="36,20 45,24 45,29 36,25" fill="#6C94BE" />
          <polygon points="45,24 55,20 55,25 45,29" fill="#456B94" />
        </g>
      )}

      {/* Cable — 3D wooden-flange industrial cable drum wound with gleaming copper */}
      {kind === 'cable' && (
        <g {...strokeProps}>
          <ellipse cx="42" cy="35" rx="14" ry="19" fill="#A67448" />
          <path d="M42,21 L60,26 C66,28 66,46 60,48 L42,50 Z" fill="#D87038" />
          <path d="M46,23 C50,31 50,41 46,49 M51,24 C55,32 55,42 51,49 M56,25 C60,33 60,43 56,48" fill="none" stroke="#F4A876" strokeWidth="1.6" />
          <ellipse cx="60" cy="37" rx="13" ry="18" fill="#C9935B" />
          <ellipse cx="60" cy="37" rx="9" ry="12.5" fill="none" stroke="#8C5B32" strokeWidth="1.3" />
          <ellipse cx="60" cy="37" rx="3.5" ry="5" fill="#4A3F38" />
          <path d="M35,50 C26,51 20,56 15,54" fill="none" stroke="#D87038" strokeWidth="4.2" />
          <path d="M35,50 C26,51 20,56 15,54" fill="none" stroke={ink} strokeWidth="1.2" />
          <circle cx="14" cy="54" r="2.2" fill="#F2C14E" />
        </g>
      )}

      {/* Alloy — 3D isometric faceted metallic alloy ingot & hexagonal crystal */}
      {kind === 'alloy' && (
        <g {...strokeProps}>
          <polygon points="22,40 46,28 60,35 36,47" fill="#CBD5E1" />
          <polygon points="22,40 36,47 36,55 22,48" fill="#94A3B8" />
          <polygon points="36,47 60,35 60,43 36,55" fill="#64748B" />
          <polygon points="48,11 66,20 66,40 48,49 30,40 30,20" fill="#8B5CF6" />
          <polygon points="48,11 66,20 48,29 30,20" fill="#C4B5FD" />
          <polygon points="30,20 48,29 48,49 30,40" fill="#8B5BA6" />
          <polygon points="48,29 66,20 66,40 48,49" fill="#5B2E78" />
          <polygon points="48,14 60,20 48,26 36,20" fill="#EDE9FE" stroke="none" opacity="0.65" />
          <path d="M48,11 V49 M30,20 L48,29 L66,20" fill="none" stroke={ink} strokeWidth="1.4" />
        </g>
      )}

      {/* Mine — 3D isometric ore minecart brimming with gleaming rocks & pickaxe */}
      {(kind === 'mine' || kind === 'event_mine') && (
        <g {...strokeProps}>
          <path d="M18,56 L78,44 M24,61 L82,49" fill="none" stroke="#6E6A63" strokeWidth="1.6" />
          <polygon points="32,28 44,18 58,20 64,30 48,36" fill="#B57B4C" />
          <polygon points="38,24 48,16 56,22 46,29" fill="#E0A96D" />
          <polygon points="49,21 58,20 63,28 53,31" fill="#87542D" />
          <polygon points="24,29 48,40 48,54 27,44" fill="#6D7278" />
          <polygon points="48,40 72,29 69,43 48,54" fill="#464A4F" />
          <polygon points="24,29 48,40 72,29 67,27 48,36 29,27" fill="#9AA0A8" />
          <circle cx="35" cy="51" r="4.5" fill="#3B3D40" />
          <circle cx="35" cy="51" r="1.5" fill="#CBD5E1" stroke="none" />
          <circle cx="60" cy="49" r="4.5" fill="#3B3D40" />
          <circle cx="60" cy="49" r="1.5" fill="#CBD5E1" stroke="none" />
          <path d="M22,18 L38,34" stroke="#8C5832" strokeWidth="2.8" />
          <path d="M16,24 C19,16 25,13 33,13" fill="none" stroke="#CBD5E1" strokeWidth="3.2" />
          <path d="M16,24 C19,16 25,13 33,13" fill="none" stroke={ink} strokeWidth="1.2" />
        </g>
      )}

      {/* Machine Upgrade — 3D brass & steel interlocking gears with upgrade arrow */}
      {kind === 'upgrade_machine' && (
        <g {...strokeProps}>
          <ellipse cx="42" cy="45" rx="18" ry="11" fill="#A67422" />
          <ellipse cx="42" cy="41" rx="18" ry="11" fill="#E6B24C" />
          <ellipse cx="42" cy="41" rx="7" ry="4.5" fill="#FFF4D1" />
          <ellipse cx="60" cy="30" rx="13" ry="8" fill="#5D7285" />
          <ellipse cx="60" cy="27" rx="13" ry="8" fill="#9BB4C9" />
          <ellipse cx="60" cy="27" rx="5" ry="3" fill="#E8F1F8" />
          <polygon points="26,25 34,13 42,25 37,25 37,35 31,35 31,25" fill="#3B9C6B" />
          <polygon points="34,13 42,25 37,25 37,35 34,35" fill="#25754C" stroke="none" opacity="0.45" />
          <polygon points="26,25 34,13 42,25 37,25 37,35 31,35 31,25" fill="none" stroke={ink} strokeWidth="1.4" />
        </g>
      )}

      {/* Factory Upgrade — 3D isometric sawtooth factory building with golden windows */}
      {kind === 'upgrade_factory' && (
        <g {...strokeProps}>
          <polygon points="62,10 70,13 70,32 62,29" fill="#B85A42" />
          <polygon points="70,13 75,10 75,29 70,32" fill="#7D3725" />
          <polygon points="62,10 67,7 75,10 70,13" fill="#E08870" />
          <polygon points="18,34 46,21 76,34 48,47" fill="#599B78" />
          <polygon points="18,34 48,47 48,60 18,47" fill="#3E7C5B" />
          <polygon points="48,47 76,34 76,47 48,60" fill="#295A40" />
          <polygon points="26,30 46,21 54,25 34,34" fill="#82C4A0" />
          <polygon points="38,36 58,27 66,31 46,40" fill="#82C4A0" />
          <polygon points="24,41 30,44 30,49 24,46" fill="#FFE07D" />
          <polygon points="35,46 41,49 41,54 35,51" fill="#FFE07D" />
          <polygon points="55,48 63,44 63,52 55,56" fill="#FFE07D" />
        </g>
      )}

      {/* Overdrive — 3D extruded golden lightning bolt with electric glow */}
      {kind === 'overdrive' && (
        <g {...strokeProps}>
          <ellipse cx="48" cy="54" rx="20" ry="6" fill="none" stroke="#F59E0B" strokeWidth="1.5" strokeDasharray="4 3" />
          <polygon points="56,9 32,37 47,37 42,60 68,31 53,31" fill="#B45309" />
          <polygon points="52,7 28,35 43,35 38,58 64,29 49,29" fill="#FBBF24" />
          <polygon points="52,7 36,26 44,26 52,14" fill="#FEF08A" stroke="none" opacity="0.85" />
          <polygon points="52,7 28,35 43,35 38,58 64,29 49,29" fill="none" stroke={ink} strokeWidth="1.5" />
        </g>
      )}

      {/* Deed — 3D isometric parchment scroll with raised crimson wax seal & ribbon */}
      {kind === 'deed' && (
        <g {...strokeProps}>
          <polygon points="26,18 62,12 74,48 38,56" fill="#D9CEB8" />
          <polygon points="24,16 60,10 72,46 36,54" fill="#FBF5E6" />
          <path d="M33,22 L54,18 M35,28 L57,24 M37,34 L52,31" fill="none" stroke="#8C8375" strokeWidth="1.8" />
          <polygon points="48,44 43,58 49,54 54,59 55,44" fill="#EAB308" />
          <circle cx="52" cy="42" r="8.5" fill="#991B1B" />
          <circle cx="51" cy="40.5" r="7.5" fill="#DC2626" />
          <circle cx="51" cy="40.5" r="4.2" fill="none" stroke="#FCA5A5" strokeWidth="1.2" />
        </g>
      )}

      {/* Crate — 3D isometric wooden supply crate with corner iron brackets */}
      {kind === 'crate' && (
        <g {...strokeProps}>
          <polygon points="22,25 48,13 74,25 48,37" fill="#E3B57E" />
          <polygon points="22,25 48,37 48,60 22,48" fill="#C48F55" />
          <polygon points="48,37 74,25 74,48 48,60" fill="#946534" />
          <path d="M26,31 L44,54 M52,54 L70,31" fill="none" stroke="#7A4F24" strokeWidth="2.2" />
          <path d="M32,20 L64,30 M32,30 L64,20" fill="none" stroke="#A6743E" strokeWidth="1.4" />
          <polygon points="45,35.5 48,37 51,35.5 48,34" fill="#475569" stroke="none" />
          <rect x="46.5" y="37" width="3" height="23" fill="#475569" stroke="none" opacity="0.45" />
        </g>
      )}

      {/* Small Order — 3D isometric industrial clipboard with teal seal */}
      {kind === 'order' && (
        <g {...strokeProps}>
          <polygon points="28,15 62,12 68,53 34,57" fill="#2A5873" />
          <polygon points="26,13 60,10 66,51 32,55" fill="#4E8EB3" />
          <polygon points="31,18 56,16 61,48 36,51" fill="#FFFDF7" />
          <polygon points="39,10 51,9 52,15 40,16" fill="#CBD5E1" />
          <path d="M38,25 L53,24 M39,32 L54,31 M40,39 L51,38" fill="none" stroke="#4A7C9B" strokeWidth="1.8" />
          <circle cx="55" cy="43" r="5" fill="#F59E0B" />
        </g>
      )}

      {/* Big Order — 3D isometric steel suspension bridge truss with golden towers */}
      {kind === 'order_big' && (
        <g {...strokeProps}>
          <polygon points="14,44 82,36 84,42 16,50" fill="#2E6282" />
          <polygon points="28,44 34,43 34,18 28,19" fill="#E58B3B" />
          <polygon points="62,40 68,39 68,14 62,15" fill="#C46822" />
          <path d="M16,46 Q25,38 31,19 Q48,40 65,15 Q74,32 82,38" fill="none" stroke="#1E3A5F" strokeWidth="2" />
          <path d="M38,31 V43 M48,35 V42 M57,28 V40" fill="none" stroke="#64748B" strokeWidth="1.2" />
        </g>
      )}

      {/* Supply Contract — 3D twin crates with directional trade ribbon */}
      {kind === 'supply' && (
        <g {...strokeProps}>
          <polygon points="16,38 29,32 42,38 29,44" fill="#B794F4" />
          <polygon points="16,38 29,44 29,56 16,50" fill="#805AD5" />
          <polygon points="29,44 42,38 42,50 29,56" fill="#553C9A" />
          <polygon points="54,28 67,22 80,28 67,34" fill="#FBD38D" />
          <polygon points="54,28 67,34 67,46 54,40" fill="#DD6B20" />
          <polygon points="67,34 80,28 80,40 67,46" fill="#9C4221" />
          <path d="M32,27 C42,16 54,16 60,21" fill="none" stroke="#553882" strokeWidth="3" />
          <polygon points="62,23 55,23 60,16" fill="#553882" />
        </g>
      )}

      {/* Swap Contract — 3D opposing exchange arrows */}
      {kind === 'swap' && (
        <g {...strokeProps}>
          <polygon points="22,22 58,22 58,15 74,26 58,37 58,30 22,30" fill="#5B8FB9" />
          <polygon points="74,44 38,44 38,37 22,48 38,59 38,52 74,52" fill="#8B5BA6" />
        </g>
      )}

      {/* Loan — 3D stacked gleaming gold coins */}
      {kind === 'loan' && (
        <g {...strokeProps}>
          <path d="M24,42 V52 A14,6 0 0 0 52,52 V42 Z" fill="#B7791F" />
          <ellipse cx="38" cy="42" rx="14" ry="6" fill="#ECC94B" />
          <path d="M24,33 V41 A14,6 0 0 0 52,41 V33 Z" fill="#C68624" />
          <ellipse cx="38" cy="33" rx="14" ry="6" fill="#F6E05E" />
          <path d="M44,38 V54 A15,6.5 0 0 0 74,54 V38 Z" fill="#B7791F" />
          <ellipse cx="59" cy="38" rx="15" ry="6.5" fill="#ECC94B" />
          <path d="M44,28 V37 A15,6.5 0 0 0 74,37 V28 Z" fill="#C68624" />
          <ellipse cx="59" cy="28" rx="15" ry="6.5" fill="#FAF089" />
          <text x="59" y="31" textAnchor="middle" fontSize="10" fontWeight="800" fill="#744210" stroke="none">$</text>
        </g>
      )}

      {/* IOU — 3D folded promissory note */}
      {kind === 'iou' && (
        <g {...strokeProps}>
          <polygon points="24,18 62,13 72,50 34,56" fill="#E2D9EC" />
          <polygon points="22,16 60,11 70,48 32,54" fill="#FAF7FD" />
          <path d="M32,24 L54,21 M34,31 L56,28 M36,38 L49,36" fill="none" stroke="#7E62A8" strokeWidth="2" />
          <circle cx="57" cy="41" r="6" fill="#7E62A8" />
        </g>
      )}

      {/* Generic Raw / Product / Advanced fallback */}
      {kind === 'material_raw' && (
        <g {...strokeProps}>
          <polygon points="48,14 68,26 62,50 34,52 26,30" fill="#B87449" />
          <polygon points="48,14 68,26 48,34 26,30" fill="#E3A578" />
          <polygon points="48,34 68,26 62,50 48,54" fill="#7C4523" />
          <polygon points="26,30 48,34 48,54 34,52" fill="#A05E34" />
        </g>
      )}
      {kind === 'material_product' && (
        <g {...strokeProps}>
          <polygon points="18,44 46,32 74,44 46,56" fill="#7BA4CC" />
          <polygon points="18,44 46,56 46,61 18,49" fill="#4D7CB0" />
          <polygon points="46,56 74,44 74,49 46,61" fill="#2E5480" />
          <polygon points="28,32 50,22 70,31 48,41" fill="#A9CBEB" />
          <polygon points="28,32 48,41 48,48 28,39" fill="#6390BF" />
          <polygon points="48,41 70,31 70,38 48,48" fill="#3B6491" />
        </g>
      )}
      {kind === 'material_advanced' && (
        <g {...strokeProps}>
          <polygon points="48,10 68,34 48,58 28,34" fill="#8B5BA6" />
          <polygon points="48,10 68,34 48,38" fill="#C799E8" />
          <polygon points="48,10 28,34 48,38" fill="#A974CC" />
          <polygon points="48,38 68,34 48,58" fill="#5C2E78" />
          <polygon points="48,38 28,34 48,58" fill="#754396" />
        </g>
      )}

      {/* Events — 3D miniature icons */}
      {kind === 'event_power' && (
        <g {...strokeProps}>
          <polygon points="54,8 30,36 46,36 40,60 66,30 50,30" fill="#F59E0B" />
          <polygon points="50,12 35,32 45,32" fill="#FEF08A" stroke="none" opacity="0.8" />
        </g>
      )}
      {kind === 'event_vendor' && (
        <g {...strokeProps}>
          <polygon points="22,30 74,30 70,56 26,56" fill="#E8D8C8" />
          <polygon points="18,30 26,16 70,16 78,30" fill="#D96B43" />
          <path d="M34,16 L31,30 M48,16 L48,30 M62,16 L65,30" stroke="#FFFDF7" strokeWidth="2.5" />
          <rect x="38" y="40" width="20" height="16" fill="#9B3F1B" />
        </g>
      )}
      {kind === 'event_orders' && (
        <g {...strokeProps}>
          <polygon
            points="48,10 56,26 74,28 61,40 64,58 48,49 32,58 35,40 22,28 40,26"
            fill="#F5B841"
          />
          <polygon
            points="48,15 54,28 67,29 57,38 59,51 48,45"
            fill="#D98A1A"
            stroke="none"
            opacity="0.35"
          />
        </g>
      )}
      {kind === 'event_contract' && (
        <g {...strokeProps}>
          <polygon points="20,20 72,16 76,52 24,56" fill="#DFD4EE" />
          <polygon points="20,20 48,38 72,16" fill="#B79EDB" />
          <circle cx="48" cy="38" r="6" fill="#7E62A8" />
        </g>
      )}
    </svg>
  );
}
