const assert=require('node:assert/strict');
const {FeltPoker}=require('./poker-engine.js');
const {feltRate}=require('./poker-intelligence.js');
const {FELT_DAILY_BANK,dailyRange,dailySolve,dailyDate,dailySet,dailyClaim}=require('./poker-daily.js');
// Independent matcher: scan all 1,326 physical holdings instead of expanding ranges.
const notation=c=>'23456789TJQKA'[c>>2]+'shdc'[c%4];
function independentRange(p){const known=new Set([...p.hero,...p.board]),out=[];for(let a=0;a<52;a++)for(let b=a+1;b<52;b++){
 if(known.has(a)||known.has(b))continue;
 const hit=p.range.some(t=>t.length===4?new Set([t.slice(0,2),t.slice(2)]).has(notation(a))&&new Set([t.slice(0,2),t.slice(2)]).has(notation(b)):
 [t.slice(0,2),t.slice(0,2).split('').reverse().join('')].includes(notation(a)[0]+notation(b)[0])&&(!t[2]||t[2]==='s'&&a%4===b%4||t[2]==='o'&&a%4!==b%4));if(hit)out.push([a,b]);}return out;}
const fixtures=[[2,0,9],[4,0,11],[3,0,9],[9,1,34],[6,0,24],[8,6,26],[10,0,31],[7,0,24],[4,12,28]];
for(const [i,p] of FELT_DAILY_BANK.entries()){
 assert.equal(new Set([...p.hero,...p.board]).size,7);assert(p.pot>=p.call&&p.call>0);
 const independent=independentRange(p),key=cs=>[...cs].sort((a,b)=>a-b).join(',');assert.deepEqual(dailyRange(p).map(key).sort(),independent.map(key).sort());
 const fast=dailySolve(p),reference=dailySolve(p,cards=>FeltPoker.rank(cards));assert.deepEqual(fast,reference);assert.deepEqual([fast.wins,fast.ties,fast.total],fixtures[i]);
 const expected=(fixtures[i][0]+fixtures[i][1]/2)/fixtures[i][2]*(p.pot+p.call)-p.call;assert(Math.abs(fast.callEV-expected)<1e-9);assert.notEqual(fast.best,'either');
}
assert.equal(dailyDate(new Date('2026-12-07T05:59:59Z')),'2026-12-06');assert.equal(dailyDate(new Date('2026-12-07T06:00:00Z')),'2026-12-07');
assert.equal(dailyDate(new Date('2026-07-07T04:59:59Z')),'2026-07-06');assert.equal(dailyDate(new Date('2026-07-07T05:00:00Z')),'2026-07-07');
const date='2026-12-06',set=dailySet(date);assert.equal(new Set(set.map(p=>p.id)).size,3);assert.deepEqual(dailySet(date),set);
let ledger={version:1,latest:'',days:{}},rating=1000;
for(let i=0;i<3;i++){
 const choice=i===0?'call':dailySolve(set[i]).best,before=JSON.stringify(ledger),claim=dailyClaim(ledger,date,i,choice,rating,i,date);assert(claim.ok);assert.equal(JSON.stringify(ledger),before);
 const normal=feltRate(rating,[{score:claim.attempt.score,weight:1,challenge:1200}],i);assert.equal(claim.attempt.delta,normal.delta*3);assert(Math.abs(claim.attempt.delta)<=24);
 rating=claim.attempt.after;ledger=JSON.parse(JSON.stringify(claim.ledger));assert.equal(dailyClaim(ledger,date,i,choice,rating,i,date).ok,false);
}
assert.equal(rating,1033);assert.equal(ledger.days[date].length,3);
assert.equal(dailyClaim(ledger,date,3,'fold',rating,3,date).ok,false);
assert.equal(dailyClaim(ledger,'2026-12-05',0,'fold',rating,3,'2026-12-05').ok,false);
assert.equal(dailyClaim(ledger,date,0,'fold',rating,3,'2026-12-07').ok,false);
assert.equal(dailyClaim(ledger,'2026-12-07',1,'fold',rating,3,'2026-12-07').ok,false);
assert.equal(dailyClaim(ledger,'2026-12-07',0,'fold',rating,3,'2026-12-07').ok,true);
const {performance}=require('node:perf_hooks');const start=performance.now();for(let i=0;i<100;i++)for(const p of FELT_DAILY_BANK)dailySolve(p);const mean=(performance.now()-start)/900;
const results={drills:9,exactFixtures:fixtures,checks:['independent physical-combination matcher','independent rank evaluator','triple gain and loss','repeat/serialized reload rejection','sequential attempts','Chicago standard/daylight midnight','expired-day rejection','new-day access'],meanSolveMilliseconds:mean};
require('node:fs').writeFileSync('outputs/Poker-daily-verification.json',JSON.stringify(results,null,2)+'\n');console.log(JSON.stringify(results));
