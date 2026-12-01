// 산책 판단의 근거(데이터 출처·발표/측정 시각·추정 여부)와 참고 정보 안내. 오늘 탭(app.js)과 체험(try.js)이 같이 쓴다.
// 서버 응답에 이미 있는 값만 쓴다: 단기예보 weather.short.base(YYYYMMDDHHMM), 중기예보 weather.mid.tmFc, 에어코리아 weather.air.time·station.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** '202612011400' · '2026-12-01 14:00' · '2026-12-01T14:00' → '12/1 14:00' (못 읽으면 null) */
export function stamp(v) {
  const m = String(v ?? '').match(/^(\d{4})-?(\d{2})-?(\d{2})[\sT]?(\d{2}):?(\d{2})/);
  return m ? `${+m[2]}/${+m[3]} ${m[4]}:${m[5]}` : null;
}
const kstStamp = iso => { const t = Date.parse(iso ?? ''); return Number.isFinite(t) ? stamp(new Date(t + 9 * 3600000).toISOString()) : null; };
export function basisRows(p) {
  const wx = p.weather ?? {}, rows = [];
  if (wx.short?.base) rows.push(['날씨', `기상청 단기예보${stamp(wx.short.base) ? ` · ${stamp(wx.short.base)} 발표` : ''}`]);
  else if (wx.mid?.tmFc) rows.push(['날씨', `기상청 중기예보${stamp(wx.mid.tmFc) ? ` · ${stamp(wx.mid.tmFc)} 발표` : ''} (오전·오후 예보로 시간대를 추정했어요. 시간별 예보보다 덜 정확해요)`]);
  else rows.push(['날씨', '예보를 받지 못해 판단이 부정확할 수 있어요']);
  if (wx.air) rows.push(['미세먼지', `에어코리아 ${wx.air.station ?? ''}${stamp(wx.air.time) ? ` · ${stamp(wx.air.time)} 측정` : ''} (실시간 측정값, 검증 전 자료)`]);
  else rows.push(['미세먼지', (p.ahead ?? 0) > 1 ? '모레부터는 미세먼지 측정값이 없어 반영하지 않았어요' : '측정값을 받지 못해 반영하지 않았어요']);
  rows.push(['노면 온도', '실제로 잰 값이 아니라 기온·하늘 상태로 계산한 추정값이에요']);
  if (kstStamp(p.createdAt)) rows.push(['판단 시각', kstStamp(p.createdAt)]);
  return rows;
}
/** 결과 화면에 넣는 '판단 근거' 카드. 판단은 참고 정보이고 보호자 판단·수의사 상담이 먼저라는 안내를 함께 둔다 */
export function basisBox(p) {
  return `<section class="basis-box" aria-label="판단 근거"><h3>📋 판단 근거</h3><dl>${basisRows(p).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    <p class="basis-note">이 판단은 날씨 자료로 계산한 참고 정보예요. 아이의 나이·질환·컨디션에 따라 다를 수 있으니, 산책 중 숨을 몰아쉬거나 걷기 싫어하면 바로 멈추고 걱정되면 수의사와 상담해 주세요.</p></section>`;
}
