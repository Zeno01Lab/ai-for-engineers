// Synthetic orders. Keep observations out of the first two lesson tables.
export const training = [[31,27],[42,37],[54,48],[70,65]];
const mean = values => values.reduce((sum, n) => sum + n, 0) / values.length;
export const offset = mean(training.map(([x,y]) => y - x));
export const orders = [
  { name: 'A', x: 45, actual: 40, layers: 210, grams: 12 },
  { name: 'B', x: 61, actual: 56, layers: 295, grams: 16 },
  { name: 'C', x: 64, actual: 62, layers: 320, grams: 18 }
].map(row => ({ ...row, predicted: row.x + offset }));
export const mae = key => mean(orders.map(row => Math.abs(row[key] - row.actual)));
export const disagreements = limit => orders.filter(o => (o.x <= limit) !== (o.predicted <= limit)).map(o => o.name);
export const featureChoices = [
  {key:'x', label:'软件原估', value:orders[2].x, unit:'分钟'},
  {key:'duration', label:'实际用时', value:orders[2].actual, unit:'分钟'},
  {key:'layers', label:'切片层数', value:orders[2].layers, unit:'层'},
  {key:'measured', label:'打印后称重', value:17.6, unit:'克'},
  {key:'grams', label:'预计用料', value:orders[2].grams, unit:'克'}
];
export function classify(limit = 60, key = 'predicted') {
  const late = [], missed = [];
  for (const item of orders) {
    const go = item[key] <= limit;
    // The action threshold may vary. The deadline in the real world stays fixed.
    if (go && item.actual > 60) late.push(item.name);
    if (!go && item.actual <= 60) missed.push(item.name);
  }
  return { late, missed };
}
export function costs(overrun, delay) {
  function score(key) {
    const { late, missed } = classify(60, key);
    return late.length * overrun + missed.length * delay;
  }
  const original = score('x'), model = score('predicted');
  return { original, model, winner: original === model ? 'tie' : original < model ? 'old' : 'new' };
}
export const loss = b => mean(training.map(([x,y]) => (x + b - y) ** 2)) / 2;
export const gradient = b => mean(training.map(([x,y]) => x + b - y));
export const update = (b, rate) => b - rate * gradient(b);
export function forward(x) {
  const h = Math.max(0, x - 60);
  return { h, y: x + offset + 0.5 * h };
}
export const fmt = n => String(Number(n.toFixed(3)));
const same = (a,b) => a.length === b.length && b.every(v => a.includes(v));
const near = (a,b) => (typeof a==='number' || (typeof a==='string' && a.trim() !== '')) && Number.isFinite(Number(a)) && Math.abs(Number(a) - b) < 0.005001;
const result = (ok, message) => ({ok,message});

// All checks are local. No submission here modifies learning progress.
export function evaluate(id, data, b = 0) {
  switch(id) {
    case 'first-step': {
      const diff = disagreements(+data.limit);
      const chosen = data.picks || [];
      if (!chosen.length) return result(false,'先选一项。若两种方案完全一致，选“都相同”。');
      if (same(chosen,diff.length ? diff : ['none'])) return result(true,
        diff.length ? diff.join('、')+' 的两次判断不同。要决定听谁的，还需要实测时间和错误代价。' : '这个时间上限下，两种方法给出的行动一致，即使预测值不同。');
      return result(false,'再看一遍每行的两个估时。只有一个数不超过上限时，两种决定才不同。');
    }
    case 'first-prediction':
      if (!near(data.bias,offset)) return result(false,'用实际值减原估，再把四个有正负号的差取平均。注意正负号。');
      if (!near(data.c,orders[2].predicted)) return result(false,'修正量正确。把它加在订单 C 的 64 分钟上。');
      return result(true,'b = −5。现在把规则固定下来，新单的预测依次为 40、56、59 分钟。');
    case 'basecamp':
      if (!near(data.original,mae('x'))) return result(false,'先看原估一列。三行都要算，先取绝对值，再求平均。');
      if (!near(data.model,mae('predicted'))) return result(false,'原估算对了。检查模型的第三行，59 与 62 相差几分钟？');
      return result(true,'4 分钟降至 1 分钟。这三单里的平均误差更小，下一步还要看具体的行动。');
    case 'first-category': {
      const { late, missed } = classify(+data.threshold);
      if (!near(data.late,late.length)) return result(false,'先找会开机的订单。其中有几单实际超过了 60 分钟？');
      if (!near(data.missed,missed.length)) return result(false,'误放数正确。再找被推迟、但实测不超过 60 分钟的订单。');
      return result(true,'误放：'+(late.join('、')||'无')+'。漏放：'+(missed.join('、')||'无')+'。改变门槛，原来的时间预测保持不变。');
    }
    case 'experiment-design': {
      const scores = costs(+data.overrun,+data.delay);
      if (scores.winner !== data.winner) return result(false,'原软件只误推迟了 B，模型只让 C 超时。按各自的代价比较总损失，越低越好。');
      if (data.fair !== 'fresh') return result(false,'方案选对了。调过门槛的数据已经参与选择，哪批数据还没被看过？');
      return result(true,'原软件损失 '+scores.original+' 点，模型损失 '+scores.model+' 点。比较前固定规则，两种方法用同一批新订单。');
    }
    case 'vectors': {
      const selected = data.picks || [];
      if (selected.includes('duration') || selected.includes('measured')) return result(false,'这里混入了打印结束后才能得到的读数。想一想现在的时间点。');
      if (!same(selected,['x','layers','grams'])) return result(false,'还缺开机前已知的信息。把估时、切片设置和预计耗材都考虑进去。');
      if (!near(data.rows,orders.length) || !near(data.cols,3)) return result(false,'特征选对了。每个订单占一行，每个有效特征占一列。');
      return result(true,'C = [64, 320, 18]。三份订单、三项特征，X 是 3 × 3。实测用时单独存入 y。');
    }
    case 'gradient': {
      const next = update(b,+data.rate);
      if (!near(data.next,next)) return result(false,'从当前的 '+fmt(b)+' 减去 '+data.rate+' × ('+fmt(gradient(b))+')。结果可以保留两位小数。');
      const direction = loss(next) === loss(b) ? '不变' : loss(next) < loss(b) ? '下降' : '上升';
      return {ok:true, next, message:'b 从 '+fmt(b)+' 变为 '+fmt(next)+'，损失'+direction+'，从 '+fmt(loss(b))+' 到 '+fmt(loss(next))+'。'+(next === offset ? '到达最低点。可以重置后更换学习率。' : '试试再走一步。')};
    }
    case 'neural-camp': {
      const {h,y} = forward(+data.x);
      if (!near(data.h,h)) return result(false,'先用原估减 60，负结果取 0，正结果保留。');
      if (!near(data.y,y)) return result(false,'隐藏单元算对了。把它的一半加到原估减 5 的结果上。');
      return result(true,'h = '+h+'，最终预测 '+y+' 分钟。'+(h ? '这条分支增加了 '+h/2+' 分钟。' : '隐藏单元为零，两种预测相同。')+' 还需要新订单验证。');
    }
    default: throw Error('Unknown experiment unit: '+id);
  }
}
