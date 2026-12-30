// قوالب جاهزة: كل قالب بيجهّز مشهد وأعداء وقواعد.
const ring = (n, r, cx = 0, cz = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [Math.round(cx + Math.cos(a) * r), Math.round(cz + Math.sin(a) * r)];
  });

// صف مباني حقيقي بيقفل حدود الساحة كلها — مفيش أفق مفتوح
const ringBuildings = (hw, hd, tall = 1.5) => {
  const out = [];
  for (let x = -hw; x <= hw; x += 9) {
    out.push({ type: 'building', pos: [x, -hd], rot: 90, s: [1, tall, 1] });
    out.push({ type: 'building', pos: [x, hd], rot: 90, s: [1, tall, 1] });
  }
  for (let z = -hd + 9; z <= hd - 9; z += 9) {
    out.push({ type: 'building', pos: [-hw, z], rot: 0, s: [1, tall, 1] });
    out.push({ type: 'building', pos: [hw, z], rot: 0, s: [1, tall, 1] });
  }
  return out;
};

export const TEMPLATES = {
  action: {
    name: 'أكشن — اقضي على الكل',
    // سما أعمق من لون الأرض المرصوفة — الكادر يكسب عمق
    env: { ground: 'street', light: 'day', fog: .12, size: 70, sky: '#6ea8dc', skyTop: '#3f7cbe' },
    props: [
      // صف مباني حقيقي بيقفل الساحة من كل ناحية — مفيش أفق مفتوح
      ...ringBuildings(15, 30, 1.6),
      // أعمدة نور الشارع
      { type: 'lamp', pos: [-8.5, 18], rot: 0, scale: 1, noBlock: true },
      { type: 'lamp', pos: [8.5, 18], rot: 0, scale: 1, noBlock: true },
      { type: 'lamp', pos: [-8.5, -2], rot: 0, scale: 1, noBlock: true },
      { type: 'lamp', pos: [8.5, -2], rot: 0, scale: 1, noBlock: true },
      // عربيات واقفة على الجنب
      { type: 'car', pos: [-9, 3], rot: 90, scale: 1 },
      { type: 'car', pos: [9, 11], rot: 270, scale: 1 },
      // كسوات ومعركة
      { type: 'wall', pos: [4, -14], rot: 0, scale: 1 },
      { type: 'wall', pos: [-5, -6], rot: 20, scale: 1 },
      { type: 'pillar', pos: [0, -9], rot: 0, scale: 1 },
      { type: 'crate', pos: [3, 14], rot: 25, scale: 1 },
      { type: 'crate', pos: [2.6, 15.4], rot: 15, scale: 1 },
      { type: 'crate', pos: [-3, 12], rot: -10, scale: 1 },
      { type: 'barrel', pos: [-4.4, 6], rot: 0, scale: 1 },
      { type: 'barrel', pos: [5.4, 5], rot: 0, scale: 1 },
      { type: 'barrel', pos: [6.6, -6], rot: 0, scale: 1 },
      { type: 'barrel', pos: [-6.2, -12], rot: 0, scale: 1 },
      // ساتر على ارتفاعات مختلفة + منصتين
      { type: 'coverLow', pos: [3, 9], rot: 0, scale: 1 },
      { type: 'coverLow', pos: [-3.4, 1], rot: 90, scale: 1 },
      { type: 'sandbags', pos: [0, 6], rot: 8, scale: 1 },
      { type: 'sandbags', pos: [-8, -2], rot: -25, scale: 1 },
      { type: 'platform', pos: [-9, -6], rot: 0, scale: 1 },
      { type: 'platform', pos: [9, -14], rot: 180, scale: 1 },
      // تكثيف الميدان: ساتر في النص مش ساحة فاضية
      { type: 'coverLow', pos: [0, 12.5], rot: 0, scale: 1 },
      { type: 'coverLow', pos: [6.5, 1], rot: 90, scale: 1 },
      { type: 'sandbags', pos: [-6, 13], rot: -15, scale: 1 },
      { type: 'crate', pos: [6.4, -2.4], rot: 30, scale: 1 },
      { type: 'crate', pos: [7.1, -3.5], rot: 12, scale: 1 },
      { type: 'car', pos: [-8.6, -18], rot: 90, scale: 1 },
      { type: 'barrel', pos: [-1.6, -17], rot: 0, scale: 1 }
    ],
    enemies: [
      { type: 'soldier', pos: [7, -7] }, { type: 'soldier', pos: [-8, -9] },
      { type: 'soldier', pos: [2, -19] }, { type: 'soldier', pos: [-3, -13] },
      { type: 'zombie', pos: [7, 2] },
      { type: 'soldier', pos: [-9, -6] }, { type: 'soldier', pos: [9, -14] },
      // المخلوق: بيستخبى وانت بتبص عليه، وبيزحف لما تشيل عينك
      { type: 'stalker', pos: [-6, -17] }
    ],
    player: { pos: [0, 22], outfit: '#33402c' },
    rules: { objective: 'kill_all', time: 240, health: 170, weapon: 'rifle', speed: 5.5, waves: 5, enemyHpMul: .72, enemyDmgMul: .9, waveTable: { 1: { soldier: 3 }, 2: { soldier: 2, rusher: 1 }, 3: { soldier: 2, rusher: 1, thrower: 1 }, 4: { soldier: 2, rusher: 1, sniper: 1 }, 5: { soldier: 1, shield: 1, rusher: 1 } } }
  },
  horror: {
    name: 'رعب — اصمد في الضباب',
    env: { ground: 'stone', light: 'night', fog: .42, size: 60 },
    props: [
      // سور المقبرة: ٤ حيطة لكل ضلع، وبوابة قدام اللاعب
      { type: 'fence', pos: [-19.5, -26], rot: 0, scale: 5.4 },
      { type: 'fence', pos: [-6.5, -26], rot: 0, scale: 5.4 },
      { type: 'fence', pos: [6.5, -26], rot: 0, scale: 5.4 },
      { type: 'fence', pos: [19.5, -26], rot: 0, scale: 5.4 },
      { type: 'fence', pos: [-19.5, 26], rot: 0, scale: 5.4 },
      { type: 'fence', pos: [19.5, 26], rot: 0, scale: 5.4 },
      { type: 'pillar', pos: [-3.2, 26], rot: 0, scale: 1 },
      { type: 'pillar', pos: [3.2, 26], rot: 0, scale: 1 },
      { type: 'fence', pos: [-26, -19.5], rot: 90, scale: 5.4 },
      { type: 'fence', pos: [-26, -6.5], rot: 90, scale: 5.4 },
      { type: 'fence', pos: [-26, 6.5], rot: 90, scale: 5.4 },
      { type: 'fence', pos: [-26, 19.5], rot: 90, scale: 5.4 },
      { type: 'fence', pos: [26, -19.5], rot: 90, scale: 5.4 },
      { type: 'fence', pos: [26, -6.5], rot: 90, scale: 5.4 },
      { type: 'fence', pos: [26, 6.5], rot: 90, scale: 5.4 },
      { type: 'fence', pos: [26, 19.5], rot: 90, scale: 5.4 },
      // مسار ترابي محدد بحواف حجر من البوابة للضريح
      { type: 'path', pos: [0, 0], rot: 0, scale: 1, noBlock: true },
      { type: 'curb', pos: [-2.2, 22], rot: 0, scale: 1.6 },
      { type: 'curb', pos: [2.2, 22], rot: 0, scale: 1.6 },
      { type: 'curb', pos: [-2.2, 17], rot: 0, scale: 1.6 },
      { type: 'curb', pos: [2.2, 17], rot: 0, scale: 1.6 },
      { type: 'curb', pos: [-2.2, 12], rot: 0, scale: 1.6 },
      { type: 'curb', pos: [2.2, 12], rot: 0, scale: 1.6 },
      { type: 'curb', pos: [-2.2, 7], rot: 0, scale: 1.6 },
      { type: 'curb', pos: [2.2, 7], rot: 0, scale: 1.6 },
      { type: 'curb', pos: [-2.2, 2], rot: 0, scale: 1.6 },
      { type: 'curb', pos: [2.2, 2], rot: 0, scale: 1.6 },
      { type: 'curb', pos: [-2.2, -3], rot: 0, scale: 1.6 },
      { type: 'curb', pos: [2.2, -3], rot: 0, scale: 1.6 },
      { type: 'curb', pos: [-2.2, -8], rot: 0, scale: 1.6 },
      { type: 'curb', pos: [2.2, -8], rot: 0, scale: 1.6 },
      // ضريح في آخر المقبرة
      // ضريح حجري: ٣ حيطة + عمودين — مش مبنى مدينة بيافطات
      { type: 'wall', pos: [0, -24], rot: 0, scale: 2.4 },
      { type: 'wall', pos: [-5, -21.5], rot: 90, scale: 1.6 },
      { type: 'wall', pos: [5, -21.5], rot: 90, scale: 1.6 },
      { type: 'pillar', pos: [-3.3, -18], rot: 0, scale: 1.2 },
      { type: 'pillar', pos: [3.3, -18], rot: 0, scale: 1.2 },
      // نور خفيف جوه الضريح عشان الباب يبان كمخرج
      { type: 'lamp', pos: [-3.4, -21.5], rot: 0, scale: .8 },
      // واجهة الضريح بباب مفتوح في النص
      { type: 'wall', pos: [-3.6, -18], rot: 0, scale: .8 },
      { type: 'wall', pos: [3.6, -18], rot: 0, scale: .8 },
      { type: 'pillar', pos: [-4.6, -14.6], rot: 0, scale: 1 },
      { type: 'pillar', pos: [4.6, -14.6], rot: 0, scale: 1 },
      // حواجز حجر واطية في المقبرة
      { type: 'coverLowStone', pos: [-7, 6], rot: 0, scale: 1 },
      { type: 'coverLowStone', pos: [7, 1], rot: 90, scale: 1 },
      { type: 'coverLowStone', pos: [-6, -10], rot: 20, scale: 1 },
      // صفوف مقابر
      { type: 'grave', pos: [-8, -10], rot: 8, scale: 1 },
      { type: 'grave', pos: [-5, -10], rot: -12, scale: 1 },
      { type: 'grave', pos: [-2, -10], rot: 20, scale: 1 },
      { type: 'grave', pos: [2, -10], rot: -6, scale: 1 },
      { type: 'grave', pos: [5, -10], rot: 12, scale: 1 },
      { type: 'grave', pos: [8, -10], rot: -9, scale: 1 },
      { type: 'grave', pos: [-8, -4], rot: -14, scale: 1 },
      { type: 'grave', pos: [-4, -4], rot: 6, scale: 1 },
      { type: 'grave', pos: [4, -4], rot: -18, scale: 1 },
      { type: 'grave', pos: [8, -4], rot: 11, scale: 1 },
      { type: 'grave', pos: [-10, 4], rot: 5, scale: 1 },
      { type: 'grave', pos: [10, 2], rot: -7, scale: 1 },
      { type: 'grave', pos: [-6, 10], rot: 15, scale: 1 },
      { type: 'grave', pos: [6, 12], rot: -11, scale: 1 },
      // نور قليل
      { type: 'lamp', pos: [3.4, 6], rot: 0, scale: 1 },
      { type: 'lamp', pos: [-3.4, 8], rot: 0, scale: 1 },
      { type: 'lamp', pos: [-12, -6], rot: 0, scale: .9 },
      { type: 'lamp', pos: [12, -6], rot: 0, scale: .9 },
      { type: 'tree', pos: [-17, 12], rot: 0, scale: 1.2 },
      { type: 'tree', pos: [17, 14], rot: 0, scale: 1.1 },
      { type: 'tree', pos: [-19, -12], rot: 0, scale: 1.3 },
      { type: 'tree', pos: [19, -14], rot: 0, scale: 1.2 }
    ],
    enemies: [
      { type: 'ghost', pos: [-9, -14] }, { type: 'ghost', pos: [9, -12] },
      { type: 'ghost', pos: [0, -20] }, { type: 'zombie', pos: [-14, -2] },
      { type: 'zombie', pos: [13, 0] },
      { type: 'stalker', pos: [-11, -9] }
    ],
    player: { pos: [0, 16], outfit: '#7c6a52' },
    // ٣ حاجات على المسار: البوابة → نص المقبرة → جوه الضريح
    rules: { objective: 'collect', time: 0, health: 220, weapon: 'pistol', speed: 5, pickups: [[-19, -17], [16, 6], [8.5, -21]] }
  },
  shooter: {
    name: 'إطلاق نار — ميدان',
    // إضاءة أعلى من الغروب العادي: الساتر لازم يبان من مسافة في لعبة إطلاق نار
    env: { ground: 'asphalt', light: 'dusk', fog: .2, size: 80, lightMul: 2.1 },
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
      { type: 'crate', pos: [2.6, 19], rot: 25, scale: 1 },
      // ساتر وارتفاع: الميدان مبقاش فراغ
      { type: 'platform', pos: [-14, -6], rot: 0, scale: 1 },
      { type: 'platform', pos: [14, -6], rot: 180, scale: 1 },
      { type: 'coverLow', pos: [-6, 4], rot: 0, scale: 1 },
      { type: 'coverLow', pos: [6, 4], rot: 0, scale: 1 },
      { type: 'coverLow', pos: [0, -6], rot: 0, scale: 1 },
      { type: 'sandbags', pos: [0, 1], rot: 0, scale: 1 },
      { type: 'sandbags', pos: [-11, 9], rot: -20, scale: 1 },
      { type: 'sandbags', pos: [11, 9], rot: 20, scale: 1 },
      { type: 'sandbags', pos: [-8, -14], rot: 0, scale: 1 },
      { type: 'sandbags', pos: [8, -14], rot: 0, scale: 1 },
      // أفق مدينة: كتل مبانٍ بعيدة في الضباب
      { type: 'skyline', pos: [0, 0], rot: 0, scale: 1 }
    ],
    // ٣ حراس في الميدان بس: كان فيهم ٧ فكانت أول موجة بتقتل اللاعب قبل ما يتعلّم يلعب.
    // الباقي بييجي من الموجات — العدد بيزيد بالتدريج مش مرة واحدة.
    enemies: [
      { type: 'soldier', pos: [-11, -13] }, { type: 'soldier', pos: [-4, -10] },
      { type: 'soldier', pos: [3, -14] }
    ],
    // نقطة البداية بعيدة عن السدّ الخلفي — الكاميرا كانت بتدخل جوه الحيطة
    player: { pos: [0, 17], outfit: '#7b7a52' },
    rules: { objective: 'kill_all', time: 360, health: 160, weapon: 'rifle', speed: 6, waves: 6, enemyDmgMul: 1.3,
      // ٦ موجات بتنويع متدرج: جندي → سريع → رامي → قناص → درع، وزعيم في الموجة الأخيرة.
      // waveCap ٤ (المحرك الافتراضي ٣): الميدان ٨٠ متر ويستحمل أكتر من ٣.
      waveCap: 4,
      // الزعيم 520 صحة مش 760: 760 مع ٣ مساعدين كان بيقتل اللاعب في آخر موجة كل مرة
      bossHp: 520,
      waveTable: {
        1: { soldier: 3 },
        2: { soldier: 2, rusher: 1 },
        3: { soldier: 2, rusher: 2 },
        4: { soldier: 2, thrower: 1, sniper: 1 },
        5: { soldier: 2, shield: 1, thrower: 1 },
        6: { soldier: 1, shield: 1 }
      } }
  },
  city: {
    name: 'مدينة — زق وميدان',
    // البخار اللي كان على الأرض اتشال: طبقاته الشفافة الكبيرة كانت بتقرا ألواح زجاج مرمية
    env: { ground: 'street', light: 'alley', fog: .88, size: 60 },
    props: [
      // الزق: ممر حر من غير كسوات، بيوصّل على ميدان مفتوح
      { type: 'building', pos: [-5.2, 18], rot: 0, s: [1, 1, 1] },
      { type: 'building', pos: [-5.2, 7], rot: 0, s: [1, 1, 1] },
      { type: 'building', pos: [5.2, 18], rot: 0, s: [1, 1, 1] },
      { type: 'building', pos: [5.2, 7], rot: 0, s: [1, 1, 1] },
      // سدّ ورا اللاعب
      { type: 'building', pos: [0, 28], rot: 90, s: [1, 1, 1.7] },
      // حواف الميدان
      { type: 'building', pos: [-11.5, -2], rot: 90, s: [1, 1, 1] },
      { type: 'building', pos: [-11.5, -13], rot: 90, s: [1, 1, 1] },
      { type: 'building', pos: [11.5, -2], rot: 90, s: [1, 1, 1] },
      { type: 'building', pos: [11.5, -13], rot: 90, s: [1, 1, 1] },
      { type: 'building', pos: [-5, -20], rot: 0, s: [1, 1, 1] },
      { type: 'building', pos: [5, -20], rot: 0, s: [1, 1, 1] },
      // لمبات الزق
      { type: 'alleyLamp', pos: [-3.1, 15], rot: 90, scale: 1, noBlock: true },
      { type: 'alleyLamp', pos: [3.1, 9], rot: 270, scale: 1, noBlock: true },
      { type: 'alleyLamp', pos: [-3.1, 3], rot: 90, scale: 1, noBlock: true },
      // يافطات وبلكونات في الزق
      { type: 'signCafe', pos: [-3.13, 19], rot: 0, scale: 1, noBlock: true },
      { type: 'signShop', pos: [3.16, 12], rot: 180, scale: 1, noBlock: true },
      { type: 'balcony', pos: [-3.0, 21], rot: 0, scale: 1, noBlock: true },
      { type: 'balcony', pos: [3.0, 16], rot: 180, scale: 1, noBlock: true },
      // حبل الغسيل اتشال: كان بيقعد قصاد الكاميرا بالظبط ويقرا مستطيلات ملونة طايرة
      { type: 'curb', pos: [-3.0, 17], rot: 0, s: [1, 1, 7], noBlock: true },
      { type: 'curb', pos: [3.0, 12], rot: 0, s: [1, 1, 7], noBlock: true },
      // كسوات في الميدان (مش في الزق)
      { type: 'barrel', pos: [-4, -2], rot: 0, scale: 1 },
      { type: 'crate', pos: [4.2, -3], rot: 20, scale: 1 },
      { type: 'crate', pos: [-6, -9], rot: -12, scale: 1 },
      { type: 'barrel', pos: [6, -8], rot: 0, scale: 1 },
      { type: 'barrel', pos: [0, -12], rot: 0, scale: 1 },
      { type: 'crate', pos: [-2.5, -15], rot: 8, scale: 1 },
      { type: 'barrel', pos: [8.5, -14], rot: 0, scale: 1 },
      { type: 'alleyLamp', pos: [-9, -8], rot: 90, scale: 1, noBlock: true },
      { type: 'alleyLamp', pos: [9, -6], rot: 270, scale: 1, noBlock: true },
      // ساتر الميدان: واطي وتحت منصة مرتفعة
      { type: 'coverLowWood', pos: [-4, -5], rot: 90, scale: 1 },
      { type: 'coverLowWood', pos: [4.5, -6], rot: 90, scale: 1 },
      { type: 'sandbags', pos: [0, -9], rot: 0, scale: 1 },
      { type: 'platformWood', pos: [0, -17], rot: 180, scale: 1 },
      // ساتر في الزق نفسه: اللاعب مش مكشوف طول الطريق
      { type: 'coverLowWood', pos: [-1.7, 13], rot: 90, scale: 1 },
      { type: 'sandbags', pos: [1.7, 6.5], rot: 12, scale: 1 },
      { type: 'car', pos: [1.85, 20.5], rot: 0, scale: .9 },
      { type: 'crate', pos: [-2.1, 2.5], rot: 25, scale: 1 }
    ],
    enemies: [
      { type: 'soldier', pos: [0, -4] },
      { type: 'rusher', pos: [-6, -11] }
    ],
    nav: [
      [0, 22], [0, 18], [0, 14], [0, 10], [0, 6], [0, 2], [0, -1],
      [4, -4], [-4, -5], [7, -9], [-7, -11], [0, -14], [-2, -17], [3, -17]
    ],
    player: { pos: [0, 22], outfit: '#8a7255' },
    rules: {
      objective: 'kill_all', time: 300, health: 300, weapon: 'rifle', speed: 6, waves: 6, enemySpeedMul: .8, enemyHpMul: .85, enemyDmgMul: 1.1,
      waveTable: {
        1: { soldier: 2, rusher: 1 },
        2: { soldier: 2, rusher: 2, thrower: 1 },
        3: { soldier: 2, rusher: 2, thrower: 1, sniper: 1, shield: 1 },
        4: { soldier: 3, rusher: 2, thrower: 1, sniper: 1, shield: 1 },
        5: { soldier: 3, rusher: 3, thrower: 2, sniper: 1, shield: 1 },
        6: { soldier: 3, rusher: 3, thrower: 2, sniper: 2, shield: 2 }
      }
    }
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
      { type: 'rock', pos: [-18, 8], rot: 12, scale: 2.7 },
      { type: 'rock', pos: [18, 8], rot: -8, scale: 3.2 },
      { type: 'rock', pos: [8, 2], rot: 24, scale: 2.2 },
      { type: 'rock', pos: [-8, 4], rot: -18, scale: 2.4 },
      { type: 'coverLowStone', pos: [0, 8], rot: 0, scale: 1 },
      { type: 'coverLowStone', pos: [-14, -2], rot: 90, scale: 1 },
      { type: 'coverLowStone', pos: [4.5, 16], rot: 0, scale: 1 },
      { type: 'coverLowStone', pos: [-4.5, -7], rot: 90, scale: 1 },
      { type: 'platformStone', pos: [-13, -18], rot: 0, scale: 1 },
      { type: 'platformStone', pos: [12, -6], rot: 0, scale: 1 },
      // حاجة في المقدمة عشان الكادر ما يبقاش أرض فاضية: حجرين على جنب المسار
      { type: 'rock', pos: [-6.5, 15], rot: 22, scale: 1.6, sink: .22 },
      { type: 'rock', pos: [7, 11.5], rot: -14, scale: 1.9, sink: .24 },
      { type: 'coverLowStone', pos: [0, 6.5], rot: 12, scale: .9 },
      // حجرين قريبين من الكاميرا: المقدمة تبقى فيها حاجة تقرا المسافة
      { type: 'rock', pos: [-2.9, 17], rot: 8, scale: 1.2, sink: .25 },
      { type: 'rock', pos: [7.2, 16.5], rot: -20, scale: 1.0, sink: .25 },
      { type: 'rock', pos: [1.2, 19.5], rot: 30, scale: .8, sink: .2 },
      // التلت اللي تحت في كادر الموبايل: حجرين قريبين يمين وشمال مش في نص الشاشة
      { type: 'rock', pos: [-2.1, 16.2], rot: 14, scale: 1.55, sink: .3 },
      { type: 'rock', pos: [2.3, 15.2], rot: -22, scale: .95, sink: .26 },
      { type: 'rock', pos: [0.5, 17.6], rot: 40, scale: .5, sink: .22 }
    ],
    enemies: [
      { type: 'monster', pos: [-10, -6], scale: 1.1 },
      { type: 'ghost', pos: [8, -12] },
      { type: 'monster', pos: [-13, -18], scale: 1.1 },
      // وحش واقف في كادر شاشة البداية — اللعبة اسمها وحوش، لازم الوحش يبان قبل ما تقرا
      { type: 'monster', pos: [4.5, -8], scale: 2.4, big: true }
    ],
    player: { pos: [0, 26], outfit: '#8d7350' },
    rules: { objective: 'kill_all', time: 300, health: 420, weapon: 'rifle', speed: 6, waves: 5, enemyDmgMul: .9, enemyHpMul: 1.35, enemySpeedMul: .95, waveTable: { 1: { ghost: 2, monster: 1 }, 2: { ghost: 2, monster: 2 }, 3: { ghost: 2, monster: 1, dragon: 1 }, 4: { ghost: 3, monster: 2, dragon: 1 }, 5: { dragon: 1, monster: 2 } } }
  }
};

// مراحل تلقائية: ٣ مراحل بصعوبة متزايدة من نفس القالب.
// المرحلة بتورّث كل حاجة من اللعبة الأساسية، وبتغيّر الأعداء والقواعد بس.
export function autoStages(t, n = 3) {
  const enemies = Array.isArray(t.enemies) ? t.enemies : [];
  const rules = t.rules || {};
  const out = [];
  for (let i = 0; i < n; i++) {
    const k = i / Math.max(1, n - 1);              // 0 → 1
    const take = Math.max(2, Math.round(enemies.length * (0.45 + 0.55 * k)));
    out.push({
      name: 'المرحلة ' + (i + 1),
      enemies: enemies.slice(0, take),
      rules: {
        waves: Math.max(1, Math.round((rules.waves || 3) * (0.6 + 0.4 * k))),
        enemyHpMul: +(0.6 + 0.4 * k).toFixed(2),
        enemyDmgMul: +(0.85 + 0.3 * k).toFixed(2),
        time: Math.round((rules.time || 180) * (0.8 + 0.2 * k))
      }
    });
  }
  return out;
}

export function emptyGame() {
  const a = TEMPLATES.action;
  return JSON.parse(JSON.stringify({
    name: 'لعبة جديدة',
    env: a.env, props: a.props, enemies: a.enemies, nav: a.nav || null,
    player: a.player, goal: a.goal || [30, -30], rules: a.rules,
    stages: autoStages(a)
  }));
}

export function cloneTemplate(key) {
  const t = TEMPLATES[key] || TEMPLATES.action;
  return JSON.parse(JSON.stringify({
    _tpl: TEMPLATES[key] ? key : 'action',
    name: t.name, env: t.env, props: t.props, enemies: t.enemies, nav: t.nav || null,
    player: t.player, rules: t.rules, goal: t.goal || [30, -30],
    stages: autoStages(t)
  }));
}
