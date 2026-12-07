const assert=require('node:assert/strict');
const {FeltPoker}=require('./poker-engine.js');
const {feltRng,feltRate}=require('./poker-intelligence.js');
const {coachSnapshot,coachActions,coachRanges,coachDeal,coachClone,coachRun,coachSolve,coachAssessment}=require('./poker-coach.js');
const passive=o=>({type:o.legal.check?'check':'call'});
const g=new FeltPoker(feltRng(19));g.newHand('classic');
let snapshots=[];for(let street=0;street<4;street++){while(!g.done&&g.street===street&&g.actor!==0)g.act(g.legal().check?'check':'call');snapshots.push(coachSnapshot(g));if(street<3)while(g.street===street)g.act(g.legal().check?'check':'call');}
let branchChecks=0;
for(const s of snapshots){
 const chosen=s.o.legal.check?{type:'check'}:{type:'call'};
 const original=JSON.stringify(s),actions=coachActions(s.o,chosen),ranges=coachRanges(s.o,1),random=feltRng(21);
 for(let n=0;n<6;n++){const deal=coachDeal(s.o,ranges,random);assert.equal(new Set(deal.holes.flat().concat(deal.deck,s.o.board)).size,52);
  for(const a of actions){const clone=coachClone(s,deal,feltRng(n));assert.deepEqual(clone.legal(),s.o.legal);const value=coachRun(s,deal,a,n,{policy:passive});assert(Number.isFinite(value));assert(value>=-s.o.stack);branchChecks++;}
 }
 const result=coachSolve(s,chosen,100,{samples:3,models:[1],policy:passive});assert.equal(result.alternatives.length,actions.length);assert.equal(result.chosen,chosen.type);assert(result.alternatives.every(a=>Number.isFinite(a.ev)&&a.se>=0));assert.equal(JSON.stringify(s),original);
}
// The snapshot has no opponent holdings, deck, burns, or showdown result.
const snapshot=coachSnapshot(g);g.players[1].cards=[0,1];g.deck.reverse();g.burns=[7];assert.deepEqual(coachSnapshot(g),snapshot);
assert(!JSON.stringify(snapshot).includes('"deck"'));assert(!snapshot.seats.some(p=>'cards' in p));
// Independent river payoff with a calling-only continuation, including odd chips.
const s=snapshots[3],ranges=coachRanges(s.o,1),random=feltRng(299);
for(let n=0;n<50;n++){
 const deal=coachDeal(s.o,ranges,random);
 for(const action of coachActions(s.o,{type:'check'})){
  if(action.type==='fold')continue;
  const target=action.type==='raise'?action.to:s.bet,totals=s.seats.map(p=>p.total+(!p.folded?Math.min(p.stack,Math.max(0,target-p.street)):0));
  const ranks=s.seats.map(p=>p.folded?-1:FeltPoker.rank([...deal.holes[p.index],...s.o.board]));
  let prior=0,payout=0;for(const level of [...new Set(totals.filter(x=>x>0))].sort((a,b)=>a-b)){
   const pot=(level-prior)*totals.filter(t=>t>=level).length;prior=level;
   const eligible=s.seats.filter(p=>!p.folded&&totals[p.index]>=level),high=Math.max(...eligible.map(p=>ranks[p.index]));
   const winners=eligible.filter(p=>ranks[p.index]===high).map(p=>p.index).sort((a,b)=>((a-s.button+5)%6)-((b-s.button+5)%6));
   const place=winners.indexOf(s.o.seat);if(place>=0)payout+=Math.floor(pot/winners.length)+(place<pot%winners.length?1:0);
  }
  const paid=totals[s.o.seat]-s.o.total,expected=payout-paid;
  assert.equal(coachRun(s,deal,action,n,{policy:passive}),expected);
 }
}
// Exact-size inclusion and no snapped grading; legal min and short-all-in bounds.
const o=snapshots[1].o;assert(coachActions(o,{type:'raise',to:17}).some(a=>a.to===17));assert.throws(()=>coachActions(o,{type:'raise',to:1}),/legal/);
// Clear river fold versus a guaranteed call into the nuts: no uncertain best-action penalty.
const dead=JSON.parse(JSON.stringify(snapshots[3]));dead.o.cards=[0,5];dead.o.board=[48,44,40,36,32];dead.o.stack=10;dead.o.legal={call:10,check:false,min:20,max:10,raise:false};dead.o.bet=10;dead.bet=10;dead.lastRaise=10;dead.pending=[0];
dead.seats.forEach((p,i)=>{p.folded=i>1;p.stack=i===0?10:0;p.street=i===1?10:0;p.total=i===1?12:2;});dead.o.total=2;dead.o.committed=0;dead.o.pot=22;dead.o.contributions=dead.seats.map(p=>p.total);dead.o.opponents=[{seat:1,stack:0,total:12,committed:10}];dead.o.liveCount=2;dead.o.actions=[];
// Board royal is a guaranteed split regardless of holes; call costs10 for half32 = +6.
const split=coachSolve(dead,{type:'call'},3,{samples:8,models:[1],policy:passive});assert.equal(split.alternatives.find(a=>a.type==='call').ev,6);assert.equal(split.status,'strong');
const assessment=coachAssessment(dead,{type:'call'},split);assert.equal(feltRate(1000,[assessment]).delta,.5);
const fold=coachSolve(dead,{type:'fold'},3,{samples:8,models:[1],policy:passive});assert.equal(fold.status,'costly');assert(fold.pointAdjustment<0);assert.equal(fold.robustLoss,6);
console.log(JSON.stringify({streets:snapshots.length,legalBranchChecks:branchChecks,independentRiverDeals:50,checks:['hidden-information isolation','joint unique cards','public-state reconstruction','actual size inclusion','independent river payouts','exact split call +6','strong/costly rating and fractional points','no input mutation']}));
// A fast initial comparison must not wash out a clearly costly deep shove.
const weakGame=new FeltPoker(feltRng(4));weakGame.newHand();const weak=coachSnapshot(weakGame);weak.o.cards=[20,1];
const deep=coachSolve(weak,{type:'raise',to:200},123);assert.equal(deep.refinement.samples,512);assert.equal(deep.status,'costly');assert(deep.robustLoss>0);assert(deep.pointAdjustment<0);
console.log('Large-commitment refinement: 512 paired samples, negative shove preserved.');
const fs=require('node:fs'),path=require('node:path');
const measured=snapshots.map((s,i)=>{const chosen={type:s.o.legal.check?'check':'call'},start=performance.now(),result=coachSolve(s,chosen,700+i);return {street:s.o.street,pot:s.o.pot,hero:s.o.cards,board:s.o.board,chosen,milliseconds:performance.now()-start,result};});
fs.writeFileSync(path.join(__dirname,'../../outputs/Poker-coach-verification.json'),JSON.stringify({checked:'2026-12-06',scope:'Synthetic rule/value tests, not independent strategy or GTO validation',tests:{streets:4,legalBranchChecks:branchChecks,independentRiverDeals:50,exactSplitCallEV:6,hiddenInformationIsolation:true},largeCommitment:deep,measured},null,2)+'\n');
console.log('Saved all-street measurements and explicit strategic-validation limits.');
