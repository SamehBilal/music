# Samā'ī · سماعي

My music, songs, anasheed and the Quran in one place. Search it before downloading or buying something ("Do I have it?"),
play it anywhere, keep track of what I listen to and what I've memorised, with or without internet.

Open `index.html`, or serve the folder (`node tools/serve.js`, then http://localhost:8796/) to get the service worker and
"Install the app". Everything lives in this browser's IndexedDB; More → Save a backup file moves it to another device
(imported audio files aren't in backups).

To try it with a full library: More → Add sample albums. That adds 11 albums across songs, music and anasheed
(most are dummies with made-up titles and artists, all playing the bundled demo remixes), 5 entries to listen to,
a month of listening history, play counts, some memorised surahs and three favourite reciters. History and
memorisation are only filled in when there are none yet. More → Remove sample albums takes all of it away again.

## Look
The whole page follows the books app (Maktabty): warm paper and ink, the name in the middle of the top bar with the
section tabs under it, cream capsule buttons with the chosen one in solid ink, Noto Kufi Arabic with Amiri for titles,
paper grain and ink pointers. It all lives in `css/paper.css`, loaded after the section sheets, so each template keeps
its own shapes and movement. Anasheed, the Quran and the foot of the page carry the eight-point star tile of
Midad (midad.com), and the top of the Quran is Midad's green banner with gold.

## Sections
- **Most loved**: the albums, tapes and reciters marked ♥, on a 3D CD shelf. Drag or swipe it, arrow keys browse,
  Enter opens a case.
- **Songs & music**: a record shop of every album. Opening one shows the tracks; Play puts the record on a turntable
  with a draggable tone arm, two sides, rooms (acoustic room, cathedral, stadium) and vinyl crackle.
- **Anasheed**: a rack of tapes and a cassette deck. Rewind and fast-forward skip tracks, or wind while held.
- **Quran**: 246 reciters and their recitations from mp3quran.net, streamed or saved for offline (one surah or all 114).
  Memorisation per surah (learning, memorised, revising) counted in pages of the 604-page Madinah mushaf,
  "continue where I stopped" and repeat.
- **To listen**: things to find or buy. A search that finds nothing offers to add it; links shared to the installed
  app land here too.
- **Reports**: listening time per day and kind, most played albums, artists and surahs, the mushaf page by page.

The player bar has a queue, shuffle, repeat, speed, sleep timer and lock-screen controls (Media Session), and it
remembers where each track stopped.

## Adding music
Add → Import audio files or a folder. MP3 tags (title, artist, album, year, cover) are read; other files are named from
their file names (`01 - Artist - Title.mp3`). Files are grouped into albums by album tag, then by folder. A direct link
to an audio file plays too; a page link (YouTube, Spotify, Anghami) is kept as a link.

## App
`manifest.webmanifest` + `sw.js`: installable, opens offline, shortcuts (search, Quran, continue, import), opens audio
and backup files from the system, takes shared links. After changing any file in `sw.js`'s list, run
`node tests/sw.test.js --stamp`. Tests: `node tests/match.test.js`, `node tests/sw.test.js`, `node tests/i18n.test.js`
(lists any English text without its Arabic with `--list`).

## Credits
- Designs: Disc Shelf by Pavel Troshkin; Interactive Record Player and Musical Interactions by Codrops; Cassette Tape
  Player by Sankar, design by Inspired Monster. Rebuilt here without their libraries.
- Quran audio and reciter data: [mp3quran.net](https://mp3quran.net).
- Sample albums: remixes by Ivan Chew, CC BY 3.0, from ccMixter. Vinyl crackle by Chia (99Sounds); room impulse
  responses from the OpenAIR library, CC BY-SA. SiriWave by Caffeina (MIT).
- Fonts (SIL Open Font License): Quicksand, Arapey, Lato, Gochi Hand, Amiri, Markazi Text, Noto Sans Arabic.
