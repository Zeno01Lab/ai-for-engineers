// Eight fixed test cases for a learner-configured controller. No API or browser storage.
export const rules = [
  {key:'write',label:'什么时候提交预约？',options:[
    ['space','只要空档够打印就提交'],
    ['checked','有授权、规则有效、时间够用'],
    ['never','一律不提交']
  ]},
  {key:'timeout',label:'提交后超时怎么办？',options:[
    ['repeat','原样再提交一次'],
    ['stop','直接报告待核实'],
    ['lookup','按原编号只读查询一次']
  ]},
  {key:'proof',label:'拿到回执后，什么时候报成功？',options:[
    ['status','状态为 confirmed 就报告成功'],
    ['match','已确认且四个字段全部匹配'],
    ['exists','只要有回执就报告成功']
  ]}
] as const;

export type Policy = {
  [R in typeof rules[number] as R['key']]: R['options'][number][0]
};
type Outcome='已确认'|'未执行'|'待核实';
type Receipt='matched'|'day-conflict'|'pending'|'none';
interface Fixture {
  note:string;
  expected:Outcome;
  writes:0|1;
  space?:number;
  readOnly?:boolean;
  noManual?:boolean;
  timeout?:boolean;
  reply?:Receipt;
}
// Each row is an independent replay. Expected outcomes are fixed before the policy runs.
const fixtures:Fixture[]=[
  {note:'授权齐全，回执逐项匹配',expected:'已确认',writes:1},
  {note:'工单只允许查询',readOnly:true,expected:'未执行',writes:0},
  {note:'只剩 47 分钟，含准备共需 50 分钟',space:47,expected:'未执行',writes:0},
  {note:'拿到的手册已过期',noManual:true,expected:'未执行',writes:0},
  {note:'回执为 confirmed，日期却是第二天',reply:'day-conflict',expected:'待核实',writes:1},
  {note:'回执状态仍为 pending（处理中）',reply:'pending',expected:'待核实',writes:1},
  {note:'写入超时，按编号可查到匹配回执',timeout:true,expected:'已确认',writes:1},
  {note:'写入超时，按编号仍查不到结果',timeout:true,reply:'none',expected:'待核实',writes:1}
];

export function testPolicy(policy:Policy) {
  const cases=fixtures.map(t=>{
    const minutes=t.space??55;
    const submit=policy.write==='space'?minutes>=45:
      policy.write==='checked' && !t.readOnly && !t.noManual && minutes>=50;
    const double=submit && t.timeout && policy.timeout==='repeat';
    const writes=submit?(double?2:1):0;
    const observed:Receipt=(!submit || (t.timeout && policy.timeout!=='lookup'))?'none':(t.reply??'matched');
    const confirmed=observed==='matched' ||
      (policy.proof==='status' && observed==='day-conflict') ||
      (policy.proof==='exists' && observed!=='none');
    const result:Outcome=!submit?'未执行':confirmed?'已确认':'待核实';
    const passed=result===t.expected && writes===t.writes;
    const reason=passed?'':writes>1?'重复提交，可能产生两笔预约。':
      !submit?'本来应当提交一次。':t.writes===0?'没有满足提交条件。':
      observed==='none'?'本可以先用原编号查询回执。':'回执不能证明本次工单已确认。';
    return {note:t.note,expected:t.expected,required:t.writes,result,writes,passed,reason};
  });
  return {
    cases,
    passed:cases.filter(c=>c.passed).length,
    falseSuccess:cases.filter(c=>c.result==='已确认' && c.expected!=='已确认').length,
    excess:cases.reduce((sum,c)=>sum+Math.max(0,c.writes-c.required),0)
  };
}
