// قوالب جاهزة: كل قالب بيجهّز مشهد وأعداء وقواعد.
const ring = (n, r, cx = 0, cz = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [Math.round(cx + Math.cos(a) * r), Math.round(cz + Math.sin(a) * r)];
  });

export const TEMPLATES = {
  action: {
    name: 'أكشن — اقضي على الكل',
    env: { ground: 'sand', light: 'day', fog: .15, size: 70 },
    props: [
      { type: 'crate', pos: [3, 16], rot: 25, scale: 1 },
      { type: 'barrel', pos: [-3, 14], rot: 0, scale: 1 },
      { type: 'wall', pos: [7, 10], rot: 65, scale: 1 },
      { type: 'car', pos: [-8, 6], rot: 100, scale: 1 },
      { type: 'crate', pos: [-6, -4], rot: 20, scale: 1 },
      { type: 'crate', pos: [-5, -5.4], rot: -10, scale: 1 },
      { type: 'wall', pos: [0, -10], rot: 0, scale: 1 },
      { type: 'wall', pos: [-14, 2], rot: 90, scale: 1 },
      { type: 'barrel', pos: [7, -2], rot: 0, scale: 1 },
      { type: 'car', pos: [12, 6], rot: 35, scale: 1 },
      { type: 'pillar', pos: [4, 8], rot: 0, scale: 1 }
    ],
    enemies: [
      { type: 'soldier', pos: [10, -8] }, { type: 'soldier', pos: [-12, -14] },
      { type: 'soldier', pos: [16, 4] }, { type: 'soldier', pos: [-6, 14] },
      { type: 'zombie', pos: [2, -18] }
    ],
    player: { pos: [0, 22] },
    rules: { objective: 'kill_all', time: 150, health: 100, weapon: 'rifle', speed: 5.5 }
  },
  horror: {
    name: 'رعب — اصمد في الضباب',
    env: { ground: 'stone', light: 'night', fog: .72, size: 60 },
    props: [
      { type: 'grave', pos: [-5, -6], rot: 8, scale: 1 },
      { type: 'grave', pos: [-3, -8], rot: -12, scale: 1 },
      { type: 'grave', pos: [4, -7], rot: 20, scale: 1 },
      { type: 'grave', pos: [6, -3], rot: -6, scale: 1 },
      { type: 'tree', pos: [-11, 4], rot: 0, scale: 1.1 },
      { type: 'tree', pos: [11, 2], rot: 0, scale: 1 },
      { type: 'lamp', pos: [0, 6], rot: 0, scale: 1 },
      { type: 'wall', pos: [0, -16], rot: 0, scale: 1 }
    ],
    enemies: [
      { type: 'ghost', pos: [-9, -14] }, { type: 'ghost', pos: [9, -12] },
      { type: 'ghost', pos: [0, -20] }, { type: 'zombie', pos: [-14, -2] },
      { type: 'zombie', pos: [13, 0] }
    ],
    player: { pos: [0, 16] },
    rules: { objective: 'survive', time: 90, health: 120, weapon: 'pistol', speed: 5, dark: true }
  },
  shooter: {
    name: 'إطلاق نار — ميدان',
    env: { ground: 'asphalt', light: 'dusk', fog: .2, size: 80 },
    props: [
      { type: 'wall', pos: [-8, -6], rot: 0, scale: 1 },
      { type: 'wall', pos: [8, -6], rot: 0, scale: 1 },
      { type: 'wall', pos: [0, -18], rot: 0, scale: 1.4 },
      { type: 'barrel', pos: [-4, 2], rot: 0, scale: 1 },
      { type: 'barrel', pos: [5, 4], rot: 0, scale: 1 },
      { type: 'car', pos: [-14, 10], rot: 90, scale: 1 },
      { type: 'pillar', pos: [14, 12], rot: 0, scale: 1 },
      { type: 'crate', pos: [2, -3], rot: 0, scale: 1 }
    ],
    enemies: [
      { type: 'soldier', pos: [-16, -20] }, { type: 'soldier', pos: [-8, -24] },
      { type: 'soldier', pos: [0, -26] }, { type: 'soldier', pos: [8, -24] },
      { type: 'soldier', pos: [16, -20] }, { type: 'soldier', pos: [-20, -10] },
      { type: 'soldier', pos: [20, -8] }
    ],
    player: { pos: [0, 24] },
    rules: { objective: 'kill_all', time: 180, health: 100, weapon: 'rifle', speed: 6 }
  },
  city: {
    name: 'مدينة — أزقة',
    env: { ground: 'stone', light: 'golden', fog: .16, size: 80 },
    props: [
      { type: 'wall', pos: [-10, 12], rot: 90, scale: 1.4 },
      { type: 'wall', pos: [-10, 2], rot: 90, scale: 1.4 },
      { type: 'wall', pos: [10, 10], rot: 90, scale: 1.4 },
      { type: 'wall', pos: [10, -2], rot: 90, scale: 1.4 },
      { type: 'wall', pos: [0, -12], rot: 0, scale: 1.8 },
      { type: 'wall', pos: [-18, -8], rot: 0, scale: 1.2 },
      { type: 'wall', pos: [18, -10], rot: 0, scale: 1.2 },
      { type: 'car', pos: [-4, 6], rot: 100, scale: 1 },
      { type: 'car', pos: [6, -6], rot: 15, scale: 1 },
      { type: 'crate', pos: [-6, -2], rot: 20, scale: 1 },
      { type: 'crate', pos: [3, 14], rot: -15, scale: 1 },
      { type: 'barrel', pos: [-2, -6], rot: 0, scale: 1 },
      { type: 'barrel', pos: [13, 4], rot: 0, scale: 1 },
      { type: 'pillar', pos: [-14, 18], rot: 0, scale: 1 },
      { type: 'pillar', pos: [14, 18], rot: 0, scale: 1 },
      { type: 'wall', pos: [-4, -6], rot: 0, scale: 1 },
      { type: 'crate', pos: [5, 2], rot: 35, scale: 1 },
      { type: 'crate', pos: [6.2, 1.2], rot: 10, scale: 1 },
      { type: 'barrel', pos: [-8, 8], rot: 0, scale: 1 }
    ],
    enemies: [
      { type: 'soldier', pos: [-7, -2] }, { type: 'soldier', pos: [8, -4] },
      { type: 'soldier', pos: [-14, -12] }, { type: 'soldier', pos: [14, -14] },
      { type: 'zombie', pos: [0, -8] },
      { type: 'monster', pos: [0, -20], scale: 1.1 }
    ],
    player: { pos: [0, 24] },
    rules: { objective: 'kill_all', time: 200, health: 110, weapon: 'rifle', speed: 6 }
  },
  mythic: {
    name: 'أسطوري — وحوش خارقة',
    env: { ground: 'sand', light: 'dusk', fog: .35, size: 90 },
    props: [
      { type: 'pillar', pos: [-10, -4], rot: 0, scale: 1.3 },
      { type: 'pillar', pos: [10, -4], rot: 0, scale: 1.3 },
      { type: 'rock', pos: [-18, 8], rot: 0, scale: 1.6 },
      { type: 'rock', pos: [18, 8], rot: 0, scale: 1.4 },
      { type: 'rock', pos: [0, -22], rot: 0, scale: 2 }
    ],
    enemies: [
      { type: 'dragon', pos: [0, -26], scale: 1.2 },
      { type: 'monster', pos: [-16, -14], scale: 1.1 },
      { type: 'monster', pos: [16, -14], scale: 1.1 },
      { type: 'ghost', pos: [-6, -20] }, { type: 'ghost', pos: [6, -20] }
    ],
    player: { pos: [0, 26] },
    rules: { objective: 'kill_all', time: 200, health: 150, weapon: 'rifle', speed: 6 }
  }
};

export function emptyGame() {
  const a = TEMPLATES.action;
  return JSON.parse(JSON.stringify({
    name: 'لعبة جديدة',
    env: a.env, props: a.props, enemies: a.enemies,
    player: a.player, goal: [30, -30], rules: a.rules
  }));
}

export function cloneTemplate(key) {
  const t = TEMPLATES[key] || TEMPLATES.action;
  return JSON.parse(JSON.stringify({
    name: t.name, env: t.env, props: t.props, enemies: t.enemies,
    player: t.player, rules: t.rules, goal: [30, -30]
  }));
}
