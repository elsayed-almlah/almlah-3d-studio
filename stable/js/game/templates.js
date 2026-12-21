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
      { type: 'pillar', pos: [4, 8], rot: 0, scale: 1 },
      { type: 'crate', pos: [2.6, 18], rot: 15, scale: 1 },
      { type: 'crate', pos: [-2.8, 19], rot: -20, scale: 1 },
      { type: 'barrel', pos: [4.2, 20], rot: 0, scale: 1 }
    ],
    enemies: [
      { type: 'soldier', pos: [10, -8] }, { type: 'soldier', pos: [-12, -14] },
      { type: 'soldier', pos: [16, 4] }, { type: 'soldier', pos: [-6, 14] },
      { type: 'zombie', pos: [2, -18] }
    ],
    player: { pos: [0, 22], outfit: '#8a7452' },
    rules: { objective: 'kill_all', time: 240, health: 100, weapon: 'rifle', speed: 5.5, waves: 4 }
  },
  horror: {
    name: 'رعب — اصمد في الضباب',
    env: { ground: 'stone', light: 'night', fog: .42, size: 60 },
    props: [
      { type: 'grave', pos: [-5, -6], rot: 8, scale: 1 },
      { type: 'grave', pos: [-3, -8], rot: -12, scale: 1 },
      { type: 'grave', pos: [4, -7], rot: 20, scale: 1 },
      { type: 'grave', pos: [6, -3], rot: -6, scale: 1 },
      { type: 'tree', pos: [-11, 4], rot: 0, scale: 1.1 },
      { type: 'tree', pos: [11, 2], rot: 0, scale: 1 },
      { type: 'lamp', pos: [0, 6], rot: 0, scale: 1 },
      { type: 'grave', pos: [-2.6, 13], rot: 10, scale: 1 },
      { type: 'tree', pos: [3.4, 12], rot: 0, scale: .9 },
      { type: 'wall', pos: [0, -16], rot: 0, scale: 1 }
    ],
    enemies: [
      { type: 'ghost', pos: [-9, -14] }, { type: 'ghost', pos: [9, -12] },
      { type: 'ghost', pos: [0, -20] }, { type: 'zombie', pos: [-14, -2] },
      { type: 'zombie', pos: [13, 0] }
    ],
    player: { pos: [0, 16], outfit: '#7c6a52' },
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
      { type: 'crate', pos: [2, -3], rot: 0, scale: 1 },
      { type: 'barrel', pos: [-2.6, 20], rot: 0, scale: 1 },
      { type: 'crate', pos: [2.6, 19], rot: 25, scale: 1 }
    ],
    enemies: [
      { type: 'soldier', pos: [-11, -13] }, { type: 'soldier', pos: [-4, -10] },
      { type: 'soldier', pos: [3, -14] }, { type: 'soldier', pos: [10, -11] },
      { type: 'soldier', pos: [15, -4] }, { type: 'soldier', pos: [-16, -2] },
      { type: 'soldier', pos: [-6, 6] }
    ],
    player: { pos: [0, 24], outfit: '#7b7a52' },
    rules: { objective: 'kill_all', time: 240, health: 100, weapon: 'rifle', speed: 6, waves: 4 }
  },
  city: {
    name: 'مدينة — أزقة',
    env: { ground: 'street', light: 'alley', fog: .88, size: 60, mist: true },
    props: [
      // حيط شمال الممر الرئيسي
      { type: 'building', pos: [-3.6, 15], rot: 0, s: [1, 1, 1.6] },
      { type: 'building', pos: [-3.6, 5.2], rot: 0, s: [1, 1, .45] },
      // حيط يمين الممر الرئيسي
      { type: 'building', pos: [3.6, 17], rot: 0, s: [1, 1, 1.2] },
      { type: 'building', pos: [3.6, 6], rot: 0, s: [1, 1, 1.2] },
      // الزق اللي بيلف شمال
      { type: 'building', pos: [-10, 5], rot: 90, s: [1, 1, 1.4] },
      { type: 'building', pos: [-5.5, -3], rot: 90, s: [1, 1, .6] },
      { type: 'building', pos: [-15.5, -3], rot: 90, s: [1, 1, .75] },
      { type: 'building', pos: [-21.5, 1], rot: 0, s: [1, 1, .5] },
      // فرع مقفول على تحت
      { type: 'building', pos: [-14, -8], rot: 0, s: [1, 1, .8] },
      { type: 'building', pos: [-8, -8], rot: 0, s: [1, 1, .8] },
      // سدّ نهاية الزق من ورا اللاعب عشان الأعداء ميلفّوش حول المباني
      { type: 'building', pos: [0, 26.5], rot: 90, s: [1, 1, 1.7] },
      // لمبات على الحيط
      { type: 'alleyLamp', pos: [-1.72, 12], rot: 90, scale: 1, noBlock: true },
      { type: 'alleyLamp', pos: [-1.72, 5], rot: 90, scale: 1, noBlock: true },
      { type: 'alleyLamp', pos: [-8, 2.72], rot: 180, scale: 1, noBlock: true },
      { type: 'alleyLamp', pos: [-15, -0.72], rot: 0, scale: 1, noBlock: true },
      { type: 'alleyLamp', pos: [1.72, 18.5], rot: 270, scale: 1, noBlock: true },
      // يافطات بارزة على الحيطة
      { type: 'signCafe', pos: [-1.75, 14], rot: 0, scale: 1, noBlock: true },
      { type: 'signShop', pos: [1.78, 9.5], rot: 180, scale: 1, noBlock: true },
      { type: 'signWork', pos: [-8.2, 3.6], rot: 90, scale: 1, noBlock: true },
      { type: 'signBakery', pos: [-14.6, -1.2], rot: 270, scale: 1, noBlock: true },
      // بلكونات وحبال غسيل
      { type: 'balcony', pos: [-1.62, 17], rot: 0, scale: 1, noBlock: true },
      { type: 'balcony', pos: [1.62, 12], rot: 180, scale: 1, noBlock: true },
      { type: 'balcony', pos: [-1.62, 6], rot: 0, scale: 1, noBlock: true },
      { type: 'balcony', pos: [-8, -1.6], rot: 90, scale: 1, noBlock: true },
      { type: 'clothesline', pos: [0, 11], rot: 0, scale: 1, noBlock: true },
      { type: 'clothesline', pos: [-10.5, 1.2], rot: 90, scale: 1, noBlock: true },
      // حواف رصيف على جنبي الممر
      { type: 'curb', pos: [-1.52, 12.5], rot: 0, s: [1, 1, 7], noBlock: true },
      { type: 'curb', pos: [1.52, 13.5], rot: 0, s: [1, 1, 6.5], noBlock: true },
      { type: 'curb', pos: [-1.52, 2.6], rot: 90, s: [1, 1, 2.4], noBlock: true },
      // غطا وأشياء مرمية
      { type: 'barrel', pos: [1.4, 9], rot: 0, scale: 1 },
      { type: 'crate', pos: [-1.3, 16], rot: 20, scale: 1 },
      { type: 'barrel', pos: [-4, 2.5], rot: 0, scale: 1 },
      { type: 'crate', pos: [-12, 2.5], rot: -12, scale: 1 }
    ],
    enemies: [
      { type: 'soldier', pos: [0, 13] },
      { type: 'rusher', pos: [0.6, 7] },
      { type: 'shield', pos: [-6, 1.2] },
      { type: 'thrower', pos: [-11, 1.6] },
      { type: 'sniper', pos: [-18, 1] }
    ],
    nav: [
      [0, 22], [0, 18], [0, 14], [0, 10], [0, 6], [0, 3],
      [-1, 1], [-4, 1], [-8, 1], [-12, 1], [-16, 1], [-19, 1],
      [-11, -2], [-11, -5], [-11, -7.5]
    ],
    player: { pos: [0, 22], outfit: '#8a7255' },
    rules: { objective: 'kill_all', time: 300, health: 110, weapon: 'rifle', speed: 6, waves: 5 }
  },
  mythic: {
    name: 'أسطوري — وحوش خارقة',
    env: { ground: 'sand', light: 'dusk', fog: .3, size: 90 },
    props: [
      { type: 'ruinSteps', pos: [0, -26], rot: 0, scale: 1.6 },
      { type: 'ruinArch', pos: [-11, -12], rot: 25, scale: 1.3 },
      { type: 'ruinArch', pos: [11, -12], rot: -25, scale: 1.3 },
      { type: 'ruinColumn', pos: [-7, -2], rot: 0, scale: 1.1 },
      { type: 'ruinColumn', pos: [7, -2], rot: 0, scale: 1.1 },
      { type: 'ruinColumn', pos: [-15, 6], rot: 0, scale: .9 },
      { type: 'ruinColumn', pos: [15, 6], rot: 0, scale: .9 },
      { type: 'ruinSteps', pos: [-20, 2], rot: 60, scale: .9 },
      { type: 'rock', pos: [-18, 8], rot: 0, scale: 1.6 },
      { type: 'rock', pos: [18, 8], rot: 0, scale: 1.4 },
      { type: 'rock', pos: [26, -10], rot: 0, scale: 1.8 },
      { type: 'rock', pos: [-4.5, 21], rot: 0, scale: .9 },
      { type: 'rock', pos: [4.5, 20], rot: 0, scale: 1.1 }
    ],
    enemies: [
      { type: 'dragon', pos: [0, -17], scale: 1.35 },
      { type: 'monster', pos: [-12, -6], scale: 1.1 },
      { type: 'monster', pos: [12, -6], scale: 1.1 },
      { type: 'ghost', pos: [-6, -13] }, { type: 'ghost', pos: [6, -13] }
    ],
    player: { pos: [0, 26], outfit: '#8d7350' },
    rules: { objective: 'kill_all', time: 260, health: 150, weapon: 'rifle', speed: 6, waves: 3 }
  }
};

export function emptyGame() {
  const a = TEMPLATES.action;
  return JSON.parse(JSON.stringify({
    name: 'لعبة جديدة',
    env: a.env, props: a.props, enemies: a.enemies, nav: a.nav || null,
    player: a.player, goal: [30, -30], rules: a.rules
  }));
}

export function cloneTemplate(key) {
  const t = TEMPLATES[key] || TEMPLATES.action;
  return JSON.parse(JSON.stringify({
    name: t.name, env: t.env, props: t.props, enemies: t.enemies, nav: t.nav || null,
    player: t.player, rules: t.rules, goal: [30, -30]
  }));
}
