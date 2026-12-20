const state = JSON.parse(Native.readState());
assert(state.study.rec.notes[1] === '棋谱保存校验 </script>\u2028', '注释内容不一致');
const turns = document.getElementById('turns').innerText;
assert(turns.includes('炮二平五') && turns.includes('马8进7'), '着法未恢复');
return turns;
