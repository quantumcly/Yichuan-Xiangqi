// Used by web.sh in a temporary WK profile. Save a short annotated line.
const rec = {
  title: '炮二平五', fen, red: '我', black: '电脑', moves: ['h2e2', 'h9g7'],
  notes: { 1: '棋谱保存校验 </script>\u2028' }, result: '*'
};
await Native.saveState(JSON.stringify({mode: 'study', study: {rec, at: 2, flip: false, branches: []}}));
return 'study persisted';
