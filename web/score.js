// One main line of Xiangqi. moves are ICCS; notes[n] describes the position
// after n plies, so notes[0] belongs to the initial diagram.
(function (root) {
  'use strict';
  const XQ = root.XQ || require('./rules.js');

  function outcome(value) {
    if (value == null || value === '') return '*';
    const s = String(value).trim().replace(/[:：－–]/g, '-').replaceAll('½', '1/2');
    if (['*', '1-0', '0-1', '1/2-1/2'].includes(s)) return s;
    if (/^[红紅][方]?[胜勝]$/.test(s)) return '1-0';
    if (/^黑方?[胜勝]$/.test(s)) return '0-1';
    if (/^和[棋局]?$/.test(s)) return '1/2-1/2';
    throw Error('无法识别对局结果「' + s.slice(0, 24) + '」');
  }

  function reader(data) {
    let pos = XQ.parse(data.fen || XQ.START);
    const r = {
      title: String(data.title || '未命名棋谱'),
      red: String(data.red || ''), black: String(data.black || ''),
      fen: XQ.fen(pos), moves: [], notes: {}, result: outcome(data.result)
    };
    function fail(reason) {
      throw Error('第 ' + (r.moves.length + 1) + ' 手：' + reason);
    }
    function push(token) {
      if (r.moves.length >= 4096) fail('棋谱过长');
      if (typeof token !== 'string' || token.length > 80) fail('着法格式错误');
      try {
        const move = XQ.read(pos, token);
        pos = XQ.play(pos, move);
        r.moves.push(move);
      } catch (error) { fail(error.message); }
    }
    function note(value, n = r.moves.length) {
      if (!/^(0|[1-9]\d*)$/.test(n) || Number(n) > r.moves.length || typeof value !== 'string')
        throw Error('第 ' + String(n).slice(0, 12) + ' 手的评注格式或位置错误');
      r.notes[n] = r.notes[n] ? r.notes[n] + '\n' + value : value;
    }
    return {r, push, note, fail};
  }

  // Match one complete token at the current offset. Skipping unknown text
  // would silently shift subsequent moves to the wrong player.
  const iccs = /[a-i]\d\s*(?:[-x:→]\s*)?[a-i]\d/iy;
  const wxf = /(?:[rnhbeakcp][1-9+.-]|[+.-][rnhbeakcp])[+.\-=][1-9]/iy;
  const chinese = /(?:[車俥车馬傌马相象士仕將将帥帅炮砲包卒兵]\s*[一二三四五六七八九1-9]|[前中后後一二三四五1-5]\s*(?:[車俥车馬傌马炮砲包卒兵]\s*[一二三四五六七八九1-9]?|[一二三四五六七八九1-9]))\s*[平进進退]\s*[一二三四五六七八九1-9]/y;
  const ending = /(?:1\/2[-:：]1\/2|½[-:：]½|1[-:：]0|0[-:：]1|[红紅黑]方?[胜勝]|和[棋局]?|\*)(?=$|[\s{;。])/y;
  const skip = /[\s,，、。]+|\$\d+|[!?！？#†]+/y;
  const number = /(?:第\s*[一二三四五六七八九十百〇零\d]+\s*回合\s*[:：]?|[（(]\d+[）)]|\d+\s*(?:\.{1,3}|、|[:：])|\d+(?=\s)|\.{3}|…+)/y;
  const header = /\[\s*([^\s\]"]+)\s+"((?:\\[\s\S]|[^"\\])*)"\s*\]/y;
  const brace = /\{((?:\\[\s\S]|[^{}\\])*)\}/y;
  const line = /[;；]([^\r\n]*)/y;
  const tags = new Map(Object.entries({
    title:'title', event:'title', red:'red', white:'red', black:'black', result:'result', fen:'fen',
    标题:'title', 赛事:'title', 红方:'red', 黑方:'black', 结果:'result'
  }));

  function movetext(input, metadata = {}) {
    let i = 0;
    // Keep notes and header values verbatim. Only syntax outside those fields
    // needs full-width punctuation and digit conversion.
    const clean = input.replace(/[０-９＋－．]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
                       .replace(/[−–]/g, '-').replace(/×/g, 'x');
    function take(pattern, original = false) {
      pattern.lastIndex = i;
      const m = pattern.exec(original ? input : clean);
      if (m) i = pattern.lastIndex;
      return m;
    }
    while (i < input.length) {
      take(/\s+/y);
      if (input[i] !== '[') break;
      const match = take(header, true);
      if (!match) throw Error('棋谱头格式有误，请使用 [Event "标题"] 这样的写法');
      const key = tags.get(match[1].toLowerCase());
      if (!key) continue;
      if (Object.hasOwn(metadata, key)) throw Error('棋谱头重复：' + match[1]);
      metadata[key] = match[2].replace(/\\(["\\nr])/g, (_, c) => c === 'n' ? '\n' : c === 'r' ? '\r' : c);
    }
    const {r, push, note, fail} = reader(metadata);
    let ended = false, expectMove = false;
    while (i < input.length) {
      if (take(skip)) continue;
      const comment = take(brace, true) || take(line, true);
      if (comment) {
        note(comment[0][0] === '{' ? comment[1].replace(/\\([{}\\])/g, '$1') : comment[1].trim());
        continue;
      }
      if (ended) fail('结果标记后还有内容。每次请导入一条主线');
      const end = take(ending);
      if (end) {
        if (expectMove) fail('回合编号后缺少着法');
        const result = outcome(end[0]);
        if (r.result !== '*' && result !== '*' && r.result !== result) fail('结尾与棋谱头的结果不一致');
        if (result !== '*') r.result = result;
        ended = true;
        continue;
      }
      if (take(number)) { expectMove = true; continue; }
      const match = take(iccs) || take(chinese) || take(wxf);
      if (!match) {
        if (/[（(]/.test(clean[i])) fail('含括号变招。请将每条变化单独导入');
        if (clean[i] === '{') fail('评注的大括号未配对');
        fail('无法识别「' + input.slice(i, i + 16).split(/[\r\n]/)[0] + '」');
      }
      push(match[0]);
      expectMove = false;
      // A trailing check sign is optional, e.g. H2-E2+ or 炮五进四+.
      if (clean[i] === '+' && !/^\+[rnhbeakcp][+.\-=][1-9]/i.test(clean.slice(i, i+4))) i++;
    }
    if (expectMove) fail('回合编号后缺少着法');
    if (!r.moves.length && !metadata.fen) throw Error('未找到着法或初始局面 FEN');
    return r;
  }

  function fromJSON(data) {
    if (Array.isArray(data)) data = {moves: data};
    if (!data || typeof data !== 'object' || (!data.fen && data.moves == null)) throw Error('JSON 中缺少 moves 或 fen');
    if (data.variations || data.branches) throw Error('请将每条变化单独导入');
    if (data.notes != null && typeof data.notes !== 'object') throw Error('JSON 的 notes 应按手数记录评注');
    if (typeof data.moves === 'string' && data.moves.trim()) {
      const record = movetext(data.moves, {...data});
      data = {...record, notes: {...record.notes, ...data.notes}};
    }
    const {r, push, note} = reader(data);
    if (data.moves != null && data.moves !== '') {
      if (!Array.isArray(data.moves)) throw Error('JSON 的 moves 应为着法数组或文本');
      data.moves.forEach(push);
    }
    if (data.notes != null) {
      for (const [n, value] of Object.entries(data.notes)) note(value, n);
    }
    if (data.wdl != null) {
      if (!Array.isArray(data.wdl) || data.wdl.length > r.moves.length + 1)
        throw Error('胜率图长度与棋谱不符');
      r.wdl = data.wdl.map((p,i) => {
        if (p === null) return null;
        if (!Array.isArray(p) || p.length !== 4 || !p.every(n=>Number.isInteger(n)&&n>=0&&n<=1000)
            || p[0]+p[1]+p[2] !== 1000 || p[3]>300) throw Error('第 '+i+' 手的胜率数据无效');
        return p.slice();
      });
    }
    return r;
  }

  function parse(text) {
    if (typeof text === 'object') return fromJSON(text);
    if (typeof text !== 'string' || !text.trim()) throw Error('请粘贴棋谱或局面 FEN');
    if (text.length > 2 * 1024 * 1024) throw Error('棋谱文本超过 2 MB，请分局导入');
    const s = text.trim();
    if (/^(?:\{\s*["}]|\[\s*["{\]])/.test(s)) {
      let data;
      try { data = JSON.parse(s); } catch { throw Error('JSON 格式有误'); }
      return fromJSON(data);
    }
    const position = s.match(/^(?:position\s+)?(?:fen\s+)?(startpos|[1-9a-z]+\/\S+(?:[ \t]+[wbr](?:[ \t]+-(?:[ \t]+-(?:[ \t]+\d+(?:[ \t]+\d+)?)?)?)?)?)(?:\s+(?:moves\s+)?([\s\S]+))?$/i);
    if (position) return movetext(position[2] || '', {fen: position[1].toLowerCase() === 'startpos' ? XQ.START : position[1]});
    return movetext(s);
  }

  function format(record, chineseMoves) {
    let pos = XQ.parse(record.fen);
    const result = outcome(record.result);
    const heads = {
      Game: 'Chinese Chess', Event: record.title || '未命名棋谱', Red: record.red || '',
      Black: record.black || '', Result: result, Format: chineseMoves ? 'Chinese' : 'ICCS',
      SetUp: XQ.fen(pos) === XQ.START ? '0' : '1', FEN: XQ.fen(pos)
    };
    const out = Object.entries(heads).map(([key, val]) =>
      '[' + key + ' "' + String(val).replace(/["\\]/g, '\\$&').replace(/\n/g, '\\n').replace(/\r/g, '\\r') + '"]');
    out.push('');
    const note = i => record.notes?.[i] == null ? '' : '{' + String(record.notes[i]).replace(/[\\{}]/g, '\\$&') + '}';
    if (note(0)) out.push(note(0));
    record.moves.forEach((m, i) => {
      let name = chineseMoves ? XQ.name(pos, m) : (m.slice(0, 2) + '-' + m.slice(2)).toUpperCase();
      if (note(i+1)) name += ' ' + note(i+1);
      if (pos.side === 'w') out.push(pos.fullmove + '. ' + name);
      else if (i === 0) out.push(pos.fullmove + '... ' + name);
      else out[out.length-1] += ' ' + name;
      pos = XQ.play(pos, m);
    });
    out.push(result);
    return out.join('\n');
  }

  // Illustrative lines, not attributed tournament games.
  function sample(title, line, notes, fen = XQ.START, result = '*') {
    return fromJSON({title, red: '红方', black: '黑方', fen, result, notes, moves:line.split(' ')});
  }
  const samples = [
    sample('中炮对屏风马', 'h2e2 h9g7 h0g2 i9h9 i0h0 b9c7 c3c4 g6g5 h0h6 h7i7 h6g6 i7i8 b0c2 d9e8 b2a2 a9b9 a0b0 i8g8', {
      6:'黑方双马一左一右，同护中卒，这就是屏风马。',
      9:'黑方七卒已经挺起，红车过河后可以平三路，直接压住黑马。',
      18:'黑炮先退后平，恰好隔着自己的马打红车。红车该往哪边躲？'
    }),
    sample('顺炮直车对横车', 'h2e2 h7e7 h0g2 h9g7 i0h0 i9i8 b0c2 i8d8 c3c4 b9c7 h0h6 d8d3 h6g6 e7e8 e2f2 e8g8 g6h6 a9a8', {
      2:'双方都把自己的右炮摆到中路，这就是顺炮。',
      8:'红车沿二路直出。黑车先抬一步再横到四路，瞄准红方的兵行线。',
      12:'黑车贴住了中兵。红方两匹马都能保护中兵，可以先用过河车吃卒压马。'
    }),
    sample('仙人指路对卒底炮', 'c3c4 b7c7 h2e2 c9e7 h0g2 c6c5 i0h0 c5c4 c0a2 i9i8 e2e6 d9e8 a2c4 b9d8 e6e4 i8f8 b2c2 h9i7', {
      2:'红方先挺七兵。黑炮移到三卒身后，隔卒瞄准这枚兵。',
      11:'红炮借中兵作炮架打掉中卒。落下后，黑象又成了新炮架，正好将军。',
      13:'红相飞到河沿，吃回过河卒。黑方三路炮和红相之间已经没有炮架。'
    }),
    sample('双车错 · 一步杀', 'b7b9', {
      0:'红先。九路车已经封住黑将前进的路，另一辆车该从哪里将军？',
      1:'车八进二，沿底线将军。黑将左右都在车口，向前又有九路车把守。'
    }, '4k4/R8/1R7/9/4P4/9/9/9/9/4K4 w - - 0 1', '1-0')
  ];
  const Score = {parse, pgn:r => format(r, false), text:r => format(r, true), samples};
  root.Score = Score;
  if (typeof module !== 'undefined' && module.exports) module.exports = Score;
})(globalThis);
