// Sample albums for trying the page: remixes by Ivan Chew (ccMixter), © 2016, CC BY 3.0, the tracks that came with the
// Codrops Interactive Record Player (assets/demo/). An empty library offers them; More > Remove sample albums clears them.
window.SAMPLES = [
  { album: { id: 'a-sample-stolen', kind: 'music', title: 'Stolen Dreams', artist: 'Ivan Chew', year: '2016', genre: 'Remix', hue: 205, fav: true, have: true, sample: true,
      links: [{ name: 'ccMixter', url: 'http://ccmixter.org/people/ramblinglibrarian/profile' }], notes: 'CC BY 3.0, ccMixter.' },
    tracks: [['Stolen Dreams (Backing Track)', 'stolen-dreams-backing-track'], ['Dream On This Side', 'dream-on-this-side'], ['Beautiful Paranoia', 'beautiful-paranoia']] },
  { album: { id: 'a-sample-jupiter', kind: 'music', title: 'Beyond Jupiter', artist: 'Ivan Chew', year: '2016', genre: 'Remix', hue: 280, fav: true, have: true, sample: true,
      links: [{ name: 'ccMixter', url: 'http://ccmixter.org/people/ramblinglibrarian/profile' }], notes: 'CC BY 3.0, ccMixter.' },
    tracks: [['Beyond Jupiter', 'beyond-jupiter'], ['To Free Me', 'to-free-me'], ['Caves of Steel', 'caves-of-steel'], ["Luna's Little Friend", 'lunas-little-friend']] },
  { album: { id: 'a-sample-sea', kind: 'song', title: 'The Old Man and the Sea', artist: 'Ivan Chew', year: '2016', genre: 'Remix', hue: 25, fav: false, have: true, sample: true,
      links: [{ name: 'ccMixter', url: 'http://ccmixter.org/people/ramblinglibrarian/profile' }], notes: 'CC BY 3.0, ccMixter.' },
    tracks: [['Old Man and the Sea II', 'old-man-and-the-sea-ii'], ['Rock On', 'rock-on'], ["Dawn's Battle", 'dawns-battle']] },
  { album: { id: 'a-sample-wish1', kind: 'nasheed', title: 'طلع البدر علينا', artist: '', hue: 150, want: true, sample: true }, tracks: [] },
  { album: { id: 'a-sample-wish2', kind: 'song', title: 'Kind of Blue', artist: 'Miles Davis', year: '1959', hue: 220, want: true, sample: true }, tracks: [] },
];

// Dummy albums to fill the page: made-up titles and artists, all playing the demo remixes above.
(function () {
  const audio = ["stolen-dreams-backing-track", "dream-on-this-side", "beautiful-paranoia", "beyond-jupiter", "to-free-me", "caves-of-steel",
    "lunas-little-friend", "old-man-and-the-sea-ii", "rock-on", "dawns-battle"];
  let k = 0;
  const note = "Dummy album: the tracks play demo remixes by Ivan Chew (CC BY 3.0).";
  const dummy = (id, kind, title, artist, year, genre, hue, fav, tracks) => ({
    album: { id: "a-sample-" + id, kind, title, artist, year, genre, hue, fav, have: true, sample: true, notes: note },
    tracks: tracks.map(([t, plays]) => [t, audio[k++ % audio.length], plays]) });
  window.SAMPLES.push(
    dummy("neon", "song", "Neon Avenue", "The Paper Lanterns", "2019", "Indie pop", 320, true,
      [["Neon Avenue", 14], ["Late Train Home", 9], ["Paper Hearts", 6], ["Glass City", 3]]),
    dummy("bahr", "song", "ليالي البحر", "فرقة الموج الأزرق", "2021", "طرب", 195, true,
      [["ليالي البحر", 11], ["على الشط", 7], ["موال المساء", 4]]),
    dummy("alex", "song", "Summer in Alexandria", "Nour & The Tides", "2017", "Folk", 40, false,
      [["Corniche", 5], ["Salt and Jasmine", 2], ["Lighthouse", 0], ["Old Tram", 1]]),
    dummy("oud", "music", "Oud Sessions", "Karim Haddad Trio", "2015", "Instrumental", 30, false,
      [["Maqam Hijaz", 8], ["Desert Wind", 6], ["Night in Fes", 3]]),
    dummy("strings", "music", "Midnight Strings", "Aurora Quartet", "2012", "Classical", 250, false,
      [["Nocturne I", 4], ["Nocturne II", 2], ["Aubade", 1], ["Coda", 0]]),
    dummy("fajr", "nasheed", "دروب النور", "فرقة الفجر الجديد", "2018", "إنشاد", 140, true,
      [["دروب النور", 16], ["يا قلبي اطمئن", 10], ["سلام على الدنيا", 5], ["رحلة العمر", 2]]),
    dummy("waha", "nasheed", "نسائم الواحة", "منشدو الواحة", "2020", "إنشاد بلا موسيقى", 95, false,
      [["نسائم", 7], ["في رحاب الشكر", 4], ["خطوات", 1]]),
    dummy("crescent", "nasheed", "Lanterns of the Heart", "The Crescent Choir", "2016", "Nasheed", 55, false,
      [["Lanterns of the Heart", 6], ["Morning Light", 3], ["Gratitude", 2]]),
    { album: { id: "a-sample-wish3", kind: "nasheed", title: "حسبي ربي", artist: "سامي يوسف", hue: 110, want: true, sample: true }, tracks: [] },
    { album: { id: "a-sample-wish4", kind: "music", title: "Mozart: Piano Sonatas", artist: "Mitsuko Uchida", hue: 10, want: true, sample: true }, tracks: [] },
    { album: { id: "a-sample-wish5", kind: "song", title: "الأطلال", artist: "أم كلثوم", year: "1966", hue: 35, want: true, sample: true }, tracks: [] },
  );

  // Listening and memorization to go with them. Only added when there is none yet; removed with the sample albums.
  window.SAMPLE_STATS = () => {
    const days = {}, now = Date.now();
    for (let i = 0; i < 30; i++) {
      const v = (i * 7919) % 97;                                   // a steady but uneven pattern
      if (v % 5) days[new Date(now - i * 864e5).toISOString().slice(0, 10)] = 300 + v * 55;
    }
    const total = Object.values(days).reduce((a, b) => a + b, 0);
    return {
      log: { days, kinds: { song: Math.round(total * .32), music: Math.round(total * .14), nasheed: Math.round(total * .22), quran: Math.round(total * .32) } },
      hifz: { 1: "done", 97: "done", 103: "done", 108: "done", 112: "done", 113: "done", 114: "done", 78: "done",
        36: "learning", 67: "learning", 87: "learning", 18: "revise", 55: "revise" },
      quranPlays: { 1: 24, 18: 7, 36: 12, 55: 6, 67: 9, 112: 15 },
      reciters: ["123:1", /minshawi/i, /alsudaes/i],                  // favourite reciters: Mishary Alafasy, and two found by name
    };
  };
})();
