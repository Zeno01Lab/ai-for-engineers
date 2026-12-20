import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {labCards,checkField} from '../src/lib/workshop-labs.ts';
import {scenarios,advance,replayLines,replayMarkdown,options} from '../src/lib/workshop-sim.ts';
import {rules,testPolicy} from '../src/lib/agent-policy.ts';
import {readWork,recordWork,workshopResume} from '../src/lib/workshop-progress.ts';

const tracks = {
  models: {ids:['split','tree','validate','holdout'], read:40, practice:80, firstSession:50},
  optimize: {ids:['constraints','noise','acquire','frontier'], read:45, practice:75, firstSession:45},
  agents: {ids:['tokens','embedding','attention','structure','retrieve','tools','routing','recovery','evaluate','dispatch'], read:113, practice:187, firstSession:150}
};
const ids=Object.values(tracks).flatMap(t=>t.ids);
assert.equal(new Set(ids).size,18,'Progress needs a unique key for every lesson');

// Independent answer keys. A row represents a variant, an array inside it a multiselect answer.
const request={args:{day:'2027-04-12',machine:'P2'},name:'lookup_slot'};
const answers={
  split:[['test',['layers','estimate']]],
  tree:[[32,56.5],[50,50]],
  validate:[[1,0.25,'tree'],[0.5,1.75,'shift']],
  holdout:[[4,5.33,1,'keep']],
  constraints:[[['C','B'],'B'],[['C'],'C']],
  noise:[[1,5,1,'B']],
  frontier:[[['B','A','C'],'B'],[['A','C','B'],'C']],
  tokens:[['free',60,'unknown'],['free',20,'unknown']],
  embedding:[[1,['D1','D2']],[0,['D3','D2']]],
  attention:[[75,7],[75,7]],
  structure:[[{day:null,minutes:45,machine:'P2'}],[{minutes:30,machine:'P3',day:'2027-04-12'}]],
  retrieve:[['D2','fit'],['none','stop']],
  tools:[[request,'slot'],[request,'unknown']],
  routing:[['fixed','adaptive',['receipt','perm','budget']]],
  evaluate:[[60,80,1,'script'],[60,80,0,'agent']]
};
const traces={
  acquire:[['B','D','C','D'],['A','B','C','A']],
  recovery:[['lookup','retry','enough'],['lookup','retry','unknown'],['day']],
  dispatch:[['retrieve','lookup','create','done'],['retrieve','stop'],['retrieve','lookup','create','status','done'],['retrieve','lookup','create','status','unknown']]
};
assert.deepEqual(Object.keys({...answers,...traces}).sort(),[...ids].sort());
let inputs=0,forms=0,runs=0;
for(const [id,expected] of Object.entries(answers)){
  const cards=labCards(id);
  assert.equal(cards.length,expected.length,id);
  assert.equal(scenarios(id).length,0);
  for(const [i,card] of cards.entries()){
    forms++;
    assert.equal(card.fields.length,expected[i].length);
    for(const [j,f] of card.fields.entries()){
      inputs++;
      const label=id+' '+card.tab+' '+f.prompt;
      const good=expected[i][j];
      const values=Array.isArray(good)?good:[typeof good==='object'?JSON.stringify(good):String(good)];
      assert.equal(checkField(f,values),'',label);
      for(const bad of [[],['  '],['incorrect'],['Infinity']])assert(checkField(f,bad),label);
      if(f.type==='json'){
        for(const bad of [f.initial,'[]','null','{}','{x:12}',JSON.stringify({...good,extra:true})])
          assert(checkField(f,[bad]),label);
      } else if(f.type==='number'){
        assert(checkField(f,[String(good+0.01)]),label);
      } else {
        assert(values.every(v=>f.options.some(([key])=>key===v)),label);
        assert(checkField(f,[...values,values[0]]),label);
        assert(checkField(f,values.slice(1)),label);
      }
    }
  }
}
const json=labCards('structure')[0].fields[0], tool=labCards('tools')[0].fields[0];
for(const patch of [{minutes:'45'},{day:'null'},{day:'2027-04-12'}])
  assert(checkField(json,[JSON.stringify({...answers.structure[0][0],...patch})]));
for(const patch of [{name:'create_booking'},{args:{...request.args,machine:'P3'}},{args:{...request.args,write:true}}])
  assert(checkField(tool,[JSON.stringify({...request,...patch})]));
assert.deepEqual(labCards('tools').map(c=>JSON.parse(c.response).free_min),[55,null]);

for(const [id,paths] of Object.entries(traces)){
  const list=scenarios(id);
  assert.equal(labCards(id).length,0);
  assert.equal(list.length,paths.length);
  for(const [i,run] of list.entries()){
    runs++;
    let cursor=0,cost=0;
    assert.equal(run.steps.length,paths[i].length);
    for(const key of paths[i]){
      const step=run.steps[cursor];
      assert.equal(step.choices.filter(c=>!c.why).length,1);
      assert.equal(step.choices.filter(c=>c.key===key).length,1);
      for(const wrong of [...step.choices.map(c=>c.key),'other'].filter(k=>k!==key)){
        const r=advance(run,cursor,wrong);
        assert(!r.ok && r.index===cursor && r.message.length>0,run.tab+' should not advance on '+wrong);
      }
      const next=advance(run,cursor,key);
      assert(next.ok && next.index===cursor+1 && next.message);
      if(step.spent)assert(!advance({...run,budget:cost},cursor,key).ok);
      cost+=step.spent;
      cursor=next.index;
      assert.equal(replayLines(run,cursor).length,cursor);
    }
    assert(cost<=run.budget && !advance(run,cursor,'done').ok);
    if(id==='acquire')assert.equal(cost,3);
    if(id==='recovery')assert.equal(cost,[2,2,0][i]);
    if(id==='dispatch'){
      assert.equal(cost,[3,1,4,4][i]);
      assert.equal(run.steps.filter(s=>s.returned.includes('create_booking(')).length,i===1?0:1);
    }
  }
  const record=replayMarkdown(list);
  assert.equal((record.match(/^## /gm)||[]).length,list.length);
  assert(list.every(run=>record.includes(run.conclusion) && run.steps.every(s=>record.includes(s.returned))));
  if(id==='acquire')assert(record.includes('13.22') && record.includes('13.64') && record.includes('σ = 3.56'));
}

// Uniformly drawing three distinct settings from five is a ten-outcome reference.
const outcomes=[];
for(let i=0;i<options.length;i++)for(let j=i+1;j<options.length;j++)for(let k=j+1;k<options.length;k++){
  outcomes.push(Math.max(...[i,j,k].map(x=>options[x]).filter(o=>o.quality>=90).map(o=>o.saved)));
}
assert.deepEqual(outcomes.sort((a,b)=>a-b),[11,12,12,12,15,15,15,15,15,15]);
assert.equal(outcomes.reduce((a,b)=>a+b,0)/outcomes.length,13.7);

const winners=[];
let tested=0;
for(const [write] of rules[0].options)for(const [timeout] of rules[1].options)for(const [proof] of rules[2].options){
  const policy={write,timeout,proof};
  const {cases,passed,falseSuccess,excess}=testPolicy(policy);
  tested++;
  assert.equal(cases.length,8);
  if(write==='never')assert.deepEqual([passed,falseSuccess,excess],[3,0,0]);
  if(write==='space'&&timeout==='repeat'&&proof==='status')assert.deepEqual([passed,falseSuccess,excess],[2,4,5]);
  if(passed===8){
    assert.equal(falseSuccess+excess,0);
    winners.push(policy);
  }
}
assert.equal(tested,27);
assert.deepEqual(winners,[{write:'checked',timeout:'lookup',proof:'match'}]);

// Replace storage only inside this test process. No browser profile is used.
const saved=new Map();
const setStorage=value=>Object.defineProperty(globalThis,'localStorage',{value,configurable:true});
setStorage({getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)});
for(const id of ids){
  assert.equal(readWork(id),'');
  assert(!recordWork(id,'prior'));
  assert(!recordWork(id,'done'));
}
assert.equal(saved.size,0);
assert.deepEqual(workshopResume(ids),{fresh:true,index:0});
assert(recordWork('tokens','started'));
assert.equal(workshopResume(['attention','tokens']).index,1);
assert(recordWork('tree','prior',true));
assert.equal(readWork('tokens'),'started');
assert(recordWork('tokens','done',true));
assert.equal(readWork('tokens'),'done');
assert.equal(workshopResume(['tokens','tree']).index,-1);
assert.equal(workshopResume(['tokens','tree','embedding']).index,2);
assert(recordWork('tokens',''));
assert.equal(readWork('tokens'),'');
assert.equal(readWork('tree'),'prior');
setStorage(null);
assert(!recordWork('tokens','started'));
assert.equal(readWork('tokens'),'started');
assert(!recordWork('tokens',''));
assert.equal(readWork('tokens'),'');
delete globalThis.localStorage;

// Check the actual generated links on both root and repository-base builds.
const read=p=>readFileSync(p,'utf8');
const course='engineering-ai-first-experiment';
const folder='learn/'+course+'/';
const enabled=JSON.parse(read('src/data/learning/paths.json')).some(p=>p.id===course);
const resources=JSON.parse(read('src/data/knowledge/resources.json'));
const videoLengths={
  "EuBBz3bI-aA": 396,
  "g9c66TUylZ4": 1353,
  "fSytzGwwBVw": 364,
  "Kdsp6soqA7o": 432,
  "PAwypf9bOAM": 532,
  "Kq6_kzlwSUQ": 494,
  "SzZ6GpcfoQY": 862,
  "ELLHqHk32II": 349,
  "LPZh9BOjkQs": 478,
  "eMlx5fFNoYc": 1569,
  "wjZofJX0v4M": 1634,
  "kE4BkATIl9c": 2439,
  "T-D1OfcDW1M": 395,
  "aHCDrAbH_go": 1909,
  "w05Mk2tjl_U": 3161,
  "h8gMhXYAv1k": 296,
  "jefzKhIN1rk": 2819
};
const video=/href="(https:\/\/www\.youtube\.com\/watch\?v=[^"]+)"/;
const used=new Set();
const intro=enabled?read('dist/'+folder+'index.html'):'';
const search=read('dist/search-index.json');
const entryPoints=[read('dist/index.html'),read('dist/learn/index.html'),search,read('dist/sitemap.xml'),intro];
for(const [track,info] of Object.entries(tracks)){
  const root=folder+track+'/';
  for(const entry of entryPoints){
    assert.equal(entry.includes('/'+root),enabled,root);
    assert.equal(entry.includes('/'+root+'plan/'),enabled,root+'plan/');
  }
  if(!enabled){
    assert(!existsSync('dist/'+root));
    continue;
  }
  const html=read('dist/'+root+'index.html');
  const plan=read('dist/'+root+'plan/index.html');
  const sheet='worksheets/'+track+'-lab.md';
  assert.equal(read('dist/'+sheet),read('public/'+sheet));
  assert(html.includes('/'+sheet) && plan.includes('/'+sheet));
  assert(!/<(?:script|iframe)\b[^>]*src="https?:/i.test(html));
  const panels=[...html.matchAll(/<article\b[^>]+data-panel="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)];
  const rows=[...plan.matchAll(/<article\b[^>]+data-plan-row="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)];
  assert.deepEqual(panels.map(p=>p[1]),info.ids);
  assert.deepEqual(rows.map(p=>p[1]),info.ids);
  assert.equal((html.match(/class="ws-rubric"[^>]*>([\s\S]+?)<\/ol>/)?.[1].match(/href="#try-/g)||[]).length,3);
  let reading=0,practice=0;
  for(const [i,[,key,body]] of panels.entries()){
    const row=rows[i][2];
    if(key==='dispatch')assert(body.includes('data-policy-score')&&body.includes('id="policy"')&&row.includes('/'+root+'#policy'));
    if(key==='acquire')assert(body.includes('13.7 分钟'));
    for(const page of [intro,search,row])assert(page.includes('/'+root+'#level-'+key),key);
    assert(row.includes('/'+root+'#try-'+key));
    for(const part of ['film','idea','try','check'])assert(body.includes('id="'+part+'-'+key+'"'));
    for(const label of ['带着问题看','给我提示','查看题解','对照思路','data-review','data-save-status','data-activity="'+key+'"'])assert(body.includes(label),key+' '+label);
    assert.equal((body.match(/data-activity-card=/g)||[]).length,labCards(key).length);
    if(traces[key]){
      assert(body.includes('data-replay-bundle'));
      for(const r of scenarios(key))assert(body.includes(r.tab));
    }
    const source=body.match(video)?.[1];
    assert(source && source===row.match(video)?.[1],key+' source mismatch');
    const url=new URL(source.replaceAll('&amp;','&')),v=url.searchParams.get('v');
    used.add(v);
    assert(resources.some(r=>r.id.startsWith('video-lab-') && new URL(r.url).searchParams.get('v')===v),v);
    const [range,sm,ss,em,es]=body.match(/(\d\d):([0-5]\d)–(\d\d):([0-5]\d)/);
    const [,r,p]=body.match(/看与读 (\d+) 分钟\s+动手 (\d+) 分钟/);
    assert(row.includes(range) && row.includes('看与读 '+r+' 分 ＋ 动手 '+p+' 分'),key);
    const start=Number(sm)*60+Number(ss),end=Number(em)*60+Number(es);
    assert.equal(url.searchParams.get('t'),start?start+'s':null,key+' wrong start time');
    assert(end>start && end<=videoLengths[v] && end-start<=Number(r)*60,key+' invalid excerpt');
    reading+=Number(r);
    practice+=Number(p);
    if(i+1===info.ids.length/2)assert.equal(reading+practice,info.firstSession);
  }
  assert.deepEqual([reading,practice],[info.read,info.practice]);
  assert(plan.includes('看视频与选读 '+reading+' 分钟') && plan.includes('动手 '+practice+' 分钟'));
}
if(enabled)assert.equal(used.size,17);
assert(!/\b(fetch|XMLHttpRequest|sendBeacon|WebSocket)\b/.test(read('src/scripts/workshops.ts')));
console.log('PASS: '+ids.length+' application lessons, '+forms+' variants / '+inputs+' checked fields, '+runs+' simulated scenarios, '+tested+' policies on 8 orders, replay exports, progress and '+used.size+' video sources.');
