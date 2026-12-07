const assert=require('node:assert/strict');
const {FeltPoker}=require('./poker-engine.js');
const {feltRng,feltDecisionContext,feltAssess,feltRate}=require('./poker-intelligence.js');
const g=new FeltPoker(feltRng(48));g.newHand();const original=g.observation();
for(let button=0;button<6;button++)for(let seat=0;seat<6;seat++){
 const c=feltDecisionContext({...original,button,seat},{type:'fold'});
 assert.equal(c.position,['BTN','SB','BB','UTG','HJ','CO'][(seat-button+6)%6]);
}
// A big-blind option after two limpers is a check, not a call, and is not solved.
const tt=[32,33],bb={...original,cards:tt,seat:0,button:4,pot:7,total:2,committed:2,stack:198,bet:2,liveCount:3,
 legal:{...original.legal,call:0,check:true,max:200},opponents:[{seat:2,stack:198,total:2,committed:2},{seat:3,stack:198,total:2,committed:2}],
 contributions:[2,1,2,2,0,0],actions:[{seat:2,street:0,type:'call'},{seat:3,street:0,type:'call'}]};
const check=feltAssess(bb,{type:'check'},10);assert.equal(check.score,null);assert.equal(check.context.position,'BB');assert.equal(check.context.preflopCalls,2);assert.equal(check.context.toCall,0);
assert.equal(feltAssess(bb,{type:'raise',to:12},10).score,null);
const turn={...bb,board:[4,13,22,47],street:2,bet:0,committed:0,opponents:bb.opponents.map(p=>({...p,committed:0})),actions:[...bb.actions,...[0,2,3].map(seat=>({seat,street:1,type:'check'}))]};
const bet=feltAssess(turn,{type:'raise',to:4},10);assert.equal(bet.context.previousStreetCheckedThrough,true);assert.equal(bet.context.order,'First to act');assert.equal(bet.score,null);
turn.board[0]=50;assert.equal(bet.context.board[0],4);
const raise=feltDecisionContext({...original,pot:40,bet:10,legal:{...original.legal,call:10}},{type:'raise',to:35});
assert.equal(raise.potFraction,.5);assert.equal(raise.raiseBy,25);assert.equal(raise.potAfterCall,50);
const side=feltDecisionContext({...original,pot:250,total:10,stack:20,contributions:[10,120,120,0,0,0],legal:{...original.legal,call:20}},{type:'call'});
assert.equal(side.contestablePot,70);assert.equal(side.callPrice,20/90);
const premium={...original,cards:[48,49]};assert.equal(feltAssess(premium,{type:'raise',to:5},1).score,1);
const big=feltAssess(premium,{type:'raise',to:20},1);assert.equal(big.score,null);assert.equal(feltRate(1000,[big]).delta,0);
// A newly bad choice cannot improve the hand's score through reweighting.
const good={score:1,weight:.65,challenge:1100},bad={score:0,weight:.22,challenge:800};
for(const rating of [800,1000,1400])for(const count of [0,50,1000]){
 let prev=0,sum=0;const decisions=[];
 for(const d of [good,bad,bad,good,bad]){decisions.push(d);const next=feltRate(rating,decisions,count).delta;if(d.score===0)assert(next<=prev);else assert(next>=prev);sum+=next-prev;prev=next;}
 assert.equal(sum,feltRate(rating,decisions,count).delta);assert(Math.abs(sum)<=8);
}
const immutable=JSON.stringify(bb);feltAssess(bb,{type:'check'},2);assert.equal(JSON.stringify(bb),immutable);
console.log('Feedback: 36 positions, BB/limper abstention, checked-through context, frozen board, raise sizing, side-pot price, oversized opening abstention, monotone bounded scoring and telescoping deltas passed.');
