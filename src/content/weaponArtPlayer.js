// BLACK RELAY — CONCORD / FIELD STENCIL WEAPON MARKS
// Block-cut two-tone vector marks on a 96 x 48 grid.
// Main mass: currentColor. Functional accents: var(--weapon-accent).
// Silhouettes favour square receivers, 45° chamfers, slab magazines and straight rails.

export const WEAPON_ART = Object.freeze({
  'k4-shrike': {
    accent: '#ffd27d',
    body: `
      <g fill="currentColor">
        <path fill-rule="evenodd" d="M4 19 L9 15 H24 V29 H9 L4 25 Z M9 20 H16 V24 H9 Z"/>
        <rect x="21" y="16" width="31" height="12"/>
        <rect x="24" y="28" width="13" height="4"/>
        <polygon points="28,31 38,31 36,43 27,43"/>
        <polygon points="44,28 51,28 49,40 43,40"/>
        <rect x="52" y="16" width="20" height="8"/>
        <rect x="52" y="23" width="20" height="3"/>
        <rect x="70" y="19" width="19" height="5"/>
        <rect x="87" y="15" width="6" height="13"/>
        <rect x="28" y="9" width="18" height="7"/>
        <rect x="33" y="15" width="9" height="2"/>
        <rect x="25" y="12" width="3" height="4"/>
      </g>
      <g fill="var(--weapon-accent)">
        <rect x="41" y="11" width="4" height="3"/>
        <rect x="55" y="18" width="4" height="4"/>
        <rect x="62" y="18" width="4" height="4"/>
        <polygon points="28,40 36,40 35.5,43 28,43"/>
        <rect x="88" y="17" width="2" height="3"/>
        <rect x="88" y="23" width="2" height="3"/>
      </g>
    `,
  },
  'k9-anvil': {
    accent: '#ffd27d',
    body: `
      <g fill="currentColor">
        <path fill-rule="evenodd" d="M3 20 L8 15 H21 V31 H8 L3 27 Z M8 20 H16 V26 H8 Z"/>
        <rect x="20" y="15" width="40" height="14"/>
        <rect x="26" y="9" width="25" height="6"/>
        <rect x="43" y="12" width="8" height="4"/>
        <rect x="27" y="29" width="19" height="12"/>
        <rect x="59" y="16" width="22" height="12"/>
        <rect x="81" y="19" width="8" height="5"/>
        <rect x="89" y="15" width="4" height="12"/>
        <polygon points="67,28 70,28 67,44 64,44"/>
        <polygon points="76,28 79,28 83,44 80,44"/>
        <polygon points="50,29 57,29 56,40 49,40"/>
        <rect x="35" y="5" width="14" height="3"/>
        <rect x="36" y="8" width="3" height="4"/>
        <rect x="45" y="8" width="3" height="4"/>
      </g>
      <g fill="var(--weapon-accent)">
        <rect x="31" y="31" width="11" height="7"/>
        <rect x="62" y="19" width="3" height="3"/>
        <rect x="68" y="19" width="3" height="3"/>
        <rect x="74" y="19" width="3" height="3"/>
        <rect x="90" y="17" width="2" height="3"/>
        <rect x="90" y="23" width="2" height="3"/>
      </g>
    `,
  },
  'k11-longbow': {
    accent: '#ffd27d',
    body: `
      <g fill="currentColor">
        <path fill-rule="evenodd" d="M4 18 H26 V31 H19 L14 36 H7 L4 32 Z M10 22 H18 V27 H10 Z"/>
        <rect x="8" y="14" width="12" height="3"/>
        <rect x="24" y="16" width="27" height="11"/>
        <rect x="51" y="20" width="39" height="3"/>
        <rect x="88" y="16" width="5" height="11"/>
        <rect x="29" y="7" width="30" height="7"/>
        <rect x="26" y="8" width="3" height="5"/>
        <rect x="32" y="14" width="4" height="3"/>
        <rect x="51" y="14" width="4" height="3"/>
        <polygon points="33,27 44,27 42,39 32,39"/>
        <polygon points="24,27 31,27 29,39 23,39"/>
      </g>
      <g fill="var(--weapon-accent)">
        <rect x="54" y="9" width="4" height="3"/>
        <rect x="8" y="18" width="3" height="4"/>
        <rect x="62" y="19" width="4" height="3"/>
        <polygon points="33,37 42,37 41.5,39 33,39"/>
        <rect x="89" y="18" width="2" height="3"/>
        <rect x="89" y="23" width="2" height="3"/>
      </g>
    `,
  },
  'k20-bulwark': {
    accent: '#ffd27d',
    body: `
      <g fill="currentColor">
        <rect x="6" y="36" width="30" height="5"/>
        <polygon points="15,30 33,30 36,36 12,36"/>
        <rect x="14" y="16" width="42" height="14"/>
        <rect x="22" y="9" width="20" height="7"/>
        <rect x="34" y="5" width="16" height="3"/>
        <rect x="36" y="8" width="3" height="4"/>
        <rect x="48" y="8" width="3" height="4"/>
        <rect x="5" y="23" width="12" height="13"/>
        <rect x="17" y="27" width="7" height="4"/>
        <rect x="56" y="17" width="16" height="12"/>
        <rect x="72" y="20" width="16" height="6"/>
        <rect x="88" y="16" width="5" height="13"/>
      </g>
      <g fill="var(--weapon-accent)">
        <rect x="7" y="25" width="8" height="7"/>
        <rect x="58" y="19" width="3" height="3"/>
        <rect x="64" y="19" width="3" height="3"/>
        <rect x="70" y="19" width="3" height="3"/>
        <rect x="89" y="18" width="2" height="3"/>
        <rect x="89" y="24" width="2" height="3"/>
      </g>
    `,
  },
  'r12-cinder': {
    accent: '#ffd27d',
    body: `
      <g fill="currentColor">
        <path fill-rule="evenodd" d="M3 18 H18 V31 H9 L3 26 Z M8 21 H14 V26 H8 Z"/>
        <rect x="17" y="16" width="30" height="12"/>
        <rect x="42" y="13" width="27" height="3"/>
        <rect x="42" y="17" width="25" height="10"/>
        <rect x="67" y="20" width="23" height="5"/>
        <rect x="82" y="14" width="4" height="12"/>
        <rect x="90" y="17" width="3" height="11"/>
        <polygon points="24,28 36,28 33,43 22,43"/>
        <polygon points="39,28 46,28 44,40 38,40"/>
        <rect x="26" y="12" width="10" height="4"/>
      </g>
      <g fill="var(--weapon-accent)">
        <rect x="46" y="19" width="5" height="3"/>
        <rect x="54" y="19" width="5" height="3"/>
        <polygon points="25,33 34,33 33,37 24,36"/>
        <rect x="29" y="14" width="4" height="2"/>
      </g>
    `,
  },
  'r6-grinder': {
    accent: '#ffd27d',
    body: `
      <g fill="currentColor">
        <path fill-rule="evenodd" d="M3 19 L7 15 H20 V31 H8 L3 27 Z M7 20 H15 V26 H7 Z"/>
        <rect x="18" y="15" width="38" height="14"/>
        <rect x="24" y="8" width="26" height="7"/>
        <rect x="33" y="5" width="12" height="3"/>
        <rect x="56" y="16" width="16" height="12"/>
        <rect x="72" y="19" width="18" height="5"/>
        <rect x="89" y="16" width="4" height="11"/>
        <rect x="18" y="29" width="17" height="12"/>
        <rect x="35" y="31" width="8" height="3"/>
        <rect x="35" y="36" width="8" height="3"/>
        <polygon points="49,29 56,29 55,40 48,40"/>
        <polygon points="63,28 66,28 64,44 61,44"/>
        <polygon points="73,28 76,28 80,44 77,44"/>
      </g>
      <g fill="var(--weapon-accent)">
        <rect x="20" y="31" width="12" height="7"/>
        <rect x="38" y="10" width="6" height="3"/>
        <rect x="59" y="19" width="3" height="3"/>
        <rect x="65" y="19" width="3" height="3"/>
        <rect x="71" y="19" width="3" height="3"/>
        <rect x="90" y="18" width="2" height="3"/>
        <rect x="90" y="24" width="2" height="3"/>
      </g>
    `,
  },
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
      </g>
    `,
  },
  'r8-vulture': {
    accent: '#ffd27d',
    body: `
      <g fill="currentColor">
        <path fill-rule="evenodd" d="M4 18 H25 V31 H18 L14 36 H7 L4 31 Z M9 22 H17 V27 H9 Z"/>
        <rect x="24" y="16" width="25" height="10"/>
        <rect x="49" y="20" width="40" height="3"/>
        <rect x="88" y="17" width="5" height="9"/>
        <rect x="30" y="7" width="29" height="7"/>
        <rect x="27" y="8" width="3" height="5"/>
        <rect x="33" y="14" width="4" height="3"/>
        <rect x="51" y="14" width="4" height="3"/>
        <polygon points="34,26 44,26 42,38 33,38"/>
        <polygon points="25,26 32,26 30,38 24,38"/>
        <rect x="8" y="14" width="12" height="3"/>
      </g>
      <g fill="var(--weapon-accent)">
        <rect x="54" y="9" width="4" height="3"/>
        <rect x="8" y="18" width="3" height="4"/>
        <polygon points="34,36 42,36 41.5,38 34,38"/>
        <rect x="62" y="19" width="4" height="3"/>
        <rect x="89" y="19" width="2" height="3"/>
      </g>
    `,
  },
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
      </g>
    `,
  },
});