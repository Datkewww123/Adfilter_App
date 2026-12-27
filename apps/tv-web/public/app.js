(function () {
  'use strict';

  var ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var state = {
    playing: false,
    positionSec: 0,
    blockedCount: 0,
    inputMode: 'dpad',
  };

  function detectPlatform() {
    if (typeof window.tizen !== 'undefined') return 'SAMSUNG TIZEN TV';
    if (typeof window.webOS !== 'undefined') return 'LG WEBOS TV';
    return 'SMART TV · 10-FOOT UI';
  }

  function makeCode() {
    var seed = String(Date.now()) + String(Math.random());
    var h = 2166136261;
    for (var i = 0; i < seed.length; i += 1) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    var out = '';
    for (var j = 0; j < 6; j += 1) {
      out += ALPHABET.charAt(h % ALPHABET.length);
      h = Math.imul(h ^ (j + 19), 1103515245) >>> 0;
    }
    return 'ADF-' + out.slice(0, 3) + '-' + out.slice(3, 6);
  }

  function render() {
    var badge = document.getElementById('playback-status');
    var modeBadge = document.getElementById('input-mode-badge');
    var blockedEl = document.getElementById('blocked-count');
    if (badge) {
      badge.textContent = (state.playing ? 'PLAYING' : 'PAUSED') + ' · ' + state.positionSec + 's';
    }
    if (modeBadge) {
      modeBadge.textContent =
        state.inputMode === 'pointer' ? 'Chế độ: MAGIC POINTER' : 'Chế độ: D-PAD';
    }
    if (blockedEl) {
      blockedEl.textContent = String(state.blockedCount);
    }
  }

  // Đăng ký phím media trên Samsung Tizen One Remote
  try {
    if (window.tizen && window.tizen.tvinputdevice && window.tizen.tvinputdevice.registerKey) {
      ['MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaRewind', 'MediaFastForward'].forEach(
        function (keyName) {
          window.tizen.tvinputdevice.registerKey(keyName);
        },
      );
    }
  } catch (_) {}

  var platformBadge = document.getElementById('platform-badge');
  if (platformBadge) platformBadge.textContent = detectPlatform();

  // Sự kiện con trỏ chuột bay trên LG Magic Remote
  document.addEventListener('cursorStateChange', function (ev) {
    var visible = Boolean(ev && ev.detail && ev.detail.visibility);
    state.inputMode = visible ? 'pointer' : 'dpad';
    var root = document.getElementById('tv-app');
    if (root) root.setAttribute('data-input-mode', state.inputMode);
    render();
  });

  // Lắng nghe phím Remote thống nhất (Tizen Return=10009, PlayPause=10252, webOS Back=461)
  document.addEventListener('keydown', function (ev) {
    var code = ev.keyCode;
    if (code === 10009 || code === 461) {
      if (window.webOS && typeof window.webOS.platformBack === 'function') {
        window.webOS.platformBack();
      } else if (window.tizen && window.tizen.application) {
        try {
          window.tizen.application.getCurrentApplication().exit();
        } catch (_) {}
      }
      return;
    }
    if (code === 10252) {
      state.playing = !state.playing;
      render();
    } else if (code === 415) {
      state.playing = true;
      render();
    } else if (code === 19) {
      state.playing = false;
      render();
    } else if (code === 412) {
      state.positionSec = Math.max(0, state.positionSec - 15);
      render();
    } else if (code === 417) {
      state.positionSec += 15;
      render();
    } else if (code >= 37 && code <= 40) {
      state.inputMode = 'dpad';
      render();
    }
  });

  var btnBack = document.getElementById('btn-seek-back');
  var btnPlay = document.getElementById('btn-play-pause');
  var btnFwd = document.getElementById('btn-seek-fwd');
  var btnCode = document.getElementById('btn-new-code');

  if (btnBack) btnBack.addEventListener('click', function () { state.positionSec = Math.max(0, state.positionSec - 15); render(); });
  if (btnPlay) btnPlay.addEventListener('click', function () { state.playing = !state.playing; render(); });
  if (btnFwd) btnFwd.addEventListener('click', function () { state.positionSec += 15; render(); });
  if (btnCode) btnCode.addEventListener('click', function () {
    var codeEl = document.getElementById('pairing-code');
    if (codeEl) codeEl.textContent = makeCode();
  });

  render();
})();
