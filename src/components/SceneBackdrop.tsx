import React from 'react';

export type SceneKind = 'factory' | 'public' | 'market' | 'contracts';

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
          {/* Layered industrial horizon silhouette & warm glowing factory windows */}
          <g stroke="none">
            <path d="M0 242 V190 L90 164 L180 184 L310 154 L460 188 L640 146 L840 178 L1020 148 L1220 176 L1440 156 V242 Z" fill="var(--mch-border)" opacity="0.28" />
            <path d="M40 242 V136 L110 100 V136 L180 100 V136 L250 100 V136 L320 100 V242 Z" fill="var(--raw-border)" opacity="0.24" />
            <rect x="78" y="160" width="38" height="32" rx="2" fill="#F5B841" opacity="0.6" />
            <rect x="138" y="160" width="38" height="32" rx="2" fill="#F5B841" opacity="0.6" />
            <rect x="198" y="160" width="38" height="32" rx="2" fill="#F5B841" opacity="0.5" />
            <rect x="258" y="160" width="38" height="32" rx="2" fill="#F5B841" opacity="0.6" />
            <path d="M470 242 V132 C470 118, 526 118, 526 132 V242 Z" fill="var(--prd-border)" opacity="0.24" />
            <path d="M538 242 V148 C538 136, 588 136, 588 148 V242 Z" fill="var(--prd-border)" opacity="0.2" />
            <path d="M1230 242 V132 L1315 88 L1400 132 V242 Z" fill="var(--upg-border)" opacity="0.24" />
          </g>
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
            <path d="M72 120 L78 46 H102 L108 102" />
            <path d="M84 36 C82 22, 102 22, 108 12 C116 4, 134 10, 144 8" />
            <path d="M132 108 L138 64 H158 L162 110" />
            <path d="M144 54 C146 42, 162 44, 168 34 C174 26, 190 28, 200 24" />

            {/* Ore cart */}
            <path d="M368 214 H424 L416 234 H376 Z" />
            <path d="M376 214 L388 202 L404 206 L418 214" />
            <circle cx="384" cy="238" r="4" />
            <circle cx="408" cy="238" r="4" />

            {/* Center silos + conveyor bridge */}
            <path d="M470 242 V132 C470 118, 526 118, 526 132 V242" />
            <path d="M470 144 H526 M470 182 H526" />
            <path d="M538 242 V148 C538 136, 588 136, 588 148 V242" />
            <path d="M538 162 H588 M538 196 H588" />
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

            {/* Right gantry crane + warehouse */}
            <path d="M1030 242 V72 H1054 V242" />
            <path d="M1030 72 H1210 L1054 118" />
            <path d="M1030 100 L1054 124 M1030 140 L1054 164 M1030 180 L1054 204" />
            <path d="M1170 72 V146" />
            <rect x="1152" y="146" width="36" height="24" rx="2" />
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
          {/* Soft civic exchange fills & warm clocktower glow */}
          <g stroke="none">
            <path d="M430 244 V142 L720 90 L1010 142 V244 Z" fill="var(--ord-border)" opacity="0.24" />
            <path d="M652 106 V48 C652 16, 788 16, 788 48 V106 Z" fill="var(--ev-border)" opacity="0.3" />
            <circle cx="720" cy="82" r="22" fill="#FDE68A" opacity="0.65" />
            <rect x="128" y="138" width="110" height="72" rx="3" fill="var(--ev-border)" opacity="0.22" />
            <circle cx="1214" cy="166" r="32" fill="var(--upg-border)" opacity="0.28" />
            <circle cx="1322" cy="180" r="26" fill="var(--upg-border)" opacity="0.24" />
          </g>
          <g {...strokeProps}>
            {/* Civic plaza promenade & steps */}
            <path d="M0 244 H1440" />
            <path d="M40 252 H1400" />

            {/* Left bulletin kiosk & streetlamp */}
            <rect x="128" y="138" width="110" height="72" rx="3" />
            <path d="M116 138 L183 108 L250 138" />
            <path d="M144 156 H222 M144 172 H204 M144 188 H190" />
            <path d="M148 210 V244 M218 210 V244" />
            <path d="M312 244 V120" />
            <path d="M298 120 H326 L320 98 H304 Z" />
            <path d="M312 98 V88" />

            {/* Central Grand Civic Exchange & Clocktower */}
            <path d="M430 244 V142 H1010 V244" />
            <path d="M412 142 L720 90 L1028 142" />
            {/* Tall clocktower dome */}
            <path d="M652 106 V48 C652 16, 788 16, 788 48 V106" />
            <path d="M720 24 V4 M708 14 H732" />
            <circle cx="720" cy="82" r="22" />
            <path d="M720 66 V82 L732 88" />
            {/* Grand arched colonnade */}
            <path d="M466 244 V184 A24 24 0 0 1 514 184 V244" />
            <path d="M542 244 V184 A24 24 0 0 1 590 184 V244" />
            <path d="M618 244 V184 A24 24 0 0 1 666 184 V244" />
            <path d="M694 244 V172 A26 26 0 0 1 746 172 V244" />
            <path d="M774 244 V184 A24 24 0 0 1 822 184 V244" />
            <path d="M850 244 V184 A24 24 0 0 1 898 184 V244" />
            <path d="M926 244 V184 A24 24 0 0 1 974 184 V244" />
            {/* Ceremonial banners */}
            <path d="M452 128 V68 M452 68 L492 80 L452 92" />
            <path d="M988 128 V68 M988 68 L948 80 L988 92" />

            {/* Right streetlamp & stylized plaza trees */}
            <path d="M1112 244 V120" />
            <path d="M1098 120 H1126 L1120 98 H1104 Z" />
            <path d="M1112 98 V88" />
            <path d="M1214 244 V196" />
            <circle cx="1214" cy="166" r="32" />
            <path d="M1214 196 L1196 178 M1214 190 L1232 172" />
            <path d="M1322 244 V206" />
            <circle cx="1322" cy="180" r="26" />
            <path d="M1322 206 L1308 190" />
          </g>
        </svg>
      )}

      {scene === 'market' && (
        <svg
          viewBox="0 0 1440 260"
          preserveAspectRatio="xMidYMax slice"
          className="w-full h-full"
        >
          {/* Warm market pavilion glass glow, awnings & harbor freighter fills */}
          <g stroke="none">
            <path d="M484 242 V136 C484 48, 946 48, 946 136 V242 Z" fill="var(--ord-border)" opacity="0.2" />
            <path d="M254 168 L278 128 H426 L450 168 Z" fill="var(--vnd-border)" opacity="0.32" />
            <path d="M962 168 L984 128 H1098 L1120 168 Z" fill="var(--upg-border)" opacity="0.32" />
            <rect x="284" y="188" width="12" height="14" rx="5" fill="#FBBF24" opacity="0.7" />
            <rect x="408" y="188" width="12" height="14" rx="5" fill="#FBBF24" opacity="0.7" />
            <path d="M1146 208 H1412 L1390 242 H1168 Z" fill="var(--prd-border)" opacity="0.28" />
          </g>
          <g {...strokeProps}>
            {/* Cobblestone quay & harbor waves */}
            <path d="M0 242 H1440" />
            <path d="M0 252 Q24 246, 48 252 T96 252 T144 252 T192 252 M1080 252 Q1108 245, 1136 252 T1192 252 T1248 252 T1304 252 T1360 252 T1416 252" />

            {/* Left tall harbor crane hoisting a crate */}
            <path d="M44 242 V92 H72 V242" />
            <path d="M44 128 L72 152 M44 166 L72 190 M44 204 L72 228" />
            <path d="M72 92 L226 48" />
            <path d="M72 120 L180 62" />
            <path d="M214 52 V136" />
            <rect x="192" y="136" width="44" height="32" rx="2" />
            <path d="M192 136 L236 168 M236 136 L192 168" />
            {/* Dock barrels & stacked crates */}
            <ellipse cx="112" cy="212" rx="14" ry="5" />
            <path d="M98 212 V242 M126 212 V242 M98 227 H126" />
            <rect x="138" y="206" width="42" height="36" rx="2" />
            <rect x="180" y="206" width="42" height="36" rx="2" />
            <rect x="158" y="172" width="42" height="34" rx="2" />

            {/* Left striped merchant stall with hanging lanterns */}
            <path d="M268 242 V168 H436 V242" />
            <path d="M254 168 L278 128 H426 L450 168" />
            <path d="M254 168 Q272 186, 290 168 Q308 186, 326 168 Q344 186, 362 168 Q380 186, 398 168 Q416 186, 434 168 Q442 178, 450 168" />
            <path d="M294 128 V168 M328 128 V168 M362 128 V168 M396 128 V168" />
            {/* Lanterns */}
            <path d="M290 176 V188" />
            <rect x="284" y="188" width="12" height="14" rx="5" />
            <path d="M414 176 V188" />
            <rect x="408" y="188" width="12" height="14" rx="5" />
            <rect x="288" y="208" width="128" height="34" rx="2" />

            {/* Center ornate arched glass-roofed Market Pavilion */}
            <path d="M484 242 V136 H946 V242" />
            {/* Vaulted glass barrel roof */}
            <path d="M484 136 C484 48, 946 48, 946 136" />
            <path d="M558 136 C558 70, 872 70, 872 136" />
            <path d="M636 136 C636 90, 794 90, 794 136" />
            <path d="M715 62 V28" />
            <circle cx="715" cy="22" r="6" />
            {/* Pavilion window ribs */}
            <path d="M524 136 V96 M584 136 V76 M648 136 V64 M782 136 V64 M846 136 V76 M906 136 V96" />
            {/* Festive pennant garland */}
            <path d="M484 148 Q600 176, 715 148 Q830 176, 946 148" />
            {/* Central market entrance + displays */}
            <path d="M674 242 V176 A41 41 0 0 1 756 176 V242" />
            <path d="M522 242 V186 A22 22 0 0 1 566 186 V242" />
            <path d="M594 242 V186 A22 22 0 0 1 638 186 V242" />
            <path d="M792 242 V186 A22 22 0 0 1 836 186 V242" />
            <path d="M864 242 V186 A22 22 0 0 1 908 186 V242" />

            {/* Right artisan stall + weighing scale */}
            <path d="M976 242 V168 H1106 V242" />
            <path d="M962 168 L984 128 H1098 L1120 168" />
            <path d="M962 168 Q980 186, 998 168 Q1016 186, 1034 168 Q1052 186, 1070 168 Q1088 186, 1106 168 Q1113 178, 1120 168" />
            <path d="M1002 128 V168 M1040 128 V168 M1078 128 V168" />
            <rect x="996" y="208" width="90" height="34" rx="2" />

            {/* Right steam freighter with stacked containers */}
            <path d="M1146 208 H1412 L1390 242 H1168 Z" />
            <path d="M1146 220 H1404" />
            <rect x="1182" y="172" width="50" height="36" rx="2" />
            <rect x="1234" y="172" width="50" height="36" rx="2" />
            <rect x="1208" y="138" width="50" height="34" rx="2" />
            {/* Bridge + funnel + steam */}
            <rect x="1310" y="148" width="60" height="60" rx="2" />
            <path d="M1324 166 H1356 M1324 182 H1356" />
            <path d="M1332 148 V112 H1358 V148" />
            <path d="M1344 102 C1348 84, 1372 86, 1386 72 C1396 62, 1416 64, 1428 58" />
          </g>
        </svg>
      )}

      {scene === 'contracts' && (
        <svg
          viewBox="0 0 1440 260"
          preserveAspectRatio="xMidYMax slice"
          className="w-full h-full"
        >
          {/* Warm desk ledger fills & crimson wax seal accent */}
          <g stroke="none">
            <rect x="76" y="198" width="160" height="44" rx="4" fill="var(--ctr-border)" opacity="0.22" />
            <path d="M323 142 H500 C514 142, 524 152, 524 166 V242 H336 V162 C336 142, 310 142, 310 162 Z" fill="var(--ev-border)" opacity="0.2" />
            <circle cx="486" cy="220" r="14" fill="#DC2626" opacity="0.45" />
            <rect x="936" y="160" width="150" height="82" rx="4" fill="var(--ctr-border)" opacity="0.2" />
            <circle cx="1011" cy="206" r="10" fill="#DC2626" opacity="0.45" />
          </g>
          <g {...strokeProps}>
            <path d="M24 242 H1416" />
            <path d="M24 250 H1416" />
            <path d="M24 242 V180 M44 222 H84 M1416 242 V180 M1396 222 H1356" />

            <rect x="76" y="198" width="160" height="44" rx="4" />
            <path d="M92 212 H220 M92 226 H196" />
            <rect x="94" y="158" width="146" height="40" rx="4" />
            <path d="M110 172 H224 M110 184 H186" />

            <path d="M310 162 C310 142, 336 142, 336 162 V242" />
            <path d="M323 142 H500 C514 142, 524 152, 524 166 V242" />
            <path d="M356 172 H494 M356 190 H494 M356 208 H452" />
            <circle cx="486" cy="220" r="14" />
            <circle cx="486" cy="220" r="8" />
            <path d="M480 232 L476 248 M492 232 L496 248" />

            <path d="M680 242 H760" />
            <path d="M720 242 V92" />
            <circle cx="720" cy="84" r="8" />
            <path d="M610 112 H830" />
            <path d="M610 112 L582 184 H638 Z" />
            <path d="M576 184 C576 204, 644 204, 644 184" />
            <path d="M830 112 L802 184 H858 Z" />
            <path d="M796 184 C796 204, 864 204, 864 184" />

            <rect x="936" y="160" width="150" height="82" rx="4" />
            <path d="M936 162 L1011 212 L1086 162" />
            <circle cx="1011" cy="206" r="10" />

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
