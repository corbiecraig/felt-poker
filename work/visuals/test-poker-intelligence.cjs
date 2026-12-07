const assert=require('node:assert/strict');
const {FeltPoker}=require('./poker-engine.js');
const {feltRng,feltBot,feltFeatures,feltEquity,feltAssess,feltRate}=require('./poker-intelligence.js');
const card=s=>'23456789TJQKA'.indexOf(s[0])*4+'shdc'.indexOf(s[1]),cards=s=>s.split(' ').map(card);
const rng=feltRng(1029);
for(let n=0;n<10000;n++){const deck=Array.from({length:52},(_,i)=>i);for(let i=51;i>0;i--){const j=Math.floor(rng()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]];}const h=deck.slice(0,5+n%3);assert.equal(FeltPoker.fastRank(h),FeltPoker.rank(h));}
function obs(hole,board,call=100,pot=200){return {seat:0,button:0,cards:cards(hole),board:cards(board),street:board.split(' ').length-2,stack:300,total:100,committed:0,pot,bet:call,liveCount:2,legal:{call,check:call===0,min:call*2||2,max:300,raise:true},opponents:[{seat:1,total:100+call,stack:300,committed:call}],actions:[{seat:1,street:3,type:'raise',pot:100,paid:call,to:call}]};}
const air=obs('7s 2d','Ac Kd 9h 5c 3s'),boardPair=obs('7s 2d','Ac Ah Kd 9h 3s');
for(let seed=1;seed<=30;seed++)for(const difficulty of ['Casual','Regular','Tough']){
 assert.equal(feltBot(air,feltRng(seed),difficulty).type,'fold');
 assert.equal(feltBot(boardPair,feltRng(seed),difficulty).type,'fold');
}
const nuts=obs('As Ks','Qs Js Ts 3d 2c');assert.equal(feltEquity(nuts,feltRng(1),400).equity,1);assert.notEqual(feltBot(nuts,feltRng(1)).type,'fold');
const boardRoyal=obs('2h 3d','As Ks Qs Js Ts',50,300);assert.equal(feltEquity(boardRoyal,feltRng(2),400).equity,.5);assert.notEqual(feltBot(boardRoyal,feltRng(8)).type,'fold');
const draw=obs('7h 6h','Jh 8h 2c',2,100);draw.street=1;draw.actions=[];
const pricedOut={...draw,pot:400,bet:300,legal:{...draw.legal,call:300,raise:false},opponents:[{seat:1,total:400,stack:300,committed:300}],actions:[{seat:1,street:1,type:'raise',pot:100,to:300,paid:300}]};
assert.equal(feltFeatures(draw.cards,draw.board).flushDraw,true);
assert.equal(feltBot(draw,feltRng(3)).type,'call');assert.equal(feltBot(pricedOut,feltRng(3)).type,'fold');
assert.equal(feltFeatures(cards('7s 2d'),cards('Ac Ah Kd 9h 3s')).made,.16);
const g=new FeltPoker(feltRng(44));g.newHand();const original=g.observation();g.players[1].cards=cards('As Ah');g.deck.reverse();assert.deepEqual(g.observation(),original);assert.deepEqual(feltBot(g.observation(),feltRng(77)),feltBot(original,feltRng(77)));
const premium={...original,cards:cards('As Ah')},trash={...original,cards:cards('7s 2d')};
assert.equal(feltBot(premium,feltRng(9)).type,'raise');assert.equal(feltBot(trash,feltRng(9)).type,'fold');
const good=feltAssess(premium,{type:'raise'},10),bad=feltAssess(premium,{type:'fold'},10);assert.equal(good.score,1);assert.equal(bad.score,0);
assert(feltRate(1000,[good]).delta>0);assert(feltRate(1000,[bad]).delta<0);assert.deepEqual(feltRate(1000,[]),{before:1000,after:1000,delta:0,covered:0,decisions:0});
const ungraded=feltAssess(draw,{type:'call'},1);assert.equal(ungraded.score,null);assert.equal(feltRate(1000,[ungraded]).delta,0);
const close=feltAssess({...original,cards:cards('Ts 9s')},{type:'raise'},1);assert.equal(close.score,null);
const rf=feltAssess(air,{type:'fold'},500),rc=feltAssess(air,{type:'call'},500);assert.equal(rf.score,1);assert.equal(rc.score,0);assert(Math.abs(feltRate(1000,Array(100).fill(good)).delta)<=8);
// Checking is impossible when UTG, in the small blind, or after a raise.
const rules=new FeltPoker(feltRng(4));rules.newHand();assert.throws(()=>rules.act('check'),/Cannot check/);assert.equal(rules.log.length,0);
for(let i=0;i<4;i++)rules.act('call');assert.equal(rules.actor,rules.smallBlind);assert.equal(rules.legal().call,1);assert.throws(()=>rules.act('check'),/Cannot check/);rules.act('call');assert.equal(rules.actor,rules.bigBlind);assert.equal(rules.legal().check,true);rules.act('check');assert.equal(rules.street,1);assert.equal(rules.actor,rules.smallBlind);assert.equal(rules.legal().check,true);
rules.act('raise',4);assert.equal(rules.legal().check,false);assert.throws(()=>rules.act('check'),/Cannot check/);assert.throws(()=>rules.act('raise',5),/Illegal raise/);
// All family draws remain unique; unknown future cards are untouched after a decision.
const practice=new FeltPoker(feltRng(100));for(let n=0;n<50;n++){practice.newHand('practice');assert.equal(new Set(practice.players.flatMap(p=>p.cards).concat(practice.deck)).size,52);const deck=practice.deck.join(',');practice.act('fold');assert.equal(practice.deck.join(','),deck);while(!practice.done)practice.act('fold');}
const sim=new FeltPoker(feltRng(22)),actionRng=feltRng(23);let actions=0,flops=0,showdowns=0;
for(let n=0;n<500;n++){sim.newHand(n%2?'practice':'classic');let guard=0;while(!sim.done){assert(++guard<300);const o=sim.observation(),a=feltBot(o,actionRng);if(a.type==='check')assert.equal(o.legal.check,true);sim.act(a.type,a.to);actions++;}if(sim.board.length>=3)flops++;if(sim.result.showdown)showdowns++;assert.equal(sim.result.players.reduce((s,p)=>s+p.net,0),0);}
console.log(JSON.stringify({rankComparisons:10000,weakRiverFoldChecks:180,botHands:500,actions,flops,showdowns,verified:'Price-sensitive draws, board-only pairs, nuts, split pots, hidden-card isolation, illegal checks, blind option, opening reference, abstention, bounded rating, deal uniqueness'},null,2));
