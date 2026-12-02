/*
 * Firebase Realtime Database sync bridge for legacy Safari (iOS 9).
 * Uses Firebase Web SDK 8.10.1 compat/global build; mirrors the Android
 * remote-control protocol at rooms/ICNV2027. This syncs the currently open
 * song and transposition only; it does not sync the catalogue or annotations.
 */
(function (window, document) {
  'use strict';
  var ROOM_CODE = 'ICNV2027';
  var STORAGE_KEY = 'icnv_remote_room_code';
  var role = 'none';
  var auth = null;
  var db = null;
  var roomRef = null;
  var unsubscribe = null;
  var roomDisconnect = null;
  var uid = '';
  var lastFingerprint = '';
  var publishTimer = null;
  var takeoverBusy = false;
  var applying = false;
  var statusEl = document.getElementById('icnv-sync-status');
  var createBtn = document.getElementById('icnv-sync-create');
  var joinBtn = document.getElementById('icnv-sync-join');
  var stopBtn = document.getElementById('icnv-sync-stop');

  function status(message, roleText) {
    if (statusEl) statusEl.textContent = roleText ? roleText + ' — ' + message : message;
  }
  function fingerprint(state) {
    return JSON.stringify({open:state.open,title:state.title,number:state.number,lines:state.lines,shift:state.shift});
  }
  function clearSavedRole() {
    try { localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(STORAGE_KEY + '_role'); } catch (e) {}
  }
  function saveRole(value) {
    try { localStorage.setItem(STORAGE_KEY, ROOM_CODE); localStorage.setItem(STORAGE_KEY + '_role', value); } catch (e) {}
  }
  function setBusy(busy) {
    if (createBtn) createBtn.disabled = !!busy;
    if (joinBtn) joinBtn.disabled = !!busy;
    if (stopBtn) stopBtn.disabled = !!busy;
  }
  function firebaseReady() {
    if (!window.firebase || !window.firebase.initializeApp || !window.firebase.database || !window.firebase.auth) {
      status('Os arquivos Firebase locais não carregaram. Verifique a pasta firebase/.');
      return false;
    }
    var cfg = window.ICNV_FIREBASE_CONFIG;
    if (!cfg || !cfg.apiKey || !cfg.databaseURL || !cfg.projectId) {
      status('Configuração Firebase ausente ou incompleta em firebase-config.js.');
      return false;
    }
    try {
      if (!window.firebase.apps || !window.firebase.apps.length) window.firebase.initializeApp(cfg);
      auth = window.firebase.auth();
      db = window.firebase.database();
      return true;
    } catch (e) {
      status('Falha ao preparar Firebase: ' + (e && e.message || e));
      return false;
    }
  }
  function initialize() {
    if (!firebaseReady()) return Promise.reject(new Error('Firebase não está disponível.'));
    if (auth.currentUser) {
      uid = auth.currentUser.uid;
      return Promise.resolve(true);
    }
    return auth.signInAnonymously().then(function (credential) {
      uid = credential && credential.user ? credential.user.uid : (auth.currentUser && auth.currentUser.uid || '');
      if (!uid) throw new Error('Firebase não retornou o identificador anônimo.');
      return true;
    });
  }
  function stopListener() {
    if (unsubscribe && roomRef) roomRef.off('value', unsubscribe);
    unsubscribe = null;
  }
  function currentState() {
    if (typeof window.__icnvRemoteRead !== 'function') return {open:false,title:'',number:'',lines:[],shift:0};
    return window.__icnvRemoteRead();
  }
  function publish() {
    if (role !== 'master' || !roomRef || !window.__icnvRemoteRead || (window.__icnvRemoteIsApplying && window.__icnvRemoteIsApplying())) return Promise.resolve();
    var state = currentState();
    if (Array.isArray(state.lines) && state.lines.reduce(function (n, line) { return n + String(line).length; }, 0) > 60000) {
      status('A letra/cifra excede o limite de transmissão desta versão.', 'MESTRE');
      return Promise.resolve();
    }
    var fp = fingerprint(state);
    if (fp === lastFingerprint) return Promise.resolve();
    lastFingerprint = fp;
    return roomRef.child('state').set(Object.assign({}, state, {updatedAt:Date.now()}));
  }
  function schedulePublish() {
    if (role !== 'master' || applying || (window.__icnvRemoteIsApplying && window.__icnvRemoteIsApplying())) return;
    if (publishTimer) clearTimeout(publishTimer);
    publishTimer = setTimeout(function () {
      publishTimer = null;
      publish().catch(function (e) { status('Falha ao enviar: ' + (e && e.message || e), 'MESTRE'); });
    }, 120);
  }
  function observeApp() {
    if (!window.MutationObserver) return;
    var ids = ['title','key','focusSongTitle','focusKey','lyrics','viewer'];
    var observer = new MutationObserver(schedulePublish);
    ids.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) observer.observe(el, {subtree:true,childList:true,characterData:true,attributes:id === 'viewer'});
    });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) schedulePublish(); });
  }
  function subscribeRoom(target) {
    stopListener();
    roomRef = target;
    role = 'follower';
    lastFingerprint = '';
    saveRole('follower');
    unsubscribe = function (snapshot) {
      var room = snapshot && snapshot.val ? snapshot.val() : null;
      if (!room) {
        if (role === 'follower') {
          status('Mestre desconectou. Tentando assumir o controle...', 'ACOMPANHANTE');
          tryTakeover();
        }
        return;
      }
      var state = room.state;
      if (!state) return;
      var fp = fingerprint(state);
      if (fp === lastFingerprint) return;
      lastFingerprint = fp;
      applying = true;
      try { if (window.__icnvRemoteApply) window.__icnvRemoteApply(state); }
      catch (e) { status('Recebi um estado, mas não consegui aplicá-lo: ' + (e && e.message || e), 'ACOMPANHANTE'); }
      setTimeout(function () { applying = false; }, 300);
      status('Conectado. Louvor e tom acompanham o aparelho mestre.', 'ACOMPANHANTE');
    };
    roomRef.on('value', unsubscribe, function (e) { status('Erro ao acompanhar: ' + (e && e.message || e), 'ACOMPANHANTE'); });
  }
  function connectFollower() {
    setBusy(true);
    initialize().then(function () {
      var target = db.ref('rooms/' + ROOM_CODE);
      return target.once('value').then(function (snapshot) {
        if (!snapshot.exists()) {
          role = 'none'; roomRef = null;
          status('O mestre ainda não iniciou o controle. Inicie primeiro no aparelho principal.');
          return;
        }
        status('Conectando à sala ' + ROOM_CODE + '…', 'ACOMPANHANTE');
        subscribeRoom(target);
      });
    }).catch(function (e) {
      role = 'none';
      status('Não foi possível conectar: ' + (e && e.message || e) + '. Confira Auth anônima e regras do Realtime Database.');
    }).then(function () { setBusy(false); });
  }
  function createMaster(automatic) {
    var previousRole = role;
    setBusy(true);
    initialize().then(function () {
      if (!automatic) stopListener();
      roomRef = db.ref('rooms/' + ROOM_CODE);
      var initial = currentState();
      return roomRef.transaction(function (current) {
        if (current && current.ownerUid && current.ownerUid !== uid) return;
        return {ownerUid:uid,createdAt:current && current.createdAt || Date.now(),state:Object.assign({}, initial, {updatedAt:Date.now()})};
      }, null, false).then(function (result) {
        if (!result.committed) {
          if (automatic) { status('Outro aparelho continua como mestre.', 'ACOMPANHANTE'); subscribeRoom(roomRef); }
          else if (previousRole === 'follower') { role = 'follower'; status('A sala ainda tem outro mestre autorizado.', 'ACOMPANHANTE'); }
          else { role = 'none'; status('Outro aparelho é o mestre. Desconecte-o para liberar a sala.'); }
          if (previousRole === 'follower' && !automatic) connectFollower();
          return;
        }
        stopListener();
        role = 'master';
        lastFingerprint = fingerprint(initial);
        saveRole('master');
        roomDisconnect = roomRef.onDisconnect();
        return roomDisconnect.remove().then(function () {
          status('Controle iniciado. Os outros aparelhos podem conectar com o mesmo código.', 'MESTRE');
        }).catch(function (e) {
          roomDisconnect = null;
          status('Controle iniciado, mas não foi possível programar a liberação automática: ' + (e && e.message || e), 'MESTRE');
        });
      });
    }).catch(function (e) {
      role = previousRole === 'follower' ? 'follower' : 'none';
      status((automatic ? 'Não foi possível assumir automaticamente: ' : 'Não foi possível iniciar o controle: ') + (e && e.message || e) + '. Confira Auth anônima e regras do Realtime Database.');
      if (automatic && previousRole === 'follower') subscribeRoom(db.ref('rooms/' + ROOM_CODE));
    }).then(function () { setBusy(false); });
  }
  function tryTakeover() {
    if (role !== 'follower' || takeoverBusy) return;
    takeoverBusy = true;
    createMaster(true);
    setTimeout(function () { takeoverBusy = false; }, 1500);
  }
  function disconnect() {
    var wasMaster = role === 'master';
    var oldRef = roomRef;
    stopListener();
    if (publishTimer) clearTimeout(publishTimer);
    publishTimer = null;
    role = 'none'; roomRef = null; lastFingerprint = '';
    clearSavedRole();
    if (wasMaster && oldRef && db) {
      var cancel = roomDisconnect ? roomDisconnect.cancel() : Promise.resolve();
      roomDisconnect = null;
      cancel.then(function () { return oldRef.once('value'); }).then(function (snapshot) {
        var current = snapshot.val();
        if (current && current.ownerUid === uid) return oldRef.remove().then(function () { status('Sala liberada. Um acompanhante conectado pode assumir como mestre.'); });
        status('Este aparelho já não é o mestre da sala.');
      }).catch(function (e) { status('Não foi possível liberar a sala: ' + (e && e.message || e)); });
    } else status('Desconectado. Este aparelho voltou ao controle local.');
  }
  function safeClick(button, fn) {
    if (!button) return;
    button.addEventListener('click', function () {
      button.classList.remove('sync-tap');
      void button.offsetWidth;
      button.classList.add('sync-tap');
      setTimeout(function () { button.classList.remove('sync-tap'); }, 450);
      fn();
    });
  }
  safeClick(createBtn, function () { createMaster(false); });
  safeClick(joinBtn, connectFollower);
  safeClick(stopBtn, disconnect);
  observeApp();
  setBusy(false);
  try {
    if (localStorage.getItem(STORAGE_KEY) === ROOM_CODE) {
      setTimeout(function () {
        if (localStorage.getItem(STORAGE_KEY + '_role') === 'master') createMaster(true);
        else connectFollower();
      }, 900);
    }
  } catch (e) {}
})(window, document);
