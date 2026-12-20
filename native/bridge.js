// Loaded at document start for the main local file only. Swift supplies the
// argument as JSON and returns data separately from JavaScript source.
(function installNative(config) {
  'use strict';
  const transport = window.webkit.messageHandlers.yichuan;
  const pending = new Map();
  let sequence = 0, active = 0, state = config.state;

  function receive(id, event, value) {
    const entry = pending.get(id);
    if (!entry) return;
    if (event === 'info') {
      if (typeof entry.onInfo === 'function') entry.onInfo(value);
      return;
    }
    pending.delete(id);
    if (active === id) active = 0;
    if (event === 'done') entry.resolve(value);
    else if (event === 'cancel') entry.reject(new DOMException('已停止思考', 'AbortError'));
    else entry.reject(new Error(String(value || '操作失败')));
  }

  function request(action, payload, onInfo) {
    const id = ++sequence;
    if (action === 'search') active = id;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject, onInfo });
      try {
        transport.postMessage({ id, action, payload });
      } catch (error) {
        pending.delete(id);
        if (active === id) active = 0;
        reject(error);
      }
    });
  }

  function stop() {
    if (!active) return;
    const id = active;
    receive(id, 'cancel');
    transport.postMessage({ id, action: 'stop', payload: {} });
  }

  const api = {
    available: config.available,
    maxThreads: config.maxThreads,
    search(params, onInfo) {
      stop();
      return request('search', params, onInfo);
    },
    stop,
    exportFile(filename, text) { return request('export', { filename, text }); },
    importFile() { return request('import', {}); },
    readState() { return state; },
    async saveState(text) {
      const ok = await request('save', { text });
      if (ok) state = text;
      return ok;
    },
  };
  Object.defineProperty(api, '_receive', { value: receive });
  Object.defineProperty(window, 'Native', { value: Object.freeze(api) });
})
