const CACHE_NAME = 'karate-kb-v3';
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/src/main.js?v=3dmodels2',
  '/src/styles.css',
  '/src/assets/animationManifest.js',
  '/src/assets/modelManifest.js',
  '/src/game/audio.js',
  '/src/game/gesture.js',
  '/src/game/moves.js',
  '/src/game/renderer.js',
  '/src/game/simulation.js',
  '/src/game/waves.js',
  '/src/vendor/three/build/three.module.js',
  '/src/vendor/three/examples/jsm/loaders/GLTFLoader.js',
  '/src/vendor/three/examples/jsm/loaders/FBXLoader.js',
  '/src/vendor/three/examples/jsm/libs/fflate.module.js',
  '/src/vendor/three/examples/jsm/curves/NURBSCurve.js',
  '/src/vendor/three/examples/jsm/curves/NURBSUtils.js',
  '/src/vendor/three/examples/jsm/utils/SkeletonUtils.js',
  '/src/vendor/three/examples/jsm/utils/BufferGeometryUtils.js',
  '/public/manifest.webmanifest'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (!response || response.status !== 200) {
            return response;
          }
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          return response;
        })
        .catch(() => caches.match('/index.html'));
    })
  );
});
