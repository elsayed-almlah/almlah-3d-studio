// محلل الوصف النصي بقواعد لغوية (بدون مكتبات) — قابل للاختبار في Node
export const COLORS=[['حمر','#b3261e'],['زرق','#1f4e9c'],['بيض','#f2f2f0'],['سود','#151515'],['خضر','#2e7d32'],['صفر','#e6b800'],['رماد','#808488'],['ذهب','#d4af37'],['فضي','#c0c4c8'],['برتقال','#e8731a'],['بنفسج','#6a3fa0'],['وردي','#e67ea5'],['بيج','#d8c8a8']];
const norm=s=>s.replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[\u064B-\u0652]/g,'');
export function parse(raw){
 const t=norm(raw||'').trim();if(!t)return null;const o={};
 const num=re=>{const m=t.match(re);return m?+m[1]:null};
 let best=1e9;for(const [k,h] of COLORS){const i=t.indexOf(k);if(i>=0&&i<best){best=i;o.color=h}}
 if(best>1e8&&/(^|\s)(ال)?بني(\s|$)/.test(t))o.color='#6b4423';
 o.floors=num(/(\d+)\s*(طابق|طوابق|دور|ادوار)/)||(/طابقين|دورين/.test(t)?2:null);
 o.size=num(/(\d+)\s*(متر|م)(\s|$)/);o.length=num(/(\d+)\s*(متر|م)(\s|$)/);o.lanes=num(/(\d+)\s*(حارات|حاره|مسارات|مسار)/);o.blocks=num(/(\d+)\s*(بلوك|بلوكات|مربع|مربعات)/);
 const has=re=>re.test(t);let type=null,label='';
 const FU=[[/كنبه|اريكه/,'sofa','كنبة'],[/كرسي/,'chair','كرسي'],[/طاوله|ترابيزه/,'table','طاولة'],[/سرير/,'bed','سرير'],[/دولاب|خزانه/,'wardrobe','دولاب'],[/مكتبه|(^|\s)رف/,'shelf','مكتبة'],[/مصباح|اباجوره/,'lamp','مصباح'],[/تلفاز|شاشه/,'tv','تلفاز'],[/ثلاجه/,'fridge','ثلاجة'],[/غساله/,'washer','غسالة']];
 const fu=FU.find(a=>has(a[0]));
 if(has(/صنوبر/)){type='tree';label='صنوبر';o.species='pine'}
 else if(has(/شجره|اشجار|نخله/)){type='tree';label='شجرة'}
 else if(has(/صخره|صخور|حجر/)){type='rock';label='صخرة'}
 else if(has(/بحيره|نهر|بحر|مياه|(^|\s)ماء/)){type='water';label='ماء'}
 else if(has(/تضاريس|جبل|جبال|وادي/)){type='terrain';label='تضاريس'}
 else if(has(/جسر/)){type='bridge';label='جسر';o.kind=has(/معلق/)?'suspension':has(/قوس/)?'arch':'beam'}
 else if(has(/غرفه|صاله/)){type='room';label='غرفة';o.kind=has(/نوم/)?'bedroom':has(/مطبخ/)?'kitchen':'living'}
 else if(fu){type='furn';label=fu[2];o.kind=fu[1]}
 else if(has(/عالم|جزيره|طبيعه/)){type='world';label='عالم'}
 else if(has(/مدينه/)){type='city';label='مدينة'}
 else if(has(/شارع|طريق|طرق/)){type='road';label='شارع';if(has(/منحني|متعرج/))o.curve=has(/متعرج/)?'s':'bend'}
 else if(has(/شاحنه|لوري/)){type='vehicle';label='شاحنة';o.kind='truck'}
 else if(has(/حافله|اتوبيس|باص/)){type='vehicle';label='حافلة';o.kind='bus'}
 else if(has(/بيك|بيكب/)){type='vehicle';label='بيك أب';o.kind='pickup'}
 else if(has(/دفع رباعي|جيب|suv/i)){type='vehicle';label='دفع رباعي';o.kind='suv'}
 else if(has(/سياره|سيارات|عربيه|مركبه/)){type='vehicle';label='سيارة';o.kind='sedan'}
 else if(has(/برج|عماره|ناطحه|مبني|مباني/)){type='building';label='مبنى'}
 else if(has(/(^|\s)(منزل|بيت|فيلا|دار|بيوت)/)){type='house';label='منزل'}
 if(!type)return null;o.type=type;o.label=label;return o}
