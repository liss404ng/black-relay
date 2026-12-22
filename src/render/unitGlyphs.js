/**
 * Field-unit helmet glyphs.
 *
 * The visual language is deliberately close to a stencilled recognition card:
 * a hard white contour, a black interior, and only a few solid white plates.
 * Each glyph is authored in a 100 x 100 box and reads at map-token size.
 */

const INK = '#f1f1eb';
const CUT = '#050706';
const TAU = Math.PI * 2;

function paint(ctx, color, build) {
  ctx.beginPath();
  build(ctx);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function ink(ctx, build) {
  paint(ctx, INK, build);
}

function cut(ctx, build) {
  paint(ctx, CUT, build);
}

function plate(ctx, points) {
  paint(ctx, INK, (c) => {
    c.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i += 1) c.lineTo(points[i][0], points[i][1]);
  });
}

function hole(ctx, pointsOrBuild) {
  if (typeof pointsOrBuild === 'function') {
    paint(ctx, CUT, pointsOrBuild);
    return;
  }
  paint(ctx, CUT, (c) => {
    c.moveTo(pointsOrBuild[0][0], pointsOrBuild[0][1]);
    for (let i = 1; i < pointsOrBuild.length; i += 1) c.lineTo(pointsOrBuild[i][0], pointsOrBuild[i][1]);
  });
}

function line(ctx, width, color, build) {
  ctx.beginPath();
  build(ctx);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function frame(ctx, build, width = 3.4) {
  ctx.beginPath();
  build(ctx);
  ctx.closePath();
  ctx.fillStyle = CUT;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

function disc(ctx, x, y, r, color) {
  paint(ctx, color, (c) => c.arc(x, y, r, 0, TAU));
}

function ring(ctx, x, y, r, width = 2.4) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.strokeStyle = INK;
  ctx.lineWidth = width;
  ctx.stroke();
}

function bar(ctx, x, y, width, height, radius = 1) {
  paint(ctx, INK, (c) => {
    const r = Math.min(radius, width / 2, height / 2);
    c.moveTo(x + r, y);
    c.lineTo(x + width - r, y);
    c.quadraticCurveTo(x + width, y, x + width, y + r);
    c.lineTo(x + width, y + height - r);
    c.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    c.lineTo(x + r, y + height);
    c.quadraticCurveTo(x, y + height, x, y + height - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
  });
}

function collar(ctx, width = 20) {
  const half = width / 2;
  frame(
    ctx,
    (c) => {
      c.moveTo(50 - half, 72);
      c.lineTo(50 + half, 72);
      c.lineTo(50 + half + 5, 82);
      c.lineTo(50 + half - 1, 89);
      c.lineTo(50 - half + 1, 89);
      c.lineTo(50 - half - 5, 82);
    },
    2.6,
  );
  cut(ctx, (c) => {
    c.moveTo(45, 72);
    c.lineTo(55, 72);
    c.lineTo(53, 80);
    c.lineTo(47, 80);
  });
}

function aerial(ctx, x, y, height = 17) {
  line(ctx, 2.4, INK, (c) => {
    c.moveTo(x, y);
    c.lineTo(x, y - height);
  });
  disc(ctx, x, y - height - 1.5, 2.2, INK);
}

function grille(ctx, x, y, count = 3, width = 12, gap = 4) {
  for (let i = 0; i < count; i += 1) {
    bar(ctx, x, y + i * gap, width, 1.8, 0.8);
  }
}

function vale(ctx) {
  frame(ctx, (c) => {
    c.moveTo(50, 7);
    c.lineTo(58, 12);
    c.lineTo(66, 15);
    c.lineTo(72, 25);
    c.lineTo(75, 40);
    c.lineTo(71, 55);
    c.lineTo(64, 64);
    c.lineTo(56, 70);
    c.lineTo(50, 73);
    c.lineTo(44, 70);
    c.lineTo(36, 64);
    c.lineTo(29, 55);
    c.lineTo(25, 40);
    c.lineTo(28, 25);
    c.lineTo(34, 15);
    c.lineTo(42, 12);
  });
  plate(ctx, [
    [48, 8],
    [52, 8],
    [53, 18],
    [47, 18],
  ]);
  plate(ctx, [
    [46, 24],
    [54, 24],
    [55, 28],
    [45, 28],
  ]);
  plate(ctx, [
    [33, 29],
    [67, 29],
    [64, 37],
    [36, 37],
  ]);
  plate(ctx, [
    [38, 57],
    [62, 57],
    [58, 67],
    [50, 71],
    [42, 67],
  ]);
  plate(ctx, [
    [29, 40],
    [37, 38],
    [38, 53],
    [31, 54],
  ]);
  plate(ctx, [
    [71, 40],
    [63, 38],
    [62, 53],
    [69, 54],
  ]);
  line(ctx, 2.2, INK, (c) => {
    c.moveTo(39, 43);
    c.lineTo(47, 45);
    c.moveTo(61, 43);
    c.lineTo(53, 45);
    c.moveTo(50, 38);
    c.lineTo(50, 47);
  });
  hole(ctx, [
    [43, 59],
    [57, 59],
    [55, 64],
    [45, 64],
  ]);
  grille(ctx, 46, 59, 2, 8, 3.4);
  line(ctx, 1.6, INK, (c) => {
    c.moveTo(36, 33);
    c.lineTo(64, 33);
  });
  aerial(ctx, 77, 28, 15);
  collar(ctx, 19);
}

function rook(ctx) {
  frame(ctx, (c) => {
    c.moveTo(26, 30);
    c.lineTo(29, 17);
    c.lineTo(41, 11);
    c.lineTo(59, 11);
    c.lineTo(71, 17);
    c.lineTo(74, 30);
    c.lineTo(80, 45);
    c.lineTo(75, 60);
    c.lineTo(65, 68);
    c.lineTo(55, 73);
    c.lineTo(45, 73);
    c.lineTo(35, 68);
    c.lineTo(25, 60);
    c.lineTo(20, 45);
  });
  plate(ctx, [
    [31, 24],
    [69, 24],
    [73, 35],
    [27, 35],
  ]);
  hole(ctx, [
    [34, 39],
    [66, 39],
    [62, 53],
    [38, 53],
  ]);
  grille(ctx, 39, 42, 3, 22, 4);
  plate(ctx, [
    [38, 58],
    [62, 58],
    [58, 69],
    [42, 69],
  ]);
  hole(ctx, [
    [44, 61],
    [56, 61],
    [54, 67],
    [46, 67],
  ]);
  disc(ctx, 24, 47, 6.5, CUT);
  ring(ctx, 24, 47, 6.5, 2.2);
  disc(ctx, 76, 47, 6.5, CUT);
  ring(ctx, 76, 47, 6.5, 2.2);
  // Belt of linked rounds.
  line(ctx, 5, CUT, (c) => {
    c.moveTo(18, 79);
    c.lineTo(43, 67);
  });
  for (let i = 0; i < 4; i += 1) {
    bar(ctx, 23 + i * 5, 73 - i * 2.4, 3.2, 6, 1);
  }
  line(ctx, 2.2, INK, (c) => {
    c.moveTo(18, 79);
    c.lineTo(43, 67);
  });
  // Barrel.
  line(ctx, 6, INK, (c) => {
    c.moveTo(67, 66);
    c.lineTo(93, 41);
  });
  line(ctx, 3, CUT, (c) => {
    c.moveTo(70, 64);
    c.lineTo(91, 46);
  });
  collar(ctx, 24);
}

function harrow(ctx) {
  frame(ctx, (c) => {
    c.moveTo(50, 6);
    c.quadraticCurveTo(68, 8, 76, 27);
    c.quadraticCurveTo(82, 45, 72, 61);
    c.lineTo(78, 72);
    c.lineTo(63, 75);
    c.lineTo(58, 88);
    c.lineTo(42, 88);
    c.lineTo(37, 75);
    c.lineTo(22, 72);
    c.lineTo(28, 61);
    c.quadraticCurveTo(18, 45, 24, 27);
    c.quadraticCurveTo(32, 8, 50, 6);
  });
  hole(ctx, (c) => {
    c.moveTo(34, 34);
    c.quadraticCurveTo(42, 22, 50, 22);
    c.quadraticCurveTo(58, 22, 66, 34);
    c.lineTo(64, 54);
    c.quadraticCurveTo(50, 61, 36, 54);
  });
  plate(ctx, [
    [35, 31],
    [65, 31],
    [61, 37],
    [39, 37],
  ]);
  line(ctx, 2.4, INK, (c) => {
    c.moveTo(41, 43);
    c.lineTo(59, 43);
    c.moveTo(42, 47);
    c.lineTo(50, 47);
  });
  hole(ctx, [
    [44, 51],
    [56, 51],
    [53, 58],
    [47, 58],
  ]);
  // Scarf and hood ties.
  plate(ctx, [
    [26, 65],
    [37, 70],
    [30, 79],
    [18, 73],
  ]);
  plate(ctx, [
    [35, 86],
    [50, 82],
    [44, 94],
    [30, 93],
  ]);
  line(ctx, 1.6, INK, (c) => {
    c.moveTo(28, 29);
    c.quadraticCurveTo(38, 16, 50, 15);
    c.quadraticCurveTo(62, 16, 72, 29);
  });
  collar(ctx, 17);
}

function badger(ctx) {
  frame(ctx, (c) => {
    c.moveTo(11, 65);
    c.lineTo(18, 47);
    c.lineTo(39, 47);
    c.lineTo(47, 32);
    c.lineTo(68, 32);
    c.lineTo(77, 47);
    c.lineTo(91, 51);
    c.lineTo(89, 78);
    c.lineTo(77, 78);
    c.lineTo(71, 87);
    c.lineTo(29, 87);
    c.lineTo(23, 78);
    c.lineTo(12, 78);
  });
  plate(ctx, [
    [21, 53],
    [37, 53],
    [37, 59],
    [20, 59],
  ]);
  hole(ctx, [
    [45, 39],
    [66, 39],
    [72, 52],
    [47, 52],
  ]);
  plate(ctx, [
    [50, 40],
    [55, 40],
    [58, 52],
    [52, 52],
  ]);
  // Wheels.
  for (const [x, y, r] of [
    [25, 79, 8],
    [72, 79, 8],
  ]) {
    disc(ctx, x, y, r, CUT);
    ring(ctx, x, y, r, 2.6);
    disc(ctx, x, y, r * 0.35, INK);
  }
  // Track guards.
  line(ctx, 2.6, INK, (c) => {
    c.moveTo(14, 67);
    c.quadraticCurveTo(24, 62, 34, 68);
    c.moveTo(86, 67);
    c.quadraticCurveTo(76, 62, 66, 68);
  });
  // Autocannon.
  line(ctx, 5.4, INK, (c) => {
    c.moveTo(72, 45);
    c.lineTo(95, 23);
  });
  line(ctx, 2.6, CUT, (c) => {
    c.moveTo(74, 43);
    c.lineTo(93, 26);
  });
  bar(ctx, 89, 15, 6, 9, 1);
  line(ctx, 1.5, INK, (c) => {
    c.moveTo(33, 67);
    c.lineTo(55, 67);
  });
  // Stowage boxes.
  line(ctx, 2, INK, (c) => {
    c.moveTo(24, 70);
    c.lineTo(37, 70);
    c.moveTo(64, 69);
    c.lineTo(80, 69);
  });
}

function lark(ctx) {
  frame(ctx, (c) => {
    c.moveTo(25, 33);
    c.lineTo(30, 16);
    c.quadraticCurveTo(50, 8, 70, 16);
    c.lineTo(75, 33);
    c.lineTo(66, 34);
    c.lineTo(66, 57);
    c.lineTo(59, 68);
    c.lineTo(50, 72);
    c.lineTo(41, 68);
    c.lineTo(34, 57);
    c.lineTo(34, 34);
  });
  // Hard-hat brim.
  plate(ctx, [
    [23, 31],
    [77, 31],
    [70, 26],
    [30, 26],
  ]);
  plate(ctx, [
    [47, 13],
    [53, 13],
    [56, 25],
    [44, 25],
  ]);
  // Black visor; two white readout bars.
  hole(ctx, [
    [36, 37],
    [64, 37],
    [61, 51],
    [39, 51],
  ]);
  disc(ctx, 43, 44, 4.4, CUT);
  disc(ctx, 57, 44, 4.4, CUT);
  ring(ctx, 43, 44, 4.4, 1.9);
  ring(ctx, 57, 44, 4.4, 1.9);
  disc(ctx, 43, 44, 1.3, INK);
  disc(ctx, 57, 44, 1.3, INK);
  // Respirator.
  disc(ctx, 50, 58, 7, CUT);
  ring(ctx, 50, 58, 7, 2.2);
  disc(ctx, 50, 58, 2.4, INK);
  line(ctx, 1.5, INK, (c) => {
    c.moveTo(43, 58);
    c.lineTo(36, 61);
    c.moveTo(57, 58);
    c.lineTo(64, 61);
  });
  plate(ctx, [
    [42, 64],
    [58, 64],
    [55, 69],
    [45, 69],
  ]);
  // Shoulder shield generator.
  disc(ctx, 78, 75, 9, CUT);
  ring(ctx, 78, 75, 9, 2.4);
  plate(ctx, [
    [78, 70],
    [82, 75],
    [78, 80],
    [74, 75],
  ]);
  line(ctx, 2, INK, (c) => {
    c.moveTo(18, 80);
    c.lineTo(24, 68);
    c.moveTo(18, 80);
    c.lineTo(11, 76);
  });
  collar(ctx, 18);
}

function lynx(ctx) {
  frame(ctx, (c) => {
    c.moveTo(50, 8);
    c.lineTo(60, 13);
    c.lineTo(68, 24);
    c.lineTo(70, 39);
    c.lineTo(65, 55);
    c.lineTo(57, 67);
    c.lineTo(50, 72);
    c.lineTo(43, 67);
    c.lineTo(35, 55);
    c.lineTo(30, 39);
    c.lineTo(32, 24);
    c.lineTo(40, 13);
  });
  plate(ctx, [
    [46, 10],
    [54, 10],
    [57, 24],
    [43, 24],
  ]);
  hole(ctx, [
    [35, 33],
    [65, 33],
    [61, 52],
    [39, 52],
  ]);
  disc(ctx, 57, 41, 7, CUT);
  ring(ctx, 57, 41, 7, 2.2);
  disc(ctx, 57, 41, 2.4, INK);
  line(ctx, 2, INK, (c) => {
    c.moveTo(39, 42);
    c.lineTo(47, 42);
    c.moveTo(40, 47);
    c.lineTo(44, 47);
  });
  plate(ctx, [
    [39, 56],
    [61, 56],
    [57, 67],
    [43, 67],
  ]);
  hole(ctx, [
    [43, 58],
    [57, 58],
    [54, 64],
    [46, 64],
  ]);
  grille(ctx, 46, 59, 2, 8, 3.6);
  aerial(ctx, 67, 24, 26);
  line(ctx, 1.5, INK, (c) => {
    c.moveTo(33, 29);
    c.lineTo(40, 29);
    c.moveTo(60, 29);
    c.lineTo(67, 29);
  });
  collar(ctx, 15);
}

function marten(ctx) {
  frame(ctx, (c) => {
    c.moveTo(33, 11);
    c.quadraticCurveTo(50, 5, 67, 11);
    c.lineTo(72, 30);
    c.lineTo(78, 35);
    c.lineTo(88, 38);
    c.lineTo(82, 43);
    c.lineTo(68, 42);
    c.lineTo(65, 56);
    c.lineTo(58, 68);
    c.lineTo(50, 73);
    c.lineTo(42, 68);
    c.lineTo(35, 56);
    c.lineTo(32, 42);
    c.lineTo(18, 43);
    c.lineTo(12, 38);
    c.lineTo(22, 35);
    c.lineTo(28, 30);
  });
  plate(ctx, [
    [35, 12],
    [65, 12],
    [69, 29],
    [31, 29],
  ]);
  plate(ctx, [
    [31, 31],
    [69, 31],
    [65, 36],
    [35, 36],
  ]);
  hole(ctx, [
    [36, 37],
    [64, 37],
    [61, 55],
    [39, 55],
  ]);
  // Skull sockets, nose and teeth.
  hole(ctx, (c) => {
    c.moveTo(40, 40);
    c.quadraticCurveTo(44, 37, 47, 41);
    c.lineTo(45, 48);
    c.lineTo(40, 47);
    c.moveTo(60, 40);
    c.quadraticCurveTo(56, 37, 53, 41);
    c.lineTo(55, 48);
    c.lineTo(60, 47);
  });
  hole(ctx, [
    [48, 50],
    [52, 50],
    [50, 54],
  ]);
  plate(ctx, [
    [40, 56],
    [60, 56],
    [57, 63],
    [43, 63],
  ]);
  for (let i = 0; i < 4; i += 1) {
    hole(ctx, [
      [43 + i * 3.8, 57],
      [45 + i * 3.8, 57],
      [44 + i * 3.8, 63],
    ]);
  }
  line(ctx, 1.5, INK, (c) => {
    c.moveTo(28, 35);
    c.lineTo(35, 35);
    c.moveTo(65, 35);
    c.lineTo(72, 35);
  });
  aerial(ctx, 71, 27, 8);
  collar(ctx, 18);
}

function ashRifleman(ctx) {
  frame(ctx, (c) => {
    c.moveTo(50, 6);
    c.quadraticCurveTo(72, 8, 79, 30);
    c.quadraticCurveTo(84, 49, 73, 62);
    c.lineTo(80, 73);
    c.lineTo(65, 76);
    c.lineTo(59, 89);
    c.lineTo(41, 89);
    c.lineTo(35, 76);
    c.lineTo(20, 73);
    c.lineTo(27, 62);
    c.quadraticCurveTo(16, 49, 21, 30);
    c.quadraticCurveTo(28, 8, 50, 6);
  });
  hole(ctx, (c) => {
    c.moveTo(32, 32);
    c.quadraticCurveTo(40, 21, 50, 21);
    c.quadraticCurveTo(60, 21, 68, 32);
    c.lineTo(65, 54);
    c.quadraticCurveTo(50, 61, 35, 54);
  });
  plate(ctx, [
    [34, 30],
    [66, 30],
    [61, 36],
    [39, 36],
  ]);
  disc(ctx, 40, 43, 6.5, CUT);
  ring(ctx, 40, 43, 6.5, 2.1);
  disc(ctx, 60, 43, 6.5, CUT);
  ring(ctx, 60, 43, 6.5, 2.1);
  disc(ctx, 40, 43, 2, INK);
  disc(ctx, 60, 43, 2, INK);
  // Twin filter canisters.
  for (const x of [35, 65]) {
    disc(ctx, x, 56, 7, CUT);
    ring(ctx, x, 56, 7, 2.2);
    grille(ctx, x - 4, 54, 3, 8, 2.6);
  }
  hole(ctx, [
    [45, 53],
    [55, 53],
    [53, 60],
    [47, 60],
  ]);
  grille(ctx, 47, 54, 2, 6, 3.2);
  // Hood seams.
  line(ctx, 1.4, INK, (c) => {
    c.moveTo(50, 7);
    c.lineTo(50, 20);
    c.moveTo(27, 62);
    c.lineTo(34, 69);
    c.moveTo(73, 62);
    c.lineTo(66, 69);
  });
}

function ashGunner(ctx) {
  frame(ctx, (c) => {
    c.moveTo(25, 27);
    c.lineTo(30, 13);
    c.lineTo(44, 8);
    c.lineTo(56, 8);
    c.lineTo(70, 13);
    c.lineTo(75, 27);
    c.lineTo(80, 43);
    c.lineTo(73, 60);
    c.lineTo(62, 70);
    c.lineTo(50, 75);
    c.lineTo(38, 70);
    c.lineTo(27, 60);
    c.lineTo(20, 43);
  });
  plate(ctx, [
    [31, 22],
    [69, 22],
    [73, 33],
    [27, 33],
  ]);
  hole(ctx, [
    [34, 37],
    [66, 37],
    [62, 52],
    [38, 52],
  ]);
  grille(ctx, 39, 40, 3, 22, 4);
  plate(ctx, [
    [38, 57],
    [62, 57],
    [58, 68],
    [42, 68],
  ]);
  hole(ctx, [
    [44, 60],
    [56, 60],
    [54, 66],
    [46, 66],
  ]);
  // Side drum and feed.
  disc(ctx, 79, 54, 8, CUT);
  ring(ctx, 79, 54, 8, 2.2);
  line(ctx, 2, INK, (c) => {
    c.moveTo(79, 46);
    c.lineTo(79, 62);
    c.moveTo(71, 54);
    c.lineTo(87, 54);
  });
  line(ctx, 5, CUT, (c) => {
    c.moveTo(18, 78);
    c.lineTo(42, 66);
  });
  for (let i = 0; i < 4; i += 1) {
    bar(ctx, 22 + i * 4.7, 72 - i * 2.5, 3, 6, 1);
  }
  line(ctx, 2, INK, (c) => {
    c.moveTo(18, 78);
    c.lineTo(42, 66);
  });
  collar(ctx, 23);
}

function ashBreacher(ctx) {
  frame(ctx, (c) => {
    c.moveTo(50, 8);
    c.lineTo(66, 12);
    c.lineTo(76, 24);
    c.lineTo(78, 38);
    c.lineTo(84, 46);
    c.lineTo(77, 55);
    c.lineTo(78, 66);
    c.lineTo(64, 73);
    c.lineTo(50, 78);
    c.lineTo(36, 73);
    c.lineTo(22, 66);
    c.lineTo(23, 55);
    c.lineTo(16, 46);
    c.lineTo(22, 38);
    c.lineTo(24, 24);
    c.lineTo(34, 12);
  });
  hole(ctx, [
    [29, 33],
    [71, 33],
    [68, 59],
    [32, 59],
  ]);
  // Heavy face cage.
  for (let i = 0; i < 6; i += 1) {
    bar(ctx, 33 + i * 7, 31, 3.2, 30, 1);
  }
  bar(ctx, 28, 46, 44, 2.6, 1);
  bar(ctx, 28, 39, 44, 2.2, 1);
  plate(ctx, [
    [38, 61],
    [62, 61],
    [58, 71],
    [42, 71],
  ]);
  hole(ctx, [
    [44, 64],
    [56, 64],
    [54, 69],
    [46, 69],
  ]);
  // Ram brow.
  plate(ctx, [
    [27, 26],
    [50, 20],
    [73, 26],
    [68, 31],
    [32, 31],
  ]);
  line(ctx, 2, INK, (c) => {
    c.moveTo(39, 76);
    c.lineTo(50, 72);
    c.lineTo(61, 76);
  });
  line(ctx, 2.2, INK, (c) => {
    c.moveTo(17, 46);
    c.lineTo(10, 38);
    c.moveTo(83, 46);
    c.lineTo(90, 38);
  });
}

function ashMarksman(ctx) {
  frame(ctx, (c) => {
    c.moveTo(50, 4);
    c.lineTo(61, 9);
    c.lineTo(68, 25);
    c.lineTo(71, 43);
    c.lineTo(66, 58);
    c.lineTo(58, 71);
    c.lineTo(50, 78);
    c.lineTo(42, 71);
    c.lineTo(34, 58);
    c.lineTo(29, 43);
    c.lineTo(32, 25);
    c.lineTo(39, 9);
  });
  plate(ctx, [
    [47, 6],
    [53, 6],
    [57, 25],
    [43, 25],
  ]);
  hole(ctx, [
    [34, 33],
    [66, 33],
    [62, 53],
    [38, 53],
  ]);
  disc(ctx, 51, 42, 9, CUT);
  ring(ctx, 51, 42, 9, 2.4);
  disc(ctx, 51, 42, 3.4, INK);
  line(ctx, 1.6, INK, (c) => {
    c.moveTo(38, 34);
    c.lineTo(45, 34);
    c.moveTo(55, 34);
    c.lineTo(62, 34);
  });
  plate(ctx, [
    [38, 57],
    [62, 57],
    [57, 70],
    [43, 70],
  ]);
  hole(ctx, [
    [44, 59],
    [56, 59],
    [54, 66],
    [46, 66],
  ]);
  grille(ctx, 46, 60, 2, 8, 3.4);
  // Long veil folds.
  line(ctx, 1.4, INK, (c) => {
    c.moveTo(35, 58);
    c.quadraticCurveTo(28, 73, 25, 88);
    c.moveTo(65, 58);
    c.quadraticCurveTo(72, 73, 75, 88);
  });
  // Anti-materiel barrel.
  line(ctx, 5, CUT, (c) => {
    c.moveTo(20, 92);
    c.lineTo(84, 16);
  });
  line(ctx, 2.2, INK, (c) => {
    c.moveTo(21, 91);
    c.lineTo(83, 17);
  });
  bar(ctx, 79, 10, 7, 9, 1);
}

function ashLeader(ctx) {
  // Cape collar sits behind the helmet.
  line(ctx, 2.2, INK, (c) => {
    c.moveTo(16, 92);
    c.quadraticCurveTo(22, 74, 36, 68);
    c.moveTo(84, 92);
    c.quadraticCurveTo(78, 74, 64, 68);
  });
  frame(ctx, (c) => {
    c.moveTo(50, 10);
    c.lineTo(63, 14);
    c.lineTo(71, 25);
    c.lineTo(73, 43);
    c.lineTo(70, 57);
    c.lineTo(62, 68);
    c.lineTo(50, 74);
    c.lineTo(38, 68);
    c.lineTo(30, 57);
    c.lineTo(27, 43);
    c.lineTo(29, 25);
    c.lineTo(37, 14);
  });
  // Great horns.
  plate(ctx, [
    [38, 21],
    [25, 8],
    [16, 4],
    [22, 16],
    [30, 24],
    [32, 32],
  ]);
  plate(ctx, [
    [62, 21],
    [75, 8],
    [84, 4],
    [78, 16],
    [70, 24],
    [68, 32],
  ]);
  plate(ctx, [
    [47, 12],
    [50, 3],
    [53, 12],
    [56, 23],
    [44, 23],
  ]);
  plate(ctx, [
    [33, 29],
    [67, 29],
    [64, 36],
    [36, 36],
  ]);
  hole(ctx, [
    [35, 39],
    [65, 39],
    [62, 55],
    [38, 55],
  ]);
  line(ctx, 2.2, INK, (c) => {
    c.moveTo(40, 43);
    c.lineTo(47, 45);
    c.moveTo(60, 43);
    c.lineTo(53, 45);
  });
  plate(ctx, [
    [39, 57],
    [61, 57],
    [57, 68],
    [43, 68],
  ]);
  for (let i = 0; i < 4; i += 1) {
    hole(ctx, [
      [43 + i * 4, 59],
      [45.4 + i * 4, 59],
      [44.7 + i * 4, 67],
    ]);
  }
  line(ctx, 1.8, INK, (c) => {
    c.moveTo(18, 79);
    c.lineTo(31, 83);
    c.moveTo(82, 79);
    c.lineTo(69, 83);
  });
}

function ashShieldbearer(ctx) {
  frame(ctx, (c) => {
    c.moveTo(50, 7);
    c.lineTo(84, 18);
    c.lineTo(88, 55);
    c.lineTo(78, 82);
    c.lineTo(50, 95);
    c.lineTo(22, 82);
    c.lineTo(12, 55);
    c.lineTo(16, 18);
  });
  // Raised central spine.
  plate(ctx, [
    [47, 12],
    [53, 12],
    [55, 86],
    [50, 91],
    [45, 86],
  ]);
  hole(ctx, [
    [25, 29],
    [42, 25],
    [42, 43],
    [25, 47],
    [21, 38],
  ]);
  hole(ctx, [
    [75, 29],
    [58, 25],
    [58, 43],
    [75, 47],
    [79, 38],
  ]);
  // Emblem.
  plate(ctx, [
    [50, 51],
    [60, 61],
    [56, 77],
    [50, 83],
    [44, 77],
    [40, 61],
  ]);
  hole(ctx, [
    [50, 58],
    [55, 64],
    [53, 73],
    [50, 77],
    [47, 73],
    [45, 64],
  ]);
  line(ctx, 1.8, INK, (c) => {
    c.moveTo(21, 19);
    c.lineTo(79, 19);
    c.moveTo(23, 78);
    c.lineTo(40, 86);
    c.moveTo(77, 78);
    c.lineTo(60, 86);
  });
}

function ashLancer(ctx) {
  // Shoulder tube.
  line(ctx, 8, CUT, (c) => {
    c.moveTo(13, 82);
    c.lineTo(81, 28);
  });
  line(ctx, 4.4, INK, (c) => {
    c.moveTo(13, 82);
    c.lineTo(81, 28);
  });
  line(ctx, 1.8, CUT, (c) => {
    c.moveTo(13, 82);
    c.lineTo(81, 28);
  });
  frame(ctx, (c) => {
    c.moveTo(50, 10);
    c.lineTo(62, 14);
    c.lineTo(70, 25);
    c.lineTo(72, 42);
    c.lineTo(68, 55);
    c.lineTo(60, 65);
    c.lineTo(50, 71);
    c.lineTo(40, 65);
    c.lineTo(32, 55);
    c.lineTo(28, 42);
    c.lineTo(30, 25);
    c.lineTo(38, 14);
  });
  plate(ctx, [
    [24, 30],
    [76, 30],
    [69, 25],
    [31, 25],
  ]);
  plate(ctx, [
    [33, 32],
    [67, 32],
    [64, 39],
    [36, 39],
  ]);
  hole(ctx, [
    [36, 41],
    [64, 41],
    [61, 54],
    [39, 54],
  ]);
  disc(ctx, 58, 46, 7, CUT);
  ring(ctx, 58, 46, 7, 2.2);
  disc(ctx, 58, 46, 2.4, INK);
  line(ctx, 1.8, INK, (c) => {
    c.moveTo(40, 45);
    c.lineTo(48, 45);
  });
  plate(ctx, [
    [40, 57],
    [60, 57],
    [56, 67],
    [44, 67],
  ]);
  hole(ctx, [
    [44, 59],
    [56, 59],
    [54, 65],
    [46, 65],
  ]);
  line(ctx, 1.6, INK, (c) => {
    c.moveTo(33, 31);
    c.lineTo(38, 24);
  });
  aerial(ctx, 68, 28, 14);
  collar(ctx, 17);
}

function ashRaider(ctx) {
  frame(ctx, (c) => {
    c.moveTo(50, 13);
    c.quadraticCurveTo(65, 15, 70, 31);
    c.lineTo(68, 52);
    c.lineTo(59, 64);
    c.lineTo(50, 68);
    c.lineTo(41, 64);
    c.lineTo(32, 52);
    c.lineTo(30, 31);
    c.quadraticCurveTo(35, 15, 50, 13);
  });
  plate(ctx, [
    [35, 24],
    [65, 24],
    [69, 32],
    [31, 32],
  ]);
  hole(ctx, [
    [33, 35],
    [67, 35],
    [64, 49],
    [36, 49],
  ]);
  // Goggles.
  disc(ctx, 42, 42, 7, CUT);
  disc(ctx, 58, 42, 7, CUT);
  ring(ctx, 42, 42, 7, 2.4);
  ring(ctx, 58, 42, 7, 2.4);
  disc(ctx, 42, 42, 2, INK);
  disc(ctx, 58, 42, 2, INK);
  line(ctx, 2, INK, (c) => {
    c.moveTo(49, 42);
    c.lineTo(51, 42);
  });
  // Bandana.
  plate(ctx, [
    [34, 53],
    [66, 53],
    [62, 62],
    [50, 66],
    [38, 62],
  ]);
  hole(ctx, (c) => {
    c.moveTo(42, 55);
    c.lineTo(48, 55);
    c.lineTo(46, 61);
    c.lineTo(40, 60);
  });
  line(ctx, 1.4, INK, (c) => {
    c.moveTo(39, 30);
    c.lineTo(61, 30);
  });
  // Scarf tail.
  plate(ctx, [
    [29, 63],
    [38, 68],
    [28, 84],
    [17, 79],
  ]);
  hole(ctx, [
    [29, 69],
    [34, 71],
    [27, 80],
    [22, 78],
  ]);
}

function riftclaw(ctx) {
  frame(ctx, (c) => {
    c.moveTo(50, 6);
    c.lineTo(59, 9);
    c.lineTo(66, 8);
    c.lineTo(72, 14);
    c.lineTo(83, 16);
    c.lineTo(87, 26);
    c.lineTo(94, 34);
    c.lineTo(87, 42);
    c.lineTo(90, 50);
    c.lineTo(80, 55);
    c.lineTo(86, 72);
    c.lineTo(68, 68);
    c.lineTo(63, 82);
    c.lineTo(55, 70);
    c.lineTo(50, 78);
    c.lineTo(45, 70);
    c.lineTo(37, 82);
    c.lineTo(32, 68);
    c.lineTo(14, 72);
    c.lineTo(20, 55);
    c.lineTo(10, 50);
    c.lineTo(13, 42);
    c.lineTo(6, 34);
    c.lineTo(13, 26);
    c.lineTo(17, 16);
    c.lineTo(28, 14);
    c.lineTo(34, 8);
    c.lineTo(41, 9);
    c.closePath();
  });
  // White recognition mask, inset from the hard silhouette.
  plate(ctx, [
    [19, 21],
    [28, 15],
    [34, 16],
    [41, 12],
    [50, 16],
    [59, 12],
    [66, 16],
    [72, 15],
    [81, 21],
    [79, 37],
    [72, 44],
    [69, 54],
    [62, 60],
    [50, 63],
    [38, 60],
    [31, 54],
    [28, 44],
    [21, 37],
  ]);
  // Angular, slitted sockets. No round pupils: the mask is the face.
  hole(ctx, (c) => {
    c.moveTo(18, 32);
    c.lineTo(42, 24);
    c.lineTo(39, 31);
    c.lineTo(34, 35);
    c.lineTo(21, 39);
    c.closePath();
    c.moveTo(82, 32);
    c.lineTo(58, 24);
    c.lineTo(61, 31);
    c.lineTo(66, 35);
    c.lineTo(79, 39);
    c.closePath();
  });
  // Brow blades and cranial seams cut the mask into armour plates.
  line(ctx, 1.8, CUT, (c) => {
    c.moveTo(50, 8);
    c.lineTo(48, 19);
    c.lineTo(42, 24);
    c.moveTo(50, 8);
    c.lineTo(53, 19);
    c.lineTo(58, 24);
    c.moveTo(18, 19);
    c.lineTo(29, 25);
    c.moveTo(82, 19);
    c.lineTo(71, 25);
    c.moveTo(31, 43);
    c.lineTo(39, 46);
    c.moveTo(69, 43);
    c.lineTo(61, 46);
  });
  hole(ctx, [
    [46, 40],
    [50, 37],
    [54, 40],
    [50, 45],
  ]);
  // A single jagged maw with interlocking teeth.
  hole(ctx, [
    [33, 52],
    [38, 55],
    [43, 52],
    [48, 55],
    [53, 52],
    [58, 55],
    [63, 52],
    [67, 57],
    [62, 67],
    [56, 72],
    [50, 73],
    [44, 72],
    [38, 67],
    [33, 57],
  ]);
  for (const [x, drop] of [
    [37, 9],
    [46, 11],
    [55, 10],
    [64, 8],
  ]) {
    plate(ctx, [
      [x - 3, 53],
      [x, 53 + drop],
      [x + 3, 53],
    ]);
  }
  for (const [x, rise] of [
    [41, 8],
    [50, 10],
    [59, 8],
  ]) {
    plate(ctx, [
      [x - 2.6, 72],
      [x, 72 - rise],
      [x + 2.6, 72],
    ]);
  }
  // Side mandibles and cheek spurs.
  line(ctx, 2.2, INK, (c) => {
    c.moveTo(30, 51);
    c.lineTo(18, 63);
    c.lineTo(24, 74);
    c.moveTo(70, 51);
    c.lineTo(82, 63);
    c.lineTo(76, 74);
  });
  // Carapace spines.
  plate(ctx, [
    [18, 20],
    [3, 8],
    [15, 16],
  ]);
  plate(ctx, [
    [82, 20],
    [97, 8],
    [85, 16],
  ]);
}

function spitter(ctx) {
  frame(ctx, (c) => {
    c.moveTo(50, 12);
    c.quadraticCurveTo(78, 16, 84, 46);
    c.quadraticCurveTo(88, 70, 68, 84);
    c.lineTo(81, 93);
    c.lineTo(58, 89);
    c.quadraticCurveTo(50, 93, 42, 89);
    c.lineTo(19, 93);
    c.lineTo(32, 84);
    c.quadraticCurveTo(12, 70, 16, 46);
    c.quadraticCurveTo(22, 16, 50, 12);
  });
  // Segmented cranial carapace: a pointed black crest split by bone ridges.
  hole(ctx, [
    [32, 25],
    [41, 14],
    [50, 10],
    [59, 14],
    [68, 25],
    [62, 38],
    [50, 42],
    [38, 38],
  ]);
  line(ctx, 1.8, INK, (c) => {
    c.moveTo(50, 11);
    c.lineTo(50, 40);
    c.moveTo(36, 27);
    c.lineTo(44, 23);
    c.lineTo(47, 32);
    c.moveTo(64, 27);
    c.lineTo(56, 23);
    c.lineTo(53, 32);
    c.moveTo(40, 36);
    c.lineTo(46, 30);
    c.moveTo(60, 36);
    c.lineTo(54, 30);
  });
  // Inset bone mask beneath the segmented crest.
  plate(ctx, [
    [23, 38],
    [33, 31],
    [50, 35],
    [67, 31],
    [77, 38],
    [72, 53],
    [65, 61],
    [57, 66],
    [43, 66],
    [35, 61],
    [28, 53],
  ]);
  // Three angular eye sockets.
  hole(ctx, (c) => {
    c.moveTo(19, 49);
    c.lineTo(38, 43);
    c.lineTo(36, 52);
    c.lineTo(25, 58);
    c.closePath();
    c.moveTo(81, 49);
    c.lineTo(62, 43);
    c.lineTo(64, 52);
    c.lineTo(75, 58);
    c.closePath();
  });
  hole(ctx, [
    [44, 53],
    [50, 47],
    [56, 53],
    [50, 58],
  ]);
  line(ctx, 1.8, CUT, (c) => {
    c.moveTo(42, 41);
    c.lineTo(48, 46);
    c.moveTo(58, 41);
    c.lineTo(52, 46);
    c.moveTo(50, 58);
    c.lineTo(50, 62);
  });
  // Maw.
  hole(ctx, (c) => {
    c.moveTo(35, 68);
    c.quadraticCurveTo(50, 62, 65, 68);
    c.quadraticCurveTo(60, 81, 50, 83);
    c.quadraticCurveTo(40, 81, 35, 68);
  });
  for (let i = 0; i < 6; i += 1) {
    plate(ctx, [
      [36 + i * 5.6, 68],
      [38.8 + i * 5.6, 77],
      [41.6 + i * 5.6, 68],
    ]);
  }
  line(ctx, 1.4, INK, (c) => {
    c.moveTo(35, 52);
    c.lineTo(27, 48);
    c.moveTo(65, 52);
    c.lineTo(73, 48);
  });
  // Shoulder spines.
  plate(ctx, [
    [23, 64],
    [11, 57],
    [18, 67],
  ]);
  plate(ctx, [
    [77, 64],
    [89, 57],
    [82, 67],
  ]);
  // Siphon tubes.
  line(ctx, 5, CUT, (c) => {
    c.moveTo(20, 72);
    c.quadraticCurveTo(6, 77, 10, 88);
    c.moveTo(80, 72);
    c.quadraticCurveTo(94, 77, 90, 88);
  });
  line(ctx, 2, INK, (c) => {
    c.moveTo(20, 72);
    c.quadraticCurveTo(6, 77, 10, 88);
    c.moveTo(80, 72);
    c.quadraticCurveTo(94, 77, 90, 88);
  });
  disc(ctx, 10, 89, 3.4, INK);
  disc(ctx, 90, 89, 3.4, INK);
}

function spawnling(ctx) {
  frame(ctx, (c) => {
    c.moveTo(29, 47);
    c.lineTo(31, 27);
    c.lineTo(39, 19);
    c.lineTo(43, 12);
    c.lineTo(50, 16);
    c.lineTo(57, 12);
    c.lineTo(61, 19);
    c.lineTo(69, 27);
    c.lineTo(71, 47);
    c.lineTo(77, 55);
    c.lineTo(70, 58);
    c.lineTo(74, 72);
    c.lineTo(66, 72);
    c.lineTo(74, 88);
    c.lineTo(58, 79);
    c.lineTo(50, 86);
    c.lineTo(42, 79);
    c.lineTo(26, 88);
    c.lineTo(34, 72);
    c.lineTo(26, 72);
    c.lineTo(30, 58);
    c.lineTo(23, 55);
    c.closePath();
  });
  // White faceplate framed by the black silhouette.
  plate(ctx, [
    [31, 24],
    [40, 19],
    [50, 23],
    [60, 19],
    [69, 24],
    [69, 50],
    [64, 60],
    [57, 75],
    [50, 79],
    [43, 75],
    [36, 60],
    [31, 50],
  ]);
  // Slitted eyes and cheek armour.
  hole(ctx, (c) => {
    c.moveTo(29, 38);
    c.lineTo(45, 33);
    c.lineTo(41, 40);
    c.lineTo(32, 44);
    c.closePath();
    c.moveTo(71, 38);
    c.lineTo(55, 33);
    c.lineTo(59, 40);
    c.lineTo(68, 44);
    c.closePath();
  });
  line(ctx, 1.7, CUT, (c) => {
    c.moveTo(50, 16);
    c.lineTo(48, 27);
    c.lineTo(42, 33);
    c.moveTo(50, 16);
    c.lineTo(52, 27);
    c.lineTo(58, 33);
    c.moveTo(33, 26);
    c.lineTo(40, 30);
    c.moveTo(67, 26);
    c.lineTo(60, 30);
    c.moveTo(36, 48);
    c.lineTo(42, 51);
    c.moveTo(64, 48);
    c.lineTo(58, 51);
  });
  hole(ctx, [
    [47, 44],
    [50, 41],
    [53, 44],
    [50, 48],
  ]);
  // Maw.
  hole(ctx, (c) => {
    c.moveTo(34, 55);
    c.lineTo(40, 58);
    c.lineTo(45, 55);
    c.lineTo(50, 58);
    c.lineTo(55, 55);
    c.lineTo(60, 58);
    c.lineTo(66, 55);
    c.lineTo(63, 66);
    c.lineTo(57, 72);
    c.lineTo(50, 74);
    c.lineTo(43, 72);
    c.lineTo(37, 66);
    c.closePath();
  });
  for (let i = 0; i < 6; i += 1) {
    plate(ctx, [
      [37 + i * 5.3, 56],
      [39.6 + i * 5.3, 64],
      [42.2 + i * 5.3, 56],
    ]);
  }
  // Horns.
  plate(ctx, [
    [31, 24],
    [21, 8],
    [29, 17],
  ]);
  plate(ctx, [
    [69, 24],
    [79, 8],
    [71, 17],
  ]);
  // Forelimbs.
  line(ctx, 4, CUT, (c) => {
    c.moveTo(30, 70);
    c.lineTo(14, 78);
    c.lineTo(13, 89);
    c.moveTo(70, 70);
    c.lineTo(86, 78);
    c.lineTo(87, 89);
  });
  line(ctx, 1.8, INK, (c) => {
    c.moveTo(30, 70);
    c.lineTo(14, 78);
    c.lineTo(13, 89);
    c.moveTo(70, 70);
    c.lineTo(86, 78);
    c.lineTo(87, 89);
  });
}

export const UNIT_GLYPHS = Object.freeze({
  vale,
  rook,
  harrow,
  badger,
  lark,
  lynx,
  marten,
  ash_rifleman: ashRifleman,
  ash_gunner: ashGunner,
  ash_breacher: ashBreacher,
  ash_marksman: ashMarksman,
  ash_leader: ashLeader,
  ash_shieldbearer: ashShieldbearer,
  ash_lancer: ashLancer,
  ash_raider: ashRaider,
  riftclaw,
  spitter,
  spawnling,
});
