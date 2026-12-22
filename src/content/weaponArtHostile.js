// BLACK RELAY / FIELD STENCIL / Ashfront hostile weapon marks
// Block-cut two-tone vectors on a 96 x 48 weapon-mark grid.
// Muzzle points RIGHT. Ink = currentColor. Functional accents = var(--weapon-accent).
// The Ashfront line is deliberately slab-sided: welded boxes, exposed tubes and hard 45° cuts.
// No <svg> wrapper: each body is raw SVG shapes sized for viewBox="0 0 96 48".

export const WEAPON_ART = Object.freeze({
  // R-12 CINDER: welded receiver, exposed gas tube, slab stock and a hard-edged box magazine.
  'r12-cinder': {
    accent: '#ffd27d',
    body: `
<g fill="currentColor">
  <path fill-rule="evenodd" d="M3 17 H18 V31 H9 L3 27 Z M8 21 H14 V25 H8 Z"/>
  <rect x="17" y="16" width="29" height="12"/>
  <rect x="44" y="12" width="29" height="3"/>
  <rect x="44" y="17" width="24" height="9"/>
  <rect x="68" y="20" width="23" height="5"/>
  <rect x="82" y="13" width="4" height="13"/>
  <rect x="90" y="17" width="3" height="10"/>
  <polygon points="25,28 37,28 34,42 23,42"/>
  <polygon points="40,28 47,28 45,39 39,39"/>
  <rect x="27" y="11" width="10" height="4"/>
</g>
<g fill="var(--weapon-accent)">
  <rect x="46" y="18" width="5" height="4"/>
  <rect x="54" y="18" width="5" height="4"/>
  <polygon points="26,34 35,34 34,38 25,37"/>
  <rect x="30" y="13" width="4" height="2"/>
</g>`,
  },

  // R-6 GRINDER: slab receiver, side ammunition crate and a square-cut barrel jacket.
  'r6-grinder': {
    accent: '#ffd27d',
    body: `
<g fill="currentColor">
  <path fill-rule="evenodd" d="M3 18 L9 18 H19 V31 H8 L3 27 Z M7 21 H14 V26 H7 Z"/>
  <rect x="17" y="15" width="38" height="14"/>
  <rect x="23" y="9" width="24" height="6"/>
  <rect x="32" y="5" width="13" height="3"/>
  <rect x="33" y="8" width="3" height="3"/>
  <rect x="44" y="8" width="3" height="3"/>
  <rect x="55" y="18" width="25" height="6"/>
  <rect x="55" y="16" width="15" height="11"/>
  <rect x="87" y="15" width="6" height="12"/>
  <rect x="17" y="29" width="17" height="12"/>
  <rect x="34" y="31" width="10" height="3"/>
  <polygon points="49,29 56,29 55,40 48,40"/>
  <polygon points="64,29 67,29 64,43 61,43"/>
  <polygon points="73,29 76,29 80,43 77,43"/>
</g>
<g fill="var(--weapon-accent)">
  <rect x="19" y="31" width="12" height="7"/>
  <rect x="36" y="10" width="6" height="3"/>
  <rect x="58" y="18" width="3" height="3"/>
  <rect x="64" y="18" width="3" height="3"/>
  <rect x="70" y="18" width="3" height="3"/>
  <rect x="88" y="17" width="2" height="3"/>
  <rect x="88" y="23" width="2" height="3"/>
</g>`,
  },

  // R-4 BREACHER: twin straight tubes, square pump block and a hard muzzle brake.
  'r4-breacher': {
    accent: '#ffd27d',
    body: `
<g fill="currentColor">
  <path fill-rule="evenodd" d="M4 16 H22 V29 H12 L5 25 Z M9 19 H16 V24 H9 Z"/>
  <rect x="20" y="16" width="27" height="12"/>
  <rect x="46" y="17" width="42" height="5"/>
  <rect x="87" y="14" width="5" height="12"/>
  <rect x="46" y="24" width="36" height="4"/>
  <rect x="57" y="20" width="15" height="8"/>
  <polygon points="42,28 49,28 47,40 41,40"/>
  <rect x="25" y="12" width="16" height="3"/>
</g>
<g fill="var(--weapon-accent)">
  <rect x="59" y="22" width="3" height="4"/>
  <rect x="64" y="22" width="3" height="4"/>
  <rect x="69" y="22" width="3" height="4"/>
  <rect x="34" y="25" width="7" height="3"/>
  <rect x="88" y="16" width="2" height="8"/>
</g>`,
  },

  // R-8 VULTURE: double-cut skeletal stock, compact optic block and a thin long barrel.
  'r8-vulture': {
    accent: '#ffd27d',
    body: `
<g fill="currentColor">
  <path fill-rule="evenodd" d="M4 17 H26 V31 H18 L14 35 H7 L4 31 Z M9 20 H16 V23 H9 Z M9 26 H16 V29 H9 Z"/>
  <rect x="24" y="16" width="28" height="10"/>
  <rect x="52" y="20" width="36" height="3"/>
  <rect x="88" y="17" width="5" height="9"/>
  <rect x="30" y="7" width="26" height="6"/>
  <rect x="28" y="8" width="2" height="5"/>
  <rect x="33" y="13" width="4" height="3"/>
  <rect x="49" y="13" width="4" height="3"/>
  <polygon points="35,26 45,26 43,37 34,37"/>
  <polygon points="26,26 33,26 31,37 25,37"/>
  <rect x="8" y="14" width="12" height="3"/>
</g>
<g fill="var(--weapon-accent)">
  <rect x="51" y="9" width="4" height="3"/>
  <rect x="8" y="18" width="3" height="4"/>
  <polygon points="35,35 43,35 42.5,37 35,37"/>
  <rect x="61" y="19" width="4" height="3"/>
  <rect x="89" y="19" width="2" height="3"/>
</g>`,
  },

  // R-5 WASP: folding wire stock, compact slab receiver, short barrel and box magazine.
  'r5-wasp': {
    accent: '#ffd27d',
    body: `
<g fill="currentColor">
  <rect x="2" y="15" width="3" height="16"/>
  <rect x="5" y="17" width="8" height="3"/>
  <rect x="5" y="26" width="8" height="3"/>
  <polygon points="5,17 8,17 12,26 9,26"/>
  <rect x="12" y="16" width="34" height="11"/>
  <rect x="20" y="8" width="17" height="7"/>
  <rect x="46" y="16" width="19" height="9"/>
  <rect x="65" y="19" width="21" height="5"/>
  <rect x="86" y="16" width="5" height="11"/>
  <polygon points="24,27 35,27 33,41 23,41"/>
  <polygon points="38,27 45,27 43,39 37,39"/>
  <polygon points="50,25 56,25 54,35 49,35"/>
</g>
<g fill="var(--weapon-accent)">
  <rect x="32" y="10" width="4" height="3"/>
  <rect x="48" y="18" width="4" height="3"/>
  <rect x="54" y="18" width="4" height="3"/>
  <polygon points="24,38 33,38 32.5,41 24,41"/>
  <rect x="87" y="18" width="2" height="3"/>
</g>`,
  },
});