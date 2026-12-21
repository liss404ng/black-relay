// BLACK RELAY — Brood bioform weapon marks.
// Original two-tone SVG bodies on a 96 x 48 slot. Pale ink is currentColor; coral accent is the weapon accent slot.
export const WEAPON_ART = Object.freeze({
  'bone-claws': {
    accent: '#ff8a6b',
    body: `
<path fill="currentColor" d="M 24 11 C 38 5 60 4 76 7 C 85.5 8.8 89.5 12 91.5 19 C 87.5 15 81 13 72 12 C 57 11 41 16 31 20 Z"/>
<path fill="currentColor" d="M 24 21 C 40 17 56 15 70 18 C 81.5 20 87.5 24 91.5 31 C 85.5 26.5 79 24 70 24 C 55 23 42 24 31 28 Z"/>
<path fill="currentColor" d="M 27 28 C 40 25 53 25 65 30 C 75.5 34 81.5 38 86 43 C 78.5 40.2 71 38.2 63 36 C 49 33 38 33 30 36 Z"/>
<path fill="currentColor" d="M 7 22 C 9 17 14 13 21 12 L 29 10.5 L 36 16 L 33 22 L 35.5 28.5 L 31 36 L 24 39.5 L 13 39 L 7 34 L 11.5 28.5 L 6.5 26 Z"/>
<path fill="var(--weapon-accent)" d="M 13 21.5 L 20 17 L 22.5 18.3 L 15.5 23.8 Z"/>
<path fill="var(--weapon-accent)" d="M 15 32.5 L 22 28 L 24.5 29.4 L 18 34.3 Z"/>
<circle fill="var(--weapon-accent)" cx="28.5" cy="24.8" r="3.1"/>
`,
  },
  'larval-fangs': {
    accent: '#ff8a6b',
    body: `
<path fill="currentColor" d="M 16 14 C 24 7.5 40 5 55 7.5 C 70 9.5 81 13 86 19.5 C 80 16.5 73 14.5 64 13.5 C 50 12.5 36 15 25 22 Z"/>
<path fill="currentColor" d="M 16 34 C 24 40.5 40 43 55 40.5 C 70 38.5 81 35 86 28.5 C 80 31.5 73 33.5 64 34.5 C 50 35.5 36 33 25 26 Z"/>
<path fill="currentColor" d="M 6 24 C 6 19.5 9 15.5 14 14 L 21 12.5 L 27.5 16 L 28.5 24 L 27.5 32 L 21 35.5 L 14 34 C 9 32.5 6 28.5 6 24 Z"/>
<path fill="var(--weapon-accent)" d="M 34 16.5 L 44 13.8 L 39.5 23.2 Z"/>
<path fill="var(--weapon-accent)" d="M 52 12.3 L 62 12.3 L 57.5 21.8 Z"/>
<path fill="var(--weapon-accent)" d="M 42 34.2 L 52 35.7 L 47.5 24.8 Z"/>
<path fill="var(--weapon-accent)" d="M 60 35.7 L 70 35 L 65.5 26.2 Z"/>
`,
  },
  'spore-siphon': {
    accent: '#ff8a6b',
    body: `
<path fill="currentColor" d="M 38.5 17.5 C 45 17.6 52 19.5 62 20 L 62 28 C 52 28.5 45 30.4 38.5 30.5 Z"/>
<ellipse fill="currentColor" cx="58" cy="24" rx="5.5" ry="7"/>
<ellipse fill="currentColor" cx="65" cy="24" rx="5.5" ry="9.2"/>
<ellipse fill="currentColor" cx="72" cy="24" rx="5.2" ry="11.2"/>
<path fill="currentColor" fill-rule="evenodd" d="M 72.7 24 A 6.8 14 0 1 0 86.3 24 A 6.8 14 0 1 0 72.7 24 Z M 78.5 24 A 2.7 5.7 0 1 0 83.9 24 A 2.7 5.7 0 1 0 78.5 24 Z"/>
<ellipse fill="currentColor" cx="18" cy="24" rx="14" ry="17"/>
<ellipse fill="currentColor" cx="30" cy="24" rx="12" ry="15.5"/>
<ellipse fill="currentColor" cx="38.5" cy="24" rx="7.5" ry="13.5"/>
<ellipse fill="var(--weapon-accent)" cx="19" cy="24" rx="8.2" ry="9.5"/>
<ellipse fill="var(--weapon-accent)" cx="89.8" cy="24" rx="2.1" ry="3.3"/>
<ellipse fill="var(--weapon-accent)" cx="90.2" cy="17.2" rx="1.7" ry="2.4"/>
<ellipse fill="var(--weapon-accent)" cx="90.1" cy="31.2" rx="1.75" ry="2.5"/>
`,
  },
  'deep-space-beacon': {
    accent: '#ff8a6b',
    body: `
<path fill="currentColor" d="M 26 36.5 C 16 32.5 8.6 24.5 6.4 17 C 5.8 14.2 5.2 11.8 4.8 9.5 C 9.5 13.8 13.6 19.5 17.8 25.5 C 21.8 31.2 26.6 35.5 36.5 38.5 Z"/>
<path fill="currentColor" d="M 43 39.5 C 52 38 60.5 34 66.5 28.5 C 70 25.2 71.5 21.8 72.2 18 C 67.8 22.2 63.5 25.2 58 28 C 52.5 31.5 46.5 34.8 41.5 34.2 Z"/>
<path fill="currentColor" fill-rule="evenodd" d="M 39 4.8 C 42 10.5 45.8 15.5 46.5 22.5 C 47 29.8 44.8 35 41.5 40.5 L 36.5 40.5 C 32.8 35.5 31 30 31.5 23 C 32.2 16 35.8 10.5 39 4.8 Z M 39.2 15.5 C 43 18.8 44.3 21.2 44.3 23.5 C 44.3 26 43 28.5 39.2 31.5 C 35.4 28.5 34.1 26 34.1 23.5 C 34.1 21.2 35.4 18.8 39.2 15.5 Z"/>
<path fill="currentColor" d="M 12 42.2 C 18 40.2 23 37.2 30 35.2 L 39 32.5 L 48 35.2 C 55 37.2 60 40.2 66 42.2 C 59 41.8 53 41.5 47 43 C 45.5 42.4 43.5 41.7 41.5 41.3 L 39 43.5 L 36.5 41.3 C 34.5 41.7 32.5 42.4 31 43 C 25 41.5 19 41.8 12 42.2 Z"/>
<path fill="var(--weapon-accent)" d="M 39.2 16.2 C 42.5 19 43.8 21.2 43.8 23.5 C 43.8 25.8 42.5 28 39.2 30.8 C 35.9 28 34.6 25.8 34.6 23.5 C 34.6 21.2 35.9 19 39.2 16.2 Z"/>
<path fill="var(--weapon-accent)" d="M 83.22 4.36 A 48 48 0 0 1 83.22 42.64 A 2 2 0 0 1 79.55 41.04 A 44 44 0 0 0 79.55 5.96 A 2 2 0 0 1 83.22 4.36 Z"/>
<path fill="var(--weapon-accent)" d="M 75.15 5.97 A 40 40 0 0 1 75.15 41.03 A 2 2 0 0 1 71.56 39.28 A 36 36 0 0 0 71.56 7.72 A 2 2 0 0 1 75.15 5.97 Z"/>
<path fill="var(--weapon-accent)" d="M 67.19 7.99 A 32 32 0 0 1 67.19 39.01 A 2 2 0 0 1 63.69 37.07 A 28 28 0 0 0 63.69 9.93 A 2 2 0 0 1 67.19 7.99 Z"/>
`,
  },
});
