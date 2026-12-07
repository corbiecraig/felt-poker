const assert=require('node:assert/strict');const {FeltPoker}=require('./poker-engine.js');const {feltRng,feltShoveEV,feltAssess,feltRate}=require('./poker-intelligence.js');
const cards=s=>s.split(' ').map(s=>'23456789TJQKA'.indexOf(s[0])*4+'shdc'.indexOf(s[1]));
const g=new FeltPoker(feltRng(9));g.newHand();const o=g.observation();o.cards=cards('7s 2d');
for(let seed=1;seed<=20;seed++){const a=feltAssess(o,{type:'raise',to:200},seed);assert.equal(a.score,0);assert(a.estimate.ev<0);assert(feltRate(1000,[a]).delta<0);}
const strong=feltAssess({...o,cards:cards('As Ah')},{type:'raise',to:200},1);assert(strong.estimate.ev>0);assert.notEqual(strong.score,0);
// Every possible opponent holding ties on this board. Exact EV is .5*(100+60)-60 = 20.
const tie={seat:0,button:0,cards:cards('2h 3d'),board:cards('As Ks Qs Js Ts'),street:3,stack:60,total:20,committed:0,pot:100,bet:60,liveCount:2,legal:{call:60,check:false,max:60,raise:false,min:120},contributions:[20,80,0,0,0,0],opponents:[{seat:1,total:80,committed:60,stack:0}],actions:[]};
const estimate=feltShoveEV(tie,feltRng(1),300);assert.equal(estimate.ev,20);assert.equal(estimate.se,0);assert.equal(estimate.foldRate,0);
const nuts={...tie,cards:cards('As Ks'),board:cards('Qs Js Ts 3d 2c')};assert.equal(feltShoveEV(nuts,feltRng(1),300).ev,100);
const sidePot={...tie,pot:180,liveCount:3,contributions:[20,80,50,30,0,0],opponents:[{seat:1,total:80,committed:60,stack:0},{seat:2,total:50,committed:30,stack:0}]};
assert(Math.abs(feltShoveEV(sidePot,feltRng(11),300).ev-30)<1e-9);
const before=feltAssess(o,{type:'raise',to:200},55);g.players[1].cards=cards('As Ah');g.deck.reverse();assert.deepEqual(feltAssess(o,{type:'raise',to:200},55),before);
const call=feltAssess(tie,{type:'call'},4);assert.equal(call.source,'All-in model');assert.equal(call.estimate.ev,20);assert.notEqual(call.score,0);
console.log('All-in checks passed: 20 weak-shove penalties, no blanket premium penalty, exact split/nut/unequal-side-pot call EV, hidden-information isolation, all-in call coverage.');
