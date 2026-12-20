/* A bounded local player for practice and standalone HTML use. Its scores
   are internal move preferences. Professional play uses the native engine. */
(function (root) {
  'use strict';
  const XQ = root.XQ || (typeof require === 'function' && require('./rules.js'));
  const {generate, attacked, textMove} = XQ._search;
  const MATE = 100000, LIMIT = 200000;
  const value = {K:10000, R:960, C:468, N:430, B:202, A:208, P:98};
  const weight = {null:0}, table = {null:Array(90).fill(0)};
  // Values are from Red's perspective. Black mirrors the board vertically.
  for (const piece of 'KRNBCAPkrnbcap') {
    const kind = piece.toUpperCase(), red = piece === kind;
    weight[piece] = value[kind];
    table[piece] = Array.from({length:90},(_,i) => {
      const file = i%9, distance = Math.abs(file-4);
      const y = Math.floor(i/9), advance = red ? 9-y : y;
      let score = value[kind];
      if (kind === 'P') {
        score += advance >= 5 ? 65 + (4-distance)*13 : 8*(advance-3);
        if (advance === 9) score -= 40;
        if (advance >= 7 && advance < 9 && distance <= 1) score += 42;
      } else if (kind === 'N') {
        score += 8*(4-distance) + Math.min(advance,8-advance)*8;
        if (distance === 4 || !advance) score -= 24;
      } else if (kind === 'R') {
        score += (4-distance)*6 + Math.min(advance,6)*5;
        if (advance === 0 && distance === 4) score -= 30;
        if (advance === 7) score += 18;
      } else if (kind === 'C') {
        score += distance === 0 ? 19 : distance === 4 ? -12 : 4;
        if (advance >= 7) score -= 14;
      } else if (kind === 'K') {
        score -= 22*advance + 12*distance;
      } else if (distance === 0) score += 6;
      return red ? score : -score;
    });
  }
  const now = root.performance && root.performance.now ? () => root.performance.now() : () => Date.now();
  const expired = {};
  function search(position,level = 3,ms,history) {
    level = Math.max(1,Math.min(5,Math.round(Number(level)) || 1));
    const budget = Number.isFinite(ms) ? Math.max(1,ms) : [0,80,180,400,850,1800][level];
    const maxDepth = [0,1,2,4,6,9][level], maxExchanges = [0,1,2,3,4,5][level];
    const start = now(), deadline = start + budget, board = position.board.slice();
    const memo = new Map(), killers = [], hot = new Int32Array(8100);
    const kings = {w:board.indexOf('K'), b:board.indexOf('k')};
    const recent = new Set();
    if (Array.isArray(history)) {
      for (const pos of history.slice(-20)) if (pos && pos.board) recent.add(pos.side + pos.board.join(','));
    }
    let total = 0, attackPieces = 0, nodes = 0;
    for (let i = 0; i < 90; i++) {
      total += table[board[i]][i];
      if (board[i] && /[RNCP]/i.test(board[i])) attackPieces++;
    }
    function moveScore(m,pv,ply) {
      if (m === pv) return 1e8;
      const taken = board[m%90], by = board[Math.floor(m/90)];
      if (taken) return 1e6 + weight[taken]*20 - weight[by];
      if (killers[ply] === m) return 5e5;
      return hot[m] + Math.abs(table[by][m%90]) - Math.abs(table[by][Math.floor(m/90)]);
    }

    // Callers work on a private board. A timed-out iteration is abandoned
    // completely, so its partial ranking can never displace a finished one.
    function descend(m,side,depth,alpha,beta,ply,score,nonCaptureCount) {
      const i = Math.floor(m/90), j = m%90, piece = board[i], victim = board[j];
      const next = XQ.other(side), isKing = i === kings[side];
      const attackLost = victim && /[RNCP]/i.test(victim) ? 1 : 0;
      if (isKing) kings[side] = j;
      attackPieces -= attackLost;
      board[i] = null;
      board[j] = piece;
      const updated = score + table[piece][j] - table[piece][i] - table[victim][j];
      let reply = -negamax(next,depth-1,-beta,-alpha,ply+1,updated,victim ? 0 : nonCaptureCount+1);
      if (!ply && recent.size && recent.has(next+board.join(',')) && Math.abs(reply)<MATE/2) reply -= 36;
      board[i] = piece;
      board[j] = victim;
      attackPieces += attackLost;
      if (isKing) kings[side] = i;
      return reply;
    }
    function negamax(side,depth,alpha,beta,ply,score,nonCaptureCount) {
      if ((++nodes & 63) === 0 && now() >= deadline) throw expired;
      let key, old;
      if (depth > 0) {
        key = side + nonCaptureCount + '/' + board.join(',');
        old = memo.get(key);
        if (old && old.depth >= depth) {
          if (old.bound === 0 || old.bound === 1 && old.score >= beta ||
              old.bound === -1 && old.score <= alpha) return old.score;
        }
      }
      let moves = generate(board,side);
      if (!moves.length) return -MATE + ply;
      if (!attackPieces || nonCaptureCount >= 120) return 0;
      let best = -LIMIT, bestMove = -1;
      const lo = alpha;
      if (depth <= 0) {
        const inCheck = attacked(board,side,kings[side]);
        const staticScore = side === 'w' ? score : -score;
        if (depth <= -maxExchanges - (inCheck ? 1 : 0)) return staticScore;
        if (!inCheck) {
          best = staticScore;
          if (best >= beta) return best;
          if (best > alpha) alpha = best;
          moves = moves.filter(m => board[m%90]);
        }
      }
      const pv = old && old.move;
      if (moves.length > 1) moves.sort((a,b) => moveScore(b,pv,ply)-moveScore(a,pv,ply));
      for (const m of moves) {
        const rating = descend(m,side,depth,alpha,beta,ply,score,nonCaptureCount);
        if (rating > best) {
          best = rating;
          bestMove = m;
        }
        if (best > alpha) alpha = best;
        if (alpha >= beta) {
          if (depth > 0 && !board[m%90]) {
            killers[ply] = m;
            hot[m] += depth*depth;
          }
          break;
        }
      }
      if (depth > 0 && Math.abs(best) < MATE/2 && memo.size < 48000) {
        memo.set(key,{depth,score:best,move:bestMove,bound:best >= beta ? 1 : best <= lo ? -1 : 0});
      }
      return best;
    }

    const side = position.side, options = generate(board,side);
    if (!options.length || !attackPieces || position.halfmove >= 120) {
      return {move:null,depth:0,nodes:0,ms:now()-start,score:null};
    }
    const spread = [0,185,56,12,0,0][level];
    const choices = options.map(m => ({
      m, score:moveScore(m,null,0), jitter:spread ? Math.round(spread*(2*Math.random()-1)) : 0
    }));
    let bestMove = options[0], bestScore = null, completed = 0;
    try {
      for (let depth = 1; depth <= maxDepth; depth++) {
        choices.sort((a,b) => b.score-a.score);
        let leader = choices[0].m, highest = -LIMIT;
        for (const entry of choices) {
          if (now() >= deadline) throw expired;
          const raw = descend(entry.m,side,depth,highest-entry.jitter,LIMIT,0,total,position.halfmove || 0);
          entry.score = raw + (Math.abs(raw) >= MATE/2 ? 0 : entry.jitter);
          if (entry.score > highest) {
            highest = entry.score;
            leader = entry.m;
          }
        }
        bestMove = leader;
        bestScore = highest;
        completed = depth;
        if (highest > MATE/2) break;
      }
    } catch (error) {
      if (error !== expired) throw error;
    }
    return {move:textMove(bestMove), score:bestScore, depth:completed, nodes, ms:now()-start};
  }
  const XQAI = {search, choose:(...args) => search(...args).move};
  root.XQAI = XQAI;
  if (typeof module !== 'undefined' && module.exports) module.exports = XQAI;
})(globalThis);
