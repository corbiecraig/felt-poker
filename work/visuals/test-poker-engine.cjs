const assert=require('node:assert/strict');
const {FeltPoker}=require('./poker-engine.js');
const {feltBot}=require('./poker-intelligence.js');
const c=s=>'23456789TJQKA'.indexOf(s[0])*4+'shdc'.indexOf(s[1]);
const hand=s=>s.split(' ').map(c);
const cat=s=>FeltPoker.category(FeltPoker.rank(hand(s)));
assert.equal(cat('As Ks Qs Js Ts 2h 3d'),8);
assert.equal(cat('As Ah Ad Ac Ks Qs Js'),7);
assert.equal(cat('As Ah Ad Ks Kh Kd 2s'),6);
assert.equal(cat('As Js 8s 5s 2s Kh Qd'),5);
assert.equal(cat('As 2h 3d 4c 5s Kh Qd'),4);
assert.equal(cat('As Ah Ad Ks Qh 9d 2s'),3);
assert.equal(cat('As Ah Kd Ks Qh 9d 2s'),2);
assert.equal(cat('As Ah Kd Qs Jh 9d 2s'),1);
assert.equal(cat('As Kh Jd 9s 7h 4d 2s'),0);
assert(FeltPoker.rank(hand('2s 3h 4d 5c 6s Ah Kd'))>FeltPoker.rank(hand('As 2h 3d 4c 5s Kh Qd')));

function fixture(contributions,cards,board,folded,button=0){
 const g=new FeltPoker();g.newHand();g.initialChips=600;g.button=button;g.board=hand(board);g.street=3;
 g.players.forEach((p,i)=>Object.assign(p,{start:100,stack:100-contributions[i],total:contributions[i],street:contributions[i],folded:folded.includes(i),cards:cards[i]?hand(cards[i]):hand('4h 5h')}));return g;
}
const side=fixture([100,60,20,0,0,0],['Js Jh','Ks Kh','Qs Qh'],'Qd 9s 8c 2h 3d',[3,4,5]);side.finish();
assert.deepEqual(side.result.payouts,[0,80,60,0,0,0]);assert.deepEqual(side.players.slice(0,3).map(p=>p.stack),[40,120,140]);
const split=fixture([5,5,5,0,0,0],['2h 3h','4h 5h','6h 7h'],'As Ks Qs Js Ts',[2,3,4,5]);split.finish();
assert.deepEqual(split.result.payouts,[7,8,0,0,0,0]);

const short=new FeltPoker(()=>.45);short.newHand();short.players[2].stack=5;short.initialChips=short.players.reduce((s,p)=>s+p.stack+p.total,0);
short.act('call');short.act('raise',4);short.act('raise',5);short.act('call');short.act('call');short.act('call');
assert.equal(short.actor,0);assert.equal(short.legal().raise,true);short.act('call');assert.equal(short.actor,1);assert.equal(short.legal().raise,false);assert.throws(()=>short.act('raise',20),/Illegal raise/);short.act('call');
const cumulative=new FeltPoker(()=>.45);cumulative.newHand();cumulative.players[2].stack=5;cumulative.players[3].stack=6;cumulative.initialChips=cumulative.players.reduce((s,p)=>s+p.stack+p.total,0);
cumulative.act('call');cumulative.act('raise',4);cumulative.act('raise',5);cumulative.act('raise',6);cumulative.act('call');cumulative.act('call');cumulative.act('call');assert.equal(cumulative.actor,1);assert.equal(cumulative.legal().raise,true);

const checkedShort=new FeltPoker(()=>.45);checkedShort.newHand();for(let i=0;i<5;i++)checkedShort.act('call');checkedShort.act('check');
assert.equal(checkedShort.actor,4);checkedShort.players[5].stack=1;checkedShort.initialChips=checkedShort.players.reduce((s,p)=>s+p.stack+p.total,0);
checkedShort.act('check');checkedShort.act('raise',1);assert.equal(checkedShort.legal().min,3);assert.equal(checkedShort.legal().raise,true);
for(let i=0;i<4;i++)checkedShort.act('call');assert.equal(checkedShort.actor,4);assert.equal(checkedShort.legal().raise,false);assert.equal(checkedShort.legal().check,false);assert.throws(()=>checkedShort.act('raise',3),/Illegal raise/);checkedShort.act('call');assert.equal(checkedShort.street,2);

let seed=84329;const rng=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const g=new FeltPoker(rng);let actions=0,showdowns=0,sideGames=0;
for(let h=0;h<1200;h++){
 g.newHand();let n=0;const dealt=g.players.flatMap(p=>p.cards);assert.equal(new Set(dealt).size,12);
 while(!g.done){
  assert(++n<500);const l=g.legal(),o=g.observation();assert(!('deck' in o)&&!('players' in o));assert.equal(o.cards.length,2);
  let a;
  if(h%4===0){const t=rng();a=t<.1?{type:'fold'}:l.raise&&t>.75?{type:'raise',to:rng()<.3?l.max:Math.min(l.max,l.min)}:{type:l.check?'check':'call'};}
  else if(h<65) a=feltBot(o,rng,['Casual','Regular','Tough'][h%3]);
  else {const t=rng();a=l.raise&&t>.8?{type:'raise',to:Math.min(l.max,l.min)}:t<.3?{type:'fold'}:{type:l.check?'check':'call'};}
  g.act(a.type,a.to);actions++;
  assert(g.players.every(p=>Number.isInteger(p.stack)&&p.stack>=0));
  if(!g.done)assert.equal(g.players.reduce((s,p)=>s+p.stack+p.total,0),g.initialChips);
 }
 assert.equal(new Set([...dealt,...g.board]).size,dealt.length+g.board.length);
 assert.equal(g.result.players.reduce((s,p)=>s+p.net,0),0);
 assert.equal(g.result.payouts.reduce((s,n)=>s+n,0),g.result.pot);
 if(g.result.showdown)showdowns++;
 if(new Set(g.players.map(p=>p.total).filter(n=>n>0)).size>1)sideGames++;
}
console.log(JSON.stringify({hands:g.history.length,actions,showdowns,unequalContributionHands:sideGames,checks:'Hand ranks, wheel, side pots, odd chip order, short-raise reopening, cumulative short raises, legal actions, card uniqueness, chip conservation, public-only bot observations'},null,2));
