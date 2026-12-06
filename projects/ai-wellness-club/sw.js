var CACHE = "aiwellness-club-app-v4";
var CORE = ["./","./index.html","./style.css","./app.js","./manifest.json","./icons/icon-192.png","./icons/icon-512.png"];
self.addEventListener("install", function(e) {
  e.waitUntil(caches.open(CACHE).then(function(c) {return c.addAll(CORE.map(function(p){return new Request(p,{cache:"reload"});}));}).then(function(){return self.skipWaiting();}));
});
self.addEventListener("activate", function(e) {
  e.waitUntil(caches.keys().then(function(keys) {return Promise.all(keys.filter(function(k){return k!==CACHE && k.indexOf("aiwellness-club-app-")===0;}).map(function(k){return caches.delete(k);}));}).then(function(){return self.clients.claim();}));
});
self.addEventListener("fetch", function(e) {
  var req=e.request, u=new URL(req.url);
  if (req.method!=="GET" || u.origin!==self.location.origin || !u.href.startsWith(self.registration.scope)) return;
  if (!CORE.some(function(p){return new URL(p,self.registration.scope).pathname===u.pathname;})) return;
  e.respondWith(caches.open(CACHE).then(function(c){
    return fetch(req).then(function(r){if(!r.ok || u.search)return r;return c.put(req,r.clone()).catch(function(){}).then(function(){return r;});}).catch(function(){return c.match(req,{ignoreSearch:true}).then(function(r){if(r)return r;throw Error("offline");});});
  }));
});
