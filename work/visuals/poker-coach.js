/* Original conditional policy evaluation, NOT an equilibrium solver.
   Values include future betting under the stated continuation policy. */
const CoachRules=typeof module!=='undefined'&&module.exports?require('./poker-engine.js').FeltPoker:FeltPoker;
const CoachIntel=typeof module!=='undefined'&&module.exports?require('./poker-intelligence.js'):{feltRng,feltRangeWeight,feltBot,feltDecisionContext};
const coachKey=a=>a.type+(a.type==='raise'?':'+a.to:'');
function coachSnapshot(game){
 const o=game.observation();if(!o)throw Error('No decision to evaluate.');
 return {o,button:game.button,street:game.street,bet:game.bet,lastRaise:game.lastRaise,pending:[...game.pending],
  seats:game.players.map(p=>({index:p.index,name:p.name,stack:p.stack,total:p.total,street:p.street,folded:p.folded,actedBet:p.actedBet,actedRaise:p.actedRaise}))};
}
function coachActions(o,chosen){
 const l=o.legal,out=l.check?[{type:'check'}]:[{type:'fold'},{type:'call'}];
 if(l.raise){const sizes=o.street===0&&!o.actions.some(a=>a.type==='raise')?[4,5,6,10]:[.33,.66,1,1.5].map(f=>o.bet+Math.round((o.pot+l.call)*f));
  for(const to of [...sizes,l.max,chosen?.type==='raise'?chosen.to:undefined])if(Number.isInteger(to)){
   const amount=Math.max(Math.min(l.min,l.max),Math.min(l.max,to));if(amount>o.bet)out.push({type:'raise',to:amount});
  }
 }
 const unique=[...new Map(out.map(a=>[coachKey(a),a])).values()];
 if(chosen&&!unique.some(a=>coachKey(a)===coachKey(chosen)))throw Error('Chosen action is not legal.');
 return unique;
}
function coachRanges(o,exponent){
 const known=new Set([...o.cards,...o.board]),unseen=Array.from({length:52},(_,i)=>i).filter(c=>!known.has(c));
 return o.opponents.map(op=>{let total=0;const rows=[];
  for(let i=0;i<unseen.length;i++)for(let j=i+1;j<unseen.length;j++){const cards=[unseen[i],unseen[j]];total+=CoachIntel.feltRangeWeight(cards,op,o)**exponent;rows.push({cards,cumulative:total});}
  return {seat:op.seat,rows,total};
 });
}
function coachDeal(o,ranges,random){
 // Reject the WHOLE tuple on a collision: sampling one opponent at a time and
 // renormalizing later ranges would bias the joint distribution.
 for(let attempt=0;attempt<20000;attempt++){
  const used=new Set([...o.cards,...o.board]),holes=Array(6).fill(null);holes[o.seat]=[...o.cards];let valid=true;
  for(const range of ranges){const x=random()*range.total;let lo=0,hi=range.rows.length-1;while(lo<hi){const m=(lo+hi)>>1;if(range.rows[m].cumulative<x)lo=m+1;else hi=m;}
   const cs=range.rows[lo].cards;if(cs.some(c=>used.has(c))){valid=false;break;}holes[range.seat]=[...cs];cs.forEach(c=>used.add(c));}
  if(!valid)continue;
  const deck=Array.from({length:52},(_,i)=>i).filter(c=>!used.has(c));for(let i=deck.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]];}
  // Folded holdings and previous burns are marginalized. Drawing folded cards
  // uniformly is the declared dead-card assumption, not knowledge of their hand.
  for(let seat=0;seat<6;seat++)if(!holes[seat])holes[seat]=[deck.pop(),deck.pop()];
  return {holes,deck};
 }
 throw Error('Could not sample a legal joint range.');
}
function coachClone(s,deal,random){
 const g=new CoachRules(random);g.button=s.button;g.smallBlind=(s.button+1)%6;g.bigBlind=(s.button+2)%6;g.street=s.street;g.bet=s.bet;g.lastRaise=s.lastRaise;g.pending=new Set(s.pending);g.actor=s.o.seat;g.done=false;g.handNo=1;g.dealMode='coach';g.board=[...s.o.board];g.deck=[...deal.deck];g.burns=[];g.log=s.o.actions.map(a=>({...a}));g.history=[];
 g.players=s.seats.map(p=>({...p,cards:[...deal.holes[p.index]],start:p.stack+p.total,action:''}));g.initialChips=g.players.reduce((n,p)=>n+p.stack+p.total,0);return g;
}
function coachRun(s,deal,action,seed,options={}){
 if(action.type==='fold')return 0;
 const random=CoachIntel.feltRng(seed),g=coachClone(s,deal,random);g.act(action.type,action.to);
 const policy=options.policy||((o,r)=>CoachIntel.feltBot(o,r,options.difficulty||'Regular',{samples:options.policySamples||24}));
 for(let count=0;!g.done;count++){if(count>300)throw Error('Continuation did not finish.');const a=policy(g.observation(),random);g.act(a.type,a.to);}
 return g.players[s.o.seat].stack-s.o.stack;
}
function coachStats(xs){const mean=xs.reduce((s,x)=>s+x,0)/xs.length;return {mean,se:xs.length>1?Math.sqrt(xs.reduce((s,x)=>s+(x-mean)**2,0)/(xs.length-1)/xs.length):0};}
function* coachEvaluate(s,chosen,seed=1,options={}){
 const legal=coachActions(s.o,chosen),actions=options.actions||legal,models=options.models||(s.o.actions.length?[.6,1,1.5]:[1]),samples=options.samples||32,records=[];
 for(let m=0;m<models.length;m++){
  const ranges=coachRanges(s.o,models[m]),rng=CoachIntel.feltRng(seed),values=actions.map(()=>[]);
  for(let n=0;n<samples;n++){
   const deal=coachDeal(s.o,ranges,rng),policySeed=Math.floor(rng()*4294967295);
   for(let i=0;i<actions.length;i++){values[i].push(coachRun(s,deal,actions[i],policySeed,options));yield {completed:(m*samples+n)*actions.length+i+1,total:models.length*samples*actions.length};}
  }
  records.push({exponent:models[m],values,stats:values.map(coachStats)});
 }
 const selected=actions.findIndex(a=>coachKey(a)===coachKey(chosen)),main=records[Math.floor(records.length/2)],means=main.stats.map(x=>x.mean),best=means.indexOf(Math.max(...means));
 // Simultaneous, conservative normal-approximation margin across candidate
 // comparisons. This controls simulation noise, NOT misspecified ranges/policies.
 const z=3.5,tolerance=Math.max(1,s.o.pot*.02),alternatives=actions.map((a,i)=>{
  const paired=records.map(r=>coachStats(r.values[i].map((v,n)=>v-r.values[selected][n])));
  return {...a,id:coachKey(a),samples,ev:main.stats[i].mean,se:main.stats[i].se,advantage:paired[Math.floor(records.length/2)].mean,
   lowerAdvantage:Math.min(...paired.map(d=>d.mean-z*d.se)),upperAdvantage:Math.max(...paired.map(d=>d.mean+z*d.se))};
 });
 const challenger=alternatives.reduce((a,b)=>a.lowerAdvantage>b.lowerAdvantage?a:b),robustLoss=Math.max(0,challenger.lowerAdvantage),clearBest=alternatives.every((a,i)=>i===selected||a.upperAdvantage < -tolerance);
 const loss=Math.max(0,means[best]-means[selected]),bad=robustLoss>tolerance;
 return {version:'continuation-v1',samples,rangeExponents:models,policySamples:options.policySamples||24,seed,
  chosen:coachKey(chosen),best:coachKey(actions[best]),robustAlternative:bad?challenger.id:null,alternatives,loss,robustLoss,tolerance,
  status:bad?'costly':clearBest?'strong':'close',pointAdjustment:bad?-Math.min(6,Math.max(.5,Math.round(robustLoss)/2)):clearBest?.5:0,
  simulationMargin:z,benchmark:'Opponent model; not GTO',continuation:'Felt bot with '+(options.policySamples||24)+' equity samples per future decision',rake:0};
}
function* coachEvaluateRefined(s,chosen,seed,options){
 const base=yield* coachEvaluate(s,chosen,seed,options);
 const risk=chosen.type==='raise'?chosen.to-s.o.committed:chosen.type==='call'?s.o.legal.call:0;
 if(options.refine===false||base.status!=='close'||risk<s.o.stack*.5||risk<20)return base;
 const baseline={type:s.o.legal.check?'check':'fold'};
 const refined=yield* coachEvaluate(s,chosen,seed,{...options,samples:512,actions:[baseline,chosen]});
 // Only the baseline comparison gains precision. Other candidate values remain
 // exploratory; no positive award is inferred from beating this one alternative.
 base.refinement={samples:512,actions:[coachKey(baseline),coachKey(chosen)]};
 base.alternatives=base.alternatives.map(a=>refined.alternatives.find(b=>b.id===a.id)||a);
 const selected=base.alternatives.find(a=>a.id===base.chosen),best=base.alternatives.reduce((a,b)=>a.ev>b.ev?a:b);
 base.best=best.id;base.loss=Math.max(0,best.ev-selected.ev);
 if(refined.status==='costly'){base.status='costly';base.robustAlternative=refined.robustAlternative;base.robustLoss=refined.robustLoss;base.pointAdjustment=refined.pointAdjustment;}
 return base;
}
function coachSolve(s,chosen,seed=1,options={}){const run=coachEvaluateRefined(s,chosen,seed,options);let step;do{step=run.next();}while(!step.done);return step.value;}
async function coachSolveAsync(s,chosen,seed=1,options={}){const run=coachEvaluateRefined(s,chosen,seed,options);let step;do{step=run.next();if(!step.done&&step.value.completed%2===0)await new Promise(resolve=>setTimeout(resolve,0));}while(!step.done);return step.value;}
if(typeof module!=='undefined'&&module.exports)module.exports={coachKey,coachSnapshot,coachActions,coachRanges,coachDeal,coachClone,coachRun,coachStats,coachEvaluate,coachSolve,coachSolveAsync};
function coachLesson(o,chosen,model){
 const c=CoachIntel.feltDecisionContext(o,chosen),best=model.alternatives.find(a=>a.id===(model.robustAlternative||model.best));
 let tag='planning',title=model.status==='strong'?'Strong choice in this model':'No clear edge',takeaway=model.status==='strong'?'Your choice stayed ahead of the tested alternatives across the range checks.':'The model cannot separate these choices reliably. This does not prove they are equally good.';
 if(model.status==='costly'){
  if(chosen.type==='raise'&&best.type==='raise'){tag='sizing';title=best.to<chosen.to?'Try a smaller size':'Try a larger size';takeaway='The alternative size kept more value across the tested ranges. Compare the sizes below.';}
  else if(best.type==='fold'){tag='price';title='The price is too high';takeaway='Folding kept more chips than continuing across the tested ranges, including future betting.';}
  else if(best.type==='check'){tag='pot-control';title='Checking did better';takeaway='Keeping the pot smaller beat putting more money in across the tested ranges.';}
  else if(best.type==='call'){tag='continuing';title='Calling did better';takeaway='Continuing at this price beat your choice across the tested ranges. It does not require a raise.';}
  else {tag='pressure';title='Betting did better';takeaway='Putting money in beat your choice across the tested ranges. Compare the tested size before taking the passive line.';}
 }else if(c.opponents>1&&o.street>0){tag='multiway';takeaway='More players can continue. Compare checking with a small bet before building a large pot.';}
 else if(o.legal.call>0){tag='price';takeaway='Compare the cost to call with what the hand can earn after future bets, not just its chance to improve.';}
 else if(c.order==='Last to act'&&o.street>0){tag='position';takeaway='Checking here guarantees the next card or showdown without another bet this street.';}
 else if(c.previousStreetCheckedThrough){tag='checking';takeaway='Checks do not rule out strong hands. Compare a value bet with giving opponents another chance to bet.';}
 else if(chosen.type==='raise'){tag='sizing';takeaway='Judge the amount by what continues against it. A bigger bet is not automatically more valuable.';}
 return {tag,title,takeaway,bestAction:best};
}
function coachAssessment(s,chosen,model){
 const lesson=coachLesson(s.o,chosen,model);
 return {street:s.o.street,type:chosen.type,source:'Continuation model',score:model.status==='costly'?0:model.status==='strong'?1:.5,weight:0,pointAdjustment:model.pointAdjustment,challenge:1000,label:lesson.title,
  reason:lesson.takeaway,lesson:lesson.tag,context:CoachIntel.feltDecisionContext(s.o,chosen),comparison:model};
}
if(typeof module!=='undefined'&&module.exports)Object.assign(module.exports,{coachLesson,coachAssessment});
