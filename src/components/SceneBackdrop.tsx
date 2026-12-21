import React from 'react';

export type SceneKind = 'factory' | 'public' | 'contracts';

/**
 * Fixed bottom-anchored panoramic 2px ink line-art illustrations that sit
 * softly behind the tabletop zones to give each page distinct character.
 */
export function SceneBackdrop({ scene }: { scene: SceneKind }) {
  const strokeProps = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  return (
    <div className="scf-scene-backdrop" aria-hidden="true">
      {scene === 'factory' && (
        <svg
          viewBox="0 0 1440 260"
          preserveAspectRatio="xMidYMax slice"
          className="w-full h-full"
        >
          <g {...strokeProps}>
            {/* Horizon rail & ties */}
            <path d="M0 242 H1440" />
            <path d="M0 250 H1440" />
            <path d="M60 242 v8 M120 242 v8 M180 242 v8 M240 242 v8 M300 242 v8 M360 242 v8 M420 242 v8 M480 242 v8 M540 242 v8 M600 242 v8 M660 242 v8 M720 242 v8 M780 242 v8 M840 242 v8 M900 242 v8 M960 242 v8 M1020 242 v8 M1080 242 v8 M1140 242 v8 M1200 242 v8 M1260 242 v8 M1320 242 v8 M1380 242 v8" />

            {/* Left sawtooth factory hall + tall smokestacks */}
            <path d="M40 242 V136 L110 100 V136 L180 100 V136 L250 100 V136 L320 100 V242" />
            <rect x="78" y="160" width="38" height="32" rx="2" />
            <rect x="138" y="160" width="38" height="32" rx="2" />
            <rect x="198" y="160" width="38" height="32" rx="2" />
            <rect x="258" y="160" width="38" height="32" rx="2" />
            {/* Smokestacks + gentle steam wisps */}
            <path d="M72 120 L78 46 H102 L108 102" />
            <path d="M84 36 C82 22, 102 22, 108 12 C116 4, 134 10, 144 8" />
            <path d="M132 108 L138 64 H158 L162 110" />
            <path d="M144 54 C146 42, 162 44, 168 34 C174 26, 190 28, 200 24" />

            {/* Ore cart on rails */}
            <path d="M368 214 H424 L416 234 H376 Z" />
            <path d="M376 214 L388 202 L404 206 L418 214" />
            <circle cx="384" cy="238" r="4" />
            <circle cx="408" cy="238" r="4" />

            {/* Center silos + conveyor bridge */}
            <path d="M470 242 V132 C470 118, 526 118, 526 132 V242" />
            <path d="M470 144 H526 M470 182 H526" />
            <path d="M538 242 V148 C538 136, 588 136, 588 148 V242" />
            <path d="M538 162 H588 M538 196 H588" />
            {/* Angled conveyor */}
            <path d="M588 176 L710 124" />
            <path d="M588 188 L710 136" />
            <path d="M620 175 V242 M675 151 V242" />

            {/* Large decorative background gear */}
            <circle cx="775" cy="182" r="38" />
            <circle cx="775" cy="182" r="14" />
            <path d="M775 134 v12 M775 218 v12 M727 182 h12 M811 182 h12 M741 148 l9 9 M800 207 l9 9 M809 148 l-9 9 M750 207 l-9 9" />

            {/* Water tower */}
            <path d="M876 242 L896 148 H944 L964 242" />
            <path d="M884 202 H956 M892 174 H948" />
            <rect x="884" y="92" width="72" height="56" rx="4" />
            <path d="M878 92 L920 62 L962 92" />

            {/* Right gantry crane + main foundry */}
            <path d="M1030 242 V72 H1054 V242" />
            <path d="M1030 72 H1210 L1054 118" />
            <path d="M1030 100 L1054 124 M1030 140 L1054 164 M1030 180 L1054 204" />
            <path d="M1170 72 V146" />
            <rect x="1152" y="146" width="36" height="24" rx="2" />
            {/* Right warehouse */}
            <path d="M1230 242 V132 L1315 88 L1400 132 V242" />
            <path d="M1275 242 V180 H1355 V242" />
            <path d="M1275 200 H1355 M1275 220 H1355" />
            <path d="M1248 148 H1382" />
          </g>
        </svg>
      )}

      {scene === 'public' && (
        <svg
          viewBox="0 0 1440 260"
          preserveAspectRatio="xMidYMax slice"
          className="w-full h-full"
        >
          <g {...strokeProps}>
            {/* Market plaza & harbor water line */}
            <path d="M0 244 H1440" />
            <path d="M0 253 Q30 248, 60 253 T120 253 T180 253 T240 253 M1120 253 Q1150 248, 1180 253 T1240 253 T1300 253 T1360 253 T1420 253" />

            {/* Left cargo crane & stacked crates */}
            <path d="M60 244 V104 H84 V244" />
            <path d="M84 104 L208 64" />
            <path d="M84 128 L168 78" />
            <path d="M196 68 V138" />
            <rect x="176" y="138" width="40" height="30" rx="2" />
            <rect x="108" y="210" width="42" height="34" rx="2" />
            <rect x="150" y="210" width="42" height="34" rx="2" />
            <rect x="128" y="176" width="42" height="34" rx="2" />
            <path d="M108 210 L150 244 M150 210 L192 244" />

            {/* Market stalls with scalloped awnings */}
            <path d="M270 244 V178 H420 V244" />
            <path d="M258 178 L278 148 H412 L432 178" />
            <path d="M258 178 Q275 194, 292 178 Q309 194, 326 178 Q343 194, 360 178 Q377 194, 394 178 Q411 194, 432 178" />
            <path d="M294 148 V178 M328 148 V178 M362 148 V178 M396 148 V178" />
            <rect x="292" y="212" width="106" height="32" rx="2" />

            {/* Central Grand Trade Exchange Hall with dome & clock */}
            <path d="M510 244 V142 H930 V244" />
            <path d="M496 142 L720 96 L944 142" />
            {/* Dome + spire */}
            <path d="M652 108 C652 52, 788 52, 788 108" />
            <path d="M720 56 V28 M710 38 H730" />
            <circle cx="720" cy="120" r="14" />
            <path d="M720 112 V120 L726 124" />
            {/* Arched colonnade */}
            <path d="M542 244 V186 A22 22 0 0 1 586 186 V244" />
            <path d="M612 244 V186 A22 22 0 0 1 656 186 V244" />
            <path d="M686 244 V178 A34 34 0 0 1 754 178 V244" />
            <path d="M784 244 V186 A22 22 0 0 1 828 186 V244" />
            <path d="M854 244 V186 A22 22 0 0 1 898 186 V244" />
            {/* Banner flags */}
            <path d="M524 128 V76 M524 76 L556 86 L524 96" />
            <path d="M916 128 V76 M916 76 L884 86 L916 96" />

            {/* Right vendor booth */}
            <path d="M998 244 V178 H1138 V244" />
            <path d="M986 178 L1006 148 H1130 L1150 178" />
            <path d="M986 178 Q1004 194, 1022 178 Q1040 194, 1058 178 Q1076 194, 1094 178 Q1112 194, 1130 178 Q1140 190, 1150 178" />
            <rect x="1020" y="212" width="96" height="32" rx="2" />

            {/* Right shipping barge with cargo containers */}
            <path d="M1200 220 H1410 L1390 244 H1220 Z" />
            <rect x="1234" y="182" width="56" height="38" rx="2" />
            <rect x="1294" y="182" width="56" height="38" rx="2" />
            <rect x="1264" y="144" width="56" height="38" rx="2" />
            <path d="M1366 220 V172 H1388 V220" />
            <path d="M1374 162 C1376 148, 1396 150, 1404 140" />
          </g>
        </svg>
      )}

      {scene === 'contracts' && (
        <svg
          viewBox="0 0 1440 260"
          preserveAspectRatio="xMidYMax slice"
          className="w-full h-full"
        >
          <g {...strokeProps}>
            {/* Drafting border line & corner flourishes */}
            <path d="M24 242 H1416" />
            <path d="M24 250 H1416" />
            <path d="M24 242 V180 M44 222 H84 M1416 242 V180 M1396 222 H1356" />

            {/* Left stacked ledgers */}
            <rect x="76" y="198" width="160" height="44" rx="4" />
            <path d="M92 212 H220 M92 226 H196" />
            <rect x="94" y="158" width="146" height="40" rx="4" />
            <path d="M110 172 H224 M110 184 H186" />

            {/* Unrolled wax-sealed scroll */}
            <path d="M310 162 C310 142, 336 142, 336 162 V242" />
            <path d="M323 142 H500 C514 142, 524 152, 524 166 V242" />
            <path d="M356 172 H494 M356 190 H494 M356 208 H452" />
            {/* Wax seal */}
            <circle cx="486" cy="220" r="14" />
            <circle cx="486" cy="220" r="8" />
            <path d="M480 232 L476 248 M492 232 L496 248" />

            {/* Center balance scales */}
            <path d="M680 242 H760" />
            <path d="M720 242 V92" />
            <circle cx="720" cy="84" r="8" />
            <path d="M610 112 H830" />
            {/* Left pan */}
            <path d="M610 112 L582 184 H638 Z" />
            <path d="M576 184 C576 204, 644 204, 644 184" />
            {/* Right pan */}
            <path d="M830 112 L802 184 H858 Z" />
            <path d="M796 184 C796 204, 864 204, 864 184" />

            {/* Sealed envelope */}
            <rect x="936" y="160" width="150" height="82" rx="4" />
            <path d="M936 162 L1011 212 L1086 162" />
            <circle cx="1011" cy="206" r="10" />

            {/* Fountain pen & inkwell */}
            <path d="M1160 242 V194 L1176 174 H1212 L1228 194 V242 Z" />
            <rect x="1174" y="162" width="40" height="12" rx="2" />
            <path d="M1260 238 L1356 98 L1374 110 L1278 250 L1250 246 Z" />
            <path d="M1332 134 L1350 146" />
          </g>
        </svg>
      )}
    </div>
  );
}

/**
 * Small 2px ink line-art vignette for empty states on the Contracts tab.
 */
export function ContractEmptyArt({ kind }: { kind: 'posts' | 'market' | 'new' }) {
  const strokeProps = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  if (kind === 'posts') {
    return (
      <svg width="56" height="44" viewBox="0 0 56 44" aria-hidden="true" className="shrink-0 opacity-80">
        <g {...strokeProps}>
          <path d="M10 10 H38 L46 18 V36 H10 Z" />
          <path d="M38 10 V18 H46" />
          <path d="M17 20 H33 M17 27 H27" />
          <circle cx="36" cy="29" r="5" />
        </g>
      </svg>
    );
  }

  if (kind === 'market') {
    return (
      <svg width="56" height="44" viewBox="0 0 56 44" aria-hidden="true" className="shrink-0 opacity-75">
        <g {...strokeProps}>
          <path d="M14 36 H42 M28 36 V10" />
          <path d="M12 14 H44" />
          <path d="M12 14 L6 26 H18 Z" />
          <path d="M44 14 L38 26 H50 Z" />
        </g>
      </svg>
    );
  }

  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <g {...strokeProps}>
        <rect x="6" y="4" width="16" height="22" rx="2" />
        <path d="M10 11 H18 M10 16 H15" />
        <circle cx="22" cy="22" r="5" />
        <path d="M20 26 L19 30 M24 26 L25 30" />
      </g>
    </svg>
  );
}
