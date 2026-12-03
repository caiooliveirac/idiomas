// Pacotes de idioma embutidos para as 5 cenas em alemão, japonês e árabe (três escritas diferentes, D-07 §6).
// Os outros idiomas geram o pacote com o Claude e guardam em l-<lang>/scenes/<cena>.
// rel[i] descreve scene.relations[i]; act[i] descreve scene.actions[i]; ins são instruções do tipo "toque em…".
import type { LangPack } from '../../lib/visual/types'

const prov = { by: 'claude-autor' as const, date: '2026-12-03' }
type It = [w: string, translit?: string, reading?: string]
/** lemma: alemão sem artigo; outros idiomas = a própria palavra. */
function P(lang: string, scene: string, items: Record<string, It>, rel: string[], ins: [string, string][], act: [string, string][]): LangPack {
  const it: LangPack['items'] = {}
  for (const [k, [w, translit, reading]] of Object.entries(items)) {
    it[k] = { w, lemma: lang === 'de' ? w.replace(/^(der|die|das)\s+/i, '') : w, ...(translit ? { translit } : {}), ...(reading ? { reading } : {}) }
  }
  return { lang, scene, v: 1, items: it, rel, ins: ins.map(([t, a]) => ({ t, a })), act: act.map(([t, a]) => ({ t, a })), prov }
}

export const PACKS: LangPack[] = [
  // ---------------- Deutsch ----------------
  P('de', 'cozinha',
    { window: ['das Fenster'], fridge: ['der Kühlschrank'], chair: ['der Stuhl'], table: ['der Tisch'], lamp: ['die Lampe'], plate: ['der Teller'], cup: ['die Tasse'], apple: ['der Apfel'], cat: ['die Katze'] },
    ['Der Teller steht auf dem Tisch.', 'Die Tasse steht neben dem Teller.', 'Die Lampe hängt über dem Tisch.', 'Die Katze liegt unter dem Tisch.', 'Der Stuhl steht links vom Tisch.', 'Der Apfel liegt rechts von der Tasse.'],
    [['Tipp auf das, was über dem Tisch hängt.', 'lamp'], ['Tipp auf das Tier.', 'cat'], ['Wo bleibt die Milch kalt? Tipp darauf.', 'fridge']],
    [['Die Katze schläft unter dem Tisch.', 'cat']]),
  P('de', 'sala',
    { sofa: ['das Sofa'], cushion: ['das Kissen'], clock: ['die Uhr'], tv: ['der Fernseher'], rug: ['der Teppich'], coffee_table: ['der Couchtisch'], book: ['das Buch'], plant: ['die Pflanze'], dog: ['der Hund'] },
    ['Das Kissen liegt auf dem Sofa.', 'Das Buch liegt auf dem Couchtisch.', 'Der Teppich liegt unter dem Couchtisch.', 'Die Uhr hängt über dem Sofa.', 'Der Fernseher hängt über dem Couchtisch.', 'Die Pflanze steht rechts vom Couchtisch.', 'Der Hund liegt rechts vom Sofa.'],
    [['Tipp auf das, was man liest.', 'book'], ['Tipp auf das, was die Zeit zeigt.', 'clock']],
    [['Der Hund ruht sich neben dem Sofa aus.', 'dog']]),
  P('de', 'estacao',
    { train: ['der Zug'], clock: ['die Uhr'], board: ['die Anzeigetafel'], bench: ['die Bank'], suitcase: ['der Koffer'], woman: ['die Frau'], ticket_machine: ['der Fahrkartenautomat'], bin: ['der Mülleimer'], pigeon: ['die Taube'] },
    ['Die Uhr hängt über der Anzeigetafel.', 'Der Koffer steht unter der Bank.', 'Die Frau steht neben der Bank.', 'Der Fahrkartenautomat steht links von der Bank.', 'Die Taube ist links vom Fahrkartenautomaten.', 'Die Anzeigetafel ist rechts vom Zug.'],
    [['Tipp auf das, wo man eine Fahrkarte kauft.', 'ticket_machine'], ['Tipp auf den Vogel.', 'pigeon'], ['Wohin wirft man den Müll? Tipp darauf.', 'bin']],
    [['Die Frau wartet auf den Zug.', 'woman']]),
  P('de', 'rua',
    { sun: ['die Sonne'], cloud: ['die Wolke'], house: ['das Haus'], tree: ['der Baum'], bicycle: ['das Fahrrad'], bus_stop: ['die Bushaltestelle'], man: ['der Mann'], car: ['das Auto'], traffic_light: ['die Ampel'] },
    ['Die Sonne ist links von der Wolke.', 'Der Baum steht neben dem Haus.', 'Das Fahrrad steht neben dem Baum.', 'Der Mann steht neben der Bushaltestelle.', 'Die Ampel steht links vom Auto.', 'Das Haus ist rechts von der Bushaltestelle.'],
    [['Tipp auf das, was rot, gelb und grün leuchtet.', 'traffic_light'], ['Tipp auf das, was am Himmel scheint.', 'sun']],
    [['Der Mann wartet an der Bushaltestelle.', 'man'], ['Das Auto fährt auf der Straße.', 'car']]),
  P('de', 'feira',
    { awning: ['die Markise'], seller: ['die Verkäuferin'], stall: ['der Marktstand'], tomatoes: ['die Tomaten'], bananas: ['die Bananen'], sign: ['das Preisschild'], bread: ['das Brot'], scale: ['die Waage'], basket: ['der Korb'] },
    ['Die Markise ist über dem Marktstand.', 'Die Tomaten liegen auf dem Marktstand.', 'Die Bananen liegen neben den Tomaten.', 'Das Brot liegt auf dem Marktstand.', 'Die Waage steht rechts vom Brot.', 'Der Korb steht links vom Marktstand.', 'Das Preisschild ist über den Bananen.'],
    [['Tipp auf das, womit man Obst wiegt.', 'scale'], ['Tipp auf das rote Gemüse.', 'tomatoes']],
    [['Die Verkäuferin verkauft Obst und Brot.', 'seller']]),

  // ---------------- 日本語 ----------------
  P('ja', 'cozinha',
    { window: ['窓', 'mado', 'まど'], fridge: ['冷蔵庫', 'reizōko', 'れいぞうこ'], chair: ['いす', 'isu'], table: ['テーブル', 'tēburu'], lamp: ['ランプ', 'ranpu'], plate: ['お皿', 'osara', 'おさら'], cup: ['カップ', 'kappu'], apple: ['りんご', 'ringo'], cat: ['猫', 'neko', 'ねこ'] },
    ['お皿はテーブルの上にあります。', 'カップはお皿の隣にあります。', 'ランプはテーブルの上にぶら下がっています。', '猫はテーブルの下にいます。', 'いすはテーブルの左にあります。', 'りんごはカップの右にあります。'],
    [['テーブルの上にぶら下がっているものをタップしてください。', 'lamp'], ['動物をタップしてください。', 'cat'], ['牛乳を冷たくしておくものをタップしてください。', 'fridge']],
    [['猫はテーブルの下で寝ています。', 'cat']]),
  P('ja', 'sala',
    { sofa: ['ソファ', 'sofa'], cushion: ['クッション', 'kusshon'], clock: ['時計', 'tokei', 'とけい'], tv: ['テレビ', 'terebi'], rug: ['ラグ', 'ragu'], coffee_table: ['ローテーブル', 'rō tēburu'], book: ['本', 'hon', 'ほん'], plant: ['植物', 'shokubutsu', 'しょくぶつ'], dog: ['犬', 'inu', 'いぬ'] },
    ['クッションはソファの上にあります。', '本はローテーブルの上にあります。', 'ラグはローテーブルの下にあります。', '時計はソファの上の壁にかかっています。', 'テレビはローテーブルの上の壁にかかっています。', '植物はローテーブルの右にあります。', '犬はソファの右にいます。'],
    [['読むものをタップしてください。', 'book'], ['時間がわかるものをタップしてください。', 'clock']],
    [['犬はソファの横で休んでいます。', 'dog']]),
  P('ja', 'estacao',
    { train: ['電車', 'densha', 'でんしゃ'], clock: ['時計', 'tokei', 'とけい'], board: ['案内板', 'annaiban', 'あんないばん'], bench: ['ベンチ', 'benchi'], suitcase: ['スーツケース', 'sūtsukēsu'], woman: ['女の人', 'onna no hito', 'おんなのひと'], ticket_machine: ['券売機', 'kenbaiki', 'けんばいき'], bin: ['ごみ箱', 'gomibako', 'ごみばこ'], pigeon: ['はと', 'hato'] },
    ['時計は案内板の上にあります。', 'スーツケースはベンチの下にあります。', '女の人はベンチの隣に立っています。', '券売機はベンチの左にあります。', 'はとは券売機の左にいます。', '案内板は電車の右にあります。'],
    [['切符を買う機械をタップしてください。', 'ticket_machine'], ['鳥をタップしてください。', 'pigeon'], ['ごみを捨てるところをタップしてください。', 'bin']],
    [['女の人は電車を待っています。', 'woman']]),
  P('ja', 'rua',
    { sun: ['太陽', 'taiyō', 'たいよう'], cloud: ['雲', 'kumo', 'くも'], house: ['家', 'ie', 'いえ'], tree: ['木', 'ki', 'き'], bicycle: ['自転車', 'jitensha', 'じてんしゃ'], bus_stop: ['バス停', 'basutei', 'バスてい'], man: ['男の人', 'otoko no hito', 'おとこのひと'], car: ['車', 'kuruma', 'くるま'], traffic_light: ['信号', 'shingō', 'しんごう'] },
    ['太陽は雲の左にあります。', '木は家の隣にあります。', '自転車は木の隣にあります。', '男の人はバス停の隣に立っています。', '信号は車の左にあります。', '家はバス停の右にあります。'],
    [['赤、黄色、緑に光るものをタップしてください。', 'traffic_light'], ['空で光っているものをタップしてください。', 'sun']],
    [['男の人はバス停でバスを待っています。', 'man'], ['車は道を走っています。', 'car']]),
  P('ja', 'feira',
    { awning: ['日よけ', 'hiyoke', 'ひよけ'], seller: ['店員', "ten'in", 'てんいん'], stall: ['屋台', 'yatai', 'やたい'], tomatoes: ['トマト', 'tomato'], bananas: ['バナナ', 'banana'], sign: ['値札', 'nefuda', 'ねふだ'], bread: ['パン', 'pan'], scale: ['はかり', 'hakari'], basket: ['かご', 'kago'] },
    ['日よけは屋台の上にあります。', 'トマトは屋台の上にあります。', 'バナナはトマトの隣にあります。', 'パンは屋台の上にあります。', 'はかりはパンの右にあります。', 'かごは屋台の左にあります。', '値札はバナナの上にあります。'],
    [['果物の重さをはかるものをタップしてください。', 'scale'], ['赤い野菜をタップしてください。', 'tomatoes']],
    [['店員は果物とパンを売っています。', 'seller']]),

  // ---------------- العربية ----------------
  P('ar', 'cozinha',
    { window: ['نافذة', 'nāfidha'], fridge: ['ثلاجة', 'thallāja'], chair: ['كرسي', 'kursī'], table: ['طاولة', 'ṭāwila'], lamp: ['مصباح', 'miṣbāḥ'], plate: ['صحن', 'ṣaḥn'], cup: ['كوب', 'kūb'], apple: ['تفاحة', 'tuffāḥa'], cat: ['قطة', 'qiṭṭa'] },
    ['الصحن على الطاولة.', 'الكوب بجانب الصحن.', 'المصباح فوق الطاولة.', 'القطة تحت الطاولة.', 'الكرسي على يسار الطاولة.', 'التفاحة على يمين الكوب.'],
    [['اضغط على الشيء المعلّق فوق الطاولة.', 'lamp'], ['اضغط على الحيوان.', 'cat'], ['اضغط على المكان الذي يبقى فيه الحليب باردًا.', 'fridge']],
    [['القطة نائمة تحت الطاولة.', 'cat']]),
  P('ar', 'sala',
    { sofa: ['أريكة', 'arīka'], cushion: ['وسادة', 'wisāda'], clock: ['ساعة', 'sāʿa'], tv: ['تلفاز', 'tilfāz'], rug: ['سجادة', 'sajjāda'], coffee_table: ['طاولة قهوة', 'ṭāwilat qahwa'], book: ['كتاب', 'kitāb'], plant: ['نبتة', 'nabta'], dog: ['كلب', 'kalb'] },
    ['الوسادة على الأريكة.', 'الكتاب على طاولة القهوة.', 'السجادة تحت طاولة القهوة.', 'الساعة فوق الأريكة.', 'التلفاز فوق طاولة القهوة.', 'النبتة على يمين طاولة القهوة.', 'الكلب على يمين الأريكة.'],
    [['اضغط على الشيء الذي نقرؤه.', 'book'], ['اضغط على الشيء الذي يُظهر الوقت.', 'clock']],
    [['الكلب يستريح بجانب الأريكة.', 'dog']]),
  P('ar', 'estacao',
    { train: ['قطار', 'qiṭār'], clock: ['ساعة', 'sāʿa'], board: ['لوحة المواعيد', 'lawḥat al-mawāʿīd'], bench: ['مقعد', 'maqʿad'], suitcase: ['حقيبة سفر', 'ḥaqībat safar'], woman: ['امرأة', 'imraʾa'], ticket_machine: ['آلة التذاكر', 'ālat at-tadhākir'], bin: ['سلة المهملات', 'sallat al-muhmalāt'], pigeon: ['حمامة', 'ḥamāma'] },
    ['الساعة فوق لوحة المواعيد.', 'حقيبة السفر تحت المقعد.', 'المرأة بجانب المقعد.', 'آلة التذاكر على يسار المقعد.', 'الحمامة على يسار آلة التذاكر.', 'لوحة المواعيد على يمين القطار.'],
    [['اضغط على الآلة التي نشتري منها التذكرة.', 'ticket_machine'], ['اضغط على الطائر.', 'pigeon'], ['اضغط على المكان الذي نرمي فيه القمامة.', 'bin']],
    [['المرأة تنتظر القطار.', 'woman']]),
  P('ar', 'rua',
    { sun: ['شمس', 'shams'], cloud: ['غيمة', 'ghayma'], house: ['بيت', 'bayt'], tree: ['شجرة', 'shajara'], bicycle: ['دراجة', 'darrāja'], bus_stop: ['موقف الحافلات', 'mawqif al-ḥāfilāt'], man: ['رجل', 'rajul'], car: ['سيارة', 'sayyāra'], traffic_light: ['إشارة المرور', 'ishārat al-murūr'] },
    ['الشمس على يسار الغيمة.', 'الشجرة بجانب البيت.', 'الدراجة بجانب الشجرة.', 'الرجل بجانب موقف الحافلات.', 'إشارة المرور على يسار السيارة.', 'البيت على يمين موقف الحافلات.'],
    [['اضغط على الشيء الذي يضيء بالأحمر والأصفر والأخضر.', 'traffic_light'], ['اضغط على الشيء الذي يلمع في السماء.', 'sun']],
    [['الرجل ينتظر في موقف الحافلات.', 'man'], ['السيارة تسير في الشارع.', 'car']]),
  P('ar', 'feira',
    { awning: ['مظلة', 'miẓalla'], seller: ['بائعة', 'bāʾiʿa'], stall: ['بسطة', 'basṭa'], tomatoes: ['طماطم', 'ṭamāṭim'], bananas: ['موز', 'mawz'], sign: ['بطاقة السعر', 'biṭāqat as-siʿr'], bread: ['خبز', 'khubz'], scale: ['ميزان', 'mīzān'], basket: ['سلة', 'salla'] },
    ['المظلة فوق البسطة.', 'الطماطم على البسطة.', 'الموز بجانب الطماطم.', 'الخبز على البسطة.', 'الميزان على يمين الخبز.', 'السلة على يسار البسطة.', 'بطاقة السعر فوق الموز.'],
    [['اضغط على الشيء الذي نزن به الفاكهة.', 'scale'], ['اضغط على الخضار الحمراء.', 'tomatoes']],
    [['البائعة تبيع الفاكهة والخبز.', 'seller']]),
]

export const builtinPack = (lang: string, scene: string) => PACKS.find(p => p.lang === lang && p.scene === scene) || null
