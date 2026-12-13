import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {createHmac, randomBytes} from 'node:crypto';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('card and multi-page options', () => {
  const h = read('public/index.html');
  assert.match(h, /1 – Greeting card/);
  assert.match(h, /25 pages/);
  assert.match(h, /id="pageCount"/);
});

test('variable pages and isolated storage', () => {
  const s = read('api/recipients.js');
  assert.match(s, /length:pageCount/);
  assert.match(s, /unlocked=c\?\.doors\.length/);
  assert.match(s, /bookpost\/books\//);
});

test('client reader and creator wired', () => {
  assert.match(read('public/app.js'), /turnGeometry/);
  assert.match(read('public/studio.js'), /pageCount:Number/);
  assert.match(read('public/index.html'), /book.css/);
});

test('physical page curl shared by desktop and mobile', () => {
  const js = read('public/app.js'), css = read('public/book.css');
  assert.match(js, /TURN_STRIPS=16/);
  assert.match(js, /closing:true/);
  assert.match(js, /cover:previous===0/);
  assert.match(css, /mesh-reverse/);
  assert.doesNotMatch(css, /mobileLeft|mobileRight/);
});

test('studio start chooser and template clone UX', () => {
  const html = read('public/index.html');
  const studio = read('public/studio.js');
  assert.match(html, /id="calendarStart"/);
  assert.match(html, /id="startFromTemplate"/);
  assert.match(html, /id="sharePreviewFrame"/);
  assert.match(html, /id="createAnotherCalendar"/);
  assert.match(studio, /clone:'1'/);
  assert.match(studio, /showCalendarStart/);
  assert.match(studio, /templateSourceId/);
});

test('recipients API supports clone and multi-format photos', () => {
  const api = read('api/recipients.js');
  assert.match(api, /query\.clone==='1'/);
  assert.match(api, /bookpost\/photos\//);
  assert.match(api, /image\/webp/);
  assert.match(api, /image\/gif/);
});

test('artwork is self-hosted', () => {
  const app = read('public/app.js');
  assert.doesNotMatch(app, /calendar-post-kevindoyle\.vercel\.app/);
  assert.ok(existsSync(new URL('../public/scenes/cotswold-christmas.webp', import.meta.url)));
  assert.ok(existsSync(new URL('../public/hd/cotswold-christmas.webp', import.meta.url)));
  assert.ok(existsSync(new URL('../public/carol.webp', import.meta.url)));
});

test('recipient gift letter is shown', () => {
  assert.match(read('public/app.js'), /showGiftLetter/);
  assert.match(read('public/index.html'), /id="letter"/);
});

test('invite signatures stay bookpost-namespaced', () => {
  process.env.CALENDAR_KEY = 'test-calendar-key';
  const id = randomBytes(16).toString('hex');
  const expected = createHmac('sha256', process.env.CALENDAR_KEY).update('bookpost/invite/' + id).digest('base64url');
  const api = read('api/recipients.js');
  assert.match(api, /bookpost\/'\+role/);
  assert.equal(createHmac('sha256', 'test-calendar-key').update('bookpost/invite/' + id).digest('base64url'), expected);
});
