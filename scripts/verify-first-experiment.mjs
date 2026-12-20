import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {
  orders, offset, mae, classify, disagreements, costs, loss, gradient, update, forward, evaluate
} from '../src/lib/print-lab.mjs';

// Check the math from the learner's perspective, including equality at decision boundaries.
assert.equal(offset, -5);
assert.deepEqual(orders.map(o=>o.predicted), [40,56,59]);
assert.deepEqual([mae('x'),mae('predicted')], [4,1]);
assert.deepEqual(disagreements(60), ['B','C']);
assert.deepEqual(disagreements(64), []);
assert.deepEqual(classify(60,'x'), {late:[],missed:['B']});
assert.deepEqual(classify(60), {late:['C'],missed:[]});
assert.deepEqual(classify(58), {late:[],missed:[]});
assert.deepEqual(classify(55), {late:[],missed:['B']});
assert.deepEqual(costs(10,1), {original:1,model:10,winner:'old'});
assert.deepEqual(costs(1,10), {original:10,model:1,winner:'new'});
assert.equal(costs(1,1).winner, 'tie');
assert.deepEqual([loss(0),loss(-2.5),loss(-5)], [12.75,3.375,0.25]);
assert.deepEqual([gradient(0),gradient(-5),gradient(-7)], [5,0,-2]);
assert.deepEqual([update(0,0.5),update(-2.5,0.5),update(-7,0.5)], [-2.5,-3.75,-6]);
assert.deepEqual([update(0,1),update(0,2),update(-10,2)], [-5,-10,0]);
assert.deepEqual(forward(45), {h:0,y:40});
assert.deepEqual(forward(60), {h:0,y:55});
assert.deepEqual(forward(64), {h:4,y:61});

const cases = [
  ['first-step', {limit:'60',picks:['C','B']}, {picks:['B']}],
  ['first-prediction', {bias:'-5',c:'59'}, {bias:'5'}],
  ['basecamp', {original:'4',model:'1'}, {model:'3'}],
  ['first-category', {threshold:'60',late:'1',missed:'0'}, {missed:''}],
  ['experiment-design', {overrun:'10',delay:'1',winner:'old',fair:'fresh'}, {fair:'again'}],
  ['vectors', {picks:['x','layers','grams'],rows:'3',cols:'3'}, {picks:['x','duration','grams']}],
  ['gradient', {rate:'0.5',next:'-2.5'}, {next:'2.5'}],
  ['neural-camp', {x:'64',h:'4',y:'61'}, {y:'59'}]
];
for(const [id, correct, change] of cases) {
  assert.equal(evaluate(id,correct).ok,true,id+' should accept the solution');
  assert.equal(evaluate(id,{...correct,...change}).ok,false,id+' should reject a common mistake');
}
assert.equal(evaluate('first-step',{limit:65,picks:['none']}).ok,true);
assert.equal(evaluate('gradient',{rate:'0.5',next:'-3.75'},-2.5).next,-3.75);
assert.equal(evaluate('gradient',{rate:'0.5',next:'-4.38'},-3.75).next,-4.375);
for (let limit=40;limit<=70;limit++) {
  const picks = ['A','B','C'].filter((_,i)=>[40,56,59][i]<=limit && limit<[45,61,64][i]);
  assert.equal(evaluate('first-step',{limit,picks:picks.length?picks:['none']}).ok,true);
}
for (let limit=54;limit<=65;limit++) {
  const decision = {threshold:limit,late:Number(limit>=59),missed:Number(limit<56)};
  assert.equal(evaluate('first-category',decision).ok,true);
}
for(let overrun=1;overrun<=20;overrun++) for(let delay=1;delay<=20;delay++) {
  const winner=overrun===delay?'tie':overrun>delay?'old':'new';
  assert.equal(evaluate('experiment-design',{overrun,delay,winner,fair:'fresh'}).ok,true);
}
for(let x=40;x<=80;x++) {
  assert.equal(evaluate('neural-camp',{x,h:x>60?x-60:0,y:x>60?1.5*x-35:x-5}).ok,true);
}

const read = file=>readFileSync(file,'utf8');
// A successful process exit alone does not guarantee that the catalog was regenerated.
const units = JSON.parse(read('src/data/learning/units.json'));
const catalog = JSON.parse(read('src/data/learning-path.json'));
for (const unit of units) {
  const item = catalog.find(s=>s.id===unit.id);
  assert.deepEqual(item.materials.map(m=>m.resourceId), unit.resourceSelections.map(s=>s.resourceId), 'Stale catalog for '+unit.id);
}
const id='engineering-ai-first-experiment';
const course=JSON.parse(read('src/data/learning/paths.json')).find(p=>p.id===id);
const folder='dist/learn/'+id+'/';
if(course) {
  const ids=cases.map(c=>c[0]);
  const html=read(folder+'index.html');
  const plan=read(folder+'plan/index.html');
  const home=read('dist/index.html');
  assert(plan.includes('/worksheets/printing-decision.md'));
  assert.equal((html.match(/download="printing-decision.md"/g)||[]).length,2);
  assert.deepEqual(read(folder+'training.csv').trim().split(/\r?\n/),
    ['order,estimate_min,actual_min','1,31,27','2,42,37','3,54,48','4,70,65']);
  assert.deepEqual(read(folder+'orders.csv').trim().split(/\r?\n/),
    ['order,estimate_min,layers,estimated_g,actual_min','A,45,210,12,40','B,61,295,16,56','C,64,320,18,62']);
  const mainVideo = /href="(https:\/\/www\.youtube\.com\/watch\?v=[^"]+)"/;
  const panels=[...html.matchAll(/<article\b[^>]+data-level="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)];
  const rows=[...plan.matchAll(/<article\b[^>]+data-plan-row="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)];
  assert.deepEqual(course.unitIds,ids);
  assert.deepEqual(panels.map(p=>p[1]),ids);
  assert.deepEqual(rows.map(p=>p[1]),ids);
  let readMins=0, labMins=0;
  for(const [i,[,unit,body]] of panels.entries()){
    const row = rows[i][2];
    assert(home.includes('/learn/'+id+'/#level-'+unit));
    assert(row.includes('/learn/'+id+'/#try-'+unit));
    for(const name of ['try','film','idea','check']) assert(body.includes('id="'+name+'-'+unit+'"'));
    assert(body.includes('data-lab="'+unit+'"'));
    for(const label of ['给我提示','查看默认题解','对照思路','data-level-check']) assert(body.includes(label));
    const video=body.match(mainVideo)?.[1];
    assert(video && video===row.match(mainVideo)?.[1],unit+' video differs from plan');
    const time=body.match(/(\d{2}):(\d{2})–(\d{2}):(\d{2})/);
    const [,reading,lab]=body.match(/看与读 (\d+) 分钟\s+动手 (\d+) 分钟/);
    assert(row.includes('看与读 '+reading+' 分 ＋ 动手 '+lab+' 分'));
    readMins+=Number(reading);
    labMins+=Number(lab);
    if(time){
      const start=60*Number(time[1])+Number(time[2]), end=60*Number(time[3])+Number(time[4]);
      assert(end>start && end-start<=Number(reading)*60);
      assert(video.endsWith('&amp;t='+start+'s') && row.includes(time[0]),unit+' timestamp mismatch');
    }
    if(i===4) assert.equal(readMins+labMins,120);
  }
  assert.deepEqual([readMins,labMins],[123,117]);
  assert.equal((html.match(/class="lesson-film"/g)||[]).length,11);
  for(const branch of ['models','optimize','agents']) assert(html.includes('id="branch-'+branch+'"'));
  console.log('PASS: eight exercises, alternate inputs, video start times, two 120-minute sessions, printable plan and three application branches.');
} else {
  assert(!existsSync(folder+'index.html'));
  assert(!read('dist/index.html').includes('/learn/'+id+'/'));
  console.log('PASS: experiment math checked. This build excludes the optional experiment path.');
}
