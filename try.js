// 꼬리길 가입 없이 체험(첫 화면): 아이 1마리 → 출발지 1곳 → 날짜 → 산책 판단하기.
// 결과는 '시간대별 판단 · 날씨 · 가까운 공원'까지만 보여 주고, 그 뒤 섹션은 제목만 두고 내용을 비워 베타 계정 신청으로 안내한다.
// 서버(POST /v1/demo/plan)가 그 뒤 데이터를 아예 보내지 않으므로 화면에서 가린 게 아니라 원래 없는 것이다.
// 아이 2마리째·장소 2곳째를 누르면 베타 테스트 신청 안내 창을 연다. 로그인·토큰은 쓰지 않는다.
import { api } from './auth.js?v=0.1.6';
import { errText } from './errors.js?v=0.1.6';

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
  return `<section class="hour-bars" aria-label="시간대별 산책 판단"><h3>시간대별 판단 <small>${window ? `추천 ${esc(window.from)}~${esc(window.to)}` : '시간대 추천 없음'}</small></h3>
    <!-- 40° 이상일 때만 노면 추정 숫자를 보이는 것은 표시 조건일 뿐 위험 판정선이 아니다(판정·색은 서버 level) -->
    <div class="hb-row" style="--n:${hourly.length}">${hourly.map(h => `<div class="hb lv-${esc(h.level)}" title="${esc(h.time)} ${esc(LV[h.level])} ${esc(h.reasons.join(', '))}"><span class="hb-t">${h.hour}</span><i></i><b>${h.temp ?? '-'}°</b>${h.pavement != null && h.pavement >= 40 ? `<em>${h.pavement}°</em>` : '<em></em>'}</div>`).join('')}</div>
    <p class="muted small-text">아래 작은 숫자는 노면 온도 추정값이에요(기온·하늘 상태로 계산, 실측 아님). 색: <span class="lg ok">좋음</span> <span class="lg warn">주의</span> <span class="lg bad">위험</span></p></section>`;
}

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

// 베타 신청 안내 창(아이·장소 추가, 잠긴 섹션에서 열린다)
function openBeta(reason) {
  $('#betaReason').textContent = reason;
  const d = $('#betaDialog'); if (!d.open) d.showModal();
}
$('#betaClose').onclick = () => $('#betaDialog').close();
$('#btnMoreDog').onclick = () => openBeta('체험에서는 아이 1마리만 등록할 수 있어요. 베타 테스트 계정이 있으면 최대 5마리까지 등록하고 번갈아 판단할 수 있어요.');
$('#btnMorePlace').onclick = () => openBeta('체험에서는 출발지 1곳만 쓸 수 있어요. 베타 테스트 계정이 있으면 자주 걷는 곳을 저장해 두고 골라 쓸 수 있어요.');
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d) d.close(); }); // 바깥을 누르면 닫기

// 이미 로그인한 사람은 체험이 아니라 앱으로
try { if (sessionStorage.getItem('tailtrail.auth')) location.replace('index.html'); } catch { /* 저장소를 못 읽으면 체험 그대로 */ }

// ---------- 칩 ----------
function chips(el, items, current, onPick) {
  el.innerHTML = items.map(i => `<button type="button" class="chip${i.sub ? ' two' : ''}" role="radio" aria-checked="${i.id === current}" data-id="${esc(i.id)}">${i.sub ? `<span class="chip-main">${esc(i.label)}</span><span class="chip-sub">${esc(i.sub)}</span>` : esc(i.label)}</button>`).join('');
  el.onclick = e => { const b = e.target.closest('.chip'); if (!b) return; el.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-checked', String(c === b))); onPick(b.dataset.id); };
}
chips($('#dogSize'), SIZES, sel.size, v => { sel.size = v; $('#dogSizeHint').textContent = SIZE_EX[v]; });
chips($('#dogAge'), AGES, sel.age, v => { sel.age = v; $('#dogAgeHint').textContent = AGE_HINT[v]; });
const md = d => `${+d.slice(5, 7)}/${+d.slice(8)} ${'일월화수목금토'[new Date(d + 'T00:00:00Z').getUTCDay()]}`;
const sat = nextSaturday(), sun = kstDate(Math.round((Date.parse(sat) - Date.parse(kstDate(0))) / 86400000) + 1);
const DATES = { today: kstDate(0), tomorrow: kstDate(1), after: kstDate(2), sat, sun };
chips($('#dateChips'), [{ id: 'today', label: '오늘', sub: md(DATES.today) }, { id: 'tomorrow', label: '내일', sub: md(DATES.tomorrow) }, { id: 'after', label: '모레', sub: md(DATES.after) }, { id: 'sat', label: '토요일', sub: md(sat) }, { id: 'sun', label: '일요일', sub: md(sun) }], sel.date, v => { sel.date = v; });

// ---------- 출발지(1곳): 현재 위치 또는 주소 ----------
function setOrigin(value, label) {
  origin = { value, label };
  $('#originNow').innerHTML = `<b>${esc(label)}</b> <span class="muted">에서 출발해요</span>`;
  $('#tryMsg').textContent = '';
}
let locating = false;
$('#btnGps').onclick = () => {
  if (!navigator.geolocation) return toast('이 기기에서는 위치를 쓸 수 없어요. 주소로 찾아 주세요');
  if (locating) return; locating = true; $('#btnGps').disabled = true; $('#originNow').textContent = '현재 위치를 찾는 중이에요…';
  const done = () => { locating = false; $('#btnGps').disabled = false; };
  navigator.geolocation.getCurrentPosition(p => {
    done(); setOrigin(`${p.coords.latitude.toFixed(4)},${p.coords.longitude.toFixed(4)}`, '현재 위치');
  }, e => {
    done(); $('#originNow').textContent = origin ? `${origin.label}에서 출발해요` : '아직 고르지 않았어요';
    toast(e?.code === 1 ? '위치 권한이 없어요. 주소로 찾아 주세요' : '현재 위치를 찾지 못했어요. 다시 시도하거나 주소로 찾아 주세요');
  }, { timeout: 8000, maximumAge: 600000 });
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
const coarseAddress = d => [d.sido, d.sigungu, d.bname1 || d.bname || ''].filter(Boolean).join(' ');
$('#addrClose').onclick = () => $('#addrDialog').close();
$('#btnAddr').onclick = async () => {
  const dlg = $('#addrDialog'), box = $('#postcodeBox'); $('#addrMsg').textContent = ''; box.innerHTML = ''; dlg.showModal();
  try { await loadPostcode(); } catch (e) { $('#addrMsg').textContent = errText(e); return; }
  new window.daum.Postcode({ width: '100%', height: '100%', oncomplete: d => { dlg.close(); const a = coarseAddress(d); setOrigin(a, a); } }).embed(box, { autoClose: false });
};

// ---------- 산책 판단하기 ----------
$('#tryForm').onsubmit = async e => {
  e.preventDefault(); if (busy) return;
  const msg = $('#tryMsg'); msg.textContent = '';
  if (!sel.size || !sel.age) { msg.textContent = '아이의 크기와 나이를 골라 주세요'; return; }
  if (!origin) { msg.textContent = '출발지를 골라 주세요(현재 위치 또는 주소)'; return; }
  const btn = $('#btnTry'); busy = true; btn.disabled = true; btn.textContent = '날씨와 가까운 공원을 살피는 중…';
  try {
    const { plan } = await api('/v1/demo/plan', { method: 'POST', noAuth: true, timeoutMs: 30000, body: JSON.stringify({ origin: origin.value, date: DATES[sel.date], dog: { name: $('#dogName').value.trim() || '우리 아이', size: sel.size, age: sel.age, flatFace: $('#dogFlat').checked, thickCoat: $('#dogCoat').checked } }) });
    renderTry(plan);
  } catch (err) { msg.textContent = errText(err); }
  finally { busy = false; btn.disabled = false; btn.textContent = '산책 판단하기'; }
};

const dogSub = d => [SIZES.find(s => s.id === d.size)?.label, AGES.find(a => a.id === d.age)?.label, d.flatFace ? '단두종' : '', d.thickCoat ? '두꺼운 털' : ''].filter(Boolean).join(' · ');
/** 잠긴 섹션: 제목만 보이고 내용은 빈 칸. 누르면 베타 신청 안내 */
const lockedSection = s => `<div class="sec locked"><h3>${s.icon} ${esc(s.title)} <small>${esc(s.note)}</small></h3>
  <button type="button" class="lock-body" data-lock="${esc(s.title)}" aria-label="${esc(s.title)} · 베타 계정으로 볼 수 있어요"><span class="blank" aria-hidden="true">${'<i></i><i></i>'.repeat(s.rows)}</span><span class="lock-hint">🔒 베타 계정으로 볼 수 있어요</span></button></div>`;

function renderTry(p) {
  const w = p.walk, s = p.weather.short, gc = GC[w.gate] ?? 'caution';
  const hours = s?.hourly?.filter(h => h.hour % 2 === 0 || (h.precip && h.precip !== '없음')).slice(0, 9) ?? [];
  const pave = w.pavement?.maxEstimatedC;
  const parks = p.nearby?.parks ?? [];
  $('#tryResult').innerHTML = `
    <section class="dog-hero ${gc}" aria-label="오늘의 판단"><div class="dh-top"><span class="sig-light" aria-hidden="true"><i class="r"></i><i class="y"></i><i class="g"></i></span><span class="tag ${gc}">${esc(SIGNAL_LABEL[gc] ?? w.gateName)}</span></div>
      <h2>${esc(w.headline)}</h2><p class="dh-sub">${esc(p.dateLabel)} · ${esc(p.place)}${w.minutes ? ` · 알맞은 산책 ${w.minutes}분` : ''}</p>
      <p class="dh-dog">🐕 ${esc(w.dog.name)} · ${esc(dogSub(w.dog))} · ${esc(w.gateName)}</p></section>
    <div class="metric-strip">
      <div class="metric"><div class="metric-num ${gc}">${w.score}</div><div class="metric-label">${w.gate === 'time' ? '추천 시간 점수' : '산책 점수'}</div></div>
      <div class="metric"><div class="metric-num">${s?.temp ? `${s.temp.min}~${s.temp.max}°` : '-'}</div><div class="metric-label">${esc(p.dateLabel.slice(5))} 기온</div></div>
      <div class="metric"><div class="metric-num ${pave != null && pave >= w.pavement.warnC ? 'indoor' : ''}">${pave != null ? pave + '°' : '-'}</div><div class="metric-label">노면 최고(추정)</div></div>
    </div>
    <p class="air-line">${p.weather.air ? `😷 미세먼지 ${esc(p.weather.air.gradeName)} (PM10 ${p.weather.air.pm10 ?? '-'} · PM2.5 ${p.weather.air.pm25 ?? '-'})` : s?.popMax != null ? `☔ 강수확률 최대 ${s.popMax}%` : ''}</p>
    <p class="safety-note">노면 온도는 날씨로 계산한 추정값이에요. 손등으로 바닥을 만져 보고, 아이가 힘들어하면 바로 멈춰 주세요. 수의사 안내가 먼저예요.</p>
    ${hourBars(w.hourly, w.window)}
    ${weatherCard(w, hours)}
    <div class="sec"><h3>🌳 가까운 공원 <small>출발지 3km 안 · 카카오</small></h3>${parks.length ? `<ul class="places">${parks.map(placeRow).join('')}</ul>` : '<p class="empty">가까운 공원을 찾지 못했어요</p>'}</div>
    ${LOCKED.map(lockedSection).join('')}
    <section class="try-cta-card" aria-label="베타 테스트 신청"><h3>여기부터는 베타 계정으로 볼 수 있어요</h3>
      <p>산책 코스, 가까운 동물병원·응급, 미용, 애견샵과 동반 가능 장소까지 전부 보여 드려요. 아이를 최대 5마리까지, 자주 걷는 곳도 저장할 수 있어요.</p>
      <a class="primary block try-cta" href="register.html">베타 테스트 신청하기</a>
      <a class="try-login-link" href="index.html?login=1">이미 계정이 있어요 · 로그인</a></section>
    <div class="sources">${(p.sources ?? []).map(x => `<span class="${x.status === 'ok' ? '' : 'bad'}">${esc(x.provider)} ${x.status === 'ok' ? '✓' : esc(x.status)}</span>`).join('')}<p>${esc(p.attribution)}</p></div>`;
  $('#tryResult').querySelectorAll('[data-lock]').forEach(b => b.onclick = () => openBeta(`'${b.dataset.lock}'부터는 베타 테스트 계정으로 볼 수 있어요. 신청하면 관리자가 승인한 뒤 이메일로 임시 비밀번호를 보내 드려요.`));
  $('#tryResult').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
