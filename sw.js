/* Es.trago Bar · Gerente: service worker do web app instalável.
   Cache do app shell para abrir em tela cheia mesmo sem rede;
   a página em si é sempre buscada na rede primeiro, para o
   gerente nunca ficar preso numa versão velha. */
var CACHE = "estrago-gerente-v1";
var APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./apple-touch-icon.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(APP_SHELL);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (chaves) {
      return Promise.all(chaves.map(function (chave) {
        return chave === CACHE ? null : caches.delete(chave);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  var pedido = event.request;
  if (pedido.method !== "GET") return;

  /* Navegação: rede primeiro, cache como reserva offline. */
  if (pedido.mode === "navigate") {
    event.respondWith(
      fetch(pedido).then(function (resposta) {
        var copia = resposta.clone();
        caches.open(CACHE).then(function (cache) {
          cache.put("./index.html", copia);
        });
        return resposta;
      }).catch(function () {
        return caches.match("./index.html", { ignoreSearch: true });
      })
    );
    return;
  }

  /* Demais arquivos: serve do cache e atualiza por trás. */
  event.respondWith(
    caches.match(pedido, { ignoreSearch: true }).then(function (emCache) {
      var daRede = fetch(pedido).then(function (resposta) {
        if (resposta && (resposta.ok || resposta.type === "opaque")) {
          var copia = resposta.clone();
          caches.open(CACHE).then(function (cache) {
            cache.put(pedido, copia);
          });
        }
        return resposta;
      }).catch(function () {
        return emCache;
      });
      return emCache || daRede;
    })
  );
});
