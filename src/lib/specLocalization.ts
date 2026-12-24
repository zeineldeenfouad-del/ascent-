import type { LocaleCode } from '../types/marketplace.ts';

interface LocalizedPair {
  ar: string;
  ckb: string;
}

/**
 * Natural Arabic and Sorani Kurdish translations for all built-in product
 * materials and specification values across the adult studio and kids catalogs.
 * Unknown (e.g. Admin-edited or imported) values safely fall back to their raw text.
 */
const SPEC_VALUE_MAP: Record<string, LocalizedPair> = {
  // === Materials / Material (75) ===
  '100% aero-knit moisture-wicking polyester': {
    ar: 'بوليستر إيرو نيت 100% طارد للرطوبة',
    ckb: 'پۆلیستەری ئیرۆ نیت ١٠٠٪ هەواگۆڕکێ و وشککەرەوە',
  },
  '100% breathable micro-mesh recycled polyester': {
    ar: 'بوليستر معاد تدويره بنسيج شبكي مسامي 100%',
    ckb: 'پۆلیستەری دووبارە بەکارهاتوو بە تۆڕی هەواگۆڕکێ ١٠٠٪',
  },
  '100% organic combed cotton (185 gsm)': {
    ar: 'قطن عضوي ممشط 100% (185 غرام/م²)',
    ckb: 'لۆکەی ئۆرگانیکی شانەکراو ١٠٠٪ (١٨٥ گرام/م²)',
  },
  '12 oz comfort-stretch twill denim · 5-pocket': {
    ar: 'دنيم تويل مرن مريح 12 أونصة · 5 جيوب',
    ckb: 'جینزی تویڵی نەرمی کشێنەر ١٢ ئۆنس · ٥ گیرفان',
  },
  '13.5 oz 3×1 cotton twill denim · metal shank buttons': {
    ar: 'دنيم قطن تويل 3×1 بوزن 13.5 أونصة · أزرار معدنية',
    ckb: 'جینزی لۆکەی تویڵی ٣×١ بەرزی ١٣.٥ ئۆنس · دوگمەی کانزایی',
  },
  '13.5 oz 3×1 indigo cotton denim · twin back pockets': {
    ar: 'دنيم قطني نيلي 3×1 بوزن 13.5 أونصة · جيبان خلفيان',
    ckb: 'جینزی لۆکەی نیلی ٣×١ بە ١٣.٥ ئۆنس · دوو گیرفانی دواوە',
  },
  '14 oz 3×1 twill cotton denim · copper rivets': {
    ar: 'دنيم قطن تويل 3×1 بوزن 14 أونصة · مسامير نحاسية',
    ckb: 'جینزی لۆکەی تویڵی ٣×١ بە ١٤ ئۆنس · بزماری مسی',
  },
  '14.5 oz rigid cotton denim · deep front stacks': {
    ar: 'دنيم قطني متين 14.5 أونصة · طيّات سفلية عميقة',
    ckb: 'جینزی لۆکەی پتەو ١٤.٥ ئۆنس · چینی قووڵی خوارەوە',
  },
  '140 gsm breathable combed cotton · front fly seam': {
    ar: 'قطن ممشط مسامي 140 غرام/م² · درزة أمامية',
    ckb: 'لۆکەی شانەکراوی هەواگۆڕکێ ١٤٠ گرام/م² · دوورینی پێشەوە',
  },
  '140 gsm matte crinkle ripstop · storm flap': {
    ar: 'ريبستوب مطفي مجعّد 140 غرام/م² · غطاء ضد الرياح',
    ckb: 'قوماشی ڕیپستۆپی مات ١٤٠ گرام/م² · داپۆشەری دژەبا',
  },
  '165 gsm quick-dry stretch woven · elastic waist': {
    ar: 'نسيج مرن سريع الجفاف 165 غرام/م² · خصر مطاطي',
    ckb: 'قوماشی کشێنەری زوووشکبوو ١٦٥ گرام/م² · کەمەری لاستیک',
  },
  '175 gsm moisture-wicking knit · flatlock seams': {
    ar: 'نسيج طارد للرطوبة 175 غرام/م² · خياطة مسطحة',
    ckb: 'قوماشی وشککەرەوە ١٧٥ گرام/م² · دوورینی تەخت',
  },
  '180 gsm fine twill cotton · french placket': {
    ar: 'قطن تويل ناعم 180 غرام/م² · صف أزرار فرنسي',
    ckb: 'لۆکەی تویڵی ناسک ١٨٠ گرام/م² · ڕیزە دوگمەی فەرەنسی',
  },
  '180 gsm stretch micro-woven · back yoke seam': {
    ar: 'نسيج دقيق مرن 180 غرام/م² · درزة خلفية متينة',
    ckb: 'قوماشی وردی کشێنەر ١٨٠ گرام/م² · دوورینی شانی دواوە',
  },
  '185 gsm breathable interlock mesh · v-collar': {
    ar: 'شبك إنترلوك مسامي 185 غرام/م² · ياقة على شكل V',
    ckb: 'تۆڕی ئینتەرلۆکی هەواگۆڕکێ ١٨٥ گرام/م² · یەخەی V',
  },
  '185 gsm stretch cotton-modal · wide elastic band': {
    ar: 'قطن مودال مرن 185 غرام/م² · شريط مطاطي عريض',
    ckb: 'لۆکە و مۆداڵی کشێنەر ١٨٥ گرام/م² · کەمەری لاستیکی پان',
  },
  '190 gsm breathable aero-mesh knit · shoulder panels': {
    ar: 'شبك إيرو مسامي 190 غرام/م² · ألواح كتف',
    ckb: 'تۆڕی ئیرۆی هەواگۆڕکێ ١٩٠ گرام/م² · پانێڵی شان',
  },
  '190 gsm soft brushed cotton poplin · 2-piece': {
    ar: 'بوبلين قطني ناعم وممشط 190 غرام/م² · قطعتان',
    ckb: 'پۆپلینی لۆکەی نەرم ١٩٠ گرام/م² · دوو پارچە',
  },
  '200 gsm combed modal-cotton jersey · split hem': {
    ar: 'جيرسيه قطن مودال ممشط 200 غرام/م² · حافة جانبية مشقوقة',
    ckb: 'جێرسی لۆکە و مۆداڵ ٢٠٠ گرام/م² · لێواری لاوەکی کراوە',
  },
  '210 gsm high-tension spandex blend · flat seams': {
    ar: 'مزيج سباندكس عالي الشد 210 غرام/م² · خياطة مسطحة',
    ckb: 'تێکەڵەی سپاندێکسی پتەو ٢١٠ گرام/م² · دوورینی تەخت',
  },
  '220 gsm open-hole court mesh · striped v-neck & armholes': {
    ar: 'شبك ملاعب مسامي 220 غرام/م² · ياقة V وأكمام مخططة',
    ckb: 'تۆڕی هەواگۆڕکێی باسکە ٢٢٠ گرام/م² · یەخە و قۆڵی هێڵدار',
  },
  '220 gsm seam-sealed polyurethane shell · peaked hood': {
    ar: 'طبقة بولي يوريثان محكمة الدرزات 220 غرام/م² · قبعة بواقٍ',
    ckb: 'چینی پۆلی‌یۆریسێنی دژەئاو ٢٢٠ گرام/م² · کڵاوی پێشدار',
  },
  '220 gsm stretch cotton-elastane jersey': {
    ar: 'جيرسيه قطن وإيلاستين مرن 220 غرام/م²',
    ckb: 'جێرسی لۆکە و ئیلاستینی کشێنەر ٢٢٠ گرام/م²',
  },
  '230 gsm open-hole court mesh · striped trim': {
    ar: 'شبك ملاعب مسامي 230 غرام/م² · حواف مخططة',
    ckb: 'تۆڕی هەواگۆڕکێی باسکە ٢٣٠ گرام/م² · لێواری هێڵدار',
  },
  '240 gsm combed rib cotton · deep armholes': {
    ar: 'قطن مضلّع ممشط 240 غرام/م² · فتحات ذراع عميقة',
    ckb: 'لۆکەی ڕیبکراوی شانەکراو ٢٤٠ گرام/م² · بڕاوی قۆڵی قووڵ',
  },
  '240 gsm crisp poplin twill · chest pocket': {
    ar: 'بوبلين تويل مصقول 240 غرام/م² · جيب صدر',
    ckb: 'پۆپلینی تویڵی ڕێک ٢٤٠ گرام/م² · گیرفانی سنگ',
  },
  '250 gsm compact cotton jersey · cropped hem': {
    ar: 'جيرسيه قطني متماسك 250 غرام/م² · حافة قصيرة',
    ckb: 'جێرسی لۆکەی پتەو ٢٥٠ گرام/م² · لێواری کورت',
  },
  '260 gsm honeycomb cotton piqué · 2-button placket': {
    ar: 'قطن بيكيه خلية نحل 260 غرام/م² · صف بزرّين',
    ckb: 'لۆکەی پیکێی شانەهەنگوینی ٢٦٠ گرام/م² · دوو دوگمە',
  },
  '260 gsm sweat-wicking compression knit': {
    ar: 'نسيج ضاغط طارد للعرق 260 غرام/م²',
    ckb: 'قوماشی کۆمپرێشنی دژەئارەق ٢٦٠ گرام/م²',
  },
  '270 gsm interlock stretch knit · wide contour band': {
    ar: 'نسيج إنترلوك مرن 270 غرام/م² · حزام خصر عريض',
    ckb: 'قوماشی ئینتەرلۆکی کشێنەر ٢٧٠ گرام/م² · کەمەری پان',
  },
  '280 gsm combed cotton jersey · sleeve prints': {
    ar: 'جيرسيه قطني ممشط 280 غرام/م² · قابل للطباعة على الأكمام',
    ckb: 'جێرسی لۆکەی شانەکراو ٢٨٠ گرام/م² · شیاوی چاپی قۆڵ',
  },
  '280 gsm matte tricot knit · twin side stripes': {
    ar: 'نسيج تريكو مطفي 280 غرام/م² · شريطان جانبيان',
    ckb: 'قوماشی تریکۆی مات ٢٨٠ گرام/م² · دوو هێڵی لاوەکی',
  },
  '280 gsm peached cotton twill · slant pockets': {
    ar: 'تويل قطني ناعم الملمس 280 غرام/م² · جيوب مائلة',
    ckb: 'تویڵی لۆکەی نەرم ٢٨٠ گرام/م² · گیرفانی لار',
  },
  '290 gsm brushed cotton flannel · dual flap pockets': {
    ar: 'فلانيل قطني ممشط 290 غرام/م² · جيبان بغطاء',
    ckb: 'فلانێلی لۆکەی نەرم ٢٩٠ گرام/م² · دوو گیرفانی سەرپۆشدار',
  },
  '290 gsm washed cotton twill · concentric brim': {
    ar: 'تويل قطني مغسول 290 غرام/م² · حافة محاكة دائرية',
    ckb: 'تویڵی لۆکەی شۆردراو ٢٩٠ گرام/م² · لێواری دووراوی بازنەیی',
  },
  '2×2 soft merino-acrylic rib knit · turn-up cuff': {
    ar: 'حياكة مضلّعة 2×2 ميرينو وأكريليك ناعم · حافة مطوية',
    ckb: 'چنراوی ڕیبی ٢×٢ مێرینۆ و ئەکرلیک · لێواری چەماوە',
  },
  '300 gsm combed heavy cotton jersey · wide sleeve': {
    ar: 'جيرسيه قطني ثقيل ممشط 300 غرام/م² · أكمام واسعة',
    ckb: 'جێرسی لۆکەی ئەستوور ٣٠٠ گرام/م² · قۆڵی پان',
  },
  '300 gsm ring-spun jersey · rib cuffs': {
    ar: 'جيرسيه قطني مغزول حلقياً 300 غرام/م² · أساور مضلّعة',
    ckb: 'جێرسی لۆکەی ڕینگ‌سپان ٣٠٠ گرام/م² · مەچەکی ڕیب',
  },
  '310 gsm brushed cotton twill · metal strap clasp': {
    ar: 'تويل قطني ممشط 310 غرام/م² · مشبك حزام معدني',
    ckb: 'تویڵی لۆکەی نەرم ٣١٠ گرام/م² · قوفڵی کانزایی',
  },
  '310 gsm matte tricot · full twin side stripes': {
    ar: 'تريكو مطفي 310 غرام/م² · شريطان جانبيان كاملان',
    ckb: 'تریکۆی مات ٣١٠ گرام/م² · دوو هێڵی لاوەکی تەواو',
  },
  '310 gsm water-repellent nylon twill · ribbed trim': {
    ar: 'تويل نايلون مقاوم للماء 310 غرام/م² · حواف مضلّعة',
    ckb: 'تویڵی نایلۆنی دژەئاو ٣١٠ گرام/م² · لێواری ڕیب',
  },
  '320 gsm matte tricot & twin sleeve stripes · stand zip': {
    ar: 'تريكو مطفي 320 غرام/م² بشريطي أكمام · ياقة مرتفعة بسحّاب',
    ckb: 'تریکۆی مات ٣٢٠ گرام/م² بە هێڵی قۆڵ · یەخەی بەرز بە زنجیر',
  },
  '340 gsm combed cotton twill · pressed crease': {
    ar: 'تويل قطني ممشط 340 غرام/م² · كسرة مكوية',
    ckb: 'تویڵی لۆکەی شانەکراو ٣٤٠ گرام/م² · هێڵی ئوتوکراو',
  },
  '340 gsm worsted wool-blend suiting · notched lapel': {
    ar: 'قماش بدل مزيج صوف 340 غرام/م² · ياقة كلاسيكية',
    ckb: 'قوماشی قاتی تێکەڵەی خوری ٣٤٠ گرام/م² · یەخەی کلاسیک',
  },
  '360 gsm ripstop twill · 3d bellows pockets': {
    ar: 'تويل ريبستوب 360 غرام/م² · جيوب بارزة ثلاثية الأبعاد',
    ckb: 'تویڵی ڕیپستۆپ ٣٦٠ گرام/م² · گیرفانی بەقەبارە',
  },
  '380 gsm french terry · braided drawcord': {
    ar: 'فرنش تيري 380 غرام/م² · رباط مجدول',
    ckb: 'فرێنچ تێری ٣٨٠ گرام/م² · پەتکی ڕستراو',
  },
  '400 gsm brushed cotton fleece · ankle rib': {
    ar: 'فليس قطني ممشط 400 غرام/م² · أسورة كاحل مضلّعة',
    ckb: 'فلیسی لۆکەی نەرم ٤٠٠ گرام/م² · قولاپەی ڕیب',
  },
  '420 gsm looped cotton terry · tied waist belt': {
    ar: 'تيري قطني وبري 420 غرام/م² · حزام خصر',
    ckb: 'تێری لۆکەی نەرم ٤٢٠ گرام/م² · پشتێنی کەمەر',
  },
  '440 gsm heavy loopback fleece · drawstring': {
    ar: 'فليس ثقيل 440 غرام/م² · رباط شد',
    ckb: 'فلیسی ئەستوور ٤٤٠ گرام/م² · پەتکی کەمەر',
  },
  '440 gsm thermal sherpa · high collar': {
    ar: 'شيربا حراري 440 غرام/م² · ياقة عالية',
    ckb: 'شێرپای گەرم ٤٤٠ گرام/م² · یەخەی بەرز',
  },
  '450 gsm french terry · v-gusset & 2×2 rib': {
    ar: 'فرنش تيري 450 غرام/م² · مثلث رقبة وحواف مضلّعة 2×2',
    ckb: 'فرێنچ تێری ٤٥٠ گرام/م² · یەخەی V و ڕیبی ٢×٢',
  },
  '460 gsm brushed cotton fleece · double hood': {
    ar: 'فليس قطني ممشط 460 غرام/م² · قبعة مزدوجة الطبقة',
    ckb: 'فلیسی لۆکەی نەرم ٤٦٠ گرام/م² · کڵاوی دوولایە',
  },
  '480 gsm fleece · metal tooth zipper & split pockets': {
    ar: 'فليس ثقيل 480 غرام/م² · سحّاب معدني وجيبان منفصلان',
    ckb: 'فلیسی ئەستوور ٤٨٠ گرام/م² · زنجیری کانزایی و دوو گیرفان',
  },
  '500 gsm heavy brushed fleece · double hood': {
    ar: 'فليس ممشط ثقيل 500 غرام/م² · قبعة مزدوجة الطبقة',
    ckb: 'فلیسی نەرمی ئەستوور ٥٠٠ گرام/م² · کڵاوی دوولایە',
  },
  '500 gsm merino-rib knit · 4-button placket': {
    ar: 'حياكة مضلّعة صوف ميرينو 500 غرام/م² · 4 أزرار',
    ckb: 'چنراوی ڕیبی مێرینۆ ٥٠٠ گرام/م² · ٤ دوگمە',
  },
  '520 gsm merino-wool rib knit · sleeve zones': {
    ar: 'حياكة مضلّعة صوف ميرينو 520 غرام/م² · قابلة للتخصيص على الأكمام',
    ckb: 'چنراوی ڕیبی خوری مێرینۆ ٥٢٠ گرام/م² · شیاوی چاپی قۆڵ',
  },
  '600 gsm tailored melton wool · notched lapel': {
    ar: 'صوف ميلتون فاخر 600 غرام/م² · ياقة كلاسيكية',
    ckb: 'خوری مێلتۆنی تایبەت ٦٠٠ گرام/م² · یەخەی کلاسیک',
  },
  '600d ballistic polyester · wrap handles & end zips': {
    ar: 'بوليستر باليستي متين 600D · مقابض ملتفة وسحّابات جانبية',
    ckb: 'پۆلیستەری بەهێزی ٦٠٠D · دەسکی تەواو و زنجیری لاوەکی',
  },
  '600d water-resistant coated recycled polyester': {
    ar: 'بوليستر معاد تدويره مقاوم للماء 600D',
    ckb: 'پۆلیستەری دووبارە بەکارهاتووی دژەئاو ٦٠٠D',
  },
  '600d water-resistant ripstop · padded back straps': {
    ar: 'ريبستوب مقاوم للماء 600D · أحزمة ظهر مبطنة',
    ckb: 'ڕیپستۆپی دژەئاو ٦٠٠D · قایشی پشتی نەرم',
  },
  '72% cotton, 28% polyester double-knit tech fleece': {
    ar: 'تيك فليس محبوك مزدوج: 72% قطن، 28% بوليستر',
    ckb: 'تێک فلیسی دوولایە: ٧٢٪ لۆکە، ٢٨٪ پۆلیستەر',
  },
  '80% ring-spun cotton, 20% recycled polyester fleece (320 gsm)': {
    ar: 'فليس 320 غرام/م²: 80% قطن مغزول حلقياً، 20% بوليستر معاد تدويره',
    ckb: 'فلیسی ٣٢٠ گرام/م²: ٨٠٪ لۆکەی ڕینگ‌سپان، ٢٠٪ پۆلیستەر',
  },
  '82% combed cotton · rib ankle & arch support': {
    ar: '82% قطن ممشط · كاحل مضلّع ودعم لقوس القدم',
    ckb: '٨٢٪ لۆکەی شانەکراو · قولاپەی ڕیب و پشتگیری پێ',
  },
  '98% cotton denim, 2% elastane comfort stretch': {
    ar: 'دنيم 98% قطن مع 2% إيلاستين لمرونة مريحة',
    ckb: 'جینز ٩٨٪ لۆکە، ٢٪ ئیلاستین بۆ کشانی ئاسوودە',
  },
  'dense rib-cuff thermal knit · 5-finger fit': {
    ar: 'حياكة حرارية بكف مضلّع كثيف · تصميم 5 أصابع',
    ckb: 'چنراوی گەرم بە مەچەکی ڕیب · شێوازی ٥ پەنجە',
  },
  'engineered mesh upper, eva foam midsole, rubber outsole': {
    ar: 'وجه شبكي مهوّى، نعل أوسط إسفنجي خفيف، ونعل مطاطي',
    ckb: 'سەری تۆڕی هەواگۆڕکێ، ناوەندی نەرمی فۆم و بنی لاستیک',
  },
  'full-grain pebbled leather shell · brushed silver zips': {
    ar: 'جلد طبيعي محبّب فاخر · سحّابات فضية مصقولة',
    ckb: 'چەرمی سروشتی دانەدار · زنجیری زیوی مات',
  },
  'matte crepe polyester blend · fluid drape': {
    ar: 'مزيج كريب بوليستر مطفي · انسيابية أنيقة',
    ckb: 'تێکەڵەی کرێپی پۆلیستەری مات · داکەوتنی نەرم',
  },
  'matte ripstop shell · lofted horizontal baffles': {
    ar: 'طبقة ريبستوب مطفية · حجرات أفقية منفوخة دافئة',
    ckb: 'چینی ڕیپستۆپی مات · بەشە ئاسۆییە گەرمەکان',
  },
  'melton wool + full-grain leather sleeves · striped rib': {
    ar: 'صوف ميلتون مع أكمام جلد طبيعي · حواف مخططة مضلّعة',
    ckb: 'خوری مێلتۆن بە قۆڵی چەرمی سروشتی · لێواری ڕیبی هێڵدار',
  },
  'recycled ripstop nylon shell + thermal poly-fill insulation': {
    ar: 'نايلون ريبستوب معاد تدويره مع حشوة حرارية دافئة',
    ckb: 'نایلۆنی ڕیپستۆپ بە پڕکەرەوەی گەرمی',
  },
  'soft anti-itch acrylic & cotton blend knit': {
    ar: 'حياكة ناعمة من مزيج الأكريليك والقطن لطيفة على البشرة',
    ckb: 'چنراوی نەرمی ئەکرلیک و لۆکە دژی خوران',
  },
  'soft brushed wool-blend knit · fringed hem': {
    ar: 'حياكة ناعمة ممشطة من مزيج الصوف · حافة مهدّبة',
    ckb: 'چنراوی نەرمی تێکەڵەی خوری · لێواری ڕیشدار',
  },
  'tailored twill polyester-wool · knife pleats': {
    ar: 'تويل بوليستر وصوف مفصّل · طيّات حادة أنيقة',
    ckb: 'تویڵی پۆلیستەر و خوری · چینداری ڕێک',
  },
  'thermal ripstop polyester shell · high stand collar': {
    ar: 'طبقة بوليستر ريبستوب حرارية · ياقة مرتفعة',
    ckb: 'چینی پۆلیستەری ڕیپستۆپی گەرم · یەخەی بەرز',
  },

  // === Construction (65) ===
  '6-panel structured curved-brim cap': {
    ar: 'قبعة بـ 6 ألواح مهيكلة وواقٍ منحنٍ',
    ckb: 'کڵاوی ٦ بەشی پتەو بە لێواری چەماوە',
  },
  '7-inch training performance shorts': {
    ar: 'شورت تدريب رياضي بطول 7 إنش',
    ckb: 'شۆرتی ڕاهێنانی وەرزشی ٧ ئینج',
  },
  'above-knee relaxed short': {
    ar: 'شورت مريح فوق الركبة',
    ckb: 'شۆرتی ئاسوودەی سەرووی ئەژنۆ',
  },
  'aero-mesh pitch kit · blank base': {
    ar: 'طقم ملعب بشبك هوائي · قاعدة جاهزة للتخصيص',
    ckb: 'تی‌شێرتی تۆڕی هەواگۆڕکێ · بنەمای سادە',
  },
  'articulated knit winter gloves (pair)': {
    ar: 'قفازات شتوية محبوكة مرنة (زوج)',
    ckb: 'دەستکێشی زستانەی چنراو (جووت)',
  },
  'athletic tricot striped pants': {
    ar: 'بنطال تريكو رياضي مخطط',
    ckb: 'پانتۆڵی تریکۆی وەرزشی هێڵدار',
  },
  'boxy crewneck drop-shoulder sweat': {
    ar: 'سويتشيرت واسع بياقة دائرية وأكتاف منسدلة',
    ckb: 'سویتشێرتی فش بە یەخەی بازنەیی و شانی داکەوتوو',
  },
  'breathable raglan performance tee': {
    ar: 'تيشيرت رياضي مسامي بأكمام راجلان',
    ckb: 'تی‌شێرتی وەرزشی هەواگۆڕکێ بە قۆڵی ڕاگلان',
  },
  'brushed heavyweight overshirt': {
    ar: 'قميص علوي ثقيل ناعم الملمس',
    ckb: 'کراسی سەرەوەی ئەستوور و نەرم',
  },
  'classic mid-rise straight denim': {
    ar: 'جينز كلاسيكي مستقيم بخصر متوسط',
    ckb: 'جینزی کلاسیکی ڕاست بە کەمەری مامناوەند',
  },
  'classic trucker selvedge jacket': {
    ar: 'جاكيت جينز كلاسيكي بقصّة تراكر',
    ckb: 'چاکەتی جینزی کلاسیکی تراکەر',
  },
  'contoured support briefs': {
    ar: 'ملابس داخلية داعمة ومحددة القصّة',
    ckb: 'جلی ژێرەوەی ئاسوودە و گونجاو',
  },
  'coordinated zip top & track pants set': {
    ar: 'طقم متناسق من جاكيت بسحّاب وبنطال تراك',
    ckb: 'سێتی چاکەتی زنجیردار و پانتۆڵی تراک',
  },
  'court mesh knee-length shorts': {
    ar: 'شورت ملاعب شبكي بطول الركبة',
    ckb: 'شۆرتی باسکەی تۆڕی تا ئەژنۆ',
  },
  'cropped rib-neck fitted crew tee': {
    ar: 'تيشيرت قصير ضيق بياقة دائرية مضلّعة',
    ckb: 'تی‌شێرتی کورتی فیت بە یەخەی ڕیب',
  },
  'cushioned ribbed crew socks (pair)': {
    ar: 'جوارب مبطنة مضلّعة بطول الكاحل (زوج)',
    ckb: 'گۆرەوی نەرمی ڕیبکراو (جووت)',
  },
  'down-fill quilted baffle': {
    ar: 'جاكيت مبطن بحجرات عازلة دافئة',
    ckb: 'چاکەتی پافەری گەرمی بەش‌بەش',
  },
  'draped woven knit winter scarf': {
    ar: 'وشاح شتوي منسوج ناعم ومنسدل',
    ckb: 'ملپێچی زستانەی چنراوی نەرم',
  },
  'ergonomic structured everyday daypack': {
    ar: 'حقيبة ظهر يومية مهيكلة ومريحة',
    ckb: 'جانتای پشتی ڕۆژانەی ڕێک و ئاسوودە',
  },
  'extra-boxy heavyweight fleece pullover': {
    ar: 'هودي فليس ثقيل بقصّة واسعة جداً',
    ckb: 'هوودی فلیسی ئەستووری زۆر فش',
  },
  'flat-front tailored twill pants': {
    ar: 'بنطال تويل مفصّل بواجهة مسطحة',
    ckb: 'پانتۆڵی تویڵی ڕێکی پێش‌تەخت',
  },
  'heavy rib crewneck knit': {
    ar: 'كنزة ثقيلة محبوكة مضلّعة بياقة دائرية',
    ckb: 'بلووزی چنراوی ئەستوور بە یەخەی بازنەیی',
  },
  'heavyweight boxy crew tee': {
    ar: 'تيشيرت ثقيل واسع بياقة دائرية',
    ckb: 'تی‌شێرتی ئەستووری فش بە یەخەی بازنەیی',
  },
  'heavyweight drop-shoulder boxy tee': {
    ar: 'تيشيرت ثقيل واسع بأكتاف منسدلة',
    ckb: 'تی‌شێرتی ئەستووری فش بە شانی داکەوتوو',
  },
  'heavyweight full-zip hooded jacket': {
    ar: 'جاكيت هودي ثقيل بسحّاب كامل',
    ckb: 'هوودی زنجیرداری ئەستوور',
  },
  'heavyweight kangaroo pullover': {
    ar: 'هودي ثقيل بجيب أمامي كلاسيكي',
    ckb: 'هوودی ئەستوور بە گیرفانی پێشەوە',
  },
  'heavyweight stacked open-hem': {
    ar: 'بنطال قطني ثقيل بحافة مفتوحة مطوية',
    ckb: 'پانتۆڵی لۆکەی ئەستووری دەمی کراوە',
  },
  'high-waist sculpted everyday leggings': {
    ar: 'ليغينغز يومي منحوت بخصر عالٍ',
    ckb: 'لێگینگی ڕۆژانەی کەمەربەرز',
  },
  'lightweight split-hem training shorts': {
    ar: 'شورت تدريب خفيف بحافة جانبية مشقوقة',
    ckb: 'شۆرتی ڕاهێنانی سووکی لێوارکراوە',
  },
  'lightweight technical hooded shell': {
    ar: 'جاكيت تقني خفيف بقبعة',
    ckb: 'چاکەتی وەرزشی سووک بە کڵاوەوە',
  },
  'long-line lapel trench coat': {
    ar: 'معطف طويل بياقة كلاسيكية',
    ckb: 'پاڵتۆی درێژ بە یەخەی کلاسیک',
  },
  'long-line waterproof storm coat': {
    ar: 'معطف مطر طويل مقاوم للعواصف',
    ckb: 'بارانی درێژی دژەئاو',
  },
  'ma-1 flight rib-collar jacket': {
    ar: 'جاكيت بومبر كلاسيكي بياقة مضلّعة',
    ckb: 'چاکەتی بۆمبەری کلاسیک بە یەخەی ڕیب',
  },
  'matchday stadium raglan kit': {
    ar: 'قميص مباريات بأكمام راجلان رياضية',
    ckb: 'تی‌شێرتی یاری بە قۆڵی ڕاگلان',
  },
  'multi-pocket utility cargo': {
    ar: 'بنطال كارغو عملي متعدد الجيوب',
    ckb: 'پانتۆڵی کارگۆی فرەگیرفان',
  },
  'notched-collar top & lounge pants': {
    ar: 'قميص بياقة مطوية وبنطال منزلي مريح',
    ckb: 'کراسی یەخەدار و پانتۆڵی خەوی ئاسوودە',
  },
  'optical heavyweight long tee': {
    ar: 'تيشيرت كم طويل ثقيل وناصع',
    ckb: 'تی‌شێرتی قۆڵدرێژی ئەستوور',
  },
  'oversized soft lounge nightshirt': {
    ar: 'قميص نوم ناعم وواسع',
    ckb: 'کراسی خەوی نەرم و فش',
  },
  'panelled compression training tights': {
    ar: 'ليغينغز تدريب ضاغط بألواح داعمة',
    ckb: 'لێگینگی کۆمپرێشنی ڕاهێنان',
  },
  'pebbled moto biker jacket': {
    ar: 'جاكيت جلد محبّب بطراز الدرّاجين',
    ckb: 'چاکەتی چەرمی دانەداری ماتۆڕ',
  },
  'plush shawl-collar terry robe': {
    ar: 'روب حمام وثير بياقة شال',
    ckb: 'ڕۆبی گەرماوی نەرم بە یەخەی شاڵ',
  },
  'quilted insulated sleeveless gilet': {
    ar: 'صدرية مبطنة عازلة بدون أكمام',
    ckb: 'هێلەگی زستانەی بێقۆڵ و گەرم',
  },
  'relaxed woven elastic-waist boxers': {
    ar: 'بوكسر منسوج مريح بخصر مطاطي',
    ckb: 'بۆکسەری ئاسوودە بە کەمەری لاستیک',
  },
  'ribbed cuff fisherman knit hat': {
    ar: 'قبعة شتوية محبوكة بحافة مطوية مضلّعة',
    ckb: 'کڵاوی زستانەی چنراو بە لێواری ڕیب',
  },
  'ribbed scoop-neck sleeveless tank': {
    ar: 'تانك توب مضلّع بدون أكمام بياقة دائرية',
    ckb: 'تانک تۆپی بێقۆڵی ڕیبکراو',
  },
  'sculpted bodice & pleated a-line': {
    ar: 'صدر منحوت مع تنورة بطيّات بقصّة واسعة',
    ckb: 'سەرەوەی فیت و خوارەوەی چینداری فراوان',
  },
  'second-skin base layer tee': {
    ar: 'قميص داخلي ضاغط كطبقة ثانية للبشرة',
    ckb: 'تی‌شێرتی ژێرەوەی کۆمپرێشن',
  },
  'selvedge straight 5-pocket denim': {
    ar: 'جينز سيلفيدج مستقيم بـ 5 جيوب',
    ckb: 'جینزی ڕاستی ٥ گیرفان',
  },
  'sherpa quarter-zip pullover': {
    ar: 'بلوفر شيربا دافئ بنصف سحّاب',
    ckb: 'بلووزی شێرپای گەرم بە نیوە زنجیر',
  },
  'single-breasted tailored suit jacket': {
    ar: 'بليزر رسمي مفصّل بصف أزرار واحد',
    ckb: 'بلەیزەری فەرمی بە یەک ڕیز دوگمە',
  },
  'sleeveless court mesh tank': {
    ar: 'قميص كرة سلة شبكي بدون أكمام',
    ckb: 'تی‌شێرتی باسکەی تۆڕی بێقۆڵ',
  },
  'stitched-brim cotton twill hat': {
    ar: 'قبعة باكت من تويل قطني بحافة مخيّطة',
    ckb: 'کڵاوی بەکێتی لۆکەی تویڵ بە لێواری دووراو',
  },
  'stretch tapered slim denim': {
    ar: 'جينز مرن بقصّة ضيقة ومستدقة',
    ckb: 'جینزی کشێنەری تەسک',
  },
  'striped full-zip track jacket': {
    ar: 'جاكيت تراك مخطط بسحّاب كامل',
    ckb: 'چاکەتی تراکی هێڵدار بە زنجیری تەواو',
  },
  'structured duffel carryall bag': {
    ar: 'حقيبة سفر ونادٍ مهيكلة واسعة',
    ckb: 'جانتای جیم و گەشتی ڕێک و فراوان',
  },
  'structured high-waist pleat skirt': {
    ar: 'تنورة بطيّات مهيكلة بخصر عالٍ',
    ckb: 'تەنوورەی چینداری کەمەربەرز',
  },
  'structured knit piqué polo': {
    ar: 'قميص بولو منسوج بيكيه مهيكل',
    ckb: 'کراسی پۆلۆی پیکێی ڕێک',
  },
  'structured spread-collar formal shirt': {
    ar: 'قميص رسمي بياقة عريضة مهيكلة',
    ckb: 'کراسی فەرمی بە یەخەی ڕێک',
  },
  'tailored collared button-down': {
    ar: 'قميص مفصّل بأزرار وياقة كلاسيكية',
    ckb: 'کراسی دوگمەداری ڕێک بە یەخە',
  },
  'tailored relaxed trouser': {
    ar: 'بنطال مفصّل بقصّة مريحة',
    ckb: 'پانتۆڵی ڕێکی ئاسوودە',
  },
  'tailored tapered jersey crew tee': {
    ar: 'تيشيرت جيرسيه مفصّل بياقة دائرية',
    ckb: 'تی‌شێرتی جێرسی فیت بە یەخەی بازنەیی',
  },
  'tapered rib-cuff lounge track': {
    ar: 'بنطال جوغر مريح بأساور كاحل مضلّعة',
    ckb: 'پانتۆڵی جۆگەری نەرم بە مەچەکی قاچی ڕیب',
  },
  'v-neck 4-button knit cardigan': {
    ar: 'كارديغان محبوك بياقة V و4 أزرار',
    ckb: 'کاردیگانی چنراو بە یەخەی V و ٤ دوگمە',
  },
  'wide-leg relaxed 5-pocket denim': {
    ar: 'جينز واسع مريح بـ 5 جيوب',
    ckb: 'جینزی فشی ٥ گیرفان',
  },
  'wool body & pebbled leather sleeves': {
    ar: 'جسم من الصوف مع أكمام من الجلد المحبّب',
    ckb: 'لاشەی خوری بە قۆڵی چەرمی دانەدار',
  },

  // === Fit (69) ===
  '22l everyday commuter capacity.': {
    ar: 'سعة 22 لتراً مناسبة للتنقل اليومي.',
    ckb: 'قەبارەی ٢٢ لیتر گونجاوە بۆ ڕۆژانە.',
  },
  '35l spacious training & weekend duffel.': {
    ar: 'حقيبة واسعة بسعة 35 لتراً للنادي والسفر القصير.',
    ckb: 'جانتای فراوانی ٣٥ لیتر بۆ جیم و گەشت.',
  },
  'athletic youth cut': {
    ar: 'قصّة رياضية مناسبة للأطفال',
    ckb: 'فیتی وەرزشی گونجاو بۆ منداڵان',
  },
  'athletic above-knee length built for free stride.': {
    ar: 'طول رياضي فوق الركبة لحرية الحركة.',
    ckb: 'درێژی سەرووی ئەژنۆ بۆ جووڵەی ئازاد.',
  },
  'athletic regular fit for training and recovery.': {
    ar: 'قصّة رياضية قياسية للتدريب والراحة.',
    ckb: 'فیتی وەرزشی ئاسایی بۆ ڕاهێنان و پشوو.',
  },
  'athletic stadium fit across chest and shoulders across xs–xxl.': {
    ar: 'قصّة رياضية متوازنة عند الصدر والأكتاف لمقاسات XS–XXL.',
    ckb: 'فیتی وەرزشی ڕێک لە سنگ و شاندا بۆ قەبارەی XS–XXL.',
  },
  'balanced modern tailored leg for daily or office wear.': {
    ar: 'ساق مفصّلة عصرية متوازنة للاستخدام اليومي أو المكتبي.',
    ckb: 'قاچی ڕێکی مۆدێرن بۆ ڕۆژانە یان کار.',
  },
  'boxy cropped-proportion torso with generous sleeve volume.': {
    ar: 'قصّة مربعة قصيرة نسبياً مع أكمام واسعة.',
    ckb: 'فیتی چوارگۆشەی کورت بە قۆڵی پان.',
  },
  'boxy heritage fit designed to sit cleanly over hoodies or knitwear.': {
    ar: 'قصّة واسعة كلاسيكية تلائم الارتداء فوق الهودي أو الكنزات.',
    ckb: 'فیتی فشی کلاسیک گونجاوە لەسەر هوودی یان بلووز.',
  },
  'classic straight youth fit': {
    ar: 'قصّة مستقيمة كلاسيكية للأطفال',
    ckb: 'فیتی ڕاستی کلاسیک بۆ منداڵان',
  },
  'classic full-volume bomber silhouette with cinched waist rib.': {
    ar: 'قصّة بومبر واسعة كلاسيكية بخصر مضلّع ملموم.',
    ckb: 'شێوازی بۆمبەری کلاسیک بە کەمەری ڕیبی توند.',
  },
  'clean layering fit over hoodies, knits, or tees.': {
    ar: 'قصّة أنيقة مثالية للارتداء فوق الهودي أو الكنزات أو التيشيرت.',
    ckb: 'فیتی ڕێک بۆ لەبەرکردن لەسەر هوودی، بلووز یان تی‌شێرت.',
  },
  'clean tapered athletic silhouette across xs–xxl.': {
    ar: 'قصّة رياضية مستدقة وأنيقة لمقاسات XS–XXL.',
    ckb: 'فیتی وەرزشی تەسکبووەوە بۆ قەبارەی XS–XXL.',
  },
  'close fitted cut from thigh to narrow ankle.': {
    ar: 'قصّة ضيقة متناسقة من الفخذ حتى الكاحل.',
    ckb: 'فیتی تەسک لە ڕانەوە تا قولاپە.',
  },
  'close tailored fit through chest and waist across xs–xxl.': {
    ar: 'قصّة ضيقة مفصّلة عند الصدر والخصر لمقاسات XS–XXL.',
    ckb: 'فیتی تەسک و ڕێک لە سنگ و کەمەردا بۆ قەبارەی XS–XXL.',
  },
  'crisp tailored silhouette; true to collar and chest measurement.': {
    ar: 'قصّة رسمية دقيقة مطابقة لمقاس الياقة والصدر.',
    ckb: 'فیتی فەرمی ڕێک بەپێی پێوانەی یەخە و سنگ.',
  },
  'cropped above waist with a balanced regular shoulder.': {
    ar: 'قصّة قصيرة فوق الخصر مع أكتاف متوازنة قياسية.',
    ckb: 'کورت سەرووی کەمەر بە شانی ئاسایی ڕێک.',
  },
  'easy relaxed drape built for sleep comfort.': {
    ar: 'انسدال مريح وواسع لنوم هانئ.',
    ckb: 'فیتی ئاسوودە و فش بۆ خەوی باش.',
  },
  'fitted bodice transitioning into a flared a-line drape.': {
    ar: 'صدر ضيق متناسق يتسع بانسيابية للأسفل.',
    ckb: 'سەرەوەی تەسک کە بەرەو خوارەوە فراوان دەبێت.',
  },
  'flexible stretch-knit grip across sizes.': {
    ar: 'قبضة مرنة ومطاطية مريحة لجميع المقاسات.',
    ckb: 'چنراوی کشێنەر و گونجاو بۆ هەموو قەبارەکان.',
  },
  'generous boxy oversized silhouette across xs–xxl.': {
    ar: 'قصّة أوفرسايز واسعة ومريحة لمقاسات XS–XXL.',
    ckb: 'فیتی ئۆڤەرسایزی فش بۆ قەبارەی XS–XXL.',
  },
  'generous insulated volume; choose regular size for layering.': {
    ar: 'قصّة دافئة رحبة؛ اختر مقاسك المعتاد للارتداء فوق الطبقات.',
    ckb: 'فیتی گەرمی فراوان؛ قەبارەی ئاسایی خۆت هەڵبژێرە.',
  },
  'generous knee-length wrap fit across xs–xxl.': {
    ar: 'قصّة التفاف واسعة بطول الركبة لمقاسات XS–XXL.',
    ckb: 'فیتی فراوان تا ئەژنۆ بۆ قەبارەی XS–XXL.',
  },
  'generous wrap length with clean symmetrical drape.': {
    ar: 'طول التفاف واسع بانسدال متناسق وأنيق.',
    ckb: 'درێژی فراوان بە داکەوتنێکی ڕێک.',
  },
  'high-rise structured waistband with crisp a-line flare.': {
    ar: 'خصر عالٍ مهيكل مع اتساع أنيق للأسفل.',
    ckb: 'کەمەری بەرزی ڕێک بە فراوانبوونی خوارەوە.',
  },
  'high-stretch comfortable knit': {
    ar: 'حياكة مريحة عالية المرونة',
    ckb: 'چنراوی ئاسوودەی زۆر کشێنەر',
  },
  'high-stretch comfortable knit crown.': {
    ar: 'تاج محبوك مريح وعالي المرونة.',
    ckb: 'سەری چنراوی ئاسوودە و زۆر کشێنەر.',
  },
  'locked-in high-rise compression fit.': {
    ar: 'قصّة ضاغطة ثابتة بخصر عالٍ.',
    ckb: 'فیتی کۆمپرێشنی جێگیر بە کەمەری بەرز.',
  },
  'long relaxed nightshirt silhouette across xs–xxl.': {
    ar: 'قصّة قميص نوم طويل ومريح لمقاسات XS–XXL.',
    ckb: 'فیتی کراسی خەوی درێژ و ئاسوودە بۆ قەبارەی XS–XXL.',
  },
  'long-line protective drape sized to layer over outerwear.': {
    ar: 'قصّة طويلة واقية مصممة للارتداء فوق الملابس الخارجية.',
    ckb: 'فیتی درێژی پارێزەر بۆ لەبەرکردن لەسەر جلەکانی تر.',
  },
  'matched athletic ensemble across xs–xxl.': {
    ar: 'طقم رياضي متناسق لمقاسات XS–XXL.',
    ckb: 'سێتی وەرزشی هاوشێوە بۆ قەبارەی XS–XXL.',
  },
  'mid-rise straight leg from hip through ankle.': {
    ar: 'خصر متوسط وساق مستقيمة من الورك حتى الكاحل.',
    ckb: 'کەمەری مامناوەند و قاچی ڕاست تا قولاپە.',
  },
  'modern mid-thigh athletic cut across xs–xxl.': {
    ar: 'قصّة رياضية عصرية بطول منتصف الفخذ لمقاسات XS–XXL.',
    ckb: 'فیتی وەرزشی مۆدێرن تا ناوەڕاستی ڕان بۆ قەبارەی XS–XXL.',
  },
  'oversized atelier block with structured waist ribbing.': {
    ar: 'قصّة أوفرسايز واسعة مع حافة خصر مضلّعة متماسكة.',
    ckb: 'فیتی ئۆڤەرسایز بە کەمەری ڕیبی پتەو.',
  },
  'relaxed everyday youth fit': {
    ar: 'قصّة يومية مريحة للأطفال',
    ckb: 'فیتی ڕۆژانەی ئاسوودە بۆ منداڵان',
  },
  'relaxed above-knee length with adjustable elastic waist.': {
    ar: 'طول مريح فوق الركبة مع خصر مطاطي قابل للتعديل.',
    ckb: 'درێژی سەرووی ئەژنۆ بە کەمەری لاستیکی ڕێکخراو.',
  },
  'relaxed active shell designed to glide over midlayers.': {
    ar: 'قصّة رياضية مريحة تنساب بسهولة فوق الطبقات الوسطى.',
    ckb: 'فیتی وەرزشی ئاسوودە گونجاو لەسەر جلی ناوەڕاست.',
  },
  'relaxed boxy torso with true-to-size shoulder drop across xs–xxl.': {
    ar: 'قصّة مريحة واسعة مع أكتاف منسدلة بالمقاس الحقيقي لـ XS–XXL.',
    ckb: 'فیتی ئاسوودە بە شانی داکەوتووی قەبارەی ڕاست بۆ XS–XXL.',
  },
  'relaxed classic knit fit that settles naturally across the shoulders.': {
    ar: 'قصّة محبوكة كلاسيكية مريحة تستقر بطبيعية على الأكتاف.',
    ckb: 'فیتی کلاسیکی ئاسوودە کە بەسروشتی لەسەر شان دادەنیشێت.',
  },
  'relaxed crown drape with balanced 360° brim.': {
    ar: 'قصّة مريحة مع حافة دائرية متوازنة.',
    ckb: 'شێوازی ئاسوودە بە لێواری بازنەیی هاوسەنگ.',
  },
  'relaxed knee-length basketball drape across xs–xxl.': {
    ar: 'قصّة كرة سلة مريحة بطول الركبة لمقاسات XS–XXL.',
    ckb: 'فیتی باسکەی ئاسوودە تا ئەژنۆ بۆ قەبارەی XS–XXL.',
  },
  'relaxed knit drape across shoulders with ribbed waist trim.': {
    ar: 'قصّة محبوكة مريحة عند الأكتاف مع حافة خصر مضلّعة.',
    ckb: 'فیتی ئاسوودەی چنراو لە شاندا بە کەمەری ڕیب.',
  },
  'relaxed low-to-mid rise with wide stacked ankle hem.': {
    ar: 'خصر منخفض إلى متوسط مع ساق واسعة مطوية عند الكاحل.',
    ckb: 'کەمەری نزم تا مامناوەند بە قاچی پان و چیندار لە قولاپە.',
  },
  'relaxed mid-thigh woven boxer fit.': {
    ar: 'قصّة بوكسر منسوج مريح بطول منتصف الفخذ.',
    ckb: 'فیتی بۆکسەری ئاسوودە تا ناوەڕاستی ڕان.',
  },
  'relaxed outdoor fit with elastic-bound hem and cuffs.': {
    ar: 'قصّة مريحة للاستخدام الخارجي مع حافة وأساور مطاطية.',
    ckb: 'فیتی ئاسوودە بۆ دەرەوە بە لێوار و مەچەکی لاستیک.',
  },
  'relaxed overshirt cut suited for solo wear or tee layering.': {
    ar: 'قصّة قميص علوي مريحة مناسبة للارتداء منفرداً أو فوق تيشيرت.',
    ckb: 'فیتی کراسی سەرەوە گونجاو بەتەنیا یان لەسەر تی‌شێرت.',
  },
  'relaxed sleeveless court cut across xs–xxl.': {
    ar: 'قصّة كرة سلة مريحة بدون أكمام لمقاسات XS–XXL.',
    ckb: 'فیتی باسکەی بێقۆڵی ئاسوودە بۆ قەبارەی XS–XXL.',
  },
  'relaxed straight lounge block with open stacked hem.': {
    ar: 'قصّة منزلية مستقيمة مريحة بحافة مفتوحة مطوية.',
    ckb: 'فیتی ڕاستی ئاسوودە بە دەمی کراوە.',
  },
  'relaxed straight-wide utility silhouette.': {
    ar: 'قصّة عملية مستقيمة وواسعة مريحة.',
    ckb: 'فیتی کارگۆی ڕاست و فراوان.',
  },
  'relaxed tailored leg with clean break at the shoe.': {
    ar: 'ساق مفصّلة مريحة تستقر بأناقة عند الحذاء.',
    ckb: 'قاچی ڕێکی ئاسوودە لەسەر پێڵاو.',
  },
  'second-skin contoured fit with supportive high rise.': {
    ar: 'قصّة محكمة ومحددة للجسم بخصر عالٍ داعم.',
    ckb: 'فیتی تەسکی پشتگیر بە کەمەری بەرز.',
  },
  'slightly boxy street cut with structured wrist cuffs.': {
    ar: 'قصّة عصرية واسعة قليلاً مع أساور معصم متماسكة.',
    ckb: 'فیتی کەمێک فش بە مەچەکی ڕێک.',
  },
  'snug athletic compression fit across xs–xxl.': {
    ar: 'قصّة رياضية ضاغطة محكمة لمقاسات XS–XXL.',
    ckb: 'فیتی کۆمپرێشنی وەرزشی بۆ قەبارەی XS–XXL.',
  },
  'streamlined athletic pitch fit across xs–xxl.': {
    ar: 'قصّة ملاعب رياضية انسيابية لمقاسات XS–XXL.',
    ckb: 'فیتی وەرزشی تۆپی پێ بۆ قەبارەی XS–XXL.',
  },
  'streamlined athletic tank drape with tapered shoulder straps across xs–xxl.': {
    ar: 'قصّة تانك رياضي انسيابية بأحزمة كتف متوازنة لمقاسات XS–XXL.',
    ckb: 'فیتی تانک تۆپی وەرزشی بۆ قەبارەی XS–XXL.',
  },
  'structured boxy cut with room for midweight layering underneath.': {
    ar: 'قصّة مربعة متماسكة تسمح بارتداء طبقة متوسطة أسفلها.',
    ckb: 'فیتی چوارگۆشەی ڕێک بە جێگا بۆ جلی ژێرەوە.',
  },
  'structured tailored torso with tapered sleeves.': {
    ar: 'قصّة مفصّلة متماسكة مع أكمام مستدقة أنيقة.',
    ckb: 'فیتی ڕێک بە قۆڵی تەسکبووەوە.',
  },
  'structured track cut with ribbed hem and cuffs across xs–xxl.': {
    ar: 'قصّة تراك متماسكة بحافة وأساور مضلّعة لمقاسات XS–XXL.',
    ckb: 'فیتی تراکی ڕێک بە لێوار و مەچەکی ڕیب بۆ قەبارەی XS–XXL.',
  },
  'supportive contoured fit across xs–xxl.': {
    ar: 'قصّة داعمة ومحددة لمقاسات XS–XXL.',
    ckb: 'فیتی پشتگیر و گونجاو بۆ قەبارەی XS–XXL.',
  },
  'tailored athletic shoulder with clean straight hem; size up for looser drape.': {
    ar: 'أكتاف رياضية مفصّلة بحافة مستقيمة؛ اختر مقاساً أكبر لقصّة أوسع.',
    ckb: 'شانی وەرزشی ڕێک؛ قەبارەیەکی گەورەتر هەڵبژێرە بۆ فیتی فشتر.',
  },
  'tailored long-line cut designed to clear knitwear and blazers.': {
    ar: 'قصّة طويلة مفصّلة مصممة فوق الكنزات والبليزرات.',
    ckb: 'فیتی درێژی ڕێک بۆ لەبەرکردن لەسەر بلووز و بلەیزەر.',
  },
  'tailored modern architectural fit across xs–xxl.': {
    ar: 'قصّة عصرية مفصّلة لمقاسات XS–XXL.',
    ckb: 'فیتی مۆدێرنی ڕێک بۆ قەبارەی XS–XXL.',
  },
  'tailored slim-regular drape across xs–xxl.': {
    ar: 'قصّة ضيقة إلى قياسية مفصّلة لمقاسات XS–XXL.',
    ckb: 'فیتی سلیم بۆ ئاسایی بۆ قەبارەی XS–XXL.',
  },
  'tapered through the calf with secure ankle ribbing.': {
    ar: 'مستدق عند الساق مع أسورة كاحل مضلّعة ثابتة.',
    ckb: 'تەسک لە قاچدا بە مەچەکی ڕیبی جێگیر.',
  },
  'true straight leg with clean break at the footwear.': {
    ar: 'ساق مستقيمة تماماً تستقر بأناقة فوق الحذاء.',
    ckb: 'قاچی ڕاستی تەواو لەسەر پێڵاو.',
  },
  'true-to-size boxy trucker block across xs–xxl.': {
    ar: 'قصّة تراكر واسعة بالمقاس الحقيقي لمقاسات XS–XXL.',
    ckb: 'فیتی تراکەری فش بە قەبارەی ڕاست بۆ XS–XXL.',
  },
  'ultra-relaxed boxy drape designed for layered streetwear.': {
    ar: 'قصّة واسعة جداً ومريحة مناسبة لتنسيق الطبقات العصرية.',
    ckb: 'فیتی زۆر فش و ئاسوودە بۆ ستایلی ڕۆژانە.',
  },
  'universal adjustable fit (one size — xs–xxl selectable for orders).': {
    ar: 'مقاس موحّد قابل للتعديل (متاح اختيار XS–XXL للطلبات).',
    ckb: 'قەبارەی گشتی ڕێکخراو (دەکرێت XS–XXL هەڵبژێردرێت).',
  },
  'universal crew height across all sizes.': {
    ar: 'طول كلاسيكي موحّد مناسب لجميع المقاسات.',
    ckb: 'درێژی کلاسیکی گونجاو بۆ هەموو قەبارەکان.',
  },

  // === Kids & Additional Specs ===
  '4–12 years': { ar: '4–12 سنة', ckb: '٤–١٢ ساڵ' },
  '4–14 years': { ar: '4–14 سنة', ckb: '٤–١٤ ساڵ' },
  'youth us 1y–6y': { ar: 'أطفال مقاس 1Y–6Y', ckb: 'منداڵان قەبارەی 1Y–6Y' },
  '320 gsm brushed fleece': { ar: 'فليس ممشط 320 غرام/م²', ckb: 'فلیسی نەرم ٣٢٠ گرام/م²' },
  'cord-free double-lined hood': { ar: 'قبعة مزدوجة البطانة بدون أربطة للأمان', ckb: 'کڵاوی دوولایە بێ پەتک بۆ سەلامەتی' },
  'hand wash cold, lay flat to dry': { ar: 'غسيل يدوي بماء بارد وتجفيف مسطّح', ckb: 'شۆردنی دەستی بە ئاوی سارد و وشککردنەوەی تەخت' },
  'machine wash cold': { ar: 'غسيل بالغسالة بماء بارد', ckb: 'شۆردن بە ئاوی سارد لە ئامێر' },
  'machine wash cold inside out': { ar: 'غسيل بماء بارد مع قلب القطعة للداخل', ckb: 'شۆردن بە ئاوی سارد بە هەڵگەڕاوەیی' },
  'machine wash cold with like colors': { ar: 'غسيل بماء بارد مع الألوان المشابهة', ckb: 'شۆردن بە ئاوی سارد لەگەڵ ڕەنگی هاوشێوە' },
  'machine wash cold, hang dry': { ar: 'غسيل بماء بارد وتجفيف بالتعليق', ckb: 'شۆردن بە ئاوی سارد و هەڵواسین بۆ وشکبوون' },
  'machine wash gentle, tumble dry low': { ar: 'غسيل لطيف وتجفيف بدرجة حرارة منخفضة', ckb: 'شۆردنی نەرم و وشککردنەوە بە گەرمی کەم' },
  'quick-dry machine wash cold': { ar: 'غسيل بماء بارد وسريع الجفاف', ckb: 'شۆردنی سارد و زوووشکبوون' },
  'spot clean with mild soap': { ar: 'تنظيف البقع فقط بصابون لطيف', ckb: 'پاککردنەوەی پەڵە بە سابوونی نەرم' },
  'wipe clean with damp cloth': { ar: 'تنظيف بالمسح بقطعة قماش رطبة', ckb: 'سڕین بە پارچەیەکی شێدار' },
  '1 ribbed beanie + 1 pair of mittens': { ar: 'قبعة مضلّعة واحدة + زوج قفازات', ckb: '١ کڵاوی ڕیب + ١ جووت دەستکێش' },
  'short-sleeve match jersey + shorts': { ar: 'قميص مباريات كم قصير + شورت', ckb: 'تی‌شێرتی قۆڵکورتی یاری + شۆرت' },
  'sleeveless jersey + matching shorts': { ar: 'قميص بدون أكمام + شورت متناسق', ckb: 'تی‌شێرتی بێقۆڵ + شۆرتی هاوشێوە' },
  'full micro-perforated side panels': { ar: 'ألواح جانبية مثقّبة بالكامل للتهوية', ckb: 'لاوەکانی کون‌کون بۆ هەواگۆڕکێ' },
  'covered elastic with interior drawcord': { ar: 'خصر مطاطي مغطى برباط داخلي', ckb: 'کەمەری لاستیکی داپۆشراو بە پەتکی ناوەوە' },
  'soft elastic with drawcord': { ar: 'خصر مطاطي ناعم مع رباط شد', ckb: 'کەمەری لاستیکی نەرم بە پەتک' },
  'chafe-free flatlock shoulder seams': { ar: 'درزات كتف مسطحة تمنع الاحتكاك', ckb: 'دوورینی تەختی شان دژی بریندارکردن' },
  'tag-free ribbed crewneck': { ar: 'ياقة دائرية مضلّعة بدون بطاقة داخلية مزعجة', ckb: 'یەخەی بازنەیی ڕیب بێ تاگی ناوەوە' },
  'water-based soft-hand graphic ink': { ar: 'حبر طباعة مائي ناعم الملمس', ckb: 'مەرەکەبی چاپی ئاوی نەرم' },
  'water-resistant dwr outer coating': { ar: 'طبقة خارجية طاردة للماء', ckb: 'چینی دەرەوەی دژەئاو' },
  'full zip with chin guard': { ar: 'سحّاب كامل مع واقٍ للذقن', ckb: 'زنجیری تەواو بە پارێزەری چەناگە' },
  '2 deep front seam pockets': { ar: 'جيبان أماميان عميقان', ckb: 'دوو گیرفانی قووڵی پێشەوە' },
  '2 zippered side hand pockets': { ar: 'جيبان جانبيان بسحّاب', ckb: 'دوو گیرفانی لاوەکی بە زنجیر' },
  'front bib pocket + 4 utility pockets': { ar: 'جيب صدري أمامي + 4 جيوب عملية', ckb: 'گیرفانی سنگ + ٤ گیرفانی تر' },
  'ultra-lightweight flexible build': { ar: 'تصميم خفيف جداً ومرن', ckb: 'پێکهاتەی زۆر سووک و نەرم' },
  'non-marking multi-surface grip': { ar: 'نعل ثابت لا يترك أثراً على مختلف الأسطح', ckb: 'بنی جێگیر کە شوێنەوار بەجێناهێڵێت' },
  'padded breathable collar': { ar: 'بطانة كاحل مبطنة ومهوّاة', ckb: 'ناوپۆشی نەرم و هەواگۆڕکێ' },
  'soft brushed interior cuff': { ar: 'أسورة داخلية ناعمة وممشطة', ckb: 'مەچەکی ناوەوەی نەرم' },
  'tapered athletic ankle cuffs': { ar: 'أساور كاحل رياضية مستدقة', ckb: 'مەچەکی قاچی وەرزشی تەسک' },
  'rust-resistant silver buckle clasps': { ar: 'مشابك فضية مقاومة للصدأ', ckb: 'قوفڵی زیوی دژەژەنگ' },
  'adjustable shoulder straps for growth': { ar: 'أحزمة كتف قابلة للتعديل مع نمو الطفل', ckb: 'قایشی شانی ڕێکخراو بۆ گەشەکردن' },
  '18 liters': { ar: '18 لتراً', ckb: '١٨ لیتر' },
  '40 × 28 × 14 cm': { ar: '40 × 28 × 14 سم', ckb: '٤٠ × ٢٨ × ١٤ سم' },
  'contoured breathable mesh back panel': { ar: 'ظهر مريح بشبك مهوّى', ckb: 'پشتی تۆڕی هەواگۆڕکێ و ئاسوودە' },
  'fits notebooks, lunchbox & water bottle': { ar: 'تتسع للدفاتر وعلبة الطعام وزجاجة الماء', ckb: 'جێگای دەفتەر، قاپ و بتڵی ئاو دەبێتەوە' },
};

export function localizeProductSpecValue(value: string, locale: LocaleCode): string {
  if (locale === 'en') return value;
  const normalized = value.trim().toLowerCase().replace(/\s+/g, ' ');
  const hit = SPEC_VALUE_MAP[normalized];
  return hit ? hit[locale] : value;
}
