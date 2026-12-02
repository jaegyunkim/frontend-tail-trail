// 앱 셸만 캐시(오프라인 첫 화면). API 응답은 캐시하지 않는다(날씨는 항상 최신 조회).
const CACHE = 'tailtrail-shell-v61';
// 캐리커처는 처음에 한꺼번에 받지 않는다(첫 방문 데이터 420KB 절약). 화면에 나온 그림만 따로 둔 그림 캐시에 담고,
// 그림 캐시 이름은 그림 판 번호(ART_REV, ?v=4)에만 묶어 앱 배포(CACHE 번호 변경)로는 다시 받지 않는다.
// 아래 목록은 그림 캐시에 담아도 되는 파일(그 밖의 파일은 그림 캐시에 넣지 않음)
const CARICATURES = ['maltese-1', 'maltese-2', 'maltese-3', 'maltese-4', 'maltese-5', 'poodle', 'pomeranian', 'corgi', 'bichon', 'retriever', 'saint-bernard', 'saint-bernard-puppy', 'saint-bernard-senior', 'pug', 'pug-puppy', 'pug-senior', 'shih-tzu', 'shih-tzu-puppy', 'shih-tzu-senior', 'husky', 'husky-puppy', 'husky-senior', 'shiba', 'shiba-puppy', 'shiba-senior', 'french-bulldog', 'french-bulldog-puppy', 'french-bulldog-senior', 'chow-chow', 'chow-chow-puppy', 'chow-chow-senior', 'samoyed', 'samoyed-puppy', 'samoyed-senior', 'jindo', 'jindo-puppy', 'jindo-senior', 'chihuahua-puppy', 'chihuahua-senior', 'chihuahua', 'dachshund', 'dachshund-puppy', 'dachshund-senior'];
const ART_REV = 4, ART_CACHE = `tailtrail-art-v${ART_REV}`, ART_FILES = new Set(CARICATURES.map(n => `/assets/caricatures/${n}.webp`));
const SHELL = ['./', './manifest.webmanifest', './assets/icon.svg'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== ART_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const isArt = u => u.searchParams.get('v') === String(ART_REV) && [...ART_FILES].some(f => u.pathname.endsWith(f));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return;
  // 그림: 그림 캐시에 있으면 바로, 없으면 받아서 담는다(그림 판 번호가 바뀌면 이름이 바뀌어 새로 받음)
  if (isArt(u)) {
    e.respondWith(caches.open(ART_CACHE).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
    return;
  }
  const fresh = e.request.mode === 'navigate' || u.pathname.endsWith('.html') || u.pathname.endsWith('/') ? fetch(e.request, { cache: 'no-cache' }) : fetch(e.request);
  e.respondWith(fresh.then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
