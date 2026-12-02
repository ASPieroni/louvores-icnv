/* Offline cache for browsers that implement Service Workers.
   Safari on iOS 9 does not support Service Workers; the app still works online. */
'use strict';
var CACHE_NAME = 'louvores-icnv-pwa-ios9-v2-firebase-compat';
var APP_ASSETS = [
  './', './index.html', './manifest.webmanifest', './pep.js', './firebase-config.js',
  './icons/icon-192.png', './icons/icon-512.png',
  './icons/apple-touch-icon-57.png', './icons/apple-touch-icon-72.png',
  './icons/apple-touch-icon-76.png', './icons/apple-touch-icon-114.png',
  './icons/apple-touch-icon-120.png', './icons/apple-touch-icon-144.png',
  './icons/apple-touch-icon-152.png', './icons/apple-touch-icon-167.png',
  './icons/apple-touch-icon-180.png', './firebase/core-js-bundle.min.js', './firebase/fetch.umd.js',
  './firebase/firebase-app.js', './firebase/firebase-auth.js', './firebase/firebase-database.js',
  './firebase-sync-compat.js', './firebase/LICENSE.txt', './firebase/CORE-JS-LICENSE.txt', './firebase/FETCH-LICENSE.txt', './pdfjs/pdf.min.js', './pdfjs/pdf.worker.min.js'
];
self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(CACHE_NAME).then(function (cache) {
    return cache.addAll(APP_ASSETS);
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (key) {
      if (key !== CACHE_NAME && key.indexOf('louvores-icnv-pwa-') === 0) return caches.delete(key);
    }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;
  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(function (response) {
      var copy = response.clone();
      caches.open(CACHE_NAME).then(function (cache) { cache.put('./index.html', copy); });
      return response;
    }).catch(function () {
      return caches.match('./index.html').then(function (cached) { return cached || caches.match('./'); });
    }));
    return;
  }
  event.respondWith(caches.match(request).then(function (cached) {
    if (cached) return cached;
    return fetch(request).then(function (response) {
      if (response && response.ok) {
        var copy = response.clone();
        caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
      }
      return response;
    });
  }));
});
