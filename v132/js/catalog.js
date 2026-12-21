const K = 'Kenney', Q = 'Quaternius', P = 'Poly Haven', A = 'ambientCG';
const assets = {
  car: 'https://kenney.nl/assets/car-kit', house: 'https://kenney.nl/assets/city-kit-suburban',
  town: 'https://kenney.nl/assets/fantasy-town-kit', furniture: 'https://kenney.nl/assets/furniture-kit',
  laser: 'https://kenney.nl/assets/blaster-kit', man: 'https://quaternius.com/packs/ultimatemodularcharacters.html',
  woman: 'https://quaternius.com/packs/ultimatemodularwomen.html', bread: 'https://ambientcg.com/view?id=3DBread003'
};
const ANIM = new Set(['soldier','trex','raptor','triceratops','fox','walking-man','wolf','husky','shiba','horse','stag','deer','cow','bull','donkey','alpaca']);
const model = (id, ar, en, section, source, url, size, tags, character, license = 'CC0-1.0') => ({
  id, ar, en, section, source, url, size, tags, character, license,
  image: new URL(`../../assets/catalog/${id}.webp`, import.meta.url).href,
  file: character ? null : new URL(`../../assets/catalog/${id}.glb`, import.meta.url).href,
  animated: ANIM.has(id)
});
const vehicles = 'عربية عربيات سيارة سيارات عربة مركبة car vehicle auto';
const houses = 'منزل منازل بيت بيوت فيلا ڤيلا دار مبنى عمارة فلل house villa home building';
export const catalog = [
  model('sedan','عربية سيدان','Sedan','vehicles',K,assets.car,4.3,vehicles),
  model('sports','عربية رياضية','Sports car','vehicles',K,assets.car,4.3,vehicles+' سباق رياضية racing'),
  model('taxi','تاكسي','Taxi','vehicles',K,assets.car,4.3,vehicles+' اجرة أجرة cab'),
  model('suv','عربية دفع رباعي','SUV','vehicles',K,assets.car,4.7,vehicles+' jeep جيب'),
  model('truck','شاحنة نقل','Truck','vehicles',K,assets.car,6,vehicles+' شاحنة شاحنات نقل lorry'),
  model('ambulance','عربية إسعاف','Ambulance','vehicles',K,assets.car,5,vehicles+' اسعاف ambulance'),
  model('house-a','بيت في الضواحي','Suburban house','houses',K,assets.house,8,houses+' ضواحي'),
  model('house-f','بيت بمدخل جانبي','House with side entrance','houses',K,assets.house,8,houses),
  model('house-k','بيت بسقف مائل','Pitched-roof house','houses',K,assets.house,8,houses+' سقف مائل roof'),
  model('tree','شجرة واسعة','Broadleaf tree','nature',K,assets.town,4.2,'شجرة شجر اشجار غابة غابه حديقة tree forest leaf leaves'),
  model('tall-tree','شجرة طويلة','Tall tree','nature',K,assets.town,5,'شجرة شجر اشجار غابة حديقة tree forest park'),
  model('rock','صخرة كبيرة','Large rock','nature',K,assets.town,1.8,'صخر حجر صخرة حصى rock stone boulder'),
  model('moss-rock','صخور عليها طحالب','Mossy rocks','nature',P,'https://polyhaven.com/a/rock_moss_set_01',2.2,'صخر صخور طبيعة طحالب حجر rock stone moss boulder'),
  model('fountain','نافورة دائرية','Round fountain','props',K,assets.town,2.8,'نافورة نافوره حديقة ماء مية fountain water garden'),
  model('blaster','بلاستر خيالي','Sci-fi blaster','props',K,assets.laser,.9,'سلاح اسلحة أسلحة ليزر خيالي لعبة blaster laser weapon sci-fi'),
  model('sci-fi-prop','بلاستر فضائي طويل','Space blaster','props',K,assets.laser,1.0,'سلاح اسلحة أسلحة ليزر خيالي فضاء blaster laser weapon sci-fi'),
  model('wood-chair','كرسي خشب','Wooden chair','furniture',K,assets.furniture,.9,'مقعد أثاث اثاث كرسي كراسي مطبخ chair seat furniture'),
  model('double-bed','سرير مزدوج','Double bed','furniture',K,assets.furniture,2.1,'سرير سراير فرشة غرفة نوم bed bedroom furniture أثاث'),
  model('round-table','ترابيزة قهوة دائرية','Round coffee table','furniture',P,'https://polyhaven.com/a/coffee_table_round_01',1.1,'طاولة منضدة ترابيزه تربيزه أثاث اثاث table desk furniture coffee'),
  model('real-chair','كرسي سفرة','Dining chair','furniture',P,'https://polyhaven.com/a/dining_chair_02',.95,'مقعد كرسي خشب كراسي سفرة مطبخ chair seat dining furniture أثاث'),
  model('potted-plant','نبات في أصيص','Potted plant','nature',P,'https://polyhaven.com/a/potted_plant_01',.8,'نبات زرع أصيص شجرة نباتات plant pot indoor nature shrub'),
  model('bread','رغيف خبز','Bread loaf','props',A,assets.bread,.32,'رغيف عيش خبز مخبز اكل أكل طعام bread loaf food bakery'),
  model('fence','سور خشب','Wooden fence','props',K,assets.town,2.4,'سور سياج خشب حديقة fence wall garden'),
  model('cart','عربة خشب','Wooden cart','props',K,assets.town,2.2,'عربة كارو خشب نقل cart wagon wood'),
  model('lantern','فانوس','Lantern','props',K,assets.town,1.6,'فانوس نور اضاءة ضوء lamp light lantern'),
  model('rock-small','صخرة صغيرة','Small rock','nature',K,assets.town,.7,'صخر حجر حصى صخرة rock stone boulder pebble'),
  model('lounge-chair','كنبة فردية','Lounge chair','furniture',K,assets.furniture,1.5,'كنبة كنب مقعد صالون أثاث sofa armchair lounge furniture'),
  model('single-bed','سرير فردي','Single bed','furniture',K,assets.furniture,2,'سرير سراير غرفة نوم bed bedroom furniture'),
  model('civilian-man','شخصية راجل مدني','Civilian man','characters',Q,assets.man,1.74,'ناس انسان إنسان راجل رجل شخص شخصيات مدني character human man npc person','m'),
  model('civilian-woman','شخصية ست مدنية','Civilian woman','characters',Q,assets.woman,1.7,'ناس انسان إنسان ست امرأة بنت شخص شخصيات مدني character human woman npc person','w')
];

// حيوانات متحركة وشوارع أسفلت ومباني كاملة وأسلحة — كلها CC0 من Quaternius
const animal = 'حيوان حيوانات كائن كائنات بري متحرك مشي جري animal animals creature animated walk';
catalog.push(
  model('wolf','ذيب','Wolf','animals',Q,'https://quaternius.com/packs/ultimateanimatedanimals.html',0.9,animal+' ذيب ذئب كلب صحرا wolf dog predator',),
  model('husky','كلب هاسكي','Husky dog','animals',Q,'https://quaternius.com/packs/ultimateanimatedanimals.html',0.6,animal+' كلب كلاب هاسكي dog husky pet'),
  model('shiba','كلب شيبا','Shiba dog','animals',Q,'https://quaternius.com/packs/ultimateanimatedanimals.html',0.45,animal+' كلب كلاب شيبا dog shiba pet'),
  model('horse','حصان','Horse','animals',Q,'https://quaternius.com/packs/ultimateanimatedanimals.html',1.7,animal+' حصان خيل خيول horse pony ride'),
  model('stag','ايل بقرون','Stag','animals',Q,'https://quaternius.com/packs/ultimateanimatedanimals.html',1.3,animal+' ايل غزال قرون stag deer antlers'),
  model('deer','غزال','Deer','animals',Q,'https://quaternius.com/packs/ultimateanimatedanimals.html',1.2,animal+' غزال غزلان deer doe'),
  model('cow','بقرة','Cow','animals',Q,'https://quaternius.com/packs/ultimateanimatedanimals.html',1.4,animal+' بقرة بقر حلوب مزرعة cow cattle farm'),
  model('bull','توري','Bull','animals',Q,'https://quaternius.com/packs/ultimateanimatedanimals.html',1.5,animal+' تور توري ثور بقر bull ox farm'),
  model('donkey','حمار','Donkey','animals',Q,'https://quaternius.com/packs/ultimateanimatedanimals.html',1.3,animal+' حمار حمير donkey mule farm'),
  model('alpaca','الاكا','Alpaca','animals',Q,'https://quaternius.com/packs/ultimateanimatedanimals.html',1.0,animal+' الاكا لاما صوف alpaca llama farm'),
  model('street-straight','طريق اسفلت مستقيم','Asphalt street straight','streets',Q,'https://quaternius.com/packs/street.html',6,'طريق طرق شارع شوارع اسفلت اسفلتة عربية road street asphalt avenue'),
  model('street-curve','طريق منحنى','Asphalt street curve','streets',Q,'https://quaternius.com/packs/street.html',6,'طريق طرق شارع منحنى اسفلت road street curve asphalt'),
  model('street-4way','تقاطع اربع طرق','Four-way crossing','streets',Q,'https://quaternius.com/packs/street.html',6,'طريق طرق شارع تقاطع ملتقى اسفلت road street crossing intersection asphalt'),
  model('building-large','عمارة كبيرة','Large building','houses',Q,'https://quaternius.com/packs/ultimatetexturedbuildings.html',14,houses+' عمارة مبنى كبير city block'),
  model('building-mid','عمارة متوسطة','Mid building','houses',Q,'https://quaternius.com/packs/ultimatetexturedbuildings.html',10,houses+' عمارة مبنى city block'),
  model('building-big','برج سكني','Big building tower','houses',Q,'https://quaternius.com/packs/ultimatetexturedbuildings.html',16,houses+' برج عمارة مبنى tower highrise'),
  model('building-block','مبنى صغير','Small block building','houses',Q,'https://quaternius.com/packs/ultimatetexturedbuildings.html',8,houses+' مبنى صغير shop محل block'),
  model('house-modern','بيت حديث','Modern house','houses',Q,'https://quaternius.com/packs/ultimatetexturedbuildings.html',9,houses+' بيت حديث فيلا modern villa'),
  model('house-modern2','بيت حديث بسقف','Modern house with roof','houses',Q,'https://quaternius.com/packs/ultimatetexturedbuildings.html',8,houses+' بيت حديث سقف modern villa roof'),
  model('sword','سيف','Sword','weapons',Q,'https://quaternius.com/packs/medievalweapons.html',1.1,'سلاح اسلحة سيف سيوف sword blade weapon'),
  model('axe','فاس','Axe','weapons',Q,'https://quaternius.com/packs/medievalweapons.html',0.8,'سلاح اسلحة فاس بلطة axe hatchet weapon'),
  model('shield','درع دائري','Round shield','weapons',Q,'https://quaternius.com/packs/medievalweapons.html',0.7,'سلاح اسلحة درع ترس shield weapon'),
  model('bow','قوس وسهم','Wooden bow','weapons',Q,'https://quaternius.com/packs/medievalweapons.html',1.4,'سلاح اسلحة قوس سهم bow arrow weapon'),
  model('spear','رمح','Spear','weapons',Q,'https://quaternius.com/packs/medievalweapons.html',2.0,'سلاح اسلحة رمح حرية spear lance weapon'),
  model('war-hammer','شاكوش حرب','War hammer','weapons',Q,'https://quaternius.com/packs/medievalweapons.html',0.9,'سلاح اسلحة شاكوش مطرقة hammer mace weapon'),
  model('trex','ديناصور تي ريكس','T-Rex dinosaur','animals',Q,'https://quaternius.com/packs/animateddinosaurs.html',3.5,animal+' وحش ديناصور تي ريكس مفترس trex t-rex dinosaur monster predator'),
  model('raptor','ديناصور رابتور','Raptor dinosaur','animals',Q,'https://quaternius.com/packs/animateddinosaurs.html',1.8,animal+' وحش ديناصور رابتور مفترس raptor velociraptor dinosaur monster'),
  model('triceratops','ديناصور ترايسيراتوپس','Triceratops dinosaur','animals',Q,'https://quaternius.com/packs/animateddinosaurs.html',2.8,animal+' وحش ديناصور ترايسيراتوبس عشب triceratops dinosaur monster')
);

export const groups = [['all','الكل'],['vehicles','عربيات'],['houses','بيوت'],['nature','طبيعة'],['characters','شخصيات'],['animals','حيوانات'],['streets','شوارع'],['weapons','أسلحة'],['furniture','أثاث'],['props','عناصر لعبة']];
export function tokenize(term) {
  return String(term).normalize('NFKC').toLowerCase().replace(/[\u0640\u064b-\u065f\u0670]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ڤ/g,'ف').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}
export function findCatalog(term, section = 'all') {
  const tokens = tokenize(term); return catalog.filter(a => {
    if (section !== 'all' && a.section !== section) return false;
    const hay = tokenize([a.ar, a.en,a.source,a.tags].join(' '));
    return tokens.every(word => hay.some(value => value.startsWith(word)));
  });
}
export function mountCatalog($, add, say) {
  const area=$('#freeCatalog'); if (!area) return;
  const search=$('#catalogQuery'), filter=$('#catalogCategory'), grid=$('#catalogGrid'), more=$('#catalogMore'), summary=$('#catalogSummary');
  let n=8, working=false;
  for (const [id,label] of groups) filter.append(new Option(label,id));
  function render() {
    const items=findCatalog(search.value,filter.value);
    summary.textContent=items.length ? `المتاح: ${items.length} مجسم` : 'مفيش نتيجة. جرّب كلمة أقصر، زي عربية أو tree.';
    grid.replaceChildren(); more.hidden=items.length<=n;
    for (const a of items.slice(0,n)) {
      const tile=document.createElement('article');tile.className='catalog-tile';
      const img=document.createElement('img');img.src=a.image;img.alt='';img.loading='lazy';img.width=240;img.height=150;
      const title=document.createElement('strong');title.textContent=a.ar+(a.animated?' ▶':'');
      const en=document.createElement('span');en.className='catalog-en';en.textContent=a.en;
      const vendor=document.createElement('a');vendor.href=a.url;vendor.target='_blank';vendor.rel='noopener noreferrer';vendor.textContent=a.source+' · '+(a.license==='CC-BY-4.0'?'CC BY 4.0':a.license==='CC0-1.0'?'CC0':a.license);
      const b=document.createElement('button');b.type='button';b.textContent='+ أضف للمشهد';b.dataset.assetId=a.id;b.setAttribute('aria-label','أضف '+a.ar+' للمشهد');
      b.onclick=async()=>{if(working) return;working=true;b.disabled=true;b.textContent='جارٍ التحميل…';
        try { await add(a);say('اتضاف للمشهد: '+a.ar); }
        catch(e) { say('المجسم ما اتحملش. جرّب تاني.',1);console.warn('asset catalog',e); }
        finally { working=false;b.disabled=false;b.textContent='+ أضف للمشهد'; }
      };
      tile.append(img,title,en,vendor,b);grid.append(tile);
    }
  }
  const reset=()=>{n=8;render()};search.addEventListener('input',reset);filter.addEventListener('change',reset);more.onclick=()=>{n+=8;render()};
  $('#openFreeCatalog').onclick=()=>{area.open=true;area.scrollIntoView({block:'start'});};
  area.addEventListener('toggle',()=>{if(area.open&&!grid.children.length) render()});
  render();
}
// كائنات وشخصيات بريج وحركات جاهزة — CC BY 4.0 من Khronos glTF Sample Assets (نسب المؤلف مطلوب)
catalog.push(
  model('fox','تعلب متحرك','Animated fox','characters','Khronos glTF Samples','https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/Fox',1.1,'تعلب ثعلب حيوان كائن متحرك مشي جري fox animal animated walk run','', 'CC-BY-4.0'),
  model('walking-man','راجل بيمشي (بريج)','Rigged walking man','characters','Khronos glTF Samples','https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CesiumMan',1.8,'راجل رجل انسان إنسان شخصية بريج مشي متحرك man human character rigged walking animated','', 'CC-BY-4.0'),
  model('soldier','جندي واقعي','Realistic soldier','characters','Mixamo / three.js','https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf',1.83,'جندي عسكري راجل رجل انسان إنسان شخصية واقعية بريج مشي جري soldier military human character realistic rigged walk run idle','', 'Mixamo-free-use')
);
