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

test('판단 근거: 예보 발표·미세먼지 측정 시각과 출처, 노면 추정, 참고 정보 안내(오늘 탭·체험 공통)', async () => {
  const { basisRows, basisBox, stamp } = await import('../basis.js');
  assert.equal(stamp('202612011400'), '12/1 14:00'); assert.equal(stamp('2026-11-22 09:00'), '11/22 09:00'); assert.equal(stamp('x'), null);
  const rows = basisRows({ ahead: 0, createdAt: '2026-12-01T05:30:00Z', weather: { short: { base: '202612011400' }, air: { station: '성동구', time: '2026-12-01 14:00' } } });
  assert.deepEqual(rows.map(r => r[0]), ['날씨', '미세먼지', '노면 온도', '판단 시각']);
  assert.match(rows[0][1], /기상청 단기예보 · 12\/1 14:00 발표/); assert.match(rows[1][1], /에어코리아 성동구 · 12\/1 14:00 측정.*검증 전/); assert.match(rows[2][1], /추정값/); assert.equal(rows[3][1], '12/1 14:30');
  const far = basisRows({ ahead: 4, weather: { mid: { tmFc: '202612010600' } } });
  assert.match(far[0][1], /중기예보 · 12\/1 06:00 발표/); assert.match(far[1][1], /반영하지 않았어요/);
  const html = basisBox({ ahead: 0, weather: { air: { station: '<b>x', time: '' } } });
  assert.ok(!html.includes('<b>x')); assert.match(html, /참고 정보/); assert.match(html, /수의사와 상담/); assert.doesNotMatch(html, /안전합니다|안전해요/);
  for (const f of ['app.js', 'try.js']) assert.match(read(f), /\$\{basisBox\(p\)\}/, f);
});
test('체험 결과의 저장·꼬리일기 버튼은 베타 계정 안내로', () => { const j = read('try.js'); assert.match(j, /data-save="결과를 저장/); assert.match(j, /querySelectorAll\('\[data-save\]'\)\.forEach\(b => b\.onclick = \(\) => openBeta\(/); });
test('즉시 가입 화면: 비밀번호·확인 칸, 바로 가입 안내·베타 혜택, 가입되면 바로 로그인해 앱으로, 돌아가기는 로그인 화면으로', () => {
  const r = read('register.html'), j = read('register.js');
  assert.match(r, /class="reg-flow"/); assert.match(r, /<b>바로 가입<\/b>되고 자동으로 로그인돼요/); assert.match(r, /베타 계정으로 쓸 수 있는 것/); assert.doesNotMatch(r, /보통 하루 안에|임시 비밀번호/);
  assert.match(r, /<input name="password" type="password" minlength="10"[^>]*autocomplete="new-password"/); assert.match(r, /<input name="password2" type="password"/);
  assert.match(r, /href="index\.html\?login=1">로그인 화면으로 돌아가기/); assert.match(r, /href="try\.html"/);
  assert.match(j, /if\(pw!==pw2\)\{feedback\('비밀번호 확인이 같지 않아요/); assert.match(j, /delete fields\.password2/);
  assert.match(j, /if\(out\.joined\)\{[\s\S]*?await login\(fields\.loginId\.trim\(\)\.toLowerCase\(\),fields\.password\);location\.replace\('index\.html'\)/);
  for (const f of ['try.html', 'try.js', 'index.html']) assert.doesNotMatch(read(f), /관리자가 승인한 뒤 이메일로 임시 비밀번호/, f);
});

test('체험 캐릭터: app.js 의 캐릭터 표·매칭 코드와 한 글자도 다르지 않다', () => {
  const a = read('app.js'), j = read('try.js');
  const from = s => s.slice(s.indexOf('const BREEDS = {'), s.indexOf('\n', s.indexOf('const avatar = ')));
  assert.ok(from(a).length > 2000); assert.equal(from(j), from(a));
});
test('체험 1단계: 로그인 후 오늘 탭처럼 아이 카드(캐릭터)·추가 카드·말풍선·캐릭터 고르기, 고른 그림을 보낸다', () => {
  const h = read('try.html'), j = read('try.js');
  for (const id of ['dogPickCur', 'btnMoreDog', 'dogSay', 'dogAvatar', 'dogAvatarKind']) assert.ok(h.includes(`id="${id}"`), id);
  assert.match(h, /id="btnMoreDog" class="dog-pick-card add"/);
  assert.match(j, /\$\('#dogPickCur'\)\.innerHTML = `\$\{avatar\(d\)\}/); assert.match(j, /class="ava-opt/); assert.match(j, /\.\.\.\(draft\.art \? \{ avatar: draft\.art \} : \{\}\)/);
  assert.match(j, /\$\{agentSay\(w, who\)\}/);
});

test('현재 위치: 좌표를 공개 API 로 주소 이름으로 바꿔 보여 주고, 거부·차단이면 허용 안내 창(다시 시도·주소로 찾기)', () => {
  const j = read('try.js'), h = read('try.html');
  assert.match(j, /api\(`\/v1\/demo\/place-name\?lat=\$\{lat\}&lon=\$\{lon\}`, \{ noAuth: true/);
  assert.match(j, /navigator\.permissions\?\.query\(\{ name: 'geolocation' \}\)/);
  assert.match(j, /if \(st === 'denied'\) \{ \$\('#geoMsg'\)\.textContent = ''; return openGeoHelp\(\); \}/);
  assert.match(j, /if \(e\?\.code === 1\) \{ \$\('#geoMsg'\)\.textContent = ''; openGeoHelp\(\); return; \}/);
  assert.match(j, /if \(st === 'prompt'\) toast\(/);
  for (const id of ['geoDialog', 'geoRetry', 'geoAddr', 'geoClose', 'geoMsg']) assert.ok(h.includes(`id="${id}"`), id);
  assert.match(h, /위치 사용이 허용되지 않았어요/);
});

test('전환 측정: 체험 화면 방문·베타 안내 창·신청하기 누름을 로그인 없이 보내고, 실패해도 화면에 영향 없음', () => {
  const j = read('try.js');
  assert.match(j, /api\('\/v1\/funnel', \{ method: 'POST', noAuth: true, keepalive: true/);
  assert.match(j, /else step\('try_view'\)/); assert.match(j, /function openBeta\(reason\) \{\n  step\('try_lock'\);/);
  assert.match(j, /a\[href="register\.html"\]'\)\) step\('try_cta'\)/); assert.match(j, /\.catch\(\(\) => \{\}\)/);
});
test('체험 판단 하루 5번: 문구에 명시, 남은 횟수 표시, 다 쓰면 서버에 보내지 않고 베타 안내, 서버 DEMO_LIMIT 도 베타 안내', () => {
  const j = read('try.js'), h = read('try.html');
  assert.match(h, /산책 신호 확인 하루 5번까지예요/); assert.match(h, /id="tryLeft"/);
  assert.match(j, /const DEMO_MAX = 5/); assert.match(j, /if \(getLeft\(\) <= 0\) \{ openBeta\(LIMIT_MSG\); return; \}/);
  assert.match(j, /if \(err\?\.code === 'DEMO_LIMIT'\) \{ setLeft\(0\); openBeta\(LIMIT_MSG\); \}/); assert.match(j, /if \(limit\) setLeft\(limit\.left\)/);
  assert.match(j, /베타 계정으로 계속 확인하기/);
});
test('관리자 체험 전환 탭: 단계별·앞 단계 대비·체험 대비·일별, 기간 선택', () => {
  const a = read('admin.js'); assert.match(a, /async funnel\(opt = \{\}\)/); assert.match(a, /api\(`\/v1\/admin\/funnel\?days=\$\{days\}`\)/); assert.match(a, /앞 단계 대비/); assert.match(a, /체험 대비/); assert.match(a, /집계 전/);
});

test('체험 의견 보내기: 로그인 의견 탭과 같은 별점·500자·하루 5번 안내, 결과 맨 아래 카드와 바닥글에서 열고, 로그인 없이 공개 API 로', () => {
  const h = read('try.html'), j = read('try.js');
  for (const id of ['opinionDialog', 'opinionForm', 'opinionText', 'opinionCount', 'opinionSend', 'opinionMsg', 'opinionClose', 'btnOpinion']) assert.ok(h.includes(`id="${id}"`), id);
  assert.equal((h.match(/class="star" data-v="\d"/g) || []).length, 5); assert.match(h, /maxlength="500"/); assert.match(h, /하루 5번까지 보낼 수 있어요/); assert.match(h, /개인정보는 적지 말아 주세요/);
  assert.match(j, /api\('\/v1\/demo\/opinion', \{ method: 'POST', noAuth: true/); assert.doesNotMatch(j, /'\/v1\/opinions'/);
  const body = j.slice(j.indexOf('function renderTry'));
  assert.ok(body.indexOf('data-opinion') > body.indexOf('LOCKED.map(lockedSection)'), '의견 카드는 결과(잠긴 섹션·신청 안내) 뒤');
  assert.match(j, /\$\('#btnOpinion'\)\.onclick = openOpinion/);
});

test('버튼 문구: 딱딱한 "판단하기" 대신 "🐾 산책 신호 확인하기"(로그인 후·체험 공통)', () => {
  const L = '🐾 산책 신호 확인하기';
  for (const f of ['index.html', 'app.js', 'try.html', 'try.js']) assert.ok(read(f).includes(L), f);
  for (const f of ['index.html', 'app.js', 'try.html', 'try.js']) assert.doesNotMatch(read(f), /오늘 산책 판단하기|'산책 판단하기'|>산책 판단하기</, f);
});

test('직접 로그아웃하면 체험판으로(로그아웃 알림은 페이지를 옮겨도 끝까지 보냄), 자동 로그아웃은 로그인 화면에 남는다', () => {
  const a = read('app.js'), au = read('auth.js'), j = read('try.js');
  assert.match(a, /if \(reason === 'logout'\) location\.replace\('try\.html\?logout=1'\)/);
  assert.match(a, /endSession\('로그아웃했어요\.'\)/); // 로그아웃 버튼 = 기본 reason 'logout'
  for (const r of ['idle', 'expired', 'lost']) assert.match(a, new RegExp(`endSession\\([^\\n]*'${r}'\\)`), r);
  assert.match(au, /'\/v1\/auth\/logout', \{ method: 'POST', keepalive: true/);
  assert.match(j, /has\('logout'\)\) \{ history\.replaceState/);
});

test('화면 틀 통일: 로그인·이용 신청·체험·로그인 후 앱이 같은 머리줄(header.top)·같은 본문(main)·같은 최대 폭(640px)·같은 큰 제목 크기', () => {
  const idx = read('index.html'), reg = read('register.html'), tr = read('try.html'), css = read('style.css');
  const login = idx.slice(idx.indexOf('<section id="loginView"'), idx.indexOf('</section>', idx.indexOf('<section id="loginView"')));
  assert.match(login, /class="login-view app-frame"/); assert.match(login, /<header class="top"><a class="brand"/); assert.match(login, /<main><div class="login-card">/);
  assert.match(reg, /<div class="login-view app-frame"><header class="top"><a class="brand"/); assert.match(reg, /<main><section class="login-card">/);
  assert.match(tr, /<div class="app try">\s*<header class="top">/);
  assert.match(css, /\.login-view\.app-frame \{ display: block; min-height: 100vh; max-width: 640px; margin: 0 auto; padding: 0;/); assert.match(css, /\.app \{ max-width: 640px;/);
  assert.match(css, /\.try-hero h1, \.login-card h1, \.login-card h1\.login-title \{ font-size: 34px;/);
  const v = f => read(f).match(/style\.css\?v=([\d.-]+)/)[1]; assert.equal(v('index.html'), v('try.html')); assert.equal(v('index.html'), v('register.html'));
});

test('링크 미리보기(OG): 첫 주소·체험·신청에 제목·설명·1200×630 이미지(절대 주소), 이미지 파일이 있다', () => {
  for (const f of ['index.html', 'try.html', 'register.html']) {
    const h = read(f);
    for (const k of ['og:title', 'og:description', 'og:url', 'og:image', 'twitter:card']) assert.ok(h.includes(k), f + ' ' + k);
    assert.match(h, /og:image" content="https:\/\/jaegyunkim\.github\.io\/frontend-tail-trail\/assets\/og-image\.jpg(\?v=[\d.-]+)?"/, f);
  }
  assert.ok(fs.existsSync(new URL('../assets/og-image.jpg', import.meta.url)));
});
test('결과 공유: 이미지 카드(1080×1350, 브라우저에서 그림)·공유 창 또는 저장·링크 공유/복사, 공유와 공유 링크 방문을 전환 측정', () => {
  const j = read('try.js');
  assert.match(j, /const W = 1080, H = 1350/); assert.match(j, /navigator\.canShare\?\.\(\{ files: \[file\] \}\)/); assert.match(j, /a\.download = file\.name/);
  assert.match(j, /try\.html\?from=share/); assert.match(j, /step\('try_share'\)/); assert.match(j, /get\('from'\) === 'share'\) \{ step\('share_view'\)/);
  assert.match(j, /data-share-img>📸 결과 이미지로 공유/); assert.match(j, /data-share-link>🔗 링크 공유/);
  assert.match(j, /참고 정보예요 · 노면 온도는 추정값/); // 이미지에도 참고 정보 표시
  assert.doesNotMatch(j.slice(j.indexOf('export async function drawShareCard'), j.indexOf('async function shareResult')), /fetch\(|api\(/, '이미지는 외부로 보내지 않음');
});

test('중기예보 추정 시간대 표시: 막대 제목과 판단 근거에 추정임을 밝힌다(로그인 후·체험 같은 문구)', async () => {
  for (const f of ['app.js', 'try.js']) assert.match(read(f), /\$\{hourly\[0\]\?\.estimated \? '오전·오후 예보로 추정 · ' : ''\}/, f);
  const { basisRows } = await import('../basis.js');
  assert.match(basisRows({ ahead: 4, weather: { mid: { tmFc: '202612010600' } } })[0][1], /오전·오후 예보로 시간대를 추정했어요/);
});

test('체험 쪽 이어지기: 판단 성공 때만 이 기기에 아이·출발지·날짜 저장, 가입 안내에 이어진다고 알림', () => {
  const j = read('try.js'), h = read('try.html');
  assert.match(j, /if \(limit\) setLeft\(limit\.left\);\n    saveCarry\(\);/);
  assert.match(j, /localStorage\.setItem\('tailtrail\.trialCarry', JSON\.stringify\(\{ at: Date\.now\(\), day: todayKst\(\), date: sel\.date, origin,/);
  assert.match(j, /와 출발지가 그대로 이어져서<\/b>/); assert.match(h, /체험에서 입력한 아이와 출발지가 가입 뒤에도 그대로 이어져요/);
  assert.match(read('app.js'), /return continueFromTrial\(\); \}\)\.catch\(uiError\)/);
});
test('체험판 출발지: 현재 위치로는 꺼져 있고 주소로 찾기만 켜져 있다', () => {
  const h = read('try.html'), j = read('try.js');
  assert.match(h, /id="btnGps"[^>]*\sdisabled/);
  assert.doesNotMatch(h.match(/<button[^>]*id="btnAddr"[^>]*>/)[0], /disabled/);
  assert.match(j, /if \(GPS_OFF\(\)\) return;/);
  assert.doesNotMatch(j, /\$\('#btnGps'\)\.disabled = false/);
});
test('주소로 찾기: 고른 주소를 동 단위(시·도/시·군·구/동)만 /v1/demo/address 로 보낸다', () => {
  const j = read('try.js');
  assert.match(j, /setOrigin\(a, a\); saveAddress\(d\);/);
  assert.match(j, /api\('\/v1\/demo\/address', \{ method: 'POST', noAuth: true/);
  assert.doesNotMatch(j.slice(j.indexOf('function saveAddress'), j.indexOf('const coarseAddress')), /roadAddress|jibunAddress|zonecode/);
});
test('지난번 주소 기억: 주소로 찾기만 30일 저장, 다시 오면 미리 채우고 서버 기록은 다시 보내지 않는다', () => {
  const j = read('try.js');
  assert.match(j, /saveAddress\(d\); rememberOrigin\(a\);/);
  assert.match(j, /ORIGIN_KEY = 'tailtrail\.trialOrigin', ORIGIN_DAYS = 30/);
  const r = j.slice(j.indexOf('function restoreOrigin'), j.indexOf('restoreOrigin();'));
  assert.doesNotMatch(r, /saveAddress|api\(/); assert.match(r, /esc\(o\.value\)/);
  assert.doesNotMatch(j.slice(j.indexOf('function locate'), j.indexOf('let postcodeLoading')), /rememberOrigin/);
});
test('체험 전환: 출발지를 정하면(주소로 찾기·지난번 주소) 화면당 1번 try_origin 을 보낸다', () => {
  const j = read('try.js'), f = j.slice(j.indexOf('function setOrigin'), j.indexOf('let locating'));
  assert.match(f, /if \(!originStepSent\) \{ originStepSent = true;/); assert.match(f, /step\('try_origin'\)/);
  assert.ok(j.indexOf('const step = ') < j.indexOf('restoreOrigin();'), 'step 이 먼저 정의돼야 지난번 주소도 센다');
});
test('주소 검색을 못 불러오면 동네 이름 직접 입력으로 출발지를 정한다(언제든 링크로도 열 수 있음)', () => {
  const h = read('try.html'), j = read('try.js');
  assert.match(h, /id="addrManualOpen"/); assert.match(h, /<form id="addrManual" class="addr-manual" hidden>/); assert.match(h, /id="addrManualInput" maxlength="40"/);
  assert.match(j, /catch \(e\) \{ box\.hidden = true; [^\n]*showManual\(\); return; \}/);
  assert.match(j, /MANUAL_RE = \/\^\[가-힣0-9A-Za-z \.·-\]\{2,40\}\$\//);
  const f = j.slice(j.indexOf("$('#addrManual').onsubmit"), j.indexOf('let postcodeLoading') > 0 ? j.indexOf("$('#btnAddr').onclick") : undefined);
  assert.match(f, /api\(`\/v1\/demo\/resolve\?q=\$\{encodeURIComponent\(v\)\}`, \{ noAuth: true/);
  assert.ok(f.indexOf('/v1/demo/resolve') < f.indexOf("$('#addrDialog').close()"), '서버 확인 뒤에만 창을 닫고 출발지를 정한다');
  assert.match(f, /rememberOrigin\(v\);/); assert.match(f, /saveAddress\(\{ sido: r\.sido, sigungu: r\.sigungu, bname: r\.dong \}\)/);
});
test('글꼴: 사용자 화면(첫 화면·체험·가입)은 Pretendard 하나만 불러오고 Google Fonts(Noto) CSS 는 받지 않는다', () => {
  for (const f of ['index.html', 'try.html', 'register.html']) {
    const h = read(f);
    assert.doesNotMatch(h, /fonts\.googleapis\.com/, f); assert.match(h, /pretendardvariable-dynamic-subset\.min\.css/, f);
    assert.match(h, /<link rel="preconnect" href="https:\/\/cdn\.jsdelivr\.net" crossorigin>/, f);
  }
});
test('서비스워커: 그림은 설치 때 한꺼번에 받지 않고, 앱 배포와 따로인 그림 캐시에 화면에 나온 것만 담는다. 등록은 페이지 로드 뒤', () => {
  const sw = read('sw.js');
  assert.match(sw, /const SHELL = \['\.\/', '\.\/manifest\.webmanifest', '\.\/assets\/icon\.svg'\];/);
  assert.match(sw, /ART_CACHE = `tailtrail-art-v\$\{ART_REV\}`/); assert.match(sw, /k !== CACHE && k !== ART_CACHE/);
  assert.match(sw, /if \(isArt\(u\)\)/);
  for (const f of ['try.js', 'app.js']) assert.match(read(f), /addEventListener\('load', reg, \{ once: true \}\)/, f);
});
test('접근성: 결과는 짧게 알리고 초점을 옮김(전체 aria-live 아님), 라디오 묶음 방향키, 바닥글 링크 44px, 베타 표시 대비', () => {
  const h = read('try.html'), j = read('try.js'), c = read('try.css');
  assert.match(h, /<div id="tryResult" class="result" tabindex="-1" aria-label="산책 신호 결과"><\/div><p id="tryStatus" class="sr-only" role="status" aria-live="polite">/);
  assert.match(j, /\$\('#tryResult'\)\.focus\(\{ preventScroll: true \}\)/); assert.match(j, /prefers-reduced-motion/);
  assert.match(j, /closest\?\.\('\[role=radiogroup\]'\)/);
  assert.match(c, /\.try-foot a, \.try-foot \.try-op-link \{ display: inline-block; padding: 12px 4px; min-height: 44px; \}/); assert.match(c, /\.lock-tag \{[^}]*color: #9A4507/);
});
