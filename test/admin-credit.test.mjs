import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
test('관리자 크레딧 카드: 자동 확인·슬랙 보고 버튼(관리자 절차 한 번에), 무제한 키·사용량 표시', () => {
  const a = read('admin.js');
  assert.match(a, /id="creditAuto"/); assert.match(a, /api\('\/v1\/admin\/model\/credit\/check',\{method:'POST'/);
  assert.match(a, /키 한도 없음\(무제한 키\)/); assert.match(a, /3시간마다/); assert.match(a, /GPT 확인은 하루 1번만/);
  assert.match(read('admin.html'), /admin\.js\?v=0\.1\.6-38/);
});
