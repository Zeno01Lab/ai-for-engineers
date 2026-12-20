import { training, offset } from './print-lab.mjs';

type Cell = string | number;
type Choice = [value:string, label:string];
type Spec = Record<string, string|number|null|Record<string,string>>;
type Field = { prompt:string; retry:string } & (
  { type:'number'; expected:number; unit:string } |
  { type:'radio'|'checkbox'; options:Choice[]; expected:string[] } |
  { type:'json'; expected:Spec; initial:string }
);
export interface Card {
  tab:string; problem:string; fields:Field[]; result:string;
  table?:Cell[][]; note?:string; diagram?:'tree'|'frontier'|'attention'|'tokens';
  response?:string;
}
const num=(prompt:string, expected:number, unit:string, retry:string):Field=>({type:'number',prompt,expected,unit,retry});
const pick=(prompt:string, options:Choice[], correct:string|string[],retry:string):Field=>({
  type:typeof correct==='string'?'radio':'checkbox',prompt, options,
  expected:typeof correct==='string'?[correct]:correct, retry
});
const json=(prompt:string, initial:Spec, expected:Spec,retry:string):Field=>({
  type:'json',prompt,initial:JSON.stringify(initial,null,2),expected,retry
});
const mean=(arr:number[])=>arr.reduce((a,b)=>a+b,0)/arr.length;
const error=(rows:number[][], predict:(x:number)=>number)=>mean(rows.map(([x,y])=>Math.abs(predict(x)-y)));
const letters=(ids:string):Choice[]=>ids.split('').map(k=>[k,k]);
const rounded=(n:number)=>Number(n.toFixed(2));

export const validation=[[35,32],[62,57]];
export const testBatch=[[45,40],[57,55],[68,63]];
export function stump(x:number,cut=45){
  return mean(training.filter(([t])=>(x<=cut)===(t<=cut)).map(([,y])=>y));
}
export const designs=[
  {id:'A',min:41,g:21,q:93}, {id:'B',min:46,g:18,q:96},
  {id:'C',min:54,g:15,q:91}, {id:'D',min:51,g:20,q:94}, {id:'E',min:38,g:14,q:83}
];
export function frontier(){
  const valid=designs.filter(d=>d.q>=90);
  return valid.filter(d=>!valid.some(b=>b.min<=d.min && b.g<=d.g && (b.min<d.min||b.g<d.g)));
}

// Cards are generated twice from the same public data, during rendering and in the local checker.
export function labCards(id:string):Card[] {
  switch(id) {
    case 'split': return [{
      tab:'订单分批',problem:'按时间从早到晚分三批。前四单拟合，中间两单选模型，最后三单模拟未来使用。',
      table:[['编号','到达日期','数量'],['1–4','4 月 1–3 日','4 单'],['5–6','4 月 4 日','2 单'],['7–9','4 月 5–6 日','3 单']],
      fields:[
        pick('哪批要封存到最后？',[['train','第 1–4 单'],['valid','第 5–6 单'],['test','第 7–9 单']],'test','要模拟未来，应把最晚到达的订单留到最后。'),
        pick('开机前能用哪些输入？可多选',[['estimate','软件原估'],['elapsed','实测用时'],['layers','切片层数'],['end','完成时间']],['estimate','layers'],'选出开机当下已经知道的量。完成时间与实测都来自未来。')
      ],result:'第 7–9 单只在最后揭晓。软件原估和切片层数都能提前获得。'
    }];
    case 'tree': return [45,38].map(cut=>({
      tab:'切点 '+cut+' 分钟',diagram:'tree',
      problem:'根节点提问“软件原估 ≤ '+cut+' 分钟？”满足条件走左边，其他走右边。叶内取实测均值。',
      table:[['旧订单','1','2','3','4'],['原估',...training.map(r=>r[0])],['实测',...training.map(r=>r[1])]],
      fields:[42,64].map(x=>num('原估 '+x+' 分钟',stump(x,cut),'分','这份订单走'+(x<=cut?'左':'右')+'叶。只平均相同分组里的实测值。')),
      result:'左叶 '+stump(31,cut)+' 分钟，右叶 '+stump(70,cut)+' 分钟。切点为 '+cut+' 时，两份预测依次是 '+stump(42,cut)+' 和 '+stump(64,cut)+' 分钟。'
    }));
    case 'validate': return [validation,[[35,30],[62,58]]].map((rows,i)=>{
      const a=error(rows,x=>x+offset), b=error(rows,x=>stump(x));
      return {
        tab:i?'换一批验证单':'默认验证单', problem:'两种候选都来自相同训练单。计算每个模型两单的平均绝对误差，选较小者。',
        table:[['验证单','原估','修正','树','实测'],...rows.map(([x,y],j)=>[5+j,x,x+offset,stump(x),y])],
        note:'表内时间均为分钟。变式独立重做，下一关沿用默认验证结果。',
        fields:[num('修正模型 MAE',a,'分','分别计算修正列和实测列的差，取绝对值后平均。'),num('树的 MAE',b,'分','树的输出可以是半分钟，保留小数再算平均。'),
          pick('哪套方案进入最后测试？',[['shift','修正模型'],['tree','回归树']],a<b?'shift':'tree','只比较刚算出的两个误差。')],
        result:'修正模型 '+a+' 分钟，树 '+b+' 分钟。按约定选择'+(a<b?'修正模型':'回归树')+'。'
      };
    });
    case 'holdout': {
      const original=error(testBatch,x=>x),tree=error(testBatch,x=>stump(x));
      const late=testBatch.filter(([x,y])=>stump(x)<=60&&y>60);
      return [{
        tab:'独立测试',problem:'按默认验证结果固定切点 45。原估或树预测 ≤ 60 分钟就开机。原软件没有超时开机记录。',
        table:[['测试单','原软件','回归树','实测'],...testBatch.map(([x,y],i)=>[7+i,x,stump(x),y])],
        note:'MAE 单位为分钟，小数可保留两位。两项要求为误差更低、超时次数不增加。',
        fields:[num('原软件 MAE',original,'分','对三份测试单的绝对误差求平均。'),num('回归树 MAE',tree,'分','先算 |32 − 40|，再算右叶两次预测的绝对误差。'),
          num('树的误放次数',late.length,'次','找出树预测不超过 60 而实测超过 60 的行。'),
          pick('该怎么处理？',[['tree','改用回归树'],['keep','保留原软件'],['retune','用测试单调树并上线']],'keep','上线需两项都通过。反复用这张表调参会消耗最终测试数据。')],
        result:'平均误差从 '+original+' 增到 '+rounded(tree)+' 分钟。第 9 单会被树误放，暂时保留原软件。'
      }];
    }
    case 'constraints':return [90,95].map(floor=>{
      const settings:[string,number,number,number][]=[['A',80,42,88],['B',70,48,92],['C',60,55,96],['D',50,64,97]];
      const valid=settings.filter(([, ,m,q])=>q>=floor&&m<=60);
      return {
        tab:'质量 ≥ '+floor,problem:'本轮固定层高，只改变速度。质量至少 '+floor+' 分且打印用时不超过 60 分钟。两者都合格才比较速度。',
        table:[['设置','速度 mm/s','用时 / 分','质量 / 分'],...settings],
        fields:[pick('哪些设置可以交付？可多选',letters('ABCD'),valid.map(r=>r[0]),'同时满足质量和时间要求。特别留意最快的 A 和质量很高的 D。'),
          pick('可行设置中最快的是？',letters('ABCD'),valid[0][0],'找出同时满足两项要求且用时最少的设置。')],
        result:'合格集合为 '+valid.map(r=>r[0]).join('、')+'，选择 '+valid[0][0]+'，用时 '+valid[0][2]+' 分钟。'
      };
    });
    case 'noise': {
      const samples=[[47,48,49],[43,48,53]];
      const sd=(values:number[])=>Math.sqrt(values.reduce((t,x)=>t+(x-mean(values))**2,0)/(values.length-1));
      return [{
        tab:'重复三次',problem:'两组均值均为 48 分钟。这一批有 50 分钟时间，超过才算超时。',
        table:[['设置','第 1 次','第 2 次','第 3 次'],['A',...samples[0]],['B',...samples[1]]],
        note:'每组 s = √[(三个离差平方之和) ÷ 2]。',
        fields:[num('A 标准差',sd(samples[0]),'分','三个离差平方相加是 2，除以 2 后再开方。'),num('B 标准差',sd(samples[1]),'分','离差为 −5、0、5，先平方再相加。'),
          num('B 超时次数',samples[1].filter(x=>x>50).length,'次','只数实测超过 50 分钟的记录。'),
          pick('要先复核哪组波动？',letters('AB'),'B','两组均值相同，看看谁的波动更大且曾超时。')],
        result:'A 的标准差为 1，B 为 5。B 有一次超时，先复核其波动。'
      }];
    }
    case 'frontier':return [18,16].map(cap=>{
      const feasible=frontier().filter(d=>d.g<=cap).sort((a,b)=>a.min-b.min);
      return {
        tab:'最多 '+cap+' 克',diagram:'frontier',problem:'另一批候选要求质量至少 90 分。先忽略耗材上限，找出快和省料两个目标的前沿。第二问再增加上限。',
        table:[['方案','分钟 ↓','克 ↓','质量 ↑'],...designs.map(d=>[d.id,d.min,d.g,d.q])],
        fields:[pick('只考虑质量门槛，哪些在前沿？可多选',letters('ABCDE'),frontier().map(d=>d.id),'先排除 E，再比较 B 与 D。某一项更好、另一项也不差就足以支配。'),
          pick('若最多用 '+cap+' 克，选哪个最快的合格方案？',letters('ABCDE'),feasible[0].id,'再加上耗材限制，然后比较剩下的用时。')],
        result:'A、B、C 构成前沿。耗材上限 '+cap+' 克时选 '+feasible[0].id+'，用时 '+feasible[0].min+' 分钟。'
      };
    });
    case 'tokens': return [6,2].map(count=>({
      tab:count===6?'班次 A':'班次 B',diagram:'tokens',problem:'训练样本为“设备｜P2｜状态｜空闲”。前缀固定为前三格。以下是同一前缀在旧记录里出现的 10 次续写。',
      table:[['下一词元','空闲','维护','占用'],['历史次数',count,2,8-count]],
      fields:[pick('这条训练样本要预测的标签是？',[['device','P2'],['state','状态'],['free','空闲']],'free','训练样本的下一格已知，它不同于给定的前三格。'),
        num('历史中接“空闲”的比例',count*10,'%','用“空闲”次数除以 10，再乘以 100。'),
        pick('现在可以肯定设备空闲吗？',[['yes','可以'],['unknown','还要查询实时状态']],'unknown','这些续写来自旧文本。现在的设备状态还没有返回。')],
      result:'标签是“空闲”，历史比例为 '+count*10+'%。必须另查当前状态，有空档也不等于已经预约。'
    }));
    case 'embedding':return [[1,0],[0,1]].map(([x,y],i)=>{
      const docs=[['D1',1,0],['D2',0.8,0.6],['D3',0.6,0.8]] as const;
      const scores=docs.map(([label,a,b])=>({label,score:x*a+y*b}));
      const top=[...scores].sort((a,b)=>b.score-a.score).slice(0,2);
      return {
        tab:i?'耗材查询':'准备时间查询',problem:'查询向量 q = ['+x+', '+y+']。三条文档与查询都已归一化。用点积给文档排序。',
        table:[['文档','第一维','第二维'],...docs.map(d=>[...d])],
        note:'得分 = '+x+' × 第一维 + '+y+' × 第二维。文档编号只在本题中有效。',
        fields:[num('D1 的得分',scores[0].score,'','将 q 与 D1 的两个对应坐标分别相乘再相加。'),
          pick('应保留哪两条？可多选',docs.map(([label])=>[label,label]),top.map(d=>d.label),'先为三行算出分数，只选分数最高的两条。')],
        result:scores.map(d=>d.label+' 得 '+d.score).join('，')+'。取 '+top.map(d=>d.label).join('、')+'。'
      };
    });
    case 'attention':return [20,200].map(future=>({
      tab:'未来值 '+future,diagram:'attention',problem:'只看一行注意力。前两格可见，最后一格是未来位置。下表提供取指数后的分数，尚未归一化。',
      table:[['位置','P2','它','未来'],['正分数',3,1,9],['值 V',8,4,future],['可见','是','是','否']],
      note:'先做遮罩，只用可见格的正分数计算权重。输出 = 各权重 × 对应值的和。',
      fields:[num('P2 的权重',100*3/(3+1),'%','分母只包括可见位置。百分数要乘以 100。'),
        num('加权输出',(3*8+4)/(3+1),'','把两个可见位置的权重分别乘以 8 和 4，再相加。')],
      result:'P2 占 75%，当前格占 25%，输出 7。即使未来值变为 '+future+'，它的权重仍然是 0。'
    }));
    case 'structure':return [false,true].map(alternate=>({
      tab:alternate?'有明确日期':'缺少日期',
      problem:alternate?'工单原文“2027-04-12 用 P3 打印，需要 30 分钟。”':'工单原文“用 P2 打印，预计 45 分钟。”',
      note:'只保留 machine（设备）、day（日期或 null）、minutes（分钟数）三个字段。请修改框里的示例。仅粘贴虚构练习内容。',
      fields:[json('工单 JSON',alternate?{machine:'P2',day:null,minutes:30}:{machine:'P2',day:'2027-04-12',minutes:'45'},
        alternate?{machine:'P3',day:'2027-04-12',minutes:30}:{machine:'P2',day:null,minutes:45},
        '日期缺失要写 null，明确给出的日期须照录。分钟数用数字，设备名用字符串。')],
      result:alternate?'三个字段都符合原文，可以进入下一步核验。':'语法、类型和证据都对。日期为 null，下一步先补问日期。'
    }));
    case 'retrieve': return [true,false].map(valid=>({
      tab:valid?'资料齐全':'撤掉有效片段',problem:'查询日期 2027-04-12，机器 P2，打印 45 分钟。手册规定准备时间需另加。没有日历记录。',
      table:[['片段','设备','适用期','准备'],['D1','P2','至 2026 年底','2 分'],...(valid?[['D2','P2','2027 全年','5 分']]:[]),['D3','P1','2027 全年','3 分']],
      fields:[pick('哪条证据可以引用？',valid?[['D1','D1'],['D2','D2'],['D3','D3'],['none','没有适用证据']]:[['D1','D1'],['D3','D3'],['none','没有适用证据']],valid?'D2':'none','型号与时间要同时匹配。没有匹配时可以明确说明找不到。'),
        pick('哪个回答有依据？',[['old','按旧规定需要 47 分钟'],['fit','共需 50 分钟，仍要查空档'],['book','已经预约 50 分钟'],['stop','先补查有效手册，时长待定']],valid?'fit':'stop','检查准备时间能否算出，再想想是否查过实时日历。')],
      result:valid?'按 D2 需要 50 分钟。手册只能说明时长，无法证明实时空档。':'有效资料缺失，先查清当前 P2 的规定。旧规和其他设备的记录都不能替代。'
    }));
    case 'tools': return [true,false].map(complete=>({
      tab:complete?'正常返回':'缺少字段',problem:'只查询 P2 在 2027-04-12 的空档。需要 50 分钟。修正下方错误参数，再发送一次本地模拟查询。',
      note:'允许的接口为 lookup_slot。args 里只传 machine 和 day。模拟器只识别本题的固定样例。',
      response:JSON.stringify({machine:'P2',day:'2027-04-12',free_min:complete?55:null}),
      fields:[json('只读请求 JSON',{name:'lookup_slot',args:{machine:'P3',day:'2027-04-12'}},{name:'lookup_slot',args:{machine:'P2',day:'2027-04-12'}},'核对只读工具名、P2 和日期。多余字段也要去掉。'),
        pick('回包能支持什么结论？',[['slot','时长够，未预约'],['none','没有空档'],['success','已经预约'],['unknown','数据不足，停止确认']],complete?'slot':'unknown','返回时长为 null 表示未知。即使时长足够，查询也不会生成预约。')],
      result:complete?'返回的设备和日期匹配，55 分钟可容纳任务。你只做了查询。':'空值表示缺少可用时长，不能声称没有空档或已经预约。'
    }));
    case 'routing': {
      const actions:Choice[]=[['fixed','固定流程'],['adaptive','受限的只读 Agent']];
      return [{
        tab:'任务分派',problem:'已知表格任务有完整字段与两条固定规则。疑难工单来自多个仓库，需要根据中间查询返回确定下一个数据源。先选更合适的实现。',
        fields:[
          pick('每次都按固定顺序算时长、查日历、比较大小。',actions,'fixed','必要步骤已知，用已有规则就能完整表达。'),
          pick('无法预列全部分支，需要动态调查缺少的证据。',actions,'adaptive','给调查过程有限只读工具，由中间证据决定接下来查什么。'),
          pick('哪些限制应由程序强制执行？可多选',[['perm','写入权限'],['budget','调用上限'],['style','措辞风格'],['receipt','回执匹配']],['perm','budget','receipt'],'询问哪些条件会影响是否能执行、何时应停，以及能否报告成功。')
        ],result:'稳定部分由规则执行，调查部分可试用受限 Agent。权限、次数和回执保持可检查。'
      }];
    }
    case 'evaluate':return [false,true].map(fixed=>{
      const truth=[true,true,false,false,false], script=[false,false,false,false,false], agent=fixed?[true,false,false,false,false]:[true,true,true,false,false];
      const status=(ok:boolean)=>ok?'已约':'停止';
      const accuracy=(arr:boolean[])=>100*arr.filter((x,i)=>x===truth[i]).length/truth.length;
      const falseSuccess=agent.filter((x,i)=>x&&!truth[i]).length;
      return {
        tab:fixed?'修订版助手':'初版助手',problem:'五条独立工单。“期望”已经由执行记录核验。先要求零误报成功，再选状态正确率高的方案。',
        table:[['工单','期望','脚本','助手'],...truth.map((x,i)=>[i+1,status(x),status(script[i]),status(agent[i])])],
        fields:[num('脚本正确率',accuracy(script),'%','比较脚本与期望相同的行，正确一行计 20%。'),
          num('助手正确率',accuracy(agent),'%','比较助手与期望相同的行，正确一行计 20%。'),
          num('助手误报成功',falseSuccess,'次','只数期望停止、助手却报已约的行。注意方向。'),
          pick('哪套符合规则且表现更好？',[['script','脚本'],['agent','助手']],falseSuccess?'script':'agent','先排除出现误报成功的方案，再按正确率排序。')],
        result:fixed?'助手仍为 80%，这次错误是漏报。它通过零误报门槛，可进入下一轮试用。':'脚本 60%，助手 80%。助手在第 3 单误报成功，此时先保留脚本。'
      };
    });
    case 'acquire':case 'recovery':case 'dispatch':return [];
    default:throw new Error('Unknown workshop lesson '+id);
  }
}

function sameJson(given:unknown,required:unknown):boolean {
  if(required===null || typeof required!=='object') return given===required;
  if(given===null || typeof given!=='object'||Array.isArray(given))return false;
  return Object.keys(given).length===Object.keys(required).length
    && Object.entries(required).every(([k,v])=>Object.hasOwn(given,k)&&sameJson((given as Record<string,unknown>)[k],v));
}

export function checkField(field:Field,values:string[]):string {
  const raw=values[0]??'';
  if(!raw.trim()) return '还没完成“'+field.prompt+'”。';
  switch(field.type){
    case 'number': return Number.isFinite(Number(raw))&&Math.abs(Number(raw)-field.expected)<0.005001?'':field.retry;
    case 'radio':case 'checkbox':
      return values.length===field.expected.length&&field.expected.every(v=>values.includes(v))?'':field.retry;
    case 'json':{
      let object:unknown;
      try {object=JSON.parse(raw);} catch {return 'JSON 还不能解析。请检查英文双引号、逗号和花括号，最后一项后面不加逗号。';}
      if(!object || typeof object!=='object'||Array.isArray(object))return '最外层应为带字段的 JSON 对象。';
      const missing=Object.keys(field.expected).filter(k=>!Object.hasOwn(object,k));
      if(missing.length) return '缺少字段 '+missing.join('、')+'。';
      if(Object.keys(object).length!==Object.keys(field.expected).length)return '还含有题目没有要求的字段，请只保留指定字段。';
      const wrong=Object.entries(field.expected).find(([k,v])=>!sameJson((object as Record<string,unknown>)[k],v));
      return wrong?'检查 '+wrong[0]+' 字段。'+field.retry:'';
    }
  }
}
