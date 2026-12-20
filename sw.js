// Service worker Cap Santé — rend l'app installable et permet un affichage
// de secours hors connexion. Stratégie "réseau d'abord" : on sert TOUJOURS
// la version en ligne quand elle est disponible (les déploiements fréquents
// restent visibles immédiatement) ; le cache ne sert qu'en cas de coupure.
// Jamais de cache pour Supabase ni pour les autres domaines.
var CACHE = 'capsante-v2';

self.addEventListener('install', function(){ self.skipWaiting(); });
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});

self.addEventListener('fetch', function(e){
  var req = e.request;
  if(req.method !== 'GET') return;
  var url = new URL(req.url);
  if(url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(req).then(function(res){
      if(res && res.ok && res.type === 'basic'){
        var copy = res.clone();
        caches.open(CACHE).then(function(c){ c.put(req, copy); });
      }
      return res;
    }).catch(function(){
      return caches.match(req).then(function(hit){
        return hit || new Response('<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="font-family:sans-serif;padding:40px;text-align:center;color:#2d4f1c"><h2>Pas de connexion</h2><p>Cap Sant\u00e9 a besoin d\'internet pour enregistrer vos repas. Reconnectez-vous puis rechargez la page.</p></body>', {headers:{'Content-Type':'text/html; charset=utf-8'}});
      });
    })
  );
});

// ── Rappels (Web Push) ────────────────────────────────────────────────
self.addEventListener('push', function(e){
  var d = {};
  try{ d = e.data ? e.data.json() : {}; }catch(err){ d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Cap Sant\u00e9', {
    body: d.body || '',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: d.tag || 'capsante',
    renotify: false,
    data: { url: d.url || '/dashboard.html' }
  }));
});

self.addEventListener('notificationclick', function(e){
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || '/dashboard.html';
  e.waitUntil(self.clients.matchAll({ type:'window', includeUncontrolled:true }).then(function(list){
    for(var i=0;i<list.length;i++){
      var c = list[i];
      if(c.url.indexOf(self.location.origin) === 0 && 'focus' in c){ if('navigate' in c) c.navigate(url); return c.focus(); }
    }
    return self.clients.openWindow(url);
  }));
});
