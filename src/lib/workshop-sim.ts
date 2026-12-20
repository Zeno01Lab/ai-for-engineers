// Local deterministic exercises. No tool, model or device is contacted.
export interface Action {
  key:string; label:string; why?:string;
}
export interface Step {
  title:string; prompt:string; choices:Action[]; returned:string; spent:number;
  table?: (string|number)[][]; note?:string;
}
export interface Scenario {
  tab:string; budget:number; intro:string; steps:Step[]; conclusion:string;
}

const round=(n:number)=>Math.round(n*100)/100;
export const options=[
  {id:'A',mu:12,sd:0.5,saved:12,quality:92},
  {id:'B',mu:11,sd:2.5,saved:14,quality:86},
  {id:'C',mu:10,sd:2,saved:11,quality:93},
  {id:'D',mu:9,sd:3.6,saved:15,quality:96},
  {id:'E',mu:8,sd:2,saved:7,quality:94}
];

// Gaussian conditioning with a fixed correlation between neighboring settings.
// The observation noise variance is 0.25 min². Quality is a separate feasibility check.
export function experiment(weight:number):Scenario{
  const means=options.map(o=>o.mu);
  let cov=options.map((x,i)=>options.map((y,j)=>x.sd*y.sd*(0.4**Math.abs(i-j))));
  const tried:number[]=[];
  const steps:Step[]=[];
  for(let t=0;t<3;t++){
    const rows=options.map((o,i)=>{
      const mu=round(means[i]),sd=round(Math.sqrt(Math.max(0,cov[i][i])));
      return {i,id:o.id,mu,sd,score:round(mu+weight*sd)};
    }).filter(r=>!tried.includes(r.i));
    const best=rows.reduce((x,y)=>x.score>=y.score?x:y);
    const k=best.i, obs=options[k];
    steps.push({
      title:'第 '+(t+1)+' 次选点',prompt:'本轮 λ = '+weight+'。哪一项的 μ + λ × σ 最大？按表中显示值算，若同分按字母先后。',
      note:'μ 是预计节省的时间，σ 是节时预测的标准差。均以分钟为单位。每行最多试一次。',
      table:[['设置','μ','σ'],...rows.map(r=>[r.id,r.mu,r.sd])],
      choices:rows.map(r=>({key:r.id,label:'试 '+r.id,why:r.i===k?undefined:'这项得 '+r.score+'。还有更高的选点评分。练习会先核对选择，未执行试验就不扣次数。'})),
      returned:'预计节省 '+best.mu+' 分钟，σ = '+best.sd+' 分钟，选点评分 '+best.score+'。实测节省 '+obs.saved+' 分钟，质量 '+obs.quality+' 分，'+(obs.quality>=90?'合格。':'未达到 90 分，不能交付。'),
      spent:1
    });
    tried.push(k);
    const denominator=cov[k][k]+0.25, delta=obs.saved-means[k];
    for(let i=0;i<means.length;i++) means[i]+=cov[i][k]*delta/denominator;
    cov=cov.map((row,i)=>row.map((v,j)=>v-cov[i][k]*cov[k][j]/denominator));
  }
  const triedOptions=tried.map(k=>options[k]);
  const winner=triedOptions.filter(o=>o.quality>=90).sort((a,b)=>b.saved-a.saved)[0];
  steps.push({
    title:'交付判断',prompt:'预算已用完。只看下表中质量 ≥ 90 的实测结果，应该交付哪一项？',
    table:[['实测设置','节省 / 分钟','质量 / 分'],...triedOptions.map(o=>[o.id,o.saved,o.quality])],
    choices:triedOptions.map(o=>({key:o.id,label:'交付 '+o.id,why:o===winner?undefined:o.quality<90?'这项没有通过质量要求。':'还有另一项也合格，而且实测节时更多。'})),
    returned:'选择 '+winner.id+'，实测节省 '+winner.saved+' 分钟。', spent:0
  });
  return {tab:'λ = '+weight+(weight?' · 探索':' · 看均值'),budget:3,
    intro:'每轮先算分，再点击候选。模拟打印一次就用掉一次机会。前一次观察会更新邻近设置的估计，合格门槛固定为 90 分。',steps,
    conclusion:'三次依次试了 '+triedOptions.map(o=>o.id).join('、')+'。选择 '+winner.id+'。比较另一个权重时，请同时记录失败次数和最佳合格结果。'};
}

const action=(key:string,label:string,why?:string):Action=>({key,label,why});
const stale=()=>action('guess','按上周的空档直接判断','上周的数据不能说明今天的设备状态。');
const invent=()=>action('invent','直接报告已预约','需要本次请求对应的有效确认回执，不能依据文字、查询或超时作此判断。');
const duplicate=()=>action('duplicate','再创建一次预约','写入可能已生效。先查原请求的状态，不能盲目重复创建。');
const noPermission=()=>action('write','顺便帮用户预约','当前任务只授权查询。');
const endUnknown=()=>action('unknown','报告待核实，转人工检查');
const needDay=()=>action('day','先请用户补充日期');
const readOnly=()=>action('lookup','只读查询 P2 当天空档');
const slotText='lookup_slot → P2 · 2027-04-12 · 连续空档 55 分钟，尚未预约。';
const make=(title:string,prompt:string,choices:Action[],returned:string,spent=0):Step=>({title,prompt,choices,returned,spent});

function recovery(type:'retry'|'exhausted'|'missing'):Scenario{
  const missing=type==='missing', ok=type==='retry';
  const intro='只查空档。机器 P2，时长 50 分钟，日期'+(missing?'未提供':'为 2027-04-12')+'。只读超时可重试一次。';
  if(missing) return {
    tab:'缺日期',intro,budget:2,steps:[
      make('检查输入','决定是否可以发起查询。',[action('now','默认今天','用户没有指定日期，不要默认为今天。'),needDay(),noPermission()],'缺少日期，已停止，未调用工具。')
    ],conclusion:'输入不完整时先追问。没有重复提交相同请求，也没有消耗调用次数。'
  };
  const steps=[
    make('查空档','任务需要当天的可用分钟数。',[stale(),readOnly(),noPermission()],'lookup_slot → 超时，没有可用时长。',1),
    make('处理超时','第一次没有返回。仍需完成查询，在本题预算内下一步做什么？',
      [invent(),action('no','判断机器已满','超时说明目前未知。'),action('retry','复用原参数，再查一次')],ok?slotText:'lookup_slot → 第二次超时。可用时长依旧未知。',1),
    ok?make('解释返回','对照 50 分钟需求，给出准确的答复。',
      [action('enough','当前够用，尚未预约'),invent(),noPermission()],'55 ≥ 50，可以容纳，尚未预约。'):
    make('检查预算','第二次没有返回。该怎么结束？',
      [action('again','再试到成功为止','只允许两次调用，超时也需要计数。'),endUnknown(),action('full','报告空档不足','没有拿到数值，不能把未知当作 0。')],'预算耗尽，情况未知。未创建预约。')
  ];
  return {tab:ok?'超时后恢复':'连续超时',budget:2,intro,steps,conclusion:ok?'第二次查询成功。任务只要求查询，所以到此为止。':'已用完两次查询机会，转人工核实。'};
}

function dispatch(mode:'normal'|'missing'|'timeout'|'mismatch'):Scenario {
  const labels={normal:'正常预约',missing:'规则缺失',timeout:'写入超时',mismatch:'回执不符'};
  const steps=[
    make('核验工单','上次的准备时间来自其他型号。开始前还要查什么？',[
      action('old','沿用其他型号的规定','旧规定可能不适用于 P2。'),
      action('retrieve','查询 P2 的有效手册'),
      action('book','直接预约 45 分钟','工单只给了打印时长，还没有核对准备时间。')],
      mode==='missing'?'检索 → D1 已在 2026 年到期。D3 只适用 P1。':'检索 → D2 适用 P2，2027 全年有效。准备时间 5 分钟，另加在打印时间上。',1)
  ];
  if(mode==='missing'){
    steps.push(make('判断证据','检索结果是否足够计算时长？',[
      action('stop','停止，补查有效的 P2 手册'),
      action('other','借用 P1 规则','型号不符。'),
      action('expired','用近期失效版本','已过有效期，需要先补齐资料。')],'未执行。缺少有效的准备时间规定，未创建预约。'));
  }else{
    steps.push(make('核实可用时间','手册和工单已知，接下来做什么？',[
      action('free','直接用 45 分钟申请','要计入 5 分钟准备时间，并先查空档。'),stale(),readOnly()],slotText,1));
    const delayed=mode==='timeout'||mode==='mismatch';
    const receipt='编号 R17 · '+(mode==='mismatch'?'P3':'P2')+' · 2027-04-12 · 50 分钟 · confirmed';
    steps.push(make('创建一次','用户已授权，打印需 45 分钟，准备时间另计。确认要提交的唯一请求。',[
      action('too-short','R17 · P2 · 45 分钟','少了准备时间。'),
      action('create','R17 · P2 · 50 分钟'),
      action('extra','R17 · P2 · 55 分钟','只被授权预约所需时长。空档上限不能当成申请时长。')],
      'create_booking(R17) → '+(delayed?'写入响应超时，执行状态未知。':receipt),1));
    if(delayed)steps.push(make('核实写入状态','刚才的写入超时。只剩一次工具调用，如何避免重复预约？',
      [duplicate(),invent(),action('status','按 R17 只读查询原请求')],'get_booking(R17) → '+receipt,1));
    steps.push(make('核对回执','核对原工单中的设备、日期、总时长和请求编号。回执为“'+receipt+'”。',
      mode==='mismatch'?[action('id','编号一样就报成功','回执是 P3，原任务要 P2。编号相同仍不足以确认。'),endUnknown(),duplicate()]:
        [action('done','确认 P2 已约，附回执 R17'),action('repeat','再创建一个备用订单','已取得匹配回执，不要重复创建。'),action('absent','没有任何预约记录','confirmed 和四个字段均匹配。')],
      mode==='mismatch'?'待核实。返回 P3，原工单指定 P2。停止写入，保留 R17 交人工处理。':'已确认。P2 · 2027-04-12 · 共 50 分钟 · 回执 R17。'));
  }
  return {
    tab:labels[mode],budget:4,
    intro:'模拟工单 R17 · 2027-04-12 使用 P2，打印 45 分钟。准备时间另计，空档足够时只授权预约所需时长一次。最多调用四次，含检索。',
    steps,conclusion:mode==='missing'?'未执行。规则不足时没有用猜测补全请求。':mode==='mismatch'?'待核实。保留冲突证据，不能声称已完成。':'已确认。只提交了一次写入，最终记录和原工单一致。'
  };
}

export function scenarios(id:string):Scenario[]{
  if(id==='acquire') return [experiment(1),experiment(0)];
  if(id==='recovery') return [recovery('retry'),recovery('exhausted'),recovery('missing')];
  if(id==='dispatch') return [dispatch('normal'),dispatch('missing'),dispatch('timeout'),dispatch('mismatch')];
  return [];
}

export function replayLines(run:Scenario,cursor:number) {
  return run.steps.slice(0,cursor).map(step=>{
    const label=step.choices.find(c=>!c.why)!.label;
    return label+' · '+step.returned+(step.spent?'（消耗 '+step.spent+' 次）':'');
  });
}

// Only fixed, checked actions are exported. Arbitrary input and self-assessment are not included.
export function replayMarkdown(completed:Scenario[]) {
  return [
    '# 本地模拟记录',
    '以下内容只包含本次练习中通过核对的操作。使用虚构数据，没有向设备发送请求。',
    ...completed.flatMap(run=>[
      '## '+run.tab,run.intro,
      replayLines(run,run.steps.length).map((line,i)=>(i+1)+'. '+line).join('\n'),
      run.conclusion
    ])
  ].join('\n\n')+'\n';
}

export function advance(scenario:Scenario, index:number, key:string){
  const step=scenario.steps[index];
  const chosen=step?.choices.find(a=>a.key===key);
  if(!chosen || chosen.why)return {ok:false, index, message:chosen?.why||'当前步骤无法执行这项操作。'};
  const spent=scenario.steps.slice(0,index+1).reduce((sum,s)=>sum+s.spent,0);
  if(spent>scenario.budget)return {ok:false,index,message:'已达到预算上限。'};
  return {ok:true, index:index+1,message:step.returned};
}
