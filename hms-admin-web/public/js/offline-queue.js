/**
 * 离线保存队列 —— 静态原型页（dept-exam-1.html）使用
 * 与前端项目 src/utils/offlineQueue.js 协议一致（存储键 hms_offline_queue_v1），两处需同步维护。
 */
(function () {
  var KEY = 'hms_offline_queue_v1';
  var MAX = 500;
  var FLUSH_INTERVAL = 20000;
  var TIMEOUT = 15000;
  var listeners = [];

  function read() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (e) { return []; }
  }
  function write(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {}
    emit(list);
  }
  function emit(list) {
    listeners.forEach(function (fn) { try { fn(list); } catch (e) {} });
  }
  function onChange(fn) { listeners.push(fn); fn(read()); }
  function listPending() { return read(); }
  function countPending() { return read().filter(function (t) { return !t.failed; }).length; }

  function enqueue(task) {
    var list = read();
    var item = {
      id: Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      url: task.url,
      method: (task.method || 'POST').toUpperCase(),
      data: task.data,
      label: task.label || '',
      type: task.type || 'save',
      attempts: 0,
      failed: false,
      lastError: '',
      at: new Date().toISOString()
    };
    list.push(item);
    if (list.length > MAX) list.splice(0, list.length - MAX);
    write(list);
    schedule(800);
    return item.id;
  }

  function token() { return localStorage.getItem('hms_token') || localStorage.getItem('token') || ''; }

  function buildError(status, message, extra) {
    var err = new Error(message || ('HTTP ' + (status || '网络异常')));
    err.status = status || 0;
    err.network = !status;
    if (extra) { Object.keys(extra).forEach(function (k) { err[k] = extra[k]; }); }
    return err;
  }

  function postJson(method, url, data) {
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, TIMEOUT);
    var m = (method || 'POST').toUpperCase();
    var init = {
      method: m,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token() },
      signal: ctrl.signal
    };
    if (m !== 'GET' && m !== 'DELETE') {
      init.body = typeof data === 'string' ? data : JSON.stringify(data || {});
    }
    return fetch(url, init).catch(function (e) {
      clearTimeout(timer);
      throw buildError(0, e && e.name === 'AbortError' ? '请求超时' : '网络不可达');
    }).then(function (resp) {
      return resp.text().then(function (text) {
        clearTimeout(timer);
        var body = null;
        if (text) { try { body = JSON.parse(text); } catch (e) { body = null; } }
        if (!resp.ok || !body) {
          throw buildError(resp.status, (body && body.message) || (resp.ok ? '响应为空（服务异常）' : ('HTTP ' + resp.status)));
        }
        if (String(body.code) !== '0') {
          throw buildError(resp.status, body.message || ('业务错误 ' + body.code), { code: String(body.code) });
        }
        return body.data;
      });
    });
  }

  function isPermanent(e) {
    if (!e) return false;
    if (e.code === '30000' || e.code === '30001') return true;
    var s = e.status;
    if (s === 401 || s === 403) return true;
    if (s >= 400 && s < 500 && s !== 408 && s !== 429) return true;
    return false;
  }

  var flushing = false;
  var timer = null;
  function schedule(ms) {
    if (timer) return;
    timer = setTimeout(function () { timer = null; flushNow(); }, ms == null ? 1500 : ms);
  }

  function flushNow() {
    if (flushing) return Promise.resolve({ done: 0, left: read().length, skipped: true });
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return Promise.resolve({ done: 0, left: read().length, offline: true });
    }
    flushing = true;
    var done = 0;
    var halted = false;
    var chain = Promise.resolve();
    read().forEach(function (task) {
      chain = chain.then(function () {
        if (halted || task.failed) return null;
        return postJson(task.method || 'POST', task.url, task.data).then(function () {
          done += 1;
          write(read().filter(function (t) { return t.id !== task.id; }));
        }).catch(function (e) {
          var list = read();
          list.forEach(function (t) {
            if (t.id === task.id) {
              t.attempts = (t.attempts || 0) + 1;
              t.lastError = String((e && e.message) || e).slice(0, 200);
              if (isPermanent(e)) t.failed = true;
            }
          });
          write(list);
          halted = true;
        });
      });
    });
    return chain.then(function () {
      flushing = false;
      return { done: done, left: read().length, halted: halted };
    }, function () {
      flushing = false;
      return { done: done, left: read().length, halted: true };
    });
  }

  function retryFailed() {
    var list = read();
    list.forEach(function (t) { t.failed = false; t.attempts = 0; });
    write(list);
    return flushNow();
  }

  var started = false;
  function startAutoFlush() {
    if (started) return;
    started = true;
    window.addEventListener('online', function () { flushNow(); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden && countPending()) flushNow(); });
    setInterval(function () { if (countPending()) flushNow(); }, FLUSH_INTERVAL);
    schedule(2000);
  }

  window.HmsOfflineQueue = {
    KEY: KEY,
    enqueue: enqueue,
    listPending: listPending,
    countPending: countPending,
    onChange: onChange,
    flushNow: flushNow,
    retryFailed: retryFailed,
    startAutoFlush: startAutoFlush
  };
})();
