/* 하이탑 앱 설치용 서비스워커: 아무것도 저장하지 않고 네트워크 그대로 사용한다. 오프라인일 때만 안내 화면을 보여준다. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => new Response('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>하이탑</title><body style="font-family:system-ui;padding:40px;text-align:center"><h2>인터넷 연결이 필요합니다</h2><p>연결 후 다시 시도해 주세요.</p><button onclick="location.reload()">다시 시도</button></body></html>', { headers: { 'Content-Type': 'text/html; charset=utf-8' }, status: 503 })));
});
