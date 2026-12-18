// node tests/match.test.js
const test = require('node:test'), assert = require('node:assert');
const M = require('../js/match.js');
const a = (title, artist = '') => ({ title, artist });

test('search forgives typos, articles and word order', () => {
  const lib = [a('Kind of Blue', 'Miles Davis'), a('The Dark Side of the Moon', 'Pink Floyd'), a('Thriller', 'Michael Jackson')];
  for (const [q, want] of [['kind of blu', 0], ['dark side moon', 1], ['pink floyd', 1], ['jackson thriler', 2]])
    assert.equal(M.search(lib, q)[0]?.item, lib[want], q);
  assert.equal(M.search(lib, 'abbey road').length, 0);
});
test('Arabic spelling variants match', () => {
  const lib = [a('طلع البدر علينا', 'سامي يوسف'), a('إلى من أشكو', 'مشاري العفاسي')];
  assert.equal(M.search(lib, 'طلع البدر عليناا')[0].item, lib[0]);
  assert.equal(M.search(lib, 'الى من اشكو')[0].item, lib[1]);
  assert.equal(M.search(lib, 'العفاسى')[0].item, lib[1]);
});
test('the same album by a compatible artist', () => {
  assert.ok(M.same(a('Kind of Blue', 'Miles Davis'), a('kind of blue', 'Davis')));
  assert.ok(M.same(a('Kind of Blue', ''), a('Kind of Blue', 'Miles Davis')));
  assert.ok(!M.same(a('Kind of Blue', 'Miles Davis'), a('Kind of Blue', 'Someone Else')));
});
test('list lines split into title and artist', () => {
  assert.deepEqual(M.parseLine('3. طلع البدر علينا - سامي يوسف'), { title: 'طلع البدر علينا', artist: 'سامي يوسف' });
  assert.deepEqual(M.parseLine('حسبي ربي أداء سامي يوسف'), { title: 'حسبي ربي', artist: 'سامي يوسف' });
  assert.deepEqual(M.parseLine('So What\tMiles Davis'), { title: 'So What', artist: 'Miles Davis' });
  assert.deepEqual(M.parseLine('- Blue in Green'), { title: 'Blue in Green', artist: '' });
});
test('file names give number, artist and title', () => {
  assert.deepEqual(M.parseFile('01 - Miles Davis - So What.mp3'), { n: 1, artist: 'Miles Davis', title: 'So What' });
  assert.deepEqual(M.parseFile('07_blue_in_green.m4a'), { n: 7, artist: '', title: 'blue in green' });
  assert.deepEqual(M.parseFile('Rock On.mp3'), { n: 0, artist: '', title: 'Rock On' });
});
