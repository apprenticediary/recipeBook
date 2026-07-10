/* Recipe Reel — animated scene library.
   Each cooking action maps to a hand-drawn-style animated SVG vignette.
   Animation keyframes live in style.css under "SCENES". No emojis, no external assets. */
(function () {
  "use strict";

  // shared palette (kept in sync with CSS custom properties)
  const INK = "#33241a";
  const DOUGH = "#f2d9a4";
  const DOUGH_DK = "#e0bd7d";
  const BOWL = "#4f7ba8";
  const BOWL_DK = "#3d618a";
  const METAL = "#c3cad3";
  const METAL_DK = "#8f99a6";
  const WOOD = "#b5804a";
  const FLAME = "#f08a2e";
  const FLAME_HOT = "#e04f26";
  const LIQ = "#8fc3e0";
  const ACCENT = "#d9542f";
  const CREAM = "#fdf3dd";

  const steam = (x, y, cls = "") =>
    [0, 1, 2]
      .map(
        (i) =>
          `<path class="steam s${i} ${cls}" d="M${x + i * 13} ${y} c -5 -7 5 -12 0 -19 c -4 -6 4 -10 1 -16" fill="none" stroke="${METAL_DK}" stroke-width="3" stroke-linecap="round" opacity="0"/>`
      )
      .join("");

  const sparkles = (pts) =>
    pts
      .map(
        ([x, y], i) =>
          `<path class="sparkle sp${i}" d="M${x} ${y - 7} L${x + 2} ${y - 2} L${x + 7} ${y} L${x + 2} ${y + 2} L${x} ${y + 7} L${x - 2} ${y + 2} L${x - 7} ${y} L${x - 2} ${y - 2} Z" fill="${FLAME}" opacity="0"/>`
      )
      .join("");

  const table = (y = 122) =>
    `<rect x="0" y="${y}" width="200" height="6" rx="3" fill="${INK}" opacity=".85"/>`;

  const bowl = (x = 100, y = 78, r = 52) =>
    `<path d="M${x - r} ${y} a${r} ${r * 0.72} 0 0 0 ${r * 2} 0 Z" fill="${BOWL}" stroke="${INK}" stroke-width="4"/>
     <ellipse cx="${x}" cy="${y}" rx="${r}" ry="10" fill="${BOWL_DK}" stroke="${INK}" stroke-width="4"/>
     <rect x="${x - 16}" y="${y + r * 0.68}" width="32" height="8" rx="3" fill="${BOWL_DK}" stroke="${INK}" stroke-width="3.5"/>`;

  const S = {};

  S.measure = () => `
    ${table()}
    <g class="tilt-jug">
      <path d="M132 22 h34 l6 30 h-40 z" fill="${METAL}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M132 26 l-12 8 6 6" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
    </g>
    <path class="stream" d="M126 44 C 112 62 92 70 78 84" fill="none" stroke="${LIQ}" stroke-width="7" stroke-linecap="round" stroke-dasharray="10 9"/>
    <g>
      <path d="M42 70 h72 l-8 52 h-56 z" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
      <path d="M114 76 h14 a8 8 0 0 1 0 16 h-16" fill="none" stroke="${INK}" stroke-width="4.5"/>
      <clipPath id="cupclip"><path d="M44 72 h68 l-7.4 48 h-53.2 z"/></clipPath>
      <g clip-path="url(#cupclip)">
        <rect class="rise" x="38" y="70" width="80" height="52" fill="${LIQ}"/>
      </g>
      <path d="M54 86 h14 M52 100 h14" stroke="${INK}" stroke-width="3" stroke-linecap="round" opacity=".55"/>
    </g>`;

  S.mix = () => `
    ${table()}
    ${bowl()}
    <ellipse class="swirl" cx="100" cy="78" rx="34" ry="7" fill="${CREAM}" stroke="${DOUGH_DK}" stroke-width="3"/>
    <g class="stir">
      <rect x="96" y="8" width="9" height="74" rx="4.5" fill="${WOOD}" stroke="${INK}" stroke-width="3.5"/>
      <ellipse cx="100.5" cy="84" rx="12" ry="8" fill="${WOOD}" stroke="${INK}" stroke-width="3.5"/>
    </g>`;

  S.whisk = () => `
    ${table()}
    ${bowl()}
    <ellipse class="swirl fast" cx="100" cy="78" rx="34" ry="7" fill="${CREAM}" stroke="${DOUGH_DK}" stroke-width="3"/>
    <g class="whiskshake">
      <rect x="118" y="6" width="8" height="34" rx="4" fill="${METAL_DK}" stroke="${INK}" stroke-width="3"/>
      <path d="M122 40 c -14 12 -14 34 0 44 c 14 -10 14 -32 0 -44" fill="none" stroke="${METAL}" stroke-width="3.5"/>
      <path d="M122 40 c -7 12 -7 34 0 44 c 7 -10 7 -32 0 -44" fill="none" stroke="${METAL}" stroke-width="3.5"/>
      <line x1="122" y1="40" x2="122" y2="84" stroke="${METAL}" stroke-width="3.5"/>
    </g>
    <path class="arc a0" d="M56 34 a 40 40 0 0 1 18 -14" fill="none" stroke="${METAL_DK}" stroke-width="3.5" stroke-linecap="round" opacity="0"/>
    <path class="arc a1" d="M48 52 a 46 46 0 0 1 10 -22" fill="none" stroke="${METAL_DK}" stroke-width="3.5" stroke-linecap="round" opacity="0"/>`;

  S.knead = () => `
    ${table()}
    <rect x="20" y="112" width="160" height="10" rx="4" fill="${WOOD}" stroke="${INK}" stroke-width="3.5"/>
    <g class="squash">
      <ellipse cx="100" cy="92" rx="44" ry="26" fill="${DOUGH}" stroke="${INK}" stroke-width="4"/>
      <path d="M76 88 q 10 -10 22 -4 M104 96 q 12 -6 20 2" fill="none" stroke="${DOUGH_DK}" stroke-width="3.5" stroke-linecap="round"/>
    </g>
    <g class="press pL"><rect x="52" y="26" width="26" height="40" rx="12" fill="${CREAM}" stroke="${INK}" stroke-width="4"/></g>
    <g class="press pR"><rect x="122" y="26" width="26" height="40" rx="12" fill="${CREAM}" stroke="${INK}" stroke-width="4"/></g>`;

  S.heat = () => `
    ${table()}
    <g>
      <rect x="46" y="60" width="96" height="40" rx="6" fill="${METAL}" stroke="${INK}" stroke-width="4"/>
      <rect x="142" y="70" width="42" height="9" rx="4.5" fill="${INK}"/>
      <ellipse cx="94" cy="60" rx="48" ry="7" fill="${METAL_DK}" stroke="${INK}" stroke-width="4"/>
    </g>
    <g class="flames">
      <path class="flick f0" d="M66 118 q -6 -12 4 -16 q 8 -4 6 -14 q 10 8 4 20 q -3 8 -14 10" fill="${FLAME}" stroke="${FLAME_HOT}" stroke-width="2.5"/>
      <path class="flick f1" d="M92 118 q -6 -12 4 -16 q 8 -4 6 -14 q 10 8 4 20 q -3 8 -14 10" fill="${FLAME}" stroke="${FLAME_HOT}" stroke-width="2.5"/>
      <path class="flick f2" d="M118 118 q -6 -12 4 -16 q 8 -4 6 -14 q 10 8 4 20 q -3 8 -14 10" fill="${FLAME}" stroke="${FLAME_HOT}" stroke-width="2.5"/>
    </g>
    ${steam(80, 48)}`;

  S.boil = () => `
    ${table()}
    <rect x="52" y="56" width="96" height="56" rx="7" fill="${METAL}" stroke="${INK}" stroke-width="4"/>
    <rect x="34" y="66" width="18" height="8" rx="4" fill="${INK}"/>
    <rect x="148" y="66" width="18" height="8" rx="4" fill="${INK}"/>
    <ellipse cx="100" cy="56" rx="48" ry="7" fill="${LIQ}" stroke="${INK}" stroke-width="4"/>
    <circle class="bub b0" cx="82" cy="98" r="5" fill="${CREAM}" stroke="${INK}" stroke-width="2.5"/>
    <circle class="bub b1" cx="102" cy="102" r="4" fill="${CREAM}" stroke="${INK}" stroke-width="2.5"/>
    <circle class="bub b2" cx="120" cy="96" r="6" fill="${CREAM}" stroke="${INK}" stroke-width="2.5"/>
    ${steam(86, 44)}`;

  S.fry = () => `
    ${table()}
    <g>
      <ellipse cx="90" cy="98" rx="58" ry="13" fill="#3a3a3f" stroke="${INK}" stroke-width="4"/>
      <ellipse cx="90" cy="94" rx="58" ry="13" fill="#55565e" stroke="${INK}" stroke-width="4"/>
      <rect x="146" y="88" width="46" height="9" rx="4.5" fill="${INK}"/>
    </g>
    <g class="flip">
      <ellipse cx="90" cy="86" rx="26" ry="9" fill="${DOUGH}" stroke="${INK}" stroke-width="4"/>
      <ellipse cx="90" cy="84" rx="18" ry="4.5" fill="${DOUGH_DK}"/>
    </g>
    <path class="sizz z0" d="M52 74 l6 -10" stroke="${FLAME}" stroke-width="3.5" stroke-linecap="round" opacity="0"/>
    <path class="sizz z1" d="M128 72 l6 -10" stroke="${FLAME}" stroke-width="3.5" stroke-linecap="round" opacity="0"/>
    <path class="sizz z2" d="M92 62 l5 -11" stroke="${FLAME}" stroke-width="3.5" stroke-linecap="round" opacity="0"/>`;

  S.pour = () => `
    ${table()}
    <g class="tilt-jug">
      <path d="M118 14 l40 8 -4 26 -34 -6 z" fill="${BOWL}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M158 24 l14 -4 -2 14 -13 2" fill="${BOWL_DK}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
    </g>
    <path class="stream" d="M116 40 C 104 58 96 66 90 76" fill="none" stroke="${LIQ}" stroke-width="7" stroke-linecap="round" stroke-dasharray="10 9"/>
    ${bowl(88, 84, 46)}
    <ellipse class="ripple" cx="88" cy="84" rx="24" ry="5" fill="none" stroke="${LIQ}" stroke-width="3.5"/>`;

  S.chop = () => `
    ${table()}
    <rect x="18" y="106" width="164" height="14" rx="5" fill="${WOOD}" stroke="${INK}" stroke-width="4"/>
    <g class="chopknife">
      <path d="M46 46 h74 q 4 22 -8 26 h-66 z" fill="${METAL}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <rect x="120" y="48" width="42" height="12" rx="6" fill="${INK}"/>
    </g>
    <g>
      <ellipse cx="60" cy="98" rx="12" ry="9" fill="${ACCENT}" stroke="${INK}" stroke-width="3.5"/>
      <ellipse class="slice sl0" cx="86" cy="99" rx="6" ry="8" fill="${ACCENT}" stroke="${INK}" stroke-width="3"/>
      <ellipse class="slice sl1" cx="100" cy="99" rx="6" ry="8" fill="${ACCENT}" stroke="${INK}" stroke-width="3"/>
      <ellipse class="slice sl2" cx="114" cy="99" rx="6" ry="8" fill="${ACCENT}" stroke="${INK}" stroke-width="3"/>
    </g>`;

  S.rest = () => `
    ${table()}
    ${bowl(78, 92, 50)}
    <g class="proof">
      <path d="M38 92 a 40 26 0 0 1 80 0 z" fill="${DOUGH}" stroke="${INK}" stroke-width="4"/>
      <path d="M58 78 q 10 -8 22 -3" fill="none" stroke="${DOUGH_DK}" stroke-width="3.5" stroke-linecap="round"/>
    </g>
    <g>
      <circle cx="158" cy="46" r="26" fill="${CREAM}" stroke="${INK}" stroke-width="4"/>
      <circle cx="158" cy="46" r="2.8" fill="${INK}"/>
      <line class="clockhand" x1="158" y1="46" x2="158" y2="28" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
      <line x1="158" y1="46" x2="170" y2="46" stroke="${INK}" stroke-width="3" stroke-linecap="round" opacity=".6"/>
    </g>`;

  S.divide = () => `
    ${table()}
    <rect x="18" y="106" width="164" height="14" rx="5" fill="${WOOD}" stroke="${INK}" stroke-width="4"/>
    <g class="scraper">
      <rect x="86" y="26" width="30" height="10" rx="5" fill="${INK}"/>
      <path d="M88 36 h26 v26 h-26 z" fill="${METAL}" stroke="${INK}" stroke-width="4"/>
    </g>
    <g class="piece away-l"><ellipse cx="62" cy="94" rx="20" ry="14" fill="${DOUGH}" stroke="${INK}" stroke-width="4"/></g>
    <g class="piece away-r"><ellipse cx="140" cy="94" rx="20" ry="14" fill="${DOUGH}" stroke="${INK}" stroke-width="4"/></g>
    <ellipse cx="101" cy="96" rx="16" ry="12" fill="${DOUGH}" stroke="${INK}" stroke-width="4"/>`;

  S.roll = () => `
    ${table()}
    <rect x="18" y="106" width="164" height="14" rx="5" fill="${WOOD}" stroke="${INK}" stroke-width="4"/>
    <ellipse class="flatten" cx="100" cy="100" rx="62" ry="10" fill="${DOUGH}" stroke="${INK}" stroke-width="4"/>
    <g class="pin">
      <rect x="58" y="56" width="84" height="22" rx="11" fill="${WOOD}" stroke="${INK}" stroke-width="4"/>
      <rect x="34" y="62" width="24" height="10" rx="5" fill="${INK}"/>
      <rect x="142" y="62" width="24" height="10" rx="5" fill="${INK}"/>
    </g>`;

  S.shape = () => `
    ${table()}
    <rect x="18" y="106" width="164" height="14" rx="5" fill="${WOOD}" stroke="${INK}" stroke-width="4"/>
    <g class="rollspiral">
      <circle cx="100" cy="82" r="26" fill="${DOUGH}" stroke="${INK}" stroke-width="4"/>
      <path d="M100 82 m0 -16 a16 16 0 1 1 -11 27 a10 10 0 1 1 11 -16" fill="none" stroke="${DOUGH_DK}" stroke-width="4" stroke-linecap="round"/>
    </g>
    <path d="M138 92 q 26 -4 22 -26" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" class="flowarrow"/>
    <path d="M156 62 l4 8 -9 1 z" fill="${INK}"/>
    <rect x="26" y="94" width="42" height="12" rx="6" fill="${DOUGH}" stroke="${INK}" stroke-width="3.5"/>`;

  S.pan = () => `
    ${table()}
    <path d="M40 78 l8 40 h104 l8 -40" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
    <path d="M48 118 h104" stroke="${INK}" stroke-width="4.5"/>
    <path d="M40 78 h120" stroke="${INK}" stroke-width="4.5"/>
    <ellipse cx="70" cy="106" rx="15" ry="11" fill="${DOUGH}" stroke="${INK}" stroke-width="3.5"/>
    <ellipse cx="100" cy="106" rx="15" ry="11" fill="${DOUGH}" stroke="${INK}" stroke-width="3.5"/>
    <ellipse cx="130" cy="106" rx="15" ry="11" fill="${DOUGH}" stroke="${INK}" stroke-width="3.5"/>
    <g class="dropper"><ellipse cx="100" cy="30" rx="15" ry="11" fill="${DOUGH}" stroke="${INK}" stroke-width="3.5"/></g>`;

  S.oven = () => `
    ${table()}
    <rect x="36" y="18" width="128" height="102" rx="10" fill="${METAL}" stroke="${INK}" stroke-width="4.5"/>
    <rect x="50" y="46" width="100" height="60" rx="7" fill="#2c2320" stroke="${INK}" stroke-width="4"/>
    <rect class="glowwin" x="50" y="46" width="100" height="60" rx="7" fill="${FLAME}" opacity=".25"/>
    <g class="ovenrise">
      <path d="M68 96 a 16 14 0 0 1 32 0 z" fill="${DOUGH}" stroke="${INK}" stroke-width="3.5"/>
      <path d="M100 96 a 16 14 0 0 1 32 0 z" fill="${DOUGH}" stroke="${INK}" stroke-width="3.5"/>
    </g>
    <line x1="60" y1="96" x2="140" y2="96" stroke="${INK}" stroke-width="3.5"/>
    <circle cx="58" cy="32" r="7" fill="${CREAM}" stroke="${INK}" stroke-width="3.5"/>
    <line class="dial" x1="58" y1="32" x2="58" y2="26" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <rect x="86" y="27" width="60" height="9" rx="4.5" fill="${INK}" opacity=".75"/>
    ${steam(150, 16, "thin")}`;

  S.brush = () => `
    ${table()}
    <path d="M40 118 l6 -30 a 54 30 0 0 1 108 0 l6 30" fill="${DOUGH}" stroke="${INK}" stroke-width="4"/>
    <g class="brushsweep">
      <rect x="92" y="8" width="10" height="38" rx="5" fill="${WOOD}" stroke="${INK}" stroke-width="3.5"/>
      <path d="M84 46 h26 l-3 18 q -10 6 -20 0 z" fill="${FLAME}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
    </g>
    <path class="shine sh0" d="M64 92 q 10 -6 20 -2" fill="none" stroke="${CREAM}" stroke-width="4" stroke-linecap="round" opacity="0"/>
    <path class="shine sh1" d="M112 88 q 12 -4 22 2" fill="none" stroke="${CREAM}" stroke-width="4" stroke-linecap="round" opacity="0"/>`;

  S.cool = () => `
    ${table()}
    <g>
      <line x1="34" y1="104" x2="166" y2="104" stroke="${INK}" stroke-width="4.5"/>
      <line x1="46" y1="104" x2="46" y2="120" stroke="${INK}" stroke-width="4.5"/>
      <line x1="154" y1="104" x2="154" y2="120" stroke="${INK}" stroke-width="4.5"/>
      ${[58, 76, 94, 112, 130].map((x) => `<line x1="${x}" y1="104" x2="${x + 8}" y2="96" stroke="${INK}" stroke-width="3" opacity=".5"/>`).join("")}
    </g>
    <path d="M52 102 l4 -26 a 46 26 0 0 1 88 0 l4 26" fill="${DOUGH_DK}" stroke="${INK}" stroke-width="4"/>
    <path d="M64 78 q 12 -10 26 -6" fill="none" stroke="${DOUGH}" stroke-width="4" stroke-linecap="round"/>
    ${steam(84, 60)}`;

  S.season = () => `
    ${table()}
    <ellipse cx="100" cy="108" rx="52" ry="12" fill="${CREAM}" stroke="${INK}" stroke-width="4"/>
    <ellipse cx="100" cy="102" rx="34" ry="9" fill="${ACCENT}" stroke="${INK}" stroke-width="3.5"/>
    <g class="shaker">
      <rect x="118" y="18" width="26" height="34" rx="8" fill="${METAL}" stroke="${INK}" stroke-width="4" transform="rotate(24 131 35)"/>
      <circle cx="121" cy="52" r="1.9" fill="${INK}"/><circle cx="128" cy="55" r="1.9" fill="${INK}"/><circle cx="115" cy="56" r="1.9" fill="${INK}"/>
    </g>
    <circle class="grain g0" cx="112" cy="64" r="2.6" fill="${INK}"/>
    <circle class="grain g1" cx="102" cy="60" r="2.6" fill="${INK}"/>
    <circle class="grain g2" cx="94" cy="66" r="2.6" fill="${INK}"/>`;

  S.fold = () => `
    ${table()}
    ${bowl()}
    <ellipse cx="100" cy="78" rx="34" ry="7" fill="${CREAM}" stroke="${DOUGH_DK}" stroke-width="3"/>
    <g class="foldrock">
      <rect x="120" y="8" width="9" height="52" rx="4.5" fill="${INK}"/>
      <path d="M112 58 h26 q 2 16 -13 18 q -15 -2 -13 -18" fill="${CREAM}" stroke="${INK}" stroke-width="3.5"/>
    </g>
    <path class="flowarrow" d="M62 44 a 34 30 0 0 1 40 -14" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
    <path d="M100 26 l8 4 -6 7 z" fill="${INK}"/>`;

  S.serve = () => `
    ${table()}
    <ellipse cx="100" cy="104" rx="58" ry="14" fill="${CREAM}" stroke="${INK}" stroke-width="4"/>
    <ellipse cx="100" cy="100" rx="42" ry="9" fill="#efe4cd" stroke="${INK}" stroke-width="3"/>
    <path class="bob" d="M64 98 a 36 26 0 0 1 72 0 z" fill="${ACCENT}" stroke="${INK}" stroke-width="4"/>
    <path d="M28 82 v22 M34 82 v22 M31 82 v34" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M170 82 c -3 0 -4 8 -4 12 q 0 5 4 5 v17" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>
    ${sparkles([[56, 52], [104, 38], [146, 56]])}`;

  S.generic = () => `
    ${table()}
    <g class="bob">
      <path d="M64 76 v-14 a 14 14 0 0 1 10 -24 a 20 20 0 0 1 52 0 a 14 14 0 0 1 10 24 v14 z" fill="${CREAM}" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
      <rect x="62" y="76" width="76" height="14" rx="6" fill="${CREAM}" stroke="${INK}" stroke-width="4"/>
      <line x1="86" y1="60" x2="86" y2="74" stroke="${INK}" stroke-width="3" opacity=".4"/>
      <line x1="114" y1="60" x2="114" y2="74" stroke="${INK}" stroke-width="3" opacity=".4"/>
    </g>
    <g class="stir slow">
      <rect x="96" y="94" width="8" height="24" rx="4" fill="${WOOD}" stroke="${INK}" stroke-width="3"/>
      <ellipse cx="100" cy="118" rx="10" ry="6" fill="${WOOD}" stroke="${INK}" stroke-width="3"/>
    </g>
    ${sparkles([[50, 96], [150, 96]])}`;

  window.RecipeScenes = {
    render(action) {
      const fn = S[action] || S.generic;
      return `<svg class="scene scene-${S[action] ? action : "generic"}" viewBox="0 0 200 150" role="img" aria-label="${action} illustration">${fn()}</svg>`;
    },
    actions: Object.keys(S),
  };
})();
