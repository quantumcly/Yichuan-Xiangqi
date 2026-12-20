
// Yichuan, 2026-12-20. SPDX-License-Identifier: GPL-3.0-or-later
// Append to the single-file Emscripten build. All UCI commands are synchronous
// within this dedicated worker. Wait for bestmove before submitting a new job.
(() => {
  let engine, starting = false;
  function command(line) {
    engine.ccall('yichuan_uci', null, ['string'], [line]);
  }
  self.onmessage = async ({data}) => {
    try {
      if (data?.type === 'init') {
        if (starting || !(data.nnue instanceof ArrayBuffer)) throw Error('Expected one NNUE ArrayBuffer');
        starting = true;
        const output = line => self.postMessage(line);
        const wasm = await PikafishFactory({print: output, printErr: output});
        wasm.FS.writeFile('/pikafish.nnue', new Uint8Array(data.nnue), {canOwn: true});
        engine = wasm;
        command('setoption name UCI_ShowWDL value true');
        // The engine loads the network during construction. No reload option
        // is exposed, so the compressed copy in the virtual FS can be freed.
        wasm.FS.unlink('/pikafish.nnue');
        self.postMessage({type: 'ready'});
        return;
      }
      if (!engine) throw Error('Initialize and await ready before calling UCI');
      if (typeof data !== 'string' || /[\r\n\0]/.test(data) || data.length > 65535)
        throw Error('Expected one UCI line');
      const line = data.trim();
      if (line === 'quit') { self.close(); return; }
      if (!/^(?:uci|isready|ucinewgame|position (?:startpos|fen\b).*|go (?:movetime [1-9]\d{0,4}|depth (?:[1-9]|1[0-9]|20)|perft [1-4])|setoption name (?:UCI_ShowWDL value (?:true|false)|Threads value 1|Hash value (?:8|16|32|64|128)))$/i.test(line))
        throw Error('Unsupported UCI command');
      command(line);
    } catch (e) {
      self.postMessage({type: 'error', message: String(e)});
    }
  };
})();
