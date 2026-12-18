// The site's own words in Arabic or English (titles, artists and notes are never changed). The page is written in English;
// elements marked data-t (text), data-t-ph (placeholder) and data-t-label (aria-label) are translated from the table below,
// and so is every T('…') in the scripts. Arabic turns the page right to left. tests/i18n.test.js finds any English left
// without its Arabic.
(function () {
  const KEY = 'samai-lang';
  let lang = localStorage.getItem(KEY) || (/^ar\b/i.test(navigator.language) ? 'ar' : 'en');
  const AR = {};
  const T = (en, vars) => {
    let s = lang === 'ar' && AR[en] ? AR[en] : en;
    if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
    return s;
  };
  // Counts: "1 album", "2 albums"; Arabic needs its own forms (ألبوم واحد، ألبومان، 3 ألبومات، 11 ألبومًا).
  const N = (n, one, many, ar) => {
    if (lang !== 'ar' || !ar) return `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
    const [w1, w2, w3, w11] = ar, f = n.toLocaleString('ar-EG');
    if (n === 0) return `${f} ${w3}`;
    if (n === 1) return w1;
    if (n === 2) return w2;
    const m = n % 100;
    return m >= 3 && m <= 10 ? `${f} ${w3}` : `${f} ${w11}`;
  };
  const num = n => lang === 'ar' ? Number(n).toLocaleString('ar-EG') : Number(n).toLocaleString('en');

  function apply(root = document) {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    root.querySelectorAll('[data-t]').forEach(el => {
      if (!el.dataset.en) el.dataset.en = el.textContent.trim().replace(/\s+/g, ' ');
      el.textContent = T(el.dataset.en);
    });
    root.querySelectorAll('[data-t-ph]').forEach(el => {
      if (!el.dataset.enPh) el.dataset.enPh = el.placeholder;
      el.placeholder = T(el.dataset.enPh);
    });
    root.querySelectorAll('[data-t-label]').forEach(el => {
      if (!el.dataset.enLabel) el.dataset.enLabel = el.getAttribute('aria-label');
      el.setAttribute('aria-label', T(el.dataset.enLabel));
      if (el.title) el.title = T(el.dataset.enLabel);
    });
  }
  function set(l) { lang = l; localStorage.setItem(KEY, l); apply(); dispatchEvent(new Event('langchange')); }

  window.I18N = { T, N, num, apply, set, AR, get lang() { return lang; } };
  window.T = T;

  Object.assign(AR, {
    "Samā'ī": 'سماعي', "Samā'ī, top of the page": 'سماعي، أعلى الصفحة', 'Add': 'أضف', 'More': 'المزيد', 'Search': 'بحث',
    'Do I have it? Search songs, albums, reciters, surahs…': 'هل عندي؟ ابحث في الأغاني والألبومات والقراء والسور…',
    'Import audio files': 'استيراد ملفات صوتية', 'Import a folder': 'استيراد مجلد', 'Add a link to an audio file': 'إضافة رابط لملف صوتي',
    'Add a list to listen to later': 'إضافة قائمة للاستماع لاحقًا', 'Up next': 'التالي', 'Reports': 'تقارير',
    'Save a backup file': 'حفظ نسخة احتياطية', 'Restore from a backup': 'استرجاع من نسخة احتياطية', 'Add sample albums': 'إضافة ألبومات تجريبية',
    'Remove sample albums': 'حذف الألبومات التجريبية', 'Install the app': 'تثبيت التطبيق', 'App and offline': 'التطبيق ودون اتصال', 'About and credits': 'عن الموقع والشكر',
    'Most loved': 'الأحب إليّ', 'drag the shelf, or click a case': 'اسحب الرف أو انقر علبة', 'swipe the shelf, or tap a case': 'اسحب الرف أو المس علبة',
    'Most loved shelf. Left and right arrows browse; Enter opens the album, Escape closes it.': 'رف الأحب إليّ. الأسهم للتصفح، Enter يفتح الألبوم، Escape يغلقه.',
    'Open the album': 'افتح الألبوم', 'Your most loved albums, anasheed and reciters stand here.': 'هنا تقف ألبوماتك وأناشيدك وقراؤك الأحب إليك.',
    'Press ♥ on anything you love to put it on the shelf.': 'اضغط ♥ على ما تحبه ليوضع على الرف.',
    'Browse': 'تصفح', 'Open': 'افتح', 'Close': 'إغلاق', 'Sections': 'الأقسام', 'Songs & music': 'أغانٍ وموسيقى', 'Anasheed': 'أناشيد', 'Quran': 'القرآن',
    'To listen': 'للاستماع', 'Now playing': 'يُعزف الآن', 'Nothing playing': 'لا شيء يُعزف', 'Reciting now': 'يُتلى الآن',
    'Your own record shop. Every album you have, ready to spin.': 'متجر أسطواناتك. كل ألبوم عندك جاهز للدوران.',
    'Show': 'اعرض', 'All': 'الكل', 'Songs': 'أغانٍ', 'Music': 'موسيقى', 'Sort': 'الترتيب', 'Newest first': 'الأحدث أولًا', 'By artist': 'حسب الفنان',
    'By title': 'حسب العنوان', 'By year': 'حسب السنة', 'Most played': 'الأكثر سماعًا', 'Import songs': 'استيراد أغانٍ', 'Import music': 'استيراد موسيقى',
    'No albums yet. Import audio files, or add the sample albums from More.': 'لا ألبومات بعد. استورد ملفات صوتية، أو أضف الألبومات التجريبية من «المزيد».',
    'Islamic songs on tape, the way they used to be passed around.': 'الأناشيد على شرائط، كما كنا نتبادلها.', 'Import anasheed': 'استيراد أناشيد',
    'Put a tape in': 'ضع شريطًا', 'Play': 'تشغيل', 'Pause': 'إيقاف مؤقت', 'Rewind; hold to wind back': 'ترجيع؛ اضغط مطولًا للف للخلف', 'Stop': 'إيقاف',
    'Fast forward; hold to wind on': 'تقديم؛ اضغط مطولًا للف للأمام', 'No tapes yet. Import anasheed to fill the rack.': 'لا شرائط بعد. استورد أناشيد لتملأ الرف.',
    'Listen · memorize · keep it with you': 'استمع · احفظ · واحمله معك', 'Reciter': 'القارئ', 'Recitation': 'الرواية',
    'Put this reciter on the Most loved shelf': 'ضع هذا القارئ على رف الأحب إليّ', 'Repeat the surah': 'كرر السورة', 'Download all for offline': 'تنزيل الكل للاستماع دون اتصال',
    'Memorization': 'الحفظ', 'Memorized': 'محفوظة', 'Learning': 'أحفظها', 'Revising': 'أراجعها', 'Find a surah: name or number': 'ابحث عن سورة: اسمها أو رقمها',
    'Find a surah': 'ابحث عن سورة', 'Saved offline': 'محفوظة دون اتصال',
    'Songs, albums and anasheed you want to find, hear or download.': 'أغانٍ وألبومات وأناشيد تريد أن تجدها أو تسمعها أو تنزلها.', 'Add a list': 'أضف قائمة',
    "Nothing waiting. Search for something you don't have and add it here.": 'لا شيء ينتظر. ابحث عن شيء ليس عندك وأضفه هنا.',
    'What you listen to, and how much.': 'ماذا تسمع، وكم تسمع.',
    "Samā'ī keeps everything in this browser. Save a backup file from More now and then.": 'يحفظ سماعي كل شيء في هذا المتصفح. احفظ نسخة احتياطية من «المزيد» بين حين وآخر.',
    'Built on': 'مبني على', 'Quran recitations from': 'التلاوات من',
    'Open the player': 'افتح المشغل', 'Previous': 'السابق', 'Next': 'التالي', 'Position': 'الموضع', 'Shuffle': 'خلط', 'Repeat': 'تكرار', 'Speed': 'السرعة',
    'Sleep timer': 'مؤقت النوم', 'Volume': 'مستوى الصوت', 'Back to the shop': 'عودة إلى المتجر', 'Play the record': 'شغّل الأسطوانة', 'Next album': 'الألبوم التالي',
    'Previous album': 'الألبوم السابق', 'Back to the album': 'عودة إلى الألبوم', 'Other side': 'الوجه الآخر', 'Play or stop': 'تشغيل أو إيقاف', 'Room': 'المكان',
    'Straight': 'بلا صدى', 'Acoustic room': 'غرفة صوتية', 'Cathedral': 'قاعة كبيرة', 'Stadium': 'ملعب', 'Vinyl crackle': 'خشخشة الأسطوانة',
    'Album': 'ألبوم', 'Cover picture': 'صورة الغلاف', 'No picture': 'بلا صورة', 'Kind': 'النوع', 'Title': 'العنوان', 'Artist': 'الفنان', 'Year': 'السنة', 'Genre': 'اللون',
    'Lists': 'القوائم', 'I have it': 'عندي', 'Links (one per line: name - address)': 'روابط (رابط في كل سطر: الاسم - العنوان)', 'Notes': 'ملاحظات', 'Tracks': 'المقاطع',
    'Add audio files': 'أضف ملفات صوتية', 'Add a link': 'أضف رابطًا', 'Delete': 'حذف', 'Cancel': 'إلغاء', 'Save': 'حفظ', 'Import audio': 'استيراد صوتيات',
    'Files stay in this browser, so they play without internet. Tags (title, artist, album, cover) are read from MP3 files; other files are named from their file names.':
      'تبقى الملفات في هذا المتصفح فتعمل دون إنترنت. تُقرأ البيانات (العنوان والفنان والألبوم والغلاف) من ملفات MP3، وتُسمى الملفات الأخرى بأسمائها.',
    'They are': 'وهي', 'Put them on the Most loved shelf': 'ضعها على رف الأحب إليّ', 'Drop audio files or a folder here': 'أفلت الملفات الصوتية أو مجلدًا هنا',
    'Choose files': 'اختر ملفات', 'Choose a folder': 'اختر مجلدًا', 'One per line: title - artist. Columns pasted from Excel work too.': 'واحد في كل سطر: العنوان - الفنان. ويصلح اللصق من أعمدة Excel.',
    'A direct link to an audio file (.mp3, .m4a…) plays here. A page (YouTube, Spotify, Anghami) is kept as a link to open.':
      'الرابط المباشر لملف صوتي (.mp3 و.m4a…) يعمل هنا. أما صفحة (يوتيوب، سبوتيفاي، أنغامي) فتُحفظ رابطًا يُفتح.',
    'Address': 'العنوان', 'Clear': 'مسح', 'Done': 'تم', "Install Samā'ī": 'ثبّت سماعي', 'Install': 'تثبيت', 'Save for offline now': 'احفظ للاستخدام دون اتصال الآن',
    "Samā'ī installs like an app on a phone or computer, opens without internet, and plays in the background with lock-screen controls.":
      'يُثبَّت سماعي كتطبيق على الهاتف أو الحاسوب، ويفتح دون إنترنت، ويعمل في الخلفية مع أزرار التحكم على شاشة القفل.',
  });
  // Messages the scripts show.
  Object.assign(AR, {
    "Not marked": "غير محددة",
    "Nothing to play in “{t}” yet. Add its audio files.": "لا شيء لتشغيله في «{t}» بعد. أضف ملفاته الصوتية.",
    "Add files": "أضف ملفات",
    "On the Most loved shelf.": "على رف الأحب إليّ.",
    "Taken off the shelf.": "أُنزل عن الرف.",
    "Edit": "تعديل",
    "Added to Up next.": "أضيف إلى «التالي».",
    "Undo": "تراجع",
    "Yes, you have it.": "نعم، هو عندك.",
    "It’s on your To listen list.": "إنه في قائمة «للاستماع».",
    "Not exactly. Close matches:": "ليس تمامًا. أقرب النتائج:",
    "No, it isn’t here.": "لا، ليس هنا.",
    "Add “{t}” to To listen": "أضف «{t}» إلى «للاستماع»",
    "Already here.": "موجود بالفعل.",
    "New album": "ألبوم جديد",
    "new file": "ملف جديد",
    "file": "ملف",
    "link": "رابط",
    "Move up": "انقل لأعلى",
    "Remove": "احذف",
    "Address of an audio file (https://…)": "عنوان ملف صوتي (https://…)",
    "Link": "رابط",
    "That picture couldn’t be read.": "تعذرت قراءة هذه الصورة.",
    "Delete “{t}” and its stored audio files? This can’t be undone.": "حذف «{t}» وملفاته الصوتية المحفوظة؟ لا يمكن التراجع عن ذلك.",
    "Deleted.": "حُذف.",
    "Saved.": "حُفظ.",
    "No audio files there.": "لا ملفات صوتية هناك.",
    "Singles": "أغانٍ منفردة",
    "Reading {n} of {all}…": "قراءة {n} من {all}…",
    "Saving {n} of {all}…": "حفظ {n} من {all}…",
    "Added {n} in {a}.": "أضيف {n} في {a}.",
    "That address doesn’t look right.": "هذا العنوان لا يبدو صحيحًا.",
    "Added.": "أضيف.",
    "Nothing in the list.": "القائمة فارغة.",
    "Backup saved. Audio files aren’t in it: keep your own copies of them.": "حُفظت النسخة الاحتياطية. الملفات الصوتية ليست فيها: احتفظ بنسخ منها.",
    "That file isn’t a Samā’ī backup.": "هذا الملف ليس نسخة احتياطية من سماعي.",
    "Restored {n}.": "استُرجع {n}.",
    "{m} need their audio files added again.": "{m}: تحتاج إلى إضافة ملفاتها الصوتية من جديد.",
    "Sample albums added. More > Remove sample albums clears them.": "أضيفت الألبومات التجريبية. «المزيد» ثم «حذف الألبومات التجريبية» يزيلها.",
    "There are no sample albums.": "لا توجد ألبومات تجريبية.",
    "Sample albums removed.": "حُذفت الألبومات التجريبية.",
    "Samā’ī is a personal library of the music, songs, anasheed and Quran recitations you listen to. Search it before downloading or buying something, play it anywhere, and keep it with you offline.": "سماعي مكتبة شخصية للموسيقى والأغاني والأناشيد والتلاوات التي تسمعها. ابحث فيها قبل أن تنزّل شيئًا أو تشتريه، وشغّلها في أي مكان، واحملها معك دون اتصال.",
    "Where things are kept": "أين تُحفظ الأشياء",
    "Everything stays in this browser on this device: albums, lists, memorization, and the audio files you import. Nothing is uploaded. Move it to another device with a backup file (the audio files themselves aren’t in backups).": "يبقى كل شيء في هذا المتصفح على هذا الجهاز: الألبومات والقوائم والحفظ والملفات الصوتية التي تستوردها. لا يُرفع شيء. انقله إلى جهاز آخر بنسخة احتياطية (الملفات الصوتية نفسها ليست في النسخ الاحتياطية).",
    "Designs": "التصاميم",
    "Sounds and data": "الأصوات والبيانات",
    "Quran recitations stream from": "تُبث التلاوات من",
    "Sample albums: remixes by Ivan Chew, CC BY 3.0,": "الألبومات التجريبية: توزيعات Ivan Chew، برخصة CC BY 3.0،",
    "Vinyl crackle by Chia (99Sounds); room sounds from the OpenAIR library, CC BY-SA.": "خشخشة الأسطوانة من Chia (99Sounds)؛ أصوات الأماكن من مكتبة OpenAIR، برخصة CC BY-SA.",
    "Fonts: Quicksand, Arapey, Lato, Gochi Hand, Amiri, Markazi Text and Noto Sans Arabic (SIL Open Font License).": "الخطوط: Quicksand وArapey وLato وGochi Hand والأميري وMarkazi Text وNoto Sans Arabic (رخصة SIL Open Font).",
    "Stops at the end of this track.": "يتوقف في نهاية هذا المقطع.",
    "Stops in {m} minutes.": "يتوقف بعد {m} دقيقة.",
    "Sleep timer off.": "أُوقف مؤقت النوم.",
    "Your library is empty. Try it with three sample albums?": "مكتبتك فارغة. أتجربها بثلاثة ألبومات تجريبية؟",
    "Add samples": "أضف التجريبية",
    "This file is no longer stored here. Add it again from the album.": "لم يعد هذا الملف محفوظًا هنا. أضفه من جديد من الألبوم.",
    "Offline: this one needs the internet.": "دون اتصال: هذا يحتاج إلى الإنترنت.",
    "Couldn’t play “{t}”.": "تعذر تشغيل «{t}».",
    "Samā'ī app": "تطبيق سماعي",
    "Saving for offline works on the published site.": "الحفظ دون اتصال يعمل على الموقع المنشور.",
    "The page is saved on this device and opens without internet.": "الصفحة محفوظة على هذا الجهاز وتفتح دون إنترنت.",
    "Saving the page for offline…": "حفظ الصفحة للاستخدام دون اتصال…",
    "Audio kept here: {n} files. Space used: {u} MB of about {q} GB.": "الصوتيات المحفوظة هنا: {n} ملف. المساحة المستخدمة: {u} ميغابايت من نحو {q} غيغابايت.",
    "Samā'ī is installed. Open it from your home screen or apps.": "سماعي مثبَّت. افتحه من الشاشة الرئيسية أو قائمة التطبيقات.",
    "Tap Share in the browser.": "المس «مشاركة» في المتصفح.",
    "Choose Add to Home Screen, then Add.": "اختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة».",
    "On iPhone the installed app keeps its own library: move it there with a backup file.": "على آيفون يحتفظ التطبيق المثبَّت بمكتبته الخاصة: انقلها إليه بنسخة احتياطية.",
    "Open the browser’s menu.": "افتح قائمة المتصفح.",
    "Choose Install app or Add to Home screen.": "اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».",
    "Added to To listen.": "أضيف إلى «للاستماع».",
    "A newer version of this page is ready.": "نسخة أحدث من هذه الصفحة جاهزة.",
    "Refresh": "حدّث",
    "You’re offline. Your library, saved recitations and imported files all still play.": "أنت دون اتصال. مكتبتك والتلاوات المحفوظة والملفات المستوردة كلها تعمل.",
    "This recitation doesn’t have that surah.": "هذه التلاوة لا تضم تلك السورة.",
    "Continue {s} from {t}": "تابع {s} من {t}",
    "Makki": "مكية",
    "Madani": "مدنية",
    "Saved offline. Press to remove it.": "محفوظة دون اتصال. اضغط لحذفها.",
    "Save for offline": "احفظ دون اتصال",
    "No surah matches.": "لا سورة مطابقة.",
    "No reciter by that name.": "لا قارئ بهذا الاسم.",
    "Already saved.": "محفوظة بالفعل.",
    "Stop downloading": "أوقف التنزيل",
    "Saving {s} ({n} of {all})…": "حفظ {s} ({n} من {all})…",
    "The browser has no more room for audio.": "لم يعد في المتصفح مكان للصوتيات.",
    "Offline: downloading stopped.": "دون اتصال: توقف التنزيل.",
    "Saved {n} surahs for offline.": "السور المحفوظة للاستماع دون اتصال: {n}.",
    "{f} failed.": "تعذر: {f}.",
    "The whole Quran by one reciter is about 1 to 2 GB. Download it to this device?": "القرآن كاملًا بصوت قارئ واحد نحو ١ إلى ٢ غيغابايت. أتنزله على هذا الجهاز؟",
    "Room left for this site: about {g} GB.": "المساحة المتبقية لهذا الموقع: نحو {g} غيغابايت.",
    "I have it now": "صار عندي",
    "albums and tapes": "ألبومات وشرائط",
    "tracks": "مقاطع",
    "audio files kept here": "ملفات صوتية محفوظة هنا",
    "listened in all": "مدة الاستماع كلها",
    "waiting to be heard": "تنتظر أن تُسمع",
    "of the Quran memorized": "من القرآن محفوظ",
    "surahs saved offline": "سور محفوظة دون اتصال",
    "Listening, last 30 days": "الاستماع في آخر ٣٠ يومًا",
    "today": "اليوم",
    "Time by kind": "الوقت حسب النوع",
    "Most played artists": "الفنانون الأكثر سماعًا",
    "Surahs listened to most": "السور الأكثر سماعًا",
    "What you have": "ما عندك",
    "The mushaf, page by page": "المصحف صفحة صفحة",
    "604 pages; coloured pages are memorized, being learned or revised": "٦٠٤ صفحات؛ الملونة محفوظة أو قيد الحفظ أو المراجعة",
    "Blue: memorized. Yellow: learning. Clay: revising.": "الأزرق: محفوظ. الأصفر: قيد الحفظ. الطيني: قيد المراجعة.",
  });
})();
