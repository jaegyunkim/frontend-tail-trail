// 오늘의하루 가입 없이 체험(첫 화면): 아이 1마리 → 출발지 1곳 → 날짜 → 산책 신호 확인하기(서버의 산책 판단).
// 결과는 '시간대별 판단 · 날씨 · 가까운 공원'까지만 보여 주고, 그 뒤 섹션은 제목만 두고 내용을 비워 베타 계정 신청으로 안내한다.
// 서버(POST /v1/demo/plan)가 그 뒤 데이터를 아예 보내지 않으므로 화면에서 가린 게 아니라 원래 없는 것이다.
// 아이 2마리째·장소 2곳째를 누르면 베타 테스트 신청 안내 창을 연다. 로그인·토큰은 쓰지 않는다.
import { api } from './auth.js?v=0.1.6';
import { errText } from './errors.js?v=0.1.6';
import { basisBox } from './basis.js?v=0.1.6-47';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => /^https?:\/\//.test(u ?? '') ? u : null;
const km = m => m == null ? '-' : m >= 1000 ? (Math.round(m / 100) / 10) + 'km' : Math.round(m) + 'm';
const GC = { go: 'go', time: 'caution', short: 'caution', indoor: 'indoor' }; // 판정 → 색 계열(app.js 와 같음)

// ---------- app.js 의 결과 화면 조각을 그대로 옮긴 부분(같은 class 를 써서 style.css 모양이 같다) ----------
const WX_ICON = {
  sun: '<circle cx="12" cy="12" r="4.2" class="i-sun"/><path class="i-ray" d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>',
  moon: '<path class="i-moon" d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>',
  partly: '<circle cx="9" cy="9" r="3.4" class="i-sun"/><path class="i-ray" d="M9 2.8v1.5M2.8 9h1.5M4.6 4.6l1 1M13.4 4.6l-1 1"/><path class="i-cloud" d="M8 19h9a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6 1.3A2.9 2.9 0 0 0 8 19z"/>',
  cloud: '<path class="i-cloud" d="M7 18.5h10a4 4 0 0 0 .4-8 5.6 5.6 0 0 0-10.8 1.5A3.3 3.3 0 0 0 7 18.5z"/>',
  rain: '<path class="i-cloud" d="M7 15h10a3.8 3.8 0 0 0 .4-7.6 5.4 5.4 0 0 0-10.4 1.4A3.1 3.1 0 0 0 7 15z"/><path class="i-drop" d="M8.5 18l-1 2.5M12.5 18l-1 2.5M16.5 18l-1 2.5"/>',
  snow: '<path class="i-cloud" d="M7 15h10a3.8 3.8 0 0 0 .4-7.6 5.4 5.4 0 0 0-10.4 1.4A3.1 3.1 0 0 0 7 15z"/><path class="i-snow" d="M8 19h.01M12 20.5h.01M16 19h.01"/>',
};
const wxKind = h => { const p = h.precip && h.precip !== '없음' ? h.precip : ''; if (/눈/.test(p) && !/비/.test(p)) return 'snow'; if (p) return 'rain';
  if (h.sky === '흐림') return 'cloud'; if (h.sky === '구름많음') return 'partly'; return h.hour >= 18 || h.hour < 6 ? 'moon' : 'sun'; };
const wxSvg = k => `<svg class="wx-ico" viewBox="0 0 24 24" aria-hidden="true">${WX_ICON[k]}</svg>`;
const GATE_ICON = { go: '<path d="M7 12.5l3.2 3.2L17 9"/>', caution: '<path d="M12 7.5v5.5M12 16.5h.01"/>', indoor: '<path d="M8 8l8 8M16 8l-8 8"/>' };
function weatherCard(w, hours) {
  const reasons = w.reasons.length ? w.reasons : w.gate === 'caution' ? [`걷기 지수 ${w.score}점: 기온·바람 조건이 조금 아쉬워요`] : [];
  const chips = reasons.map(r => `<span class="wx-chip ${GC[w.gate] ?? 'caution'}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/>${GATE_ICON[GC[w.gate]] ?? GATE_ICON.go}</svg>${esc(r)}</span>`).join('');
  const tips = w.tips.map(t => `<li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/></svg>${esc(t)}</li>`).join('');
  const cols = hours.map((h, i) => `<div class="wx-hour${i === 0 ? ' now' : ''}"><span class="t">${esc(h.time)}</span>${wxSvg(wxKind(h))}<b>${h.temp ?? '-'}°</b><span class="sky">${esc(h.precip && h.precip !== '없음' ? h.precip : h.sky ?? '')}</span><span class="pop"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5s-6 6.6-6 10.8a6 6 0 0 0 12 0C18 10.1 12 3.5 12 3.5z"/></svg>${h.pop == null ? '미제공' : esc(h.pop) + '%'}</span></div>`).join('');
  if (!chips && !tips && !cols) return '';
  return `<section class="wx-card" aria-label="산책 예정일의 날씨"><h3>산책 예정일의 날씨</h3>${chips || tips ? `<div class="wx-status">${chips}${tips ? `<ul class="wx-tips">${tips}</ul>` : ''}</div>` : ''}${cols ? `<div class="wx-hours" style="--n:${hours.length}">${cols}</div>` : ''}</section>`;
}

const telLink = p => p ? `<a class="link-btn" href="tel:${esc(String(p).replace(/[^0-9+]/g, ''))}"><span aria-hidden="true">📞</span>전화<b aria-hidden="true">↗</b></a>` : '';
const mapLinks = (name, lat, lon) => Number.isFinite(+lat) && Number.isFinite(+lon) ? `<a class="link-btn" href="https://map.kakao.com/link/map/${encodeURIComponent(name)},${lat},${lon}" target="_blank" rel="noopener"><span aria-hidden="true">🗺️</span>지도<b aria-hidden="true">↗</b></a><a class="link-btn" href="https://map.kakao.com/link/to/${encodeURIComponent(name)},${lat},${lon}" target="_blank" rel="noopener"><span aria-hidden="true">🧭</span>길찾기<b aria-hidden="true">↗</b></a>` : '';
/** 가까운 곳 목록 한 줄(이름·거리·전화·지도). 영업·출입은 확인하지 못한 값이라 안내 문구를 함께 둔다 */
const licBadge = x => x.licensed === true ? `<span class="pl-badge lic" title="행정안전부 영업 중 등록 업소${x.licensedOn ? ' · 인허가 ' + esc(String(x.licensedOn).slice(0, 7).replace('-', '.')) : ''}">인허가 확인</span>` : x.licensed === false ? '<span class="pl-badge unk">인허가 정보 미확인</span>' : '';
const petLine = x => x.pet ? `<p class="pet-cond">🐾 ${[x.pet.allowed, x.pet.breeds].filter(Boolean).map(esc).join(' · ')}${x.pet.need ? `<br>필요: ${esc(x.pet.need)}` : ''}${x.pet.etc ? `<br><small class="muted">${esc(x.pet.etc.split('\n')[0])}</small>` : ''}</p>` : '';
/** 장소 한 칸: 왼쪽 [이름·배지·주소] | 오른쪽 [거리 + 전화·지도·길찾기 세로] — 모든 폭에서 같은 2열(style.css) */
const placeRow = x => {
  const name = safeUrl(x.url) ? `<a class="ext" href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a>` : esc(x.name);
  const cat = x.category ?? x.type ?? '';
  const badges = `${cat ? `<span class="pl-badge">${esc(cat)}</span>` : ''}${x.open24 ? '<span class="pl-badge open24">24시·응급 표시</span>' : ''}${licBadge(x)}`;
  const links = `${telLink(x.phone ?? x.tel)}${mapLinks(x.name, x.lat, x.lon)}`;
  return `<li class="place split"><div class="pl-info split-main"><h4 class="pl-name">${name}</h4>${badges ? `<div class="pl-badges">${badges}</div>` : ''}${x.address ? `<p class="pl-addr">${esc(x.address)}</p>` : ''}${petLine(x)}</div><div class="pl-side split-side"><span class="d pl-dist">${x.distanceM != null ? km(x.distanceM) : ''}</span>${links ? `<div class="links">${links}</div>` : ''}</div></li>`;
};
const nearSection = (arr, title, note = '') => arr?.length ? `<div class="sec"><h3>${title}<small>${note}</small></h3><ul class="places">${arr.map(placeRow).join('')}</ul></div>` : '';

// 시간대 막대: 06~21시를 색(좋음·주의·위험)으로 한눈에
function hourBars(hourly, window) {
  if (!hourly?.length) return '';
  const LV = { ok: '좋음', warn: '주의', bad: '위험' };
  return `<section class="hour-bars" aria-label="시간대별 산책 판단"><h3>시간대별 판단 <small>${hourly[0]?.estimated ? '오전·오후 예보로 추정 · ' : ''}${window ? `추천 ${esc(window.from)}~${esc(window.to)}` : '시간대 추천 없음'}</small></h3>
    <!-- 40° 이상일 때만 노면 추정 숫자를 보이는 것은 표시 조건일 뿐 위험 판정선이 아니다(판정·색은 서버 level) -->
    <div class="hb-row" style="--n:${hourly.length}">${hourly.map(h => `<div class="hb lv-${esc(h.level)}" title="${esc(h.time)} ${esc(LV[h.level])} ${esc(h.reasons.join(', '))}"><span class="hb-t">${h.hour}</span><i></i><b>${h.temp ?? '-'}°</b>${h.pavement != null && h.pavement >= 40 ? `<em>${h.pavement}°</em>` : '<em></em>'}</div>`).join('')}</div>
    <p class="muted small-text">아래 작은 숫자는 노면 온도 추정값이에요(기온·하늘 상태로 계산, 실측 아님). 색: <span class="lg ok">좋음</span> <span class="lg warn">주의</span> <span class="lg bad">위험</span></p></section>`;
}

// ==== 캐릭터: app.js 와 한 글자도 다르지 않게 복사(test/try.test.mjs 가 같은지 검사). 고칠 때는 app.js 를 고치고 이 구간을 다시 복사 ====
const BREEDS = {
  //            크기        단두종        이중모            이름        그림(성견 기본, 앞이 대표)                     나이 전용 그림
  retriever:   { size: 'large',  brachy: false, doubleCoat: true,  label: '리트리버', art: ['retriever'], ages: {} },
  corgi:       { size: 'medium', brachy: false, doubleCoat: true,  label: '코기',     art: ['corgi'], ages: {} },
  pomeranian:  { size: 'small',  brachy: false, doubleCoat: true,  label: '포메',     art: ['pomeranian'], ages: {} },
  poodle:      { size: 'small',  brachy: false, doubleCoat: false, label: '푸들',     art: ['poodle'], ages: {} },
  bichon:      { size: 'small',  brachy: false, doubleCoat: false, label: '비숑',     art: ['bichon'], ages: {} },
  maltese:     { size: 'small',  brachy: false, doubleCoat: false, label: '말티즈',   art: ['maltese-1', 'maltese-4', 'maltese-5', 'maltese-2', 'maltese-3'], ages: {} },
  // 그림 파일은 소문자·숫자·하이픈 이름(예: saint-bernard-puppy). 아래는 그림이 생기면 art 에 이름만 넣으면 바로 후보가 된다(지금은 그림이 없어 건너뜀)
  saint_bernard:  { size: 'large',  brachy: true,  doubleCoat: true,  label: '세인트버나드', art: ['saint-bernard'], ages: { puppy: ['saint-bernard-puppy'], senior: ['saint-bernard-senior'] } },
  husky:          { size: 'large',  brachy: false, doubleCoat: true,  label: '허스키',       art: ['husky'], ages: { puppy: ['husky-puppy'], senior: ['husky-senior'] } },
  samoyed:        { size: 'large',  brachy: false, doubleCoat: true,  label: '사모예드',     art: ['samoyed'], ages: { puppy: ['samoyed-puppy'], senior: ['samoyed-senior'] } },
  chow_chow:      { size: 'medium', brachy: true,  doubleCoat: true,  label: '차우차우',     art: ['chow-chow'], ages: { puppy: ['chow-chow-puppy'], senior: ['chow-chow-senior'] } },
  jindo:          { size: 'medium', brachy: false, doubleCoat: true,  label: '진돗개',       art: ['jindo'], ages: { puppy: ['jindo-puppy'], senior: ['jindo-senior'] } },
  shiba:          { size: 'medium', brachy: false, doubleCoat: true,  label: '시바',         art: ['shiba'], ages: { puppy: ['shiba-puppy'], senior: ['shiba-senior'] } },
  french_bulldog: { size: 'small',  brachy: true,  doubleCoat: false, label: '프렌치불독',   art: ['french-bulldog'], ages: { puppy: ['french-bulldog-puppy'], senior: ['french-bulldog-senior'] } },
  pug:            { size: 'small',  brachy: true,  doubleCoat: false, label: '퍼그',         art: ['pug'], ages: { puppy: ['pug-puppy'], senior: ['pug-senior'] } },
  shih_tzu:       { size: 'small',  brachy: true,  doubleCoat: true,  label: '시츄',         art: ['shih-tzu'], ages: { puppy: ['shih-tzu-puppy'], senior: ['shih-tzu-senior'] } },
  chihuahua:      { size: 'small',  brachy: false, doubleCoat: false, label: '치와와',       art: ['chihuahua'], ages: { puppy: ['chihuahua-puppy'], senior: ['chihuahua-senior'] } },
  dachshund:      { size: 'small',  brachy: false, doubleCoat: false, label: '닥스훈트',     art: ['dachshund'], ages: { puppy: ['dachshund-puppy'], senior: ['dachshund-senior'] } }
};
// 옛 형식 {종류}-{1~5} 해석 고정(#34): 그림 이름 저장(#26)이 배포될 때의 운영 후보 표(97d1326~d4185b8, 0.1.6-17~19) 그대로.
// 옛 형식 아이는 이 표로만 후보 순번을 읽으므로 위 BREEDS 에 그림이 늘어도 운영에서 보이던 그림이 바뀌지 않는다. 이 표는 고치지 말 것.
const LEGACY_BREEDS = Object.freeze({
  retriever:      { size: 'large',  brachy: false, doubleCoat: true,  label: '리트리버',     art: ['retriever'], ages: {} },
  corgi:          { size: 'medium', brachy: false, doubleCoat: true,  label: '코기',         art: ['corgi'], ages: {} },
  pomeranian:     { size: 'small',  brachy: false, doubleCoat: true,  label: '포메',         art: ['pomeranian'], ages: {} },
  poodle:         { size: 'small',  brachy: false, doubleCoat: false, label: '푸들',         art: ['poodle'], ages: {} },
  bichon:         { size: 'small',  brachy: false, doubleCoat: false, label: '비숑',         art: ['bichon'], ages: {} },
  maltese:        { size: 'small',  brachy: false, doubleCoat: false, label: '말티즈',       art: ['maltese-1', 'maltese-4', 'maltese-5', 'maltese-2', 'maltese-3'], ages: {} },
  saint_bernard:  { size: 'large',  brachy: true,  doubleCoat: true,  label: '세인트버나드', art: ['saint-bernard'], ages: { puppy: ['saint-bernard-puppy'], senior: ['saint-bernard-senior'] } },
  husky:          { size: 'large',  brachy: false, doubleCoat: true,  label: '허스키',       art: ['husky'], ages: { puppy: ['husky-puppy'], senior: ['husky-senior'] } },
  chow_chow:      { size: 'medium', brachy: true,  doubleCoat: true,  label: '차우차우',     art: [], ages: { senior: ['chow-chow-senior'] } },
  shiba:          { size: 'medium', brachy: false, doubleCoat: true,  label: '시바',         art: ['shiba'], ages: { puppy: ['shiba-puppy'], senior: ['shiba-senior'] } },
  french_bulldog: { size: 'small',  brachy: true,  doubleCoat: false, label: '프렌치불독',   art: ['french-bulldog'], ages: { puppy: ['french-bulldog-puppy'] } },
  pug:            { size: 'small',  brachy: true,  doubleCoat: false, label: '퍼그',         art: ['pug'], ages: { puppy: ['pug-puppy'], senior: ['pug-senior'] } },
  shih_tzu:       { size: 'small',  brachy: true,  doubleCoat: true,  label: '시츄',         art: ['shih-tzu'], ages: { puppy: ['shih-tzu-puppy'], senior: ['shih-tzu-senior'] } }
});
const ART_NAME = { 'maltese-2': '말티 달리기', 'maltese-3': '말티 갸우뚱', 'maltese-4': '말티 윙크', 'maltese-5': '말티 리본' };
const DEFAULT_CARICATURE = 'retriever'; // 모르는 값은 대표 마스코트
const SIZE_RANK = { small: 0, medium: 1, large: 2 }, SIZE_KO = { small: '소형', medium: '중형', large: '대형' }, AGE_KO = { puppy: '강아지', adult: '성견', senior: '노령견' };
const AGE_PREFIX = { puppy: '아기 ', senior: '어르신 ' };
/** 4가지 특성 → 후보(최대 5). 크기가 최우선: 크기가 두 단계 다르면(소형↔대형) 절대 넣지 않고, 같은 크기 → 한 단계 차이 순.
 *  그다음 단두종·이중모가 맞는 견종, 나이 전용 그림 순. 견종마다 대표 1장을 먼저 고르고 남는 칸만 같은 견종의 다른 그림으로 채운다.
 *  같은·이웃 크기 그림이 5장이 안 되면 다른 크기로 채우지 않고 후보 수를 줄인다. */
function characterCandidates(d = {}, table = BREEDS) {
  const size = SIZE_RANK[d.size] != null ? d.size : 'medium', age = AGE_KO[d.age] ? d.age : 'adult';
  const flat = Boolean(d.flatFace), coat = Boolean(d.thickCoat), list = [];
  for (const [order, [id, b]] of Object.entries(table).entries()) {
    const gap = Math.abs(SIZE_RANK[b.size] - SIZE_RANK[size]); if (gap > 1) continue;
    // 그 나이 전용 그림이 있으면 그것만(같은 견종의 성견 그림 + 나이 변형을 또 넣지 않음), 없으면 성견 그림을 나이 변형으로
    const own = b.ages?.[age] ?? [], arts = own.length ? own : b.art; if (!arts.length) continue;
    // 대형 아이에게 중형은 '중대형'으로 허용하되 같은 크기보다 뒤. 소형 아이에게 중형도 같은 방식
    let score = (gap === 0 ? 100 : 40) + (flat === b.brachy ? (flat ? 25 : 5) : flat ? -10 : -3) + (coat === b.doubleCoat ? (coat ? 20 : 4) : coat ? -8 : -2);
    arts.forEach((art, i) => list.push({ art, breed: id, gap, rank: i, order, score: score - i * 0.5 + ((b.ages?.[age] ?? []).includes(art) ? 30 : 0), dedicated: (b.ages?.[age] ?? []).includes(art) }));
  }
  // 순서: 같은 크기 견종 대표 → 같은 크기의 다른 그림 → 이웃 크기 대표 → 이웃 크기의 다른 그림 (각 묶음 안은 점수순)
  const tier = x => x.gap * 2 + (x.rank > 0 ? 1 : 0);
  list.sort((x, y) => tier(x) - tier(y) || y.score - x.score || x.order - y.order);
  return list.slice(0, 5).map(x => ({ art: x.art, breed: x.breed, ageVariant: x.dedicated ? null : (age === 'adult' ? null : age), ageBadge: age === 'adult' ? null : age,
    label: (age === 'adult' ? '' : AGE_PREFIX[age]) + (ART_NAME[x.art] ?? table[x.breed].label) })); // 전용 그림도 '아기'·'어르신' 이름(은빛 필터는 변형에만)
}
const comboLabel = d => [SIZE_KO[d.size] ?? '중형', AGE_KO[d.age] ?? '성견', d.flatFace ? '단두종' : '', d.thickCoat ? '이중모' : ''].filter(Boolean).join(' · ');
const kindOf = d => d?.flatFace ? 'flat' : d?.thickCoat ? 'coat' : (['small', 'medium', 'large'].includes(d?.size) ? d.size : 'medium');
const avatarId = d => /^(small|medium|large|flat|coat)-[1-5]$/.test(d?.avatar ?? '') ? d.avatar : `${kindOf(d)}-${((Number(d?.id) || 0) % 5) + 1}`;
// 백엔드 cleanAvatar 와 같은 모양 검사(소문자 시작, 소문자·숫자 조각을 - 또는 _ 로 4번까지, 40자 이하, 옛 형식처럼 보이는 값 제외)
const isArtId = v => typeof v === 'string' && v.length <= 40 && /^[a-z][a-z0-9]*(?:[-_][a-z0-9]+){0,4}$/.test(v) && !/^(small|medium|large|flat|coat)-[0-9]+$/.test(v);
const artBreed = name => Object.entries(BREEDS).find(([, b]) => b.art.includes(name) || Object.values(b.ages ?? {}).flat().includes(name))?.[0] ?? null;
/** 후보 밖의 그림(저장된 그림 이름)을 후보와 같은 모양으로. 표에 없는 이름(삭제·미생성)이면 null */
function artEntry(art, d = {}) {
  const breed = artBreed(art); if (!breed) return null;
  const age = AGE_KO[d.age] ? d.age : 'adult', b = BREEDS[breed], dedicated = (b.ages?.[age] ?? []).includes(art);
  return { art, breed, ageVariant: dedicated || age === 'adult' ? null : age, ageBadge: age === 'adult' ? null : age, label: (age === 'adult' ? '' : AGE_PREFIX[age]) + (ART_NAME[art] ?? b.label) };
}
const DEFAULT_CHARACTER = { art: DEFAULT_CARICATURE, breed: 'retriever', label: '리트리버', ageVariant: null };
/** 저장 id → 보여 줄 그림. 그림 이름이면 그 그림 그대로(후보 순서와 무관), 옛 형식이면 고정된 옛 후보 표(LEGACY_BREEDS)에서 그 순번(후보가 적으면 1번) */
const characterFor = d => {
  if (isArtId(d?.avatar)) { const c = characterCandidates(d); return c.find(x => x.art === d.avatar) ?? artEntry(d.avatar, d) ?? c[0] ?? DEFAULT_CHARACTER; }
  const c = characterCandidates(d, LEGACY_BREEDS), n = Number(avatarId(d).slice(-1)) || 1; return c[n - 1] ?? c[0] ?? DEFAULT_CHARACTER;
};
// 같은 이름으로 그림 파일을 교체했을 때(이름 = 저장 id 라 바꿀 수 없음) 브라우저 캐시의 옛 그림을 쓰지 않게 주소에 판 번호를 붙인다. 교체할 때마다 +1
const ART_REV = 4;
const caricatureSrc = name => { const n = Object.values(BREEDS).some(b => b.art.includes(name) || Object.values(b.ages ?? {}).flat().includes(name)) ? name : DEFAULT_CARICATURE; return `assets/caricatures/${n}.webp?v=${ART_REV}`; };
const AGE_BADGE = { puppy: '아기', senior: '어르신' };
const avatar = (d, cls = '') => { const ch = characterFor(d); return `<span class="dog-ava ${cls}${ch.ageVariant ? ' age-' + ch.ageVariant : ''}" aria-hidden="true"><img src="${caricatureSrc(ch.art)}" alt="" width="96" height="96" loading="lazy" decoding="async">${AGE_BADGE[d?.age] ? `<i class="ava-badge">${AGE_BADGE[d.age]}</i>` : ''}</span>`; };
// ==== 캐릭터 끝 ====

// ---------- 체험 전용 ----------
function toast(msg, ms = 3200) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, ms); }
const kstDate = (offset = 0) => new Date(Date.now() + 9 * 3600000 + offset * 86400000).toISOString().slice(0, 10);
const nextSaturday = () => { const d = new Date(Date.now() + 9 * 3600000); return kstDate((6 - d.getUTCDay() + 7) % 7); };
const SIZES = [{ id: 'small', label: '소형' }, { id: 'medium', label: '중형' }, { id: 'large', label: '대형' }];
const AGES = [{ id: 'puppy', label: '강아지' }, { id: 'adult', label: '성견' }, { id: 'senior', label: '노령견' }];
const SIZE_EX = { small: '예: 치와와·말티즈·푸들·포메라니안·요크셔테리어', medium: '예: 시바·비글·웰시코기·보더콜리·스패니얼', large: '예: 골든·래브라도 리트리버·진돗개·셰퍼드·허스키' };
const AGE_HINT = { puppy: '1살 미만. 예방접종 중이면 짧게, 사람 많은 곳은 피해요', adult: '1~6살. 가장 활동적인 시기예요', senior: '7살부터(대형견은 5~6살부터). 천천히 평평한 길로 걸어요' };
const SIGNAL_LABEL = { go: '산책 딱 좋아요', caution: '시간·발바닥 주의', indoor: '실내 놀이 추천' };
// 로그인해야 보이는 섹션(결과 화면 순서 그대로). 제목만 보여 주고 내용은 비운다
const LOCKED = [
  { icon: '🚶', title: '산책 코스', note: '두루누비 걷기 코스', rows: 2 },
  { icon: '🚨', title: '응급 · 가까운 동물병원', note: '24시·응급 표시', rows: 2 },
  { icon: '🏥', title: '동물병원', note: '6km 안 · 인허가 확인', rows: 2 },
  { icon: '✂️', title: '애견 미용', note: '4km 안', rows: 1 },
  { icon: '🛍️', title: '애견샵·용품', note: '4km 안', rows: 1 },
  { icon: '🐾', title: '반려동물 동반 가능 장소', note: '한국관광공사', rows: 1 }
];
const sel = { size: null, age: null, date: 'today' };
let origin = null; // { value: '37.5,127.0' | '서울 성동구 성수동', label }
let busy = false;

// ---------- 체험 → 신청 전환 측정: 체험 화면 방문·베타 안내 창·'베타 테스트 신청하기' 누름(같은 날 같은 사람은 서버가 1번만 센다) ----------
// 판단 실행·신청 완료는 서버가 성공했을 때 직접 센다. 실패해도 화면에는 아무 영향이 없다.
const step = s => { try { api('/v1/funnel', { method: 'POST', noAuth: true, keepalive: true, timeoutMs: 5000, body: JSON.stringify({ step: s }) }).catch(() => {}); } catch { /* 무시 */ } };
if (document.prerendering) document.addEventListener('prerenderingchange', () => step('try_view'), { once: true }); else step('try_view');
document.addEventListener('click', e => { if (e.target.closest('a[href="register.html"]')) step('try_cta'); }, true);

// ---------- 체험 산책 판단: 하루 5번(서버가 판정, 화면은 남은 횟수를 보여 주기만) ----------
const DEMO_MAX = 5, LIMIT_MSG = `산책 신호 확인 체험은 하루 ${DEMO_MAX}번까지예요. 베타 테스트 계정이 있으면 횟수 걱정 없이 아이별로 확인하고 기록까지 남길 수 있어요.`;
const todayKst = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
function getLeft() { try { const v = JSON.parse(localStorage.getItem('tailtrail.demoLeft') || 'null'); return v?.day === todayKst() && Number.isInteger(v.left) ? v.left : DEMO_MAX; } catch { return DEMO_MAX; } }
function setLeft(n) { try { localStorage.setItem('tailtrail.demoLeft', JSON.stringify({ day: todayKst(), left: n })); } catch { /* 저장 못 해도 서버가 판정 */ } drawLeft(); }
function drawLeft() {
  const n = getLeft(), btn = $('#btnTry');
  $('#tryLeft').innerHTML = n > 0 ? `오늘 체험 <b>${DEMO_MAX}번 중 ${n}번</b> 남았어요` : `오늘 체험 ${DEMO_MAX}번을 모두 썼어요 · 내일 다시 5번`;
  if (!busy) btn.textContent = n > 0 ? '🐾 산책 신호 확인하기' : '베타 계정으로 계속 확인하기';
}

// 베타 신청 안내 창(아이·장소 추가, 잠긴 섹션, 하루 5번 초과에서 열린다)
function openBeta(reason) {
  step('try_lock');
  $('#betaReason').textContent = reason;
  const d = $('#betaDialog'); if (!d.open) d.showModal();
}
$('#betaClose').onclick = () => $('#betaDialog').close();
$('#btnMoreDog').onclick = () => openBeta('체험에서는 아이 1마리만 등록할 수 있어요. 베타 테스트 계정이 있으면 최대 5마리까지 등록하고 번갈아 판단할 수 있어요.');
$('#btnMorePlace').onclick = () => openBeta('체험에서는 출발지 1곳만 쓸 수 있어요. 베타 테스트 계정이 있으면 자주 걷는 곳을 저장해 두고 골라 쓸 수 있어요.');
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d) d.close(); }); // 바깥을 누르면 닫기

// 이미 로그인한 사람은 체험이 아니라 앱으로
try { if (sessionStorage.getItem('tailtrail.auth')) location.replace('index.html'); } catch { /* 저장소를 못 읽으면 체험 그대로 */ }
// 로그인 화면에서 직접 로그아웃하고 온 경우: 한 번 알려 주고 주소에서 표시를 지운다(새로 고침해도 다시 뜨지 않게)
if (new URLSearchParams(location.search).has('logout')) { history.replaceState(null, '', location.pathname); setTimeout(() => toast('로그아웃했어요. 다시 쓰려면 오른쪽 위 로그인을 눌러 주세요.', 4500), 300); }

document.addEventListener('error', ev => { const t = ev.target; if (t?.tagName === 'IMG' && /assets\/caricatures\//.test(t.getAttribute('src') || '') && !t.dataset.fallback) { t.dataset.fallback = '1'; t.src = caricatureSrc(DEFAULT_CARICATURE); } }, true);

// ---------- 의견 보내기(로그인 후 하단 '의견' 탭과 같은 별점 + 500자, 하루 5번). 아이디가 없어 서버가 IP 해시로 구분한다 ----------
let rating = null;
function setRating(v) { rating = rating === v ? null : v; document.querySelectorAll('#opinionDialog .star').forEach(b => { b.classList.toggle('on', !!rating && Number(b.dataset.v) <= rating); b.setAttribute('aria-pressed', String(Number(b.dataset.v) === rating)); }); }
document.querySelectorAll('#opinionDialog .star').forEach(b => b.onclick = () => setRating(Number(b.dataset.v)));
function openOpinion() { $('#opinionMsg').textContent = ''; const d = $('#opinionDialog'); if (!d.open) d.showModal(); }
$('#btnOpinion').onclick = openOpinion;
$('#opinionClose').onclick = () => $('#opinionDialog').close();
$('#opinionText').addEventListener('input', () => { $('#opinionCount').textContent = `${$('#opinionText').value.length}/500`; });
$('#opinionForm').onsubmit = async e => {
  e.preventDefault(); const text = $('#opinionText').value.trim(), m = $('#opinionMsg');
  if (!text) { m.textContent = '의견을 한 줄이라도 적어 주세요.'; return; }
  $('#opinionSend').disabled = true; m.textContent = '';
  try {
    await api('/v1/demo/opinion', { method: 'POST', noAuth: true, timeoutMs: 15000, body: JSON.stringify({ rating, text }) });
    $('#opinionText').value = ''; $('#opinionCount').textContent = '0/500'; rating = null; setRating(null); $('#opinionDialog').close();
    toast('소중한 의견 감사합니다! 더 나은 오늘의하루로 보답할게요.');
  } catch (err) { m.textContent = errText(err) || '의견을 보내지 못했어요. 잠시 뒤 다시 시도해 주세요.'; }
  finally { $('#opinionSend').disabled = false; }
};

// ---------- 인스타그램 공유: 결과 이미지 카드(1080×1350, 피드·스토리) · 링크 공유/복사 ----------
// 이미지는 브라우저에서 바로 그린다(서버·외부 서비스로 보내지 않음). 휴대폰은 공유 창(인스타그램·카카오톡 등), 컴퓨터는 이미지 저장.
const SHARE_URL = (window.TAILTRAIL_PUBLIC_URL || 'https://jaegyunkim.github.io/frontend-tail-trail/') + 'try.html?from=share';
const SIG_COLOR = { go: '#2F6B4F', caution: '#A86A12', indoor: '#B4443A' };
const FONT = "'Pretendard Variable', Pretendard, 'Noto Sans KR', -apple-system, sans-serif";
const loadImg = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
/** 한 줄 너비를 넘으면 줄바꿈(한국어는 글자 단위), 최대 줄 수를 넘으면 … */
function wrapText(ctx, text, maxW, maxLines) {
  const lines = []; let cur = '';
  for (const ch of String(text)) { if (ctx.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch.trimStart(); } else cur += ch; }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = lines[maxLines - 1].replace(/.$/, '…'); }
  return lines;
}
export async function drawShareCard(p, who) {
  try { await document.fonts?.ready; } catch { /* 기본 글꼴로 */ }
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const w = p.walk, gc = GC[w.gate] ?? 'caution', color = SIG_COLOR[gc];
  const round = (X, Y, w2, h2, r) => { x.beginPath(); x.roundRect ? x.roundRect(X, Y, w2, h2, r) : x.rect(X, Y, w2, h2); };
  x.fillStyle = '#F7F5EF'; x.fillRect(0, 0, W, H);
  // 위: 신호 색 띠 + 신호등
  x.fillStyle = color; round(60, 60, W - 120, 300, 48); x.fill();
  [['#E5534B', 0], ['#F2C14E', 1], ['#3FB27F', 2]].forEach(([col, i]) => { x.beginPath(); x.arc(150 + i * 70, 140, 24, 0, Math.PI * 2); x.fillStyle = ({ go: 2, caution: 1, indoor: 0 })[gc] === i ? col : 'rgba(255,255,255,.25)'; x.fill(); });
  x.fillStyle = '#fff'; x.font = `800 30px ${FONT}`; x.fillText('오늘의하루 · 산책 신호', 370, 150);
  x.font = `900 76px ${FONT}`; x.fillText(SIGNAL_LABEL[gc] ?? w.gateName, 110, 290);
  // 아이 캐릭터 + 이름
  const img = await loadImg(caricatureSrc(characterFor(who).art));
  x.fillStyle = '#FFFFFF'; round(60, 400, W - 120, 560, 48); x.fill();
  if (img) { x.save(); x.beginPath(); x.arc(220, 560, 110, 0, Math.PI * 2); x.closePath(); x.fillStyle = '#F3EEE4'; x.fill(); x.clip(); x.drawImage(img, 110, 450, 220, 220); x.restore(); }
  x.fillStyle = '#1F2A24'; x.font = `900 52px ${FONT}`; x.fillText(who.name || '우리 아이', 370, 535);
  x.fillStyle = '#5F6B64'; x.font = `600 32px ${FONT}`; x.fillText(dogSub(who), 370, 590);
  x.fillStyle = '#1F2A24'; x.font = `800 46px ${FONT}`;
  const hl = wrapText(x, w.headline, W - 240, 2); hl.forEach((l, i) => x.fillText(l, 110, 760 + i * 62));
  x.fillStyle = '#5F6B64'; x.font = `600 30px ${FONT}`; x.fillText(`${p.dateLabel} · ${p.place}`.slice(0, 40), 110, 760 + hl.length * 62 + 22); // 날짜는 문장 바로 아래
  // 숫자 3칸
  const s = p.weather.short, temp = s?.temp ? `${s.temp.min}~${s.temp.max}°` : p.weather.mid?.temp?.min != null ? `${p.weather.mid.temp.min}~${p.weather.mid.temp.max}°` : '-';
  [[String(w.score), w.gate === 'time' ? '추천 시간 점수' : '산책 점수'], [w.minutes ? `${w.minutes}분` : '-', '알맞은 산책'], [w.window ? `${w.window.from}~` : temp, w.window ? '추천 시작' : '기온']].forEach(([v, l], i) => {
    const X = 60 + i * 330; x.fillStyle = '#FFFFFF'; round(X, 1000, 300, 170, 36); x.fill();
    x.fillStyle = i === 0 ? color : '#1F2A24'; x.font = `900 58px ${FONT}`; x.textAlign = 'center'; x.fillText(v, X + 150, 1085); x.fillStyle = '#5F6B64'; x.font = `600 26px ${FONT}`; x.fillText(l, X + 150, 1135); x.textAlign = 'left';
  });
  // 아래: 초대 문구 + 주소 + 참고 안내
  x.fillStyle = '#24553F'; x.font = `800 36px ${FONT}`; x.textAlign = 'center'; x.fillText('우리 아이도 가입 없이 1분이면 확인해요 🐾', W / 2, 1238);
  x.fillStyle = '#5F6B64'; x.font = `600 26px ${FONT}`; x.fillText('jaegyunkim.github.io/frontend-tail-trail', W / 2, 1284);
  x.font = `500 21px ${FONT}`; x.fillText('날씨 자료로 계산한 참고 정보예요 · 노면 온도는 추정값', W / 2, 1322); x.textAlign = 'left';
  return new Promise(ok => c.toBlob(ok, 'image/png'));
}
async function shareResult(p, who) {
  const btn = $('#tryResult [data-share-img]'); if (btn) btn.disabled = true;
  try {
    const blob = await drawShareCard(p, who); if (!blob) throw new Error('이미지를 만들지 못했어요');
    const file = new File([blob], '오늘의하루-산책신호.png', { type: 'image/png' });
    const text = `${who.name || '우리 아이'} 오늘 산책 신호: ${SIGNAL_LABEL[GC[p.walk.gate] ?? 'caution']} 🐾 우리 아이도 확인해 보세요`;
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: '오늘의하루 산책 신호', text: `${text} ${SHARE_URL}` }); step('try_share'); } catch (e) { if (e?.name !== 'AbortError') throw e; }
    } else {
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      step('try_share'); toast('이미지를 저장했어요. 인스타그램 피드·스토리에 올려 보세요!', 4500);
    }
  } catch (e) { toast(errText(e) || '이미지를 만들지 못했어요. 링크 공유를 이용해 주세요'); }
  finally { if (btn) btn.disabled = false; }
}
async function shareLink() {
  const data = { title: '오늘의하루 · 오늘 우리 아이, 나가도 될까요?', text: '가입 없이 1분, 우리 아이 산책 신호를 확인해 보세요 🐾', url: SHARE_URL };
  try {
    if (navigator.share) { await navigator.share(data); step('try_share'); return; }
    await navigator.clipboard.writeText(SHARE_URL); step('try_share'); toast('링크를 복사했어요. 인스타그램 DM·카카오톡에 붙여 넣어 보세요!');
  } catch (e) { if (e?.name !== 'AbortError') toast('링크를 복사하지 못했어요: ' + SHARE_URL, 6000); }
}
// 공유 링크로 들어온 방문은 따로 센다(같은 날 같은 사람 1번). 주소에서 표시는 지운다
if (new URLSearchParams(location.search).get('from') === 'share') { step('share_view'); history.replaceState(null, '', location.pathname); }

// ---------- 칩 ----------
function chips(el, items, current, onPick) {
  el.innerHTML = items.map(i => `<button type="button" class="chip${i.sub ? ' two' : ''}" role="radio" aria-checked="${i.id === current}" data-id="${esc(i.id)}">${i.sub ? `<span class="chip-main">${esc(i.label)}</span><span class="chip-sub">${esc(i.sub)}</span>` : esc(i.label)}</button>`).join('');
  el.onclick = e => { const b = e.target.closest('.chip'); if (!b) return; el.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-checked', String(c === b))); onPick(b.dataset.id); };
}
// 라디오 묶음 방향키: ←↑ 이전, →↓ 다음(끝에서 처음으로). 고르면 바로 선택된다(라디오 버튼과 같은 동작)
document.addEventListener('keydown', e => {
  const g = e.target.closest?.('[role=radiogroup]'); if (!g || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
  const items = [...g.querySelectorAll('[role=radio]')], i = items.indexOf(e.target.closest('[role=radio]')); if (i < 0) return;
  e.preventDefault(); const n = items[(i + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length]; n.focus(); n.click();
});
chips($('#dogSize'), SIZES, sel.size, v => { sel.size = v; $('#dogSizeHint').textContent = SIZE_EX[v]; drawDog(); });
chips($('#dogAge'), AGES, sel.age, v => { sel.age = v; $('#dogAgeHint').textContent = AGE_HINT[v]; drawDog(); });
for (const id of ['#dogFlat', '#dogCoat']) $(id).addEventListener('change', drawDog);
$('#dogName').addEventListener('input', drawDogCard);

// ---------- 우리 아이 카드·캐릭터 고르기(로그인 후 '오늘' 탭의 아이 카드·등록 시트와 같은 모양) ----------
const draft = { variant: 1, picked: false, art: null, prev: null };
/** 지금 입력한 아이(크기·나이를 아직 안 골랐으면 중형·성견 기준으로 캐릭터만 미리 보여 준다) */
const dogBody = () => ({ name: $('#dogName').value.trim() || '우리 아이', size: sel.size ?? 'medium', age: sel.age ?? 'adult', flatFace: $('#dogFlat').checked, thickCoat: $('#dogCoat').checked, avatar: draft.art ?? undefined });
function drawDogCard() {
  const d = dogBody(), ready = sel.size && sel.age;
  $('#dogPickCur').innerHTML = `${avatar(d)}<b>${esc(d.name)}</b><small>${ready ? esc(dogSub(d)) : '크기·나이를 골라 주세요'}</small>`;
  $('#dogSay').innerHTML = `${avatar(d, 'agent sm')}<div class="say-bubble"><b>${esc(d.name)}</b><p>${ready ? '오늘 같이 걸을 준비 됐어요!' : '나는 어떤 아이인지 알려 주세요!'}</p></div>`;
}
/** 캐릭터 후보: 직접 고른 그림이 새 후보에도 있으면 유지, 없으면 같은 견종, 그것도 없으면 1번 */
function drawDog() {
  const body = dogBody(), cands = characterCandidates(body);
  if (draft.picked && draft.prev) { let i = cands.findIndex(c => c.art === draft.prev.art); if (i < 0) i = cands.findIndex(c => c.breed === draft.prev.breed); draft.variant = i >= 0 ? i + 1 : 1; }
  if (draft.variant > cands.length) draft.variant = 1;
  const cur = cands[draft.variant - 1]; draft.art = cur?.art ?? null; draft.prev = cur ?? null;
  $('#dogAvatarKind').textContent = comboLabel(body);
  $('#dogAvatar').innerHTML = cands.map((c, i) => { const n = i + 1; return `<button type="button" class="ava-opt${n === draft.variant ? ' on' : ''}" role="radio" aria-checked="${n === draft.variant}" data-n="${n}" aria-label="${esc(c.label)}"><span class="ava-img${c.ageVariant ? ' age-' + c.ageVariant : ''}${c.ageBadge ? ' badge-' + c.ageBadge : ''}"><img src="${caricatureSrc(c.art)}" alt="" width="64" height="64" decoding="async"></span><small>${esc(c.label)}</small></button>`; }).join('');
  $('#dogAvatar').querySelectorAll('.ava-opt').forEach(b => b.onclick = () => { draft.variant = Number(b.dataset.n); draft.picked = true; draft.prev = null; drawDog(); });
  drawDogCard();
}
const md = d => `${+d.slice(5, 7)}/${+d.slice(8)} ${'일월화수목금토'[new Date(d + 'T00:00:00Z').getUTCDay()]}`;
const sat = nextSaturday(), sun = kstDate(Math.round((Date.parse(sat) - Date.parse(kstDate(0))) / 86400000) + 1);
const DATES = { today: kstDate(0), tomorrow: kstDate(1), after: kstDate(2), sat, sun };
chips($('#dateChips'), [{ id: 'today', label: '오늘', sub: md(DATES.today) }, { id: 'tomorrow', label: '내일', sub: md(DATES.tomorrow) }, { id: 'after', label: '모레', sub: md(DATES.after) }, { id: 'sat', label: '토요일', sub: md(sat) }, { id: 'sun', label: '일요일', sub: md(sun) }], sel.date, v => { sel.date = v; });

// ---------- 출발지(1곳): 현재 위치 또는 주소 ----------
let originStepSent = false;
function setOrigin(value, label) {
  origin = { value, label };
  if (!originStepSent) { originStepSent = true; if (document.prerendering) document.addEventListener('prerenderingchange', () => step('try_origin'), { once: true }); else step('try_origin'); } // 체험 전환 '출발지 정함'(같은 날 같은 사람 1번은 서버가 거른다)
  $('#originNow').innerHTML = `<b>${esc(label)}</b> <span class="muted">에서 출발해요</span>`;
  $('#tryMsg').textContent = '';
}
let locating = false;
/** 위치 권한 상태: granted · prompt(아직 안 물음) · denied · unknown(브라우저가 알려 주지 않음) */
async function geoState() { try { return (await navigator.permissions?.query({ name: 'geolocation' }))?.state ?? 'unknown'; } catch { return 'unknown'; } }
/** 위치가 허용되지 않았을 때 안내 창. 한 번 거부한 위치 권한은 브라우저가 웹페이지에서 허용 창을 다시 띄우지 못하게 막아서, 허용 방법을 안내하고 다시 시도하게 한다 */
function openGeoHelp() { const d = $('#geoDialog'); if (!d.open) d.showModal(); }
$('#geoClose').onclick = () => $('#geoDialog').close();
$('#geoAddr').onclick = () => { $('#geoDialog').close(); $('#btnAddr').click(); };
$('#geoRetry').onclick = async () => {
  if ((await geoState()) === 'denied') { $('#geoMsg').textContent = '아직 위치가 허용되지 않았어요. 위 방법으로 허용한 뒤 다시 눌러 주세요(허용 후 새로 고침이 필요할 수 있어요).'; return; }
  $('#geoDialog').close(); locate();
};
function locate() {
  if (locating) return; locating = true; $('#originNow').textContent = '현재 위치를 찾는 중이에요…';
  const done = () => { locating = false; };
  navigator.geolocation.getCurrentPosition(async p => {
    const lat = p.coords.latitude.toFixed(4), lon = p.coords.longitude.toFixed(4), coords = `${lat},${lon}`;
    setOrigin(coords, '현재 위치'); $('#originNow').innerHTML = '<b>현재 위치</b> <span class="muted">주소를 확인하는 중이에요…</span>';
    let label = null;
    try { label = (await api(`/v1/demo/place-name?lat=${lat}&lon=${lon}`, { noAuth: true, timeoutMs: 10000 })).label; } catch (e) { if (e?.status === 400) { done(); origin = null; $('#originNow').textContent = '국내 위치만 안내할 수 있어요. 주소로 찾아 주세요'; return; } }
    done(); if (origin?.value === coords) setOrigin(coords, label ? `현재 위치 · ${label}` : '현재 위치(주소를 찾지 못했어요)');
  }, e => {
    done(); $('#originNow').textContent = origin ? `${origin.label}에서 출발해요` : '아직 고르지 않았어요';
    if (e?.code === 1) { $('#geoMsg').textContent = ''; openGeoHelp(); return; } // 거부(또는 기기 위치 서비스 꺼짐)
    toast('현재 위치를 찾지 못했어요. 다시 시도하거나 주소로 찾아 주세요');
  }, { timeout: 10000, maximumAge: 600000 });
}
/** 체험판에서는 현재 위치로를 끄고 주소로 찾기만 쓴다(try.html 의 disabled). 버튼이 꺼져 있으면 아무것도 하지 않는다 */
const GPS_OFF = () => $('#btnGps').hasAttribute('disabled') && !locating;
$('#btnGps').onclick = async () => {
  if (GPS_OFF()) return;
  if (!navigator.geolocation) return toast('이 기기에서는 위치를 쓸 수 없어요. 주소로 찾아 주세요');
  const st = await geoState();
  if (st === 'denied') { $('#geoMsg').textContent = ''; return openGeoHelp(); }
  if (st === 'prompt') toast('위치 허용 창이 뜨면 "허용"을 눌러 주세요', 5000); // 브라우저가 허용 창을 띄운다
  locate();
};
let postcodeLoading = null;
function loadPostcode() {
  if (window.daum?.Postcode) return Promise.resolve();
  return postcodeLoading ??= new Promise((ok, no) => {
    const urls = ['https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js', 'https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js'];
    const next = i => { if (i >= urls.length) { postcodeLoading = null; return no(new Error('주소 검색을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.')); }
      const s = document.createElement('script'); s.src = urls[i]; s.async = true; s.onload = () => window.daum?.Postcode ? ok() : (s.remove(), next(i + 1)); s.onerror = () => { s.remove(); next(i + 1); }; document.head.appendChild(s); };
    next(0);
  });
}
/** 고른 주소를 동 단위까지만 서버에 기록(어느 지역에서 체험하는지). 실패해도 체험은 그대로 */
function saveAddress(d) {
  api('/v1/demo/address', { method: 'POST', noAuth: true, timeoutMs: 8000, body: JSON.stringify({ sido: d.sido || '', sigungu: d.sigungu || '', dong: d.bname1 || d.bname || '' }) }).catch(() => {});
}
const coarseAddress = d => [d.sido, d.sigungu, d.bname1 || d.bname || ''].filter(Boolean).join(' ');
$('#addrClose').onclick = () => $('#addrDialog').close();
// 주소 검색(카카오)을 못 불러오거나 쓰기 어려울 때: 동네 이름을 직접 입력. 위치 확인은 판단할 때 서버가 한다(못 찾으면 그때 안내)
const MANUAL_RE = /^[가-힣0-9A-Za-z .·-]{2,40}$/;
function showManual(focus = true) { $('#addrManual').hidden = false; $('#addrManualOpen').hidden = true; if (focus) $('#addrManualInput').focus(); }
$('#addrManualOpen').onclick = () => showManual();
$('#addrManual').onsubmit = async e => {
  e.preventDefault();
  const v = $('#addrManualInput').value.trim().replace(/\s+/g, ' '), btn = $('#addrManual button[type=submit]'), m = $('#addrMsg');
  if (!MANUAL_RE.test(v)) { m.textContent = '동네 이름을 2~40자로 적어 주세요(한글·숫자·영문)'; return; }
  if (btn.disabled) return; btn.disabled = true; m.textContent = '';
  // 정하기 전에 서버에서 실제 위치를 확인한다(판단할 때가 아니라 지금 틀린 이름을 알려 준다). 확인되면 동 단위로 주소 통계에도 남긴다
  try {
    const r = await api(`/v1/demo/resolve?q=${encodeURIComponent(v)}`, { noAuth: true, timeoutMs: 10000 });
    $('#addrDialog').close(); setOrigin(v, r.label ? `${v} · ${r.label}` : v); rememberOrigin(v);
    if (r.sido) saveAddress({ sido: r.sido, sigungu: r.sigungu, bname: r.dong });
  } catch (err) {
    const t = errText(err).replace(/([^.?!])$/, '$1.');
    m.textContent = err?.status === 400 ? `${t} 다른 이름(예: 구 이름과 함께)으로 다시 적어 주세요.` : `${t} 잠시 후 다시 시도해 주세요.`;
  } finally { btn.disabled = false; }
};
$('#btnAddr').onclick = async () => {
  const dlg = $('#addrDialog'), box = $('#postcodeBox'); $('#addrMsg').textContent = ''; box.innerHTML = ''; box.hidden = false;
  $('#addrManual').hidden = true; $('#addrManualOpen').hidden = false; $('#addrManualInput').value = ''; dlg.showModal();
  try { await loadPostcode(); } catch (e) { box.hidden = true; $('#addrMsg').textContent = `${errText(e)} 아래에 동네 이름을 직접 적어 주세요.`; showManual(); return; }
  new window.daum.Postcode({ width: '100%', height: '100%', oncomplete: d => { dlg.close(); const a = coarseAddress(d); setOrigin(a, a); saveAddress(d); rememberOrigin(a); } }).embed(box, { autoClose: false });
};

// 지난번 '주소로 찾기' 주소를 이 기기에만 기억(30일). 다시 오면 출발지에 미리 채운다(서버 기록은 다시 보내지 않음)
const ORIGIN_KEY = 'tailtrail.trialOrigin', ORIGIN_DAYS = 30;
function rememberOrigin(a) { try { localStorage.setItem(ORIGIN_KEY, JSON.stringify({ value: a, at: Date.now() })); } catch { /* 저장소가 없으면 기억만 빠진다 */ } }
function restoreOrigin() {
  try {
    const o = JSON.parse(localStorage.getItem(ORIGIN_KEY) || 'null');
    if (!o || typeof o.value !== 'string' || !o.value || o.value.length > 100 || !(Date.now() - o.at < ORIGIN_DAYS * 86400000)) { localStorage.removeItem(ORIGIN_KEY); return; }
    if (origin) return;
    setOrigin(o.value, o.value);
    $('#originNow').innerHTML = `<b>${esc(o.value)}</b> <span class="muted">에서 출발해요 · 지난번 주소</span>`;
  } catch { /* 무시 */ }
}
restoreOrigin();

// ---------- 체험 → 가입 이어지기: 판단에 성공한 아이·출발지·날짜를 이 기기에만 저장(7일). 가입·로그인 뒤 앱(app.js)이 아이가 없을 때 한 번 가져가 등록한다 ----------
function saveCarry() {
  try {
    const d = dogBody();
    localStorage.setItem('tailtrail.trialCarry', JSON.stringify({ at: Date.now(), day: todayKst(), date: sel.date, origin,
      dog: { name: $('#dogName').value.trim() || '우리 아이', size: d.size, age: d.age, flatFace: d.flatFace, thickCoat: d.thickCoat, ...(draft.art ? { avatar: draft.art } : {}) } }));
  } catch { /* 저장소가 없으면 이어지기만 빠진다 */ }
}

// ---------- 산책 판단하기 ----------
$('#tryForm').onsubmit = async e => {
  e.preventDefault(); if (busy) return;
  const msg = $('#tryMsg'); msg.textContent = '';
  if (getLeft() <= 0) { openBeta(LIMIT_MSG); return; }
  if (!sel.size || !sel.age) { msg.textContent = '아이의 크기와 나이를 골라 주세요'; return; }
  if (!origin) { msg.textContent = "출발지를 골라 주세요('주소로 찾기')"; return; }
  const btn = $('#btnTry'); busy = true; btn.disabled = true; btn.textContent = '날씨와 가까운 공원을 살피는 중…';
  try {
    const { plan, limit } = await api('/v1/demo/plan', { method: 'POST', noAuth: true, timeoutMs: 30000, body: JSON.stringify({ origin: origin.value, date: DATES[sel.date], dog: { name: $('#dogName').value.trim() || '우리 아이', size: sel.size, age: sel.age, flatFace: $('#dogFlat').checked, thickCoat: $('#dogCoat').checked, ...(draft.art ? { avatar: draft.art } : {}) } }) });
    renderTry(plan, dogBody());
    if (limit) setLeft(limit.left);
    saveCarry();
  } catch (err) { if (err?.code === 'DEMO_LIMIT') { setLeft(0); openBeta(LIMIT_MSG); } else msg.textContent = errText(err); }
  finally { busy = false; btn.disabled = false; drawLeft(); }
};

const dogSub = d => [SIZES.find(s => s.id === d.size)?.label, AGES.find(a => a.id === d.age)?.label, d.flatFace ? '단두종' : '', d.thickCoat ? '두꺼운 털' : ''].filter(Boolean).join(' · ');
/** 잠긴 섹션: 제목만 보이고 내용은 빈 칸. 누르면 베타 신청 안내 */
const lockedSection = s => `<div class="sec locked"><h3>${s.icon} ${esc(s.title)} <small>${esc(s.note)}</small></h3>
  <button type="button" class="lock-body" data-lock="${esc(s.title)}" aria-label="${esc(s.title)} · 베타 계정으로 볼 수 있어요"><span class="blank" aria-hidden="true">${'<i></i><i></i>'.repeat(s.rows)}</span><span class="lock-hint">🔒 베타 계정으로 볼 수 있어요</span></button></div>`;

const AGENT_OPEN = { go: '같이 나가요!', time: '시간만 잘 고르면 돼요!', short: '짧게 다녀와요!', indoor: '오늘은 집에서 놀아요.' };
const agentSay = (w, who) => `<section class="agent-say" aria-label="${esc(who.name)}의 한마디">${avatar(who, 'agent')}<div class="say-bubble"><b>${esc(who.name)}</b><p>${esc(AGENT_OPEN[w.gate] ?? '')} ${esc(w.reasons?.[0] || w.headline || '')}</p></div></section>`;
function renderTry(p, who = dogBody()) {
  const w = p.walk, s = p.weather.short, gc = GC[w.gate] ?? 'caution';
  const hours = s?.hourly?.filter(h => h.hour % 2 === 0 || (h.precip && h.precip !== '없음')).slice(0, 9) ?? [];
  const pave = w.pavement?.maxEstimatedC;
  const parks = p.nearby?.parks ?? [];
  $('#tryResult').innerHTML = `
    <section class="dog-hero ${gc}" aria-label="오늘의 판단"><div class="dh-top"><span class="sig-light" aria-hidden="true"><i class="r"></i><i class="y"></i><i class="g"></i></span><span class="tag ${gc}">${esc(SIGNAL_LABEL[gc] ?? w.gateName)}</span></div>
      <h2>${esc(w.headline)}</h2><p class="dh-sub">${esc(p.dateLabel)} · ${esc(p.place)}${w.minutes ? ` · 알맞은 산책 ${w.minutes}분` : ''}</p>
      <p class="dh-dog">🐕 ${esc(w.dog.name)} · ${esc(dogSub(w.dog))} · ${esc(w.gateName)}</p></section>
    ${agentSay(w, who)}
    <div class="actions try-share"><button type="button" class="act" data-share-img>📸 결과 이미지로 공유</button><button type="button" class="act" data-share-link>🔗 링크 공유</button></div>
    <div class="metric-strip">
      <div class="metric"><div class="metric-num ${gc}">${w.score}</div><div class="metric-label">${w.gate === 'time' ? '추천 시간 점수' : '산책 점수'}</div></div>
      <div class="metric"><div class="metric-num">${s?.temp ? `${s.temp.min}~${s.temp.max}°` : p.weather.mid?.temp?.min != null ? `${p.weather.mid.temp.min}~${p.weather.mid.temp.max}°` : '-'}</div><div class="metric-label">${esc(p.dateLabel.slice(5))} 기온</div></div>
      <div class="metric"><div class="metric-num ${pave != null && pave >= w.pavement.warnC ? 'indoor' : ''}">${pave != null ? pave + '°' : '-'}</div><div class="metric-label">노면 최고(추정)</div></div>
    </div>
    <p class="air-line">${p.weather.air ? `😷 미세먼지 ${esc(p.weather.air.gradeName)} (PM10 ${p.weather.air.pm10 ?? '-'} · PM2.5 ${p.weather.air.pm25 ?? '-'})` : s?.popMax != null ? `☔ 강수확률 최대 ${s.popMax}%` : ''}</p>
    <p class="safety-note">노면 온도는 날씨로 계산한 추정값이에요. 손등으로 바닥을 만져 보고, 아이가 힘들어하면 바로 멈춰 주세요. 수의사 안내가 먼저예요.</p>
    ${basisBox(p)}
    ${hourBars(w.hourly, w.window)}
    ${weatherCard(w, hours)}
    <div class="sec"><h3>🌳 가까운 공원 <small>출발지 3km 안 · 카카오</small></h3>${parks.length ? `<ul class="places">${parks.map(placeRow).join('')}</ul>` : '<p class="empty">가까운 공원을 찾지 못했어요</p>'}</div>
    <div class="actions try-save"><button type="button" class="act" data-save="결과를 저장해 두고 다시 보려면">💾 이 결과 저장하기</button><button type="button" class="act" data-save="산책을 꼬리일기에 남기려면">✍️ 꼬리일기에 남기기</button></div>
    ${LOCKED.map(lockedSection).join('')}
    <section class="try-cta-card" aria-label="베타 테스트 신청"><h3>여기부터는 베타 계정으로 볼 수 있어요</h3>
      <p>산책 코스, 가까운 동물병원·응급, 미용, 애견샵과 동반 가능 장소까지 전부 보여 드려요. <b>지금 입력한 ${esc(who.name || '우리 아이')}와 출발지가 그대로 이어져서</b> 가입하자마자 전체 결과를 볼 수 있어요.</p>
      <a class="primary block try-cta" href="register.html">베타 테스트 바로 가입하기</a>
      <a class="try-login-link" href="index.html?login=1">이미 계정이 있어요 · 로그인</a></section>
    <section class="try-op-card" aria-label="의견 보내기"><div><b>체험해 보니 어땠나요?</b><p>좋았던 점, 아쉬운 점을 알려 주시면 오늘의하루를 고치는 데 바로 써요.</p></div><button type="button" class="act" data-opinion>💬 의견 보내기</button></section>
    <div class="sources">${(p.sources ?? []).map(x => `<span class="${x.status === 'ok' ? '' : 'bad'}">${esc(x.provider)} ${x.status === 'ok' ? '✓' : esc(x.status)}</span>`).join('')}<p>${esc(p.attribution)}</p></div>`;
  $('#tryResult').querySelectorAll('[data-lock]').forEach(b => b.onclick = () => openBeta(`'${b.dataset.lock}'부터는 베타 테스트 계정으로 볼 수 있어요. 1분이면 바로 가입하고 이어서 쓸 수 있어요.`));
  $('#tryResult').querySelector('[data-opinion]').onclick = openOpinion;
  $('#tryResult').querySelector('[data-share-img]').onclick = () => shareResult(p, who);
  $('#tryResult').querySelector('[data-share-link]').onclick = shareLink;
  $('#tryResult').querySelectorAll('[data-save]').forEach(b => b.onclick = () => openBeta(`${b.dataset.save} 베타 테스트 계정이 필요해요. 계정이 있으면 판단 기록이 남고, 꼬리일기로 산책을 모아 볼 수 있어요.`));
  // 화면 읽기: 결과 전체를 한꺼번에 읽지 않게 짧게 알리고, 초점을 결과로 옮겨 이어서 읽게 한다
  $('#tryStatus').textContent = ''; setTimeout(() => { $('#tryStatus').textContent = '산책 신호 결과가 나왔어요.'; }, 50);
  $('#tryResult').focus({ preventScroll: true });
  $('#tryResult').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}
drawDog(); drawLeft();
// 서비스 워커는 페이지를 다 받은 뒤 등록(첫 화면을 받는 동안 설치가 끼어들지 않게)
if ('serviceWorker' in navigator && location.protocol === 'https:') { const reg = () => navigator.serviceWorker.register('sw.js').catch(() => {}); if (document.readyState === 'complete') reg(); else addEventListener('load', reg, { once: true }); }
