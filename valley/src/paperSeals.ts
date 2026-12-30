import type {StarId} from './characters.ts';
import {rainCast} from './starTales.ts';

type Alloy = readonly [shadow: string, copper: string, light: string];
type Glaze = readonly [shadow: string, body: string, light: string];
type SealStyle = {
  wax: Glaze;
  alloy: Alloy;
  lobes: number;
  relief: number;
  repeat: number;
  rim: string;
};

const paleGold = ['#4b2430', '#bb7250', '#fff2b0'] as const;
const redGold = ['#4e2337', '#b95c59', '#ffe9c6'] as const;
const pewter = ['#2b2140', '#777da8', '#e5ecff'] as const;
const styles: Record<StarId, SealStyle> = {
  sunny: {
    wax: ['#482628', '#b65b28', '#ffbf5c'], alloy: paleGold,
    lobes: 13, relief: 2.2, repeat: 14,
    rim: 'M0-92q2 5 6 7-4 0-6 6-2-6-6-6 4-2 6-7Z',
  },
  eve: {
    wax: ['#522530', '#aa5853', '#ffac85'], alloy: paleGold,
    lobes: 10, relief: 3.1, repeat: 10,
    rim: 'M0-92c9-1 10 11 0 14-10-3-9-15 0-14ZM0-89q4 3 0 8-4-5 0-8Z',
  },
  verna: {
    wax: ['#221730', '#583d84', '#b477cc'], alloy: pewter,
    lobes: 12, relief: 1.3, repeat: 12,
    rim: 'M0-93 4-86 0-77-4-86ZM-11-84q-1-4-3-5 5 0 5 4Zm22 0q1-4 3-5-5 0-5 4Z',
  },
  peach: {
    wax: ['#5e263b', '#a94672', '#ff9caf'], alloy: redGold,
    lobes: 16, relief: 1.9, repeat: 22,
    rim: 'M-8-87Q0-81 6-91l2 2Q2-79-8-84Z',
  },
  aster: {
    wax: ['#18243f', '#364f98', '#6499d0'], alloy: pewter,
    lobes: 8, relief: 1.6, repeat: 8,
    rim: 'M-12-89h5v3h-2v5h-3Zm24 0H7v3h2v5h3ZM0-92l4 7-4 6-4-6Z',
  },
  shiori: {
    wax: ['#572633', '#af5641', '#fa975c'], alloy: redGold,
    lobes: 11, relief: 2.2, repeat: 19,
    rim: 'M-9-88l6-1 11 7-6 1Z',
  },
  mio: {
    wax: ['#183b42', '#277b75', '#68c1aa'], alloy: ['#2d4046', '#73958c', '#fff0bb'],
    lobes: 9, relief: 2.2, repeat: 12,
    rim: 'M0-92q-1 4-5 7a5 5 0 1 0 10 0q-4-3-5-7ZM-3-84q0 3 3 3-3 1-4-2Z',
  },
  milu: {
    wax: ['#34351f', '#667835', '#adbe56'], alloy: paleGold,
    lobes: 14, relief: 2.4, repeat: 13,
    rim: 'M-6-86q-4-3-5-7 7 0 11 8 4-8 11-8-1 4-5 7 0 6-6 7-6-1-6-7Z',
  },
  serenna: {
    wax: ['#1a3147', '#366c94', '#a2d6eb'], alloy: pewter,
    lobes: 6, relief: 3.8, repeat: 12,
    rim: 'M-2-83-7-86l2-3 5 5 5-5 2 3-5 3v4h-4ZM-2-93H2l-2 7Z',
  },
};

type Ink = string | CanvasGradient;
type Stop = readonly [offset: number, colour: string];
const tau = 2 * Math.PI;

function stopAt(gradient: CanvasGradient, stops: readonly Stop[]){
  for(const [offset, colour] of stops) gradient.addColorStop(offset, colour);
  return gradient;
}

function tone(ctx: CanvasRenderingContext2D, points: [number, number, number, number], stops: readonly Stop[]){
  return stopAt(ctx.createLinearGradient(...points), stops);
}

function glaze(ctx: CanvasRenderingContext2D, bounds: [number, number, number, number], [shadow, body, light]: Glaze){
  return tone(ctx, bounds, [[0, '#fff8dc'], [.17, light], [.55, body], [.93, shadow], [1, body]]);
}

function metal(ctx: CanvasRenderingContext2D, bounds: [number, number, number, number], [shadow, copper, light]: Alloy){
  return tone(ctx, bounds, [[0, shadow], [.15, copper], [.25, light], [.41, '#fff7e0'],
    [.49, copper], [.57, shadow], [.69, copper], [.85, light], [1, shadow]]);
}

function oval(x: number, y: number, rx: number, ry = rx, angle = 0){
  const shape = new Path2D();
  shape.ellipse(x, y, rx, ry, angle, 0, tau);
  return shape;
}

function fill(ctx: CanvasRenderingContext2D, shape: Path2D, colour: Ink, rule: CanvasFillRule = 'nonzero'){
  ctx.fillStyle = colour;
  ctx.fill(shape, rule);
}

function line(ctx: CanvasRenderingContext2D, path: string | Path2D, width: number, colour: Ink){
  ctx.lineWidth = width;
  ctx.strokeStyle = colour;
  ctx.stroke(typeof path === 'string' ? new Path2D(path) : path);
}

function glint(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, colour = '#fff9e6'){
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 10, size / 10);
  fill(ctx, new Path2D('M0-12Q1-2 9 0Q1 2 0 12Q-1 2-9 0Q-1-2 0-12Z'), colour);
  ctx.restore();
}

function waxEdge(radius: number, variation: number, lobes: number, phase: number){
  const points = Array.from({length: 120}, (_, i) => {
    const a = i * tau / 120;
    const r = radius + variation * (Math.cos(a * lobes + phase) * .72
      + Math.sin(a * 5 - phase) * .21 + Math.cos(a * 3 + phase) * .35);
    return {x: Math.cos(a) * r, y: Math.sin(a) * r};
  });
  const shape = new Path2D();
  const last = points[points.length - 1];
  shape.moveTo((points[0].x + last.x) / 2, (points[0].y + last.y) / 2);
  points.forEach((point, i) => {
    const next = points[(i + 1) % points.length];
    shape.quadraticCurveTo(point.x, point.y, (point.x + next.x) / 2, (point.y + next.y) / 2);
  });
  shape.closePath();
  return shape;
}

function stampBase(ctx: CanvasRenderingContext2D, id: StarId, style: SealStyle){
  const {wax, alloy, relief, lobes, repeat, rim} = style;
  const phase = lobes * .37;
  const outer = waxEdge(100.4, relief, lobes, phase);
  const ridge = waxEdge(97.1, relief * .86, lobes, phase);
  const gold = metal(ctx, [-81, -87, 80, 95], alloy);
  fill(ctx, oval(3, 5, 104, 104), stopAt(ctx.createRadialGradient(3, 5, 91, 3, 5, 104),
    [[0, '#170e27ba'], [.66, '#180f2654'], [1, '#180f2600']]));
  ctx.save();
  ctx.translate(0, 1.8);
  fill(ctx, outer, tone(ctx, [-78, -80, 66, 87], [[0, wax[1]], [.4, wax[0]], [1, '#251727']]));
  ctx.restore();
  fill(ctx, outer, glaze(ctx, [-70, -85, 72, 100], wax));
  line(ctx, ridge, 2.5, gold);
  fill(ctx, oval(0, 0, 94.2), tone(ctx, [-66, -69, 82, 88], [
    [0, wax[1]], [.34, wax[0]], [.78, wax[0]], [1, wax[1]],
  ]));

  const emboss = new Path2D(rim);
  for(let i = 0; i < repeat; i++){
    const angle = i * tau / repeat;
    ctx.save();
    ctx.rotate(angle);
    ctx.translate(0, .9);
    fill(ctx, emboss, '#24152caa', 'evenodd');
    ctx.translate(0, -.9);
    fill(ctx, emboss, metal(ctx, [-16, -98, 16, -77], alloy), 'evenodd');
    const light = Math.cos(angle + .58);
    ctx.globalAlpha = Math.abs(light) * .24;
    fill(ctx, emboss, light > 0 ? alloy[2] : alloy[0], 'evenodd');
    ctx.restore();
  }
  line(ctx, oval(0, 0, 93.8), .9, gold);
  line(ctx, oval(0, 0, 76.4), 3.4, '#231728b0');
  fill(ctx, oval(0, 0, 75.7), gold);
  fill(ctx, oval(0, 0, 72.3), stopAt(ctx.createRadialGradient(-34, -47, 3, 5, 8, 93), [
    [0, rainCast[id].colour], [.35, wax[2]], [.66, wax[1]], [1, wax[0]],
  ]));
  line(ctx, oval(0, 0, 72), 1.25, tone(ctx, [-35, -62, 20, 68], [[0, wax[0]], [.52, wax[1]], [1, '#ffefd49c']]));
  line(ctx, oval(0, 0, 68.5), .7, tone(ctx, [-40, -57, 35, 59], [[0, '#fffbe1c4'], [.66, '#fff1ce24'], [1, '#190e236a']]));

  ctx.save();
  ctx.clip(oval(0, 0, 71));
  fill(ctx, oval(-24, -39, 55, 21, -.39), stopAt(ctx.createRadialGradient(-41, -45, 9, -24, -39, 55),
    [[0, '#fffbe55e'], [1, '#fffbe500']]));
  // Vary the flecks gently, without unstable texture or a readback from the canvas.
  let state = lobes * 53;
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  for(let i = 0; i < 145; i++){
    const a = random() * tau;
    const r = Math.sqrt(random()) * 70;
    const size = random() * .62 + .17;
    fill(ctx, oval(Math.cos(a) * r, Math.sin(a) * r, size, size * .75, -.45),
      i % 4 ? '#fff0c155' : '#30192f65');
  }
  ctx.restore();

  line(ctx, 'M-91-29Q-81-65-52-80M-67-68q18-19 42-25', .9, '#fff7dca8');
  line(ctx, 'M49 81Q70 66 82 48', 1.55, '#fff4cf86');
}

function relief(ctx: CanvasRenderingContext2D, shape: string | Path2D, face: Ink, edge: Ink, width = 2.2){
  const path = typeof shape === 'string' ? new Path2D(shape) : shape;
  ctx.save();
  ctx.translate(width * .5, width * 1.4);
  fill(ctx, path, '#231629a6');
  line(ctx, path, width * 1.5, '#28192467');
  ctx.restore();
  fill(ctx, path, face);
  line(ctx, path, width, edge);
}

type Signature = (ctx: CanvasRenderingContext2D, edge: CanvasGradient) => void;

const sunny: Signature = (ctx, edge) => {
  const sun = glaze(ctx, [-58, -42, 4, 22], ['#a44a28', '#f0a742', '#fff0a5']);
  const rain = glaze(ctx, [-19, -50, 50, 53], ['#234e83', '#5fadd2', '#e0fbff']);
  const rays = 'M-24-62-16-50-8-62-5-49 8-55 7-42 20-41 15-29 25-22 13-16 17-3 3-4-3 8-13 1-24 9-30-3-43-1-42-14-55-20-45-29-50-41-37-42-36-55-27-48Z';
  relief(ctx, rays, sun, edge);
  relief(ctx, oval(-17, -25, 25.5), sun, edge, 2);
  line(ctx, 'M-36-27q3-14 15-18M-33-20l.4 5', 1.7, '#fff7d9');
  relief(ctx, 'M17-50C9-28-17-10-17 14c0 20 17 34 34 32 20-1 34-16 34-34 0-23-24-43-34-62Z',
    rain, edge, 2.5);
  fill(ctx, new Path2D('M15-34Q9-13-1 3-13 10-9 20q-5-20 10-40Z'), '#efffff91');
  line(ctx, 'M-7 22Q-3 39 17 40M35 16q2-9-3-17', 2.1, '#f2fdffd4');
  line(ctx, 'M-47 42q8 10 27 12m10 2q26 7 50-6m-70 5q11 8 27 9', 2.3, edge);
  glint(ctx, 49, -28, 6);
};

const eve: Signature = (ctx, edge) => {
  const petal = 'M0 4C-6-13-29-25-17-46c5-10 16-10 17-8 6-6 19-2 21 9C26-26 10-21 0 4Z';
  const inside = new Path2D('M0-4C-4-23-24-38-11-47Q-13-33 0-21 10-34 8-46c14 10-2 22-8 42Z');
  for(let i = 0; i < 8; i++){
    ctx.save();
    ctx.rotate(i * tau / 8 + .1);
    const lower = i >= 2 && i <= 5;
    const colours: Glaze = lower ? ['#9b4c49', '#e08951', '#ffdb99'] : ['#ba6144', '#f2b65f', '#fff1be'];
    relief(ctx, petal, glaze(ctx, [-14, -52, 17, 0], colours), edge, 1.65);
    fill(ctx, inside, lower ? '#d175536d' : '#fff0b063');
    line(ctx, 'M-11-36q2 9 9 17', 1, '#fff5c8ac');
    ctx.restore();
  }
  relief(ctx, oval(0, 0, 28.5), glaze(ctx, [-38, -31, 24, 32], ['#b05248', '#eda462', '#fff1b0']), edge, 2.6);
  fill(ctx, oval(0, 0, 23.5), glaze(ctx, [-15, -30, 23, 29], ['#e48e5c', '#ffdb9e', '#fff1c1']));
  for(let i = 0; i < 12; i++){
    const a = i * tau / 12;
    fill(ctx, oval(Math.sin(a) * 19, -Math.cos(a) * 19, i % 3 ? .95 : 1.7), '#a24f47');
  }
  line(ctx, 'M-5 7 0 0 10-17m-10 17-9-7', 3.1, '#813e46');
  line(ctx, 'M.3-.9 10-17', 1.4, '#fff3c9');
  fill(ctx, oval(0, 0, 3), '#b16945');
  fill(ctx, oval(-.8, -.9, 1.1), '#fff2d5');
};

const verna: Signature = (ctx, edge) => {
  const moon = glaze(ctx, [-47, -46, 46, 59], ['#746ba4', '#a5b4d6', '#ffeafa']);
  const blade = metal(ctx, [8, -50, 31, -5], ['#444773', '#8498bb', '#f5ecff']);
  relief(ctx, 'M7-55C-28-58-57-32-57 0c0 39 35 64 68 53 15-5 29-15 33-28C20 40-4 34-19 15-34-6-25-39 7-55Z',
    moon, edge, 2.65);
  line(ctx, 'M-49 3c-3-23 13-43 33-52M-47 20q8 18 26 25', 2.05, '#fff0ffce');
  fill(ctx, new Path2D('M-52-7Q-61 24-30 43L-38 28-33 22-44 15Z'), '#a491c285');
  ctx.save();
  ctx.rotate(.66);
  relief(ctx, 'M0-62 11-46 8 22 4 31h-8l-4-9-3-68Z', blade, edge, 2.25);
  fill(ctx, new Path2D('M0-60v89l-8-7-3-68Z'), '#eee6ffac');
  line(ctx, 'M0-55V21', 1.2, '#574f7da3');
  relief(ctx, 'M-4 26h8l1 27-5 7-5-7Z', glaze(ctx, [-6, 20, 6, 57], ['#382b4e', '#794991', '#cf9cd7']), edge, 1.8);
  relief(ctx, 'M-20 20q7 4 20 1 13 3 20-1l-3 9q-7-2-17 5-10-7-17-5Z', blade, edge, 2);
  relief(ctx, 'M0 21l5 7-5 6-5-6Z', '#d9b4f0', '#514268', 1);
  line(ctx, 'M-3 39l6 3m-6 2 6 3m-6 2 6 3', 1.05, '#ecb9e7');
  ctx.restore();
  glint(ctx, 48, -10, 5);
  glint(ctx, -6, -36, 4);
};

const peach: Signature = (ctx, edge) => {
  const silk = glaze(ctx, [-54, -45, 45, 56], ['#8e335b', '#df5f8b', '#ffc2d4']);
  const tail = glaze(ctx, [-35, 3, 45, 59], ['#813659', '#bf5f83', '#ffc6d2']);
  relief(ctx, 'M-11-4C-35 6-22 26-47 42l19-2 6 12C-7 32-14 13 2 5 14 20 8 36 31 52l3-15 18-3C22 30 32 8 11-4Z',
    tail, edge, 2.25);
  line(ctx, 'M-11 11Q-20 19-27 35M14 11q2 15 12 23', 2.2, '#ffe8d7ba');
  relief(ctx, 'M-4-11C-20-25-34-39-49-41c-14-1-14 13-9 26-3 15 4 25 18 24q18-1 36-15Z',
    silk, edge, 2.55);
  relief(ctx, 'M3-12C16-25 45-43 56-36c8 5 6 14 5 22 5 13-2 26-15 23Q22 6 3-4Z', silk, edge, 2.55);
  fill(ctx, new Path2D('M-48-32Q-37-36-11-12-38-23-52-19Z M10-11Q32-30 48-28l7 4q-23 1-45 13Z'), '#fff1ec99');
  fill(ctx, new Path2D('M-52-2Q-46 8-12-8-39 0-52-5ZM11-7Q32 5 54 3L55-5Q36 0 11-9Z'), '#92264f99');
  line(ctx, 'M-48-24Q-25-19-9-9m18 0q19-10 39-12', 1.7, '#fff4e5b2');
  relief(ctx, 'M-8-19Q0-23 8-16L13-4Q10 7 1 8-8 8-12 0Z',
    glaze(ctx, [-13, -23, 11, 8], ['#91385e', '#f28ba7', '#fff3bf']), edge, 2.2);
  line(ctx, 'M-6-14q3-3 8-3M-7-9l4 11', 1.3, '#fff6e8');
  glint(ctx, -29, 24, 4);
  glint(ctx, 30, -44, 4);
};

const aster: Signature = (ctx, edge) => {
  const fur = glaze(ctx, [-34, -46, 29, 37], ['#637ea2', '#bbcbde', '#fff4d0']);
  const coat = glaze(ctx, [-47, -61, 45, 42], ['#1e264d', '#5169a9', '#bcdbf5']);
  const pink = glaze(ctx, [-44, -37, -29, -18], ['#925f7a', '#e6a8b2', '#ffddd6']);
  line(ctx, 'M-60 19h10l10 13m76-23 9-15h10m-95-34 12-11h10m32 96h8l11-13h12', 1.5, '#ffe7a891');
  for(const [x, y] of [[-59, 19], [55, -6], [-19, -51], [45, 32]]){
    fill(ctx, oval(x, y, 2.75), '#fff2c9');
  }
  relief(ctx, 'M-49-42Q-35-39-20-23 0-28 20-23 35-40 49-42l-1 27-5 10c12 17 6 39-14 47Q0 55-29 42-57 31-45 0l4-9-6-9Z', fur, edge, 2.4);
  fill(ctx, new Path2D('M-43-35Q-36-33-23-20l-13 8q-7-9-7-23Zm86 0Q36-33 23-20l13 8q7-9 7-23Z'), pink);
  fill(ctx, new Path2D('M-44 14c9 14 24-5 28-1Q-4 7 0 18q4-11 16-5c4-4 19 15 28 1Q49 36 20 43-1 52-21 43-48 35-44 14Z'), '#f4ddbf');
  relief(ctx, 'M-30-21Q-17-44 5-47 25-45 33-27L24-11Q0-18-26-9Z', coat, edge, 2.2);
  relief(ctx, 'M-32-16Q-6-23 28-14l4 6Q21-1-9-5q-14 0-23-5Z', coat, edge, 1.9);
  glint(ctx, 2, -32, 7, '#ffeab1');
  line(ctx, 'M-29 12q5-7 13 0m32 0q7-7 13 0', 3.8, '#303454');
  fill(ctx, new Path2D('M-4 17Q0 15 4 17l-4 5Z'), '#88485a');
  line(ctx, 'M-9 23q5 6 9-1 4 7 9 1', 1.5, '#754758');
  line(ctx, 'M-35 21l-6-2m5 6-7 1m79-5 6-2m-5 7 7 1', 1.5, '#ae7377');
  relief(ctx, 'M-24 34Q1 42 24 34l-4 9Q0 52-20 43Z', coat, edge, 1.8);
  glint(ctx, 0, 42, 5.5, '#fff4ca');
};

const shiori: Signature = (ctx, edge) => {
  const paper = glaze(ctx, [-58, -46, 56, 46], ['#ce815f', '#ffe1ac', '#fff9dd']);
  const letter = glaze(ctx, [-44, -59, 55, 22], ['#be715e', '#f6b286', '#fff4cb']);
  ctx.save();
  ctx.rotate(-.21);
  line(ctx, 'M-57-23q7-14 16-16m-18 25 2-3M37 43Q52 40 55 21', 1.7, '#fff1d8b5');
  relief(ctx, 'M-43-29V-42q0-4 5-4h64l16 15v10Z', paper, edge, 1.9);
  fill(ctx, new Path2D('M26-45v15h15Z'), '#e8a480');
  line(ctx, 'M-34-36h39m-39 6h24', 1.45, '#ac674b94');
  relief(ctx, 'M-54-27Q-54-32-49-32h98q5 0 5 5v61q0 5-5 5h-98q-5 0-5-5Z', paper, edge, 2.6);
  fill(ctx, new Path2D('M-51 33-2-1l53 34q-3 4-8 4h-87q-4 0-7-4Z'), '#fff3cbcc');
  line(ctx, 'M-51 35-2-1l53 36', 1.75, '#ad6357');
  relief(ctx, 'M-52-29q2-2 7-2h91q4 0 6 2L8 10Q0 17-8 10Z', letter, edge, 2);
  line(ctx, 'M-43-27h79m-81 5 24 21', 1.05, '#fff8dc');
  const seal = glaze(ctx, [-11, -3, 15, 23], ['#963d4b', '#df6d5b', '#ffd7ac']);
  relief(ctx, 'M0-7q6 1 9 5l5 4-1 7 1 5q-2 5-7 5l-6 4-6-3q-5-1-7-6l-3-7 3-5 3-6Z', seal, edge, 1.7);
  fill(ctx, new Path2D('M0 15q-9-6-8-10 1-5 6-2l2 2 2-2q5-3 6 2 1 4-8 10Z'), '#ffedc6');
  line(ctx, 'M-42 28h16m-17 5h10', 1.55, '#cd7564');
  ctx.restore();
  glint(ctx, 46, -44, 5.5);
};

const mio: Signature = (ctx, edge) => {
  const silk = glaze(ctx, [-42, -42, 30, 10], ['#23706e', '#66baae', '#ddffe6']);
  const pale = glaze(ctx, [-22, -44, 22, 11], ['#3b9d99', '#99d7c0', '#f7ffdc']);
  const hook = 'M0-47v79q0 12 10 12 9 0 10-9';
  line(ctx, 'M-31 53q2-10 10-14m-16 20q2-11 8-15m19 16q1-6 4-10m-29 1 7 1m-3-7 7 2', 1.7, '#aaeed7a6');
  line(ctx, hook, 8.2, '#285962');
  line(ctx, hook, 5.3, tone(ctx, [-2, 3, 21, 45], [[0, '#ffe2a6'], [.52, '#85bdad'], [.77, '#fff6bd'], [1, '#7b9c84']]));
  line(ctx, 'M-1 12v17q0 11 7 13', 1.25, '#fff7cdbe');
  relief(ctx, 'M0-46Q46-44 56 3 34-10 17 6 1-5-16 7-34-8-56 3-46-44 0-46Z', silk, edge, 2.7);
  relief(ctx, 'M0-46Q18-35 16 6 0-4-16 6-19-35 0-46Z', pale, edge, 1.65);
  fill(ctx, new Path2D('M-45-9q6-19 30-29l-5 8Q-33-22-37-13ZM44-5Q26-14 19-4l1-19Z'), '#f5ffdb68');
  line(ctx, 'M-6-38q-7 13-7 29m33-24q14 8 23 24', 1.6, '#edfff0d6');
  relief(ctx, 'M0-55l5 9-5 4-5-4Z', '#ffe5b3', edge, 1.6);
  for(const [x, y, r] of [[-38, 21, 6], [-21, 21, 4.5], [36, 19, 6], [45, 28, 4]]){
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r / 6, r / 6);
    relief(ctx, 'M2-9C-4-4-8 1-5 5c2 5 9 2 10-2Q6-1 2-9Z', '#bff5e3', edge, 1.65);
    ctx.restore();
  }
  glint(ctx, -37, -32, 4.4);
  glint(ctx, 34, 44, 5.4);
};

const milu: Signature = (ctx, edge) => {
  const cap = glaze(ctx, [-36, -50, 35, -5], ['#735239', '#bb7d45', '#ffe7a5']);
  const amber = glaze(ctx, [-30, -25, 32, 39], ['#a25d36', '#dfa948', '#fff1bc']);
  const glass = glaze(ctx, [-15, -18, 24, 39], ['#8f8e48', '#adbe65', '#f6f8b0']);
  line(ctx, 'M-43 23C-58 44-32 51-24 40m67-17C58 44 32 51 24 40', 2.1, edge);
  relief(ctx, 'M-43 28q-12-4-14-15 14 1 17 12ZM43 28q12-4 14-15-14 1-17 12Z', glass, edge, 1.7);
  relief(ctx, 'M2-33c-7 0-12-5-12-11s5-12 11-12c7 0 12 5 12 12s-5 12-11 12Zm0-4c4 0 7-3 7-7s-3-8-7-8-7 4-7 8 3 7 7 7Z', cap, edge, 1.4);
  relief(ctx, 'M-37-15Q0-28 37-15C43 5 32 32 14 44 7 50 4 49 0 56q-6-9-12-12C-30 34-42 8-37-15Z', amber, edge, 2.5);
  relief(ctx, 'M-24-10Q0-21 24-10C26 13 16 35 0 43-16 35-26 13-24-10Z', glass, edge, 1.95);
  fill(ctx, oval(-5, 8, 16, 21, -.31), stopAt(ctx.createRadialGradient(-6, 7, 1, -5, 8, 21),
    [[0, '#fff3bcd9'], [1, '#fff3bc00']]));
  glint(ctx, 0, 8, 16, '#fff8c4');
  fill(ctx, new Path2D('M0 .5 2.3 8 0 15.5-2.3 8Z'), '#fff');
  line(ctx, 'M-32-7q-4 18 8 33m56-32q3 12-2 24', 1.7, '#fff2abbe');
  relief(ctx, 'M-43-18q1-14 15-20 14-7 28-5 14-2 28 5 14 6 15 20l-5 4Q0-20-38-14Z', cap, edge, 2.5);
  line(ctx, 'M-36-22q15-14 38-15 20-1 34 13M-28-30q8 1 17 9m-6-14 15 13m-3-16 14 15m-8-15q-9 7-14 16m27-15q-9 8-13 14m25-10-14 10', 1.35, '#ffefb7b0');
  glint(ctx, 48, -37, 4.7);
  glint(ctx, -46, -41, 4.1);
};

const serenna: Signature = (ctx, edge) => {
  const frost = glaze(ctx, [-44, -53, 54, 47], ['#49779c', '#8fbed2', '#effdff']);
  const wing = glaze(ctx, [-53, -49, 26, 34], ['#52779f', '#afd4e4', '#faffff']);
  const robin = glaze(ctx, [13, -24, 44, 23], ['#a45d5d', '#ecab8f', '#ffe7d2']);
  line(ctx, 'M-34 50Q-15 51 10 44m-41 10q15 2 34-3', 1.4, '#e3f6e9b3');
  const body = 'M-27 14Q-18 3-4-1q14-5 20-18c5-9 15-13 23-9q8 2 11 10l14 5-14 5q-8 28-39 36L-9 26q-20 14-43 15l6-7-11-1q20-6 30-19Z';
  relief(ctx, body, frost, edge, 2.55);
  fill(ctx, new Path2D('M17-16q11-10 24-1-5 3-3 7 5 1 9 0-4 31-38 34Q22 17 13 10 21-1 17-16Z'), robin);
  fill(ctx, new Path2D('M38-15q6-2 11-2l14 4-14 4-10-2Z'), '#ffe7b7');
  fill(ctx, oval(40, -20, 2.65), '#273c59');
  fill(ctx, oval(39.2, -21, .85), '#fffdec');
  relief(ctx, 'M20 10Q6-12-10-24-41-41-55-45q4 12 20 23l-14-3q3 12 25 20l-12 1q6 12 25 12l-8 4q10 12 29 12Z',
    wing, edge, 2.1);
  fill(ctx, new Path2D('M-49-41q23 10 37 20Q4-10 16 10l-25-21q-21-14-40-30Z'), '#f7fdffe9');
  line(ctx, 'M-39-25q15 8 25 13M-32-5q15 3 24 9m-11 8 14 4M-46 35l20-10m-14 9 20-6', 1.8, '#f5ffffdd');
  line(ctx, 'M-5 22q5 3 15 0', 1.4, '#ffffedc9');
  glint(ctx, 12, -46, 7.3);
  glint(ctx, 44, 26, 5.5);
  glint(ctx, -55, 7, 4.5);
};

const signatures: Record<StarId, Signature> = {sunny, eve, verna, peach, aster, shiori, mio, milu, serenna};

/** Draw a transparent wax and enamel seal at the requested pixel diameter. */
export function paperSeal(id: StarId, diameter = 320): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = diameter;
  const ctx = canvas.getContext('2d');
  if(!ctx || !canvas.width) return canvas;
  const size = canvas.width / 220;
  ctx.setTransform(size, 0, 0, size, canvas.width / 2, canvas.height / 2);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const style = styles[id];
  stampBase(ctx, id, style);
  const edge = metal(ctx, [-63, -57, 52, 60], style.alloy);
  signatures[id](ctx, edge);
  return canvas;
}
