/* Chinese chess. A square is row * 9 + file, a9 = 0 and i0 = 89.
   Public moves use ICCS coordinates. A position is immutable to callers. */
(function (root) {
  'use strict';
  const START = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w - - 0 1';
  const RED = 'w', BLACK = 'b';
  const other = side => side === RED ? BLACK : RED;
  const color = p => p ? (p < 'a' ? RED : BLACK) : null;
  const ours = (p, side) => side === RED ? p.toUpperCase() : p.toLowerCase();
  const file = i => i % 9, row = i => Math.floor(i / 9);
  const at = (x, y) => x >= 0 && x < 9 && y >= 0 && y < 10 ? y * 9 + x : -1;
  const palace = (x, y, side) => x >= 3 && x <= 5 && (side === RED ? y >= 7 && y <= 9 : y >= 0 && y <= 2);
  const home = (y, side) => side === RED ? y >= 5 : y <= 4;
  const coords = Array.from({ length: 90 }, (_, i) => 'abcdefghi'[file(i)] + (9 - row(i)));
  function coord(i) {
    if (!Number.isInteger(i) || i < 0 || i > 89) throw Error('棋盘坐标越界');
    return coords[i];
  }
  function idx(c) {
    if (typeof c !== 'string' || !/^[a-i][0-9]$/i.test(c)) throw Error('无效坐标 ' + c);
    return (9 - Number(c[1])) * 9 + c.toLowerCase().charCodeAt(0) - 97;
  }
  const textMove = m => coords[Math.floor(m / 90)] + coords[m % 90];
  function encoded(move) {
    if (typeof move !== 'string' || move.length !== 4) throw Error('无效着法 ' + move);
    return idx(move.slice(0, 2)) * 90 + idx(move.slice(2));
  }

  // Precompute lines, legs and eyes. An incoming horse attack uses the leg
  // next to its source, not the square next to the defended general.
  const table = () => Array.from({length: 90}, () => []);
  const rays = table(), horse = table(), incomingHorse = table();
  const steps = {w:{}, b:{}}, incomingPawn = {w:table(), b:table()};
  const orth = [[0,-1], [0,1], [-1,0], [1,0]], diag = [[1,1], [1,-1], [-1,1], [-1,-1]];
  for (const s of [RED, BLACK]) {
    for (const kind of 'KABP') steps[s][kind] = table();
  }
  for (let i = 0; i < 90; i++) {
    const x = file(i), y = row(i);
    for (const [dx,dy] of orth) {
      const line = [];
      for (let d = 1; ; d++) {
        const j = at(x + dx*d, y + dy*d);
        if (j < 0) break;
        line.push(j);
      }
      rays[i].push(line);
      const leg = at(x + dx,y + dy);
      for (const turn of [-1,1]) {
        const j = at(x + 2*dx + turn*dy, y + 2*dy + turn*dx);
        if (j >= 0) {
          horse[i].push([j,leg]);
          incomingHorse[j].push([i,leg]);
        }
      }
    }
    for (const s of [RED, BLACK]) {
      const t = steps[s];
      for (const [dx,dy] of orth) {
        const j = at(x + dx,y + dy);
        if (j < 0) continue;
        if (palace(x+dx,y+dy,s)) t.K[i].push(j);
        if (dy === (s === RED ? -1 : 1) || (dy === 0 && !home(y,s))) {
          t.P[i].push(j);
          incomingPawn[s][j].push(i);
        }
      }
      for (const [dx,dy] of diag) {
        if (palace(x+dx,y+dy,s)) t.A[i].push(at(x+dx,y+dy));
        const target = at(x+2*dx,y+2*dy);
        if (target >= 0 && home(y+2*dy,s)) t.B[i].push([target,at(x+dx,y+dy)]);
      }
    }
  }

  function attacked(board, side, king) {
    if (king < 0) return true;
    const red = side === RED, r = red ? 'r':'R', c = red ? 'c':'C', k = red ? 'k':'K';
    const n = red ? 'n':'N', p = red ? 'p':'P';
    for (let d = 0; d < 4; d++) {
      const line = rays[king][d];
      let screen = false;
      for (let j = 0; j < line.length; j++) {
        const a = board[line[j]];
        if (!a) continue;
        if (screen) {
          if (a === c) return true;
          break;
        }
        if (a === r || (a === k && (d < 2 || j === 0))) return true;
        screen = true;
      }
    }
    for (const [src,leg] of incomingHorse[king]) if (board[src] === n && !board[leg]) return true;
    for (const src of incomingPawn[other(side)][king]) if (board[src] === p) return true;
    // With legal palace and river constraints the opponent's advisors and
    // elephants cannot attack this palace.
    return false;
  }
  function check(pos, side = pos.side) {
    return attacked(pos.board,side,pos.board.indexOf(ours('K',side)));
  }
  function generate(board,side) {
    const king = board.indexOf(ours('K',side)), enemyKing = ours('K', other(side));
    if (king < 0) return [];
    const moves = [], t = steps[side];
    function add(src,dst) {
      const captured = board[dst];
      if (captured && (color(captured) === side || captured === enemyKing)) return;
      const piece = board[src];
      board[dst] = piece;
      board[src] = null;
      if (!attacked(board,side,src === king ? dst : king)) moves.push(src*90 + dst);
      board[src] = piece;
      board[dst] = captured;
    }
    for (let i = 0; i < 90; i++) {
      const piece = board[i];
      if (!piece || color(piece) !== side) continue;
      const kind = piece.toUpperCase();
      if (kind === 'R' || kind === 'C') {
        for (const line of rays[i]) {
          let screen = false;
          for (const j of line) {
            if (!board[j]) {
              if (!screen) add(i,j);
            } else if (kind === 'R' || screen) {
              add(i,j);
              break;
            } else screen = true;
          }
        }
      } else if (kind === 'N' || kind === 'B') {
        for (const [j,block] of (kind === 'N' ? horse[i] : t.B[i])) if (!board[block]) add(i,j);
      } else {
        for (const j of t[kind][i]) add(i,j);
      }
    }
    return moves;
  }
  function legal(pos) { return generate(pos.board.slice(),pos.side).map(textMove); }
  function play(pos,move) {
    const m = encoded(move), b = pos.board.slice();
    if (!generate(b,pos.side).includes(m)) throw Error('不合法的着法 ' + move);
    const src = Math.floor(m/90), dst = m%90;
    const halfmove = b[dst] ? 0 : (pos.halfmove || 0) + 1;
    b[dst] = b[src];
    b[src] = null;
    return {board:b, side:other(pos.side), halfmove, fullmove:(pos.fullmove || 1) + Number(pos.side === BLACK)};
  }

  function validate(pos) {
    const counts = Object.create(null);
    const maximum = {K:1,R:2,N:2,B:2,A:2,C:2,P:5};
    for (let i = 0; i < 90; i++) {
      const a = pos.board[i];
      if (!a) continue;
      const piece = a.toUpperCase(), s = color(a), x = file(i), y = row(i), depth = s === RED ? 9-y : y;
      counts[a] = (counts[a] || 0)+1;
      if (counts[a] > maximum[piece]) throw Error('FEN 棋子数量超出上限');
      if (piece === 'K' && !palace(x,y,s)) throw Error('将帅须在九宫内');
      if (piece === 'A' && !(palace(x,y,s) && (x+depth)%2 === 1)) throw Error('士的位置有误');
      if (piece === 'B' && !(depth === 2 && (x === 0 || x === 4 || x === 8) ||
        (depth === 0 || depth === 4) && (x === 2 || x === 6))) throw Error('象的位置有误');
      if (piece === 'P' && (depth < 3 || depth === 3 && pos.board[at(x,y+(s === RED ? -1:1))] === a ||
        depth < 5 && x%2)) throw Error('兵卒的位置有误');
    }
    if (counts.k !== 1 || counts.K !== 1) throw Error('局面须各有一个将和帅');
    if (check(pos,other(pos.side))) throw Error('局面不合法，请检查将帅照面或轮走方');
    return pos;
  }
  function parse(fen = START, strict = true) {
    if (typeof fen !== 'string' || fen.length > 500) throw Error('FEN 格式有误');
    const parts = fen.trim().replace(/^fen\s+/i,'').split(/\s+/);
    const rows = parts[0].split('/');
    if (rows.length !== 10) throw Error('FEN 应有十行');
    const board = [];
    for (const line of rows) {
      const start = board.length;
      for (const a of line) {
        if (/^[1-9]$/.test(a)) {
          for (let j = 0; j < Number(a); j++) board.push(null);
        } else if (/^[rnbakcphe]$/i.test(a)) {
          board.push(({H:'N',h:'n',E:'B',e:'b'})[a] || a);
        } else throw Error('FEN 含未知棋子 ' + a);
      }
      if (board.length - start !== 9) throw Error('FEN 每行应有九路');
    }
    const turn = (parts[1] || RED).toLowerCase();
    const side = turn === 'r' ? RED : turn;
    if (side !== RED && side !== BLACK) throw Error('FEN 轮走方应为 w 或 b');
    if (parts.length > 6 || parts.slice(2,4).some(a => a !== '-') ||
        parts.slice(4).some(a => !/^\d{1,7}$/.test(a))) throw Error('FEN 回合信息有误');
    const pos = {board, side, halfmove:Number(parts[4] || 0), fullmove:Number(parts[5]) || 1};
    return strict ? validate(pos) : pos;
  }
  function key(pos) {
    let out = '', spaces = 0;
    for (let i = 0; i < 90; i++) {
      const p = pos.board[i];
      if (p) {
        if (spaces) out += spaces;
        out += p;
        spaces = 0;
      } else spaces++;
      if (i%9 === 8) {
        if (spaces) out += spaces;
        if (i < 89) out += '/';
        spaces = 0;
      }
    }
    return out+' '+pos.side;
  }
  function fen(pos) { return key(pos)+' - - '+(pos.halfmove || 0)+' '+(pos.fullmove || 1); }

  const glyph = {K:'帅',A:'仕',B:'相',N:'马',R:'车',C:'炮',P:'兵',
                 k:'将',a:'士',b:'象',n:'马',r:'车',c:'炮',p:'卒'};
  const number = (s,n) => s === RED ? '〇一二三四五六七八九'[n] : String(n);
  const column = (s,sq) => s === RED ? 9-file(sq) : file(sq)+1;
  function notation(pos,m) {
    const from = Math.floor(m/90), to = m%90, a = pos.board[from];
    if (!a) throw Error('起点没有棋子');
    const s = color(a), kind = a.toUpperCase(), f = column(s,from);
    const dy = row(to) - row(from), forward = s === RED ? dy < 0 : dy > 0;
    const last = dy === 0 || 'NAB'.includes(kind) ? column(s,to) : Math.abs(dy);
    const tail = (dy === 0 ? '平' : forward ? '进' : '退') + number(s,last);
    let head = glyph[a] + number(s,f), prefix = '', fileNeeded = false;
    if ('RNCP'.includes(kind)) {
      const stack = [], counts = Array(9).fill(0);
      for (let i = 0; i < 90; i++) if (pos.board[i] === a) {
        counts[file(i)]++;
        if (file(i) === file(from)) stack.push(i);
      }
      if (stack.length > 1) {
        if (s === BLACK) stack.reverse();
        const index = stack.indexOf(from);
        prefix = index === 0 ? '前' : index === stack.length-1 ? '后' :
                 stack.length === 3 ? '中' : number(s,index+1);
        fileNeeded = counts.filter(n => n > 1).length > 1;
        head = prefix + (fileNeeded ? number(s,f) : glyph[a]);
      }
    }
    return {name:head+tail, prefix, piece:glyph[a], file:f, tail, fileNeeded};
  }
  function name(pos,move) { return notation(pos,encoded(move)).name; }
  const symbols = {
    車:'R',俥:'R',车:'R',馬:'N',傌:'N',马:'N',相:'B',象:'B',士:'A',仕:'A',
    將:'K',将:'K',帥:'K',帅:'K',炮:'C',砲:'C',包:'C',卒:'P',兵:'P',
    進:'+',进:'+',退:'-',平:'.',前:'F',中:'M',后:'L',後:'L',
    H:'N',E:'B','＋':'+','－':'-','−':'-','．':'.','=':'.'
  };
  function normalize(text) {
    return Array.from(text.toUpperCase(), c => {
      const n = '〇一二三四五六七八九'.indexOf(c);
      if (n >= 0) return String(n);
      if (c >= '０' && c <= '９') return String(c.charCodeAt(0)-65296);
      return symbols[c] || c;
    }).join('');
  }
  function read(pos,token) {
    const clean = String(token).replace(/\s+/g,'').replace(/^\d+\.{1,3}/,'').replace(/[!?！？#†]+$/g,'');
    const moves = generate(pos.board.slice(),pos.side);
    const iccs = clean.match(/^([a-i]\d)[-x:→]?([a-i]\d)\+?$/i);
    if (iccs) {
      const text = (iccs[1]+iccs[2]).toLowerCase();
      if (moves.includes(encoded(text))) return text;
    } else {
      const wanted = normalize(clean.replace(/\+$/,''));
      const matches = [];
      for (const m of moves) {
        const n = notation(pos,m);
        const forms = [normalize(n.name)];
        if (n.prefix) {
          const p = normalize(n.piece), t = normalize(n.tail), q = normalize(n.prefix);
          forms.push(q+p+t, q+n.file+t, q+p+n.file+t);
          // For four stacked soldiers, 二兵 and 兵二 can both be legal.
          // Only exchange a letter and a front/back/middle WXF marker.
          const sign = q === 'F' ? '+' : q === 'L' ? '-' : q === 'M' ? '.' : null;
          if (sign) forms.push(p+sign+t, sign+p+t);
        }
        if (forms.includes(wanted)) matches.push(m);
      }
      if (matches.length === 1) return textMove(matches[0]);
      if (matches.length > 1) throw Error('着法有歧义，请指定前后或所在路数 ' + token);
    }
    throw Error('当前局面无法走 ' + token);
  }

  // App adjudication convention. Matching positions include the side to move.
  // A unilateral perpetual check loses. Other repetitions draw; complex chase
  // claims and tournament-specific exceptions require human adjudication.
  function result(history) {
    if (!history.length) throw Error('缺少起始局面');
    const last = history.length-1, pos = history[last];
    if (!generate(pos.board.slice(),pos.side).length) {
      return {winner:other(pos.side), reason:check(pos) ? '将死':'困毙'};
    }
    if (!pos.board.some(p => p && /[rncp]/i.test(p))) return {winner:null,reason:'双方无攻子'};
    const current = key(pos);
    let matches = 1;
    for (let i = last-2; i >= 0; i -= 2) {
      if (key(history[i]) !== current || ++matches < 3) continue;
      const always = {w:true,b:true};
      for (let j = i+1; j <= last; j++) {
        const moveBy = other(history[j].side);
        if (!check(history[j])) always[moveBy] = false;
      }
      if (always.w !== always.b) return {winner:always.w ? BLACK:RED, reason:'长将判负'};
      return {winner:null,reason:'三次重复'};
    }
    if (pos.halfmove >= 120) return {winner:null,reason:'自然限着'};
    return null;
  }
  const XQ = {START, parse, validate, fen, key, legal, play, check, name, read, idx, coord, result,
              other, color, glyph, _search:{generate, attacked, textMove}};
  root.XQ = XQ;
  if (typeof module !== 'undefined' && module.exports) module.exports = XQ;
})(globalThis);
