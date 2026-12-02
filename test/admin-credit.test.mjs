import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
test('관리자 크레딧 카드: 자동 확인·슬랙 보고 버튼(관리자 절차 한 번에), 무제한 키·사용량 표시', () => {
  const a = read('admin.js');
  assert.match(a, /id="creditAuto"/); assert.match(a, /api\('\/v1\/admin\/model\/credit\/check',\{method:'POST'/);
  assert.match(a, /키 한도 없음\(무제한 키\)/); assert.match(a, /3시간 자동 보고는 잔액 확인 없이 확인용 링크만/);
  assert.match(read('admin.html'), /admin\.js\?v=0\.1\.6-49/);
});

test('관리자 크레딧 사용 기록 카드: 기간 요약(24시간·7일·30일)·어디서별·기록 밖·최근 기록', () => {
  const a = read('admin.js');
  assert.match(a, /id=\"creditLogCard\"/); assert.match(a, /api\('\/v1\/admin\/credit-log\?limit=200'\)/);
  for (const k of ['최근 24시간', '최근 7일', '최근 30일', '기록 밖', '토큰(입력/출력)', '잔액 조회']) assert.ok(a.includes(k), k);
});
test('관리자 주소 통계 탭: 탭 버튼, /v1/admin/demo-addresses 조회, 기간 버튼, 이름은 esc 처리', () => {
  const a = read('admin.js'), h = read('admin.html');
  assert.match(h, /<button data-v="addresses">주소 통계<\/button>/);
  assert.match(a, /async addresses\(opt = \{\}\)/);
  assert.match(a, /api\(`\/v1\/admin\/demo-addresses\?days=\$\{days\}`\)/);
  assert.match(a, /esc\(\[r\.sido, r\.sigungu, r\.dong\]/);
});
