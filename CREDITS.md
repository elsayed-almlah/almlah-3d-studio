# مصادر الأصول والرخص

كل حاجة في الاستوديو والألعاب المصدَّرة مجانية الاستخدام، ومفيش أي أصل مدفوع.

| الأصل | المصدر | الرخصة |
|---|---|---|
| `assets/soldier.glb` (مجسم الجندي والحركات) | three.js examples — `mrdoob/three.js/examples/models/gltf` (مبني على ريج وحركات Mixamo) | Mixamo: استخدام مجاني في المشاريع (free use). three.js: MIT |
| `assets/creature.glb` (التعلب) | Khronos glTF Sample Assets — `Models/Fox` | CC BY 4.0 (نسب المؤلف مطلوب) |
| `assets/people/monster_scary.glb` (الوحش/Demon + Trident) | Quaternius — Ultimate Monsters (عبر [Poly Pizza](https://poly.pizza/m/LnfIziKv4o)) | **CC0 / Public Domain** — تجاري مسموح، النسب مش مطلوب |
| `assets/people/dragon_scary.glb` (التنين/Dragon) | Quaternius — Ultimate Monsters ([bundle](https://poly.pizza/bundle/Ultimate-Monsters-Bundle-5oyGWAmOB6)) | **CC0 / Public Domain** — تجاري مسموح، النسب مش مطلوب |
| شخصيات المكتبة في `assets/people/` | Khronos glTF Sample Assets (CesiumMan وغيره) | CC BY 4.0 |
| ريج المخلوقات (`CharacterArmature`) | Quaternius (نفس بايبلاين Ultimate Monsters — FBX2glTF) | CC0 |
| مكتبة three.js | `three@0.160.0` عبر jsDelivr | MIT |
| كل الصور والملصقات (خشب، صدأ، خرسانة، واجهات مباني، أرضيات، بخار) | مولّدة بالكود داخل `js/game/models.js` | ملك المشروع |
| الأصوات | مولّدة بكود WebAudio داخل `js/game/runtime.js` | ملك المشروع |

## قواعد
- الأصول دي بتُستخدم جوه الألعاب فقط. الاستوديو ما بيقدّمش أي زرار أو ملف بيطلّع المجسم الخام (`.glb`) لوحده؛ الملف المصدَّر لعبة، مش مكتبة أصول.
- أي لعبة مصدَّرة فيها سطر حقوق صغير تحت (اسم الأصل + الرابط).
- أي أصل جديد يتحط هنا قبل استخدامه.
