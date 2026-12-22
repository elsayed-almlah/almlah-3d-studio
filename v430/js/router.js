// موجّه الطلب: يفهم الجملة العربية ويقرر يبني إيه — مجسم، شخصية، عنصر، مشهد، أو لعبة.
import { parse } from './parser.js';

const norm = s => String(s || '')
  .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
  .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));

export const CHAR_NAMES = { soldier: 'شخصية', zombie: 'زومبي', ghost: 'شبح', monster: 'وحش', dragon: 'تنين' };

const PROPS = [
  [/برميل/, 'barrel'], [/صندوق خشب|كرتونه/, 'crate'], [/صندوق/, 'box'],
  [/حيط|حائط|سور/, 'wall'], [/عمود نور|عمود اضائه/, 'lamp'],
  [/عمود/, 'pillar'], [/شاهد قبر|قبر/, 'grave'], [/عربيه|سياره/, 'car']
];

export function route(raw) {
  const t = norm(raw).toLowerCase().trim();
  if (!t) return { kind: 'none' };
  const has = re => re.test(t);

  // ١) لعبة كاملة
  if (has(/لعبه|جيم|مرحله|مستوي|معركه|قتال|بوس/)) {
    const template = has(/رعب|شبح|ظلام|مقبره/) ? 'horror'
      : has(/اطلاق|سلاح|بندقيه|رشاش|خرطوش/) ? 'shooter'
      : has(/اسطور|تنين|وحش|خراف|سحر/) ? 'mythic' : 'action';
    return { kind: 'game', template };
  }

  // ٢) شخصيات وكائنات
  if (has(/جندي|عسكري|شخصيه|شخصيات|راجل|رجل|انسان|ناس|بطل|مقاتل|حارس|زومبي|شبح|وحش|تنين|كائن|مخلوق|ديناصور|روبوت|رجل الي|تمثال حي/)) {
    const type = has(/تنين/) ? 'dragon'
      : has(/وحش|ديناصور/) ? 'monster'
      : has(/شبح|روح/) ? 'ghost'
      : has(/زومبي|ميت حي/) ? 'zombie' : 'soldier';
    return { kind: 'character', type };
  }

  // ٣) مشاهد كاملة
  if (has(/صحرا|صحراء|كثبان|رمال|واحه/)) return { kind: 'scene', scene: 'desert' };
  if (has(/قريه|حوش|تجمع بيوت|حواري/)) return { kind: 'scene', scene: 'village' };
  if (has(/غرفه|صاله|مطبخ|اوضه/)) return { kind: 'scene', scene: has(/نوم|سرير/) ? 'bedroom' : has(/مطبخ/) ? 'kitchen' : 'room' };
  if (has(/مدينه|حي سكني|حي/) && has(/مدينه/)) return { kind: 'scene', scene: 'city' };
  if (has(/شارع|طريق/) && has(/مشهد|حي |بيوت|مدينه/)) return { kind: 'scene', scene: 'street' };
  if (has(/حديقه|جنينه/)) return { kind: 'scene', scene: 'garden' };
  if (has(/ملعب|ساحه معركه|ساحه/) && has(/ملعب|ساحه معركه/)) return { kind: 'scene', scene: 'arena' };
  if (has(/عالم|جزيره/) && has(/عالم|جزيره/)) return { kind: 'scene', scene: 'world' };
  if (has(/مشهد|بيت|فيلا|منزل/) && has(/مشهد/)) return { kind: 'scene', scene: 'house' };

  // ٤) عناصر جاهزة
  for (const [re, prop] of PROPS) if (re.test(t)) return { kind: 'prop', prop };

  // ٥) محركات المجسمات الإجرائية
  const p = parse(raw);
  if (p) return { kind: 'model', parsed: p };

  // ٦) أي حاجة تانية: توليد بالذكاء الاصطناعي
  return { kind: 'ai' };
}
