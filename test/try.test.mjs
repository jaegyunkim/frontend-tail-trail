import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('첫 화면: 로그인 안 한 사람은 체험(try.html)으로, ?login 이면 로그인 화면', () => {
  const a = read('app.js');
  assert.match(a, /has\('login'\)\) return location\.replace\('try\.html'\)/);
  assert.ok(a.indexOf("location.replace('try.html')") < a.indexOf('showLogin();\n})();'));
});
test('체험 화면: 아이 → 출발지 → 날짜 → 판단하기 순서, 로그인·신청 링크', () => {
  const h = read('try.html');
  const at = id => h.indexOf(`id="${id}"`);
  assert.ok(at('dogSize') < at('dogAge') && at('dogAge') < at('btnGps') && at('btnGps') < at('dateChips') && at('dateChips') < at('btnTry'));
  assert.match(h, /href="index\.html\?login=1"/); assert.match(h, /href="register\.html"/);
  assert.match(h, /id="btnMoreDog"/); assert.match(h, /id="btnMorePlace"/);
});
test('체험 화면이 쓰는 #id 는 모두 try.html 에 있다', () => {
  const js = read('try.js'), html = read('try.html');
  const ids = new Set([...js.matchAll(/\$\('#([A-Za-z0-9_-]+)'\)/g)].map(m => m[1])), have = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]));
  assert.deepEqual([...ids].filter(i => !have.has(i)), []);
});
test('체험 요청: 로그인 토큰 없이(noAuth) 공개 API 로, 아이 1마리·출발지 1곳만 보낸다', () => {
  const j = read('try.js');
  assert.match(j, /api\('\/v1\/demo\/plan', \{ method: 'POST', noAuth: true/);
  assert.match(j, /body: JSON\.stringify\(\{ origin: origin\.value, date: DATES\[sel\.date\], dog: \{/);
  assert.doesNotMatch(j, /\/v1\/me\/|\/v1\/plans/);
});
test('둘째 아이·둘째 장소는 베타 신청 안내 창을 연다', () => {
  const j = read('try.js');
  assert.match(j, /\$\('#btnMoreDog'\)\.onclick = \(\) => openBeta\(/); assert.match(j, /\$\('#btnMorePlace'\)\.onclick = \(\) => openBeta\(/);
  assert.match(read('try.html'), /id="betaDialog"[\s\S]*href="register\.html"/);
});
test('결과: 시간대별 판단·날씨·가까운 공원까지만 내용을 그리고, 그 뒤 섹션은 제목만(내용은 빈 칸) + 회원가입 유도', () => {
  const j = read('try.js');
  const body = j.slice(j.indexOf('function renderTry'));
  assert.ok(body.indexOf('hourBars(') < body.indexOf('weatherCard(') && body.indexOf('weatherCard(') < body.indexOf('🌳 가까운 공원') && body.indexOf('🌳 가까운 공원') < body.indexOf('LOCKED.map(lockedSection)'));
  const titles = [...j.matchAll(/title: '([^']+)', note/g)].map(m => m[1]);
  assert.deepEqual(titles, ['산책 코스', '응급 · 가까운 동물병원', '동물병원', '애견 미용', '애견샵·용품', '반려동물 동반 가능 장소']);
  // 잠긴 섹션을 그리는 곳은 서버 데이터(병원·미용·샵·코스)를 읽지 않는다
  const locked = j.slice(j.indexOf('const lockedSection'), j.indexOf('function renderTry'));
  assert.doesNotMatch(locked, /p\.(courses|nearby|emergency)|\.vets|\.groomers|\.shops|petPlaces/);
  assert.match(body, /href="register\.html"/);
  assert.doesNotMatch(body, /nearSection\(|courseHtml\(|emergency/);
});
test('체험 페이지 문구는 해요체', () => { for (const f of ['try.html', 'try.js']) assert.doesNotMatch(read(f).replace(/감사합니다/g, ''), /[가-힣](습니다|십시오|됩니다|합니다|입니다)(?![가-힣])/, f); });
test('체험 화면의 비밀키 없음 · 스크립트 버전이 같다', () => {
  assert.doesNotMatch(read('try.js') + read('try.html'), /(yk_live_[0-9a-f]{8}|mr_[a-z]+_[A-Za-z0-9-]{8}|xoxb-\d|ntn_\d{6}|serviceKey=[A-Za-z0-9%])/);
  const v = [...read('try.html').matchAll(/\?v=([\d.]+)/g)].map(m => m[1]); assert.equal(new Set(v).size, 1);
});
