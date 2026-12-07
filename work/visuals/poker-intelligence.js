/* Original practice policy. Model-based estimates, NOT a GTO solver. */
const FeltRules=typeof module!=='undefined'&&module.exports?require('./poker-engine.js').FeltPoker:FeltPoker;
function feltRng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function feltPreflop(cards){
  return FeltRules.startingStrength(cards);
}
function feltFeatures(cards,board){
  const all=[...cards,...board],rank=FeltRules.fastRank(all),cat=FeltRules.category(rank),br=board.length>=5?FeltRules.fastRank(board):null;
  const hv=cards.map(c=>(c>>2)+2),bv=board.map(c=>(c>>2)+2),pair=hv[0]===hv[1],top=Math.max(...bv),matching=hv.filter(v=>bv.includes(v)),suits=[0,1,2,3].map(s=>all.filter(c=>c%4===s).length);
  const ownFlush=suits.some((n,s)=>n===4&&cards.some(c=>c%4===s)),values=new Set(all.map(c=>(c>>2)+2));if(values.has(14))values.add(1);
  let straightDraw=false;for(let h=5;h<=14;h++){const run=[0,1,2,3,4].map(d=>h-d);if(run.filter(v=>values.has(v)).length===4&&hv.some(v=>run.includes(v)))straightDraw=true;}
  const draw=board.length<5&&(ownFlush||straightDraw),playsBoard=br!==null&&rank===br;
  let made=cat>=4?.91:cat===3?.85:cat===2?.74:cat===1?.48:.12;
  if(cat===1){if(pair)made=hv[0]>top?.75:hv[0]>=top-3?.47:.30;else if(matching.length)made=Math.max(...matching)===top?.67:.36;else made=.16+(Math.max(...hv)>=13?.04:0);}
  if(cat===2&&new Set(bv).size===bv.length-2&&!pair&&!matching.length)made=.22;
  if(playsBoard)made=.10;
  return {rank,cat,draw,flushDraw:ownFlush&&board.length<5,straightDraw:straightDraw&&board.length<5,playsBoard,made,ace:hv.includes(14)};
}
function feltOpeningThreshold(o){const pos=(o.seat-o.button+6)%6;return [ .44,.50,.48,.64,.60,.54 ][pos];}
function feltRangeWeight(cards,opponent,o){
  let weight=1;const pre=feltPreflop(cards);
  for(const a of (o.actions||[]).filter(a=>a.seat===opponent.seat)){
    if(a.street===0){
      if(a.type==='raise')weight*=pre>.80?.95:pre>.64?.55:pre>.49?.12:.012;
      if(a.type==='call')weight*=pre>.60?.85:pre>.43?.35:.025;
    }else{
      const board=o.board.slice(0,a.street===1?3:a.street===2?4:5),f=feltFeatures(cards,board);
      const large=(a.paid||0)/Math.max(1,a.pot||0)>1.2;
      if(a.type==='raise')weight*=f.made>.72?.9:f.made>.53?(large?.15:.35):f.draw?(large?.06:.30):(large?.008:.025);
      if(a.type==='call')weight*=f.made>.53?.9:f.made>.30?.4:f.draw?.55:.025;
      if(a.type==='check')weight*=f.made>.80?.6:1;
    }
  }
  return Math.max(.00001,weight);
}
function feltEquity(o,random=Math.random,samples=240){
  const known=new Set([...o.cards,...o.board]),unseen=Array.from({length:52},(_,i)=>i).filter(c=>!known.has(c));
  const opponents=o.opponents||Array.from({length:o.liveCount-1},(_,i)=>({seat:i+1}));
  const ranges=samples<=24?null:opponents.map(op=>{const rows=[];let total=0;for(let a=0;a<unseen.length-1;a++)for(let b=a+1;b<unseen.length;b++){const cards=[unseen[a],unseen[b]];total+=feltRangeWeight(cards,op,o);rows.push({cards,cumulative:total});}return {rows,total};});
  let sum=0,sum2=0;
  for(let n=0;n<samples;n++){
    const used=new Set(known),holes=[];
    if(!ranges){
      for(const op of opponents){
        const free=unseen.filter(c=>!used.has(c)),bound=Math.max(.00001,(o.actions||[]).filter(a=>a.seat===op.seat).reduce((v,a)=>v*(a.type==='raise'?(a.street===0?.95:.9):a.type==='call'?(a.street===0?.85:.9):1),1));
        let chosen=null;
        for(let tries=0;tries<20000;tries++){const ai=Math.floor(random()*free.length),bi=Math.floor(random()*(free.length-1)),cs=[free[ai],free[bi>=ai?bi+1:bi]];
          if(random()*bound<=feltRangeWeight(cs,op,o)){chosen=cs;break;}}
        if(!chosen)throw Error('Continuation range sampling exhausted.');holes.push(chosen);chosen.forEach(c=>used.add(c));
      }
    }
    for(const range of ranges||[]){let chosen;for(let retry=0;retry<1000;retry++){const x=random()*range.total;let lo=0,hi=range.rows.length-1;while(lo<hi){const m=(lo+hi)>>1;if(range.rows[m].cumulative<x)lo=m+1;else hi=m;}chosen=range.rows[lo].cards;if(chosen.every(c=>!used.has(c)))break;chosen=null;}if(!chosen){const free=unseen.filter(c=>!used.has(c));chosen=free.slice(0,2);}holes.push(chosen);chosen.forEach(c=>used.add(c));}
    const remaining=unseen.filter(c=>!used.has(c)),board=[...o.board];
    while(board.length<5){const i=Math.floor(random()*remaining.length);board.push(remaining[i]);remaining.splice(i,1);}
    const hero=FeltRules.fastRank([...o.cards,...board]),scores=holes.map(cs=>FeltRules.fastRank([...cs,...board]));
    const share=scores.some(r=>r>hero)?0:1/(1+scores.filter(r=>r===hero).length);sum+=share;sum2+=share*share;
  }
  const equity=sum/samples,se=Math.sqrt(Math.max(0,sum2/samples-equity*equity)/samples);
  return {equity,se,samples};
}
function feltAnalyze(o,random=Math.random,samples=240){
  const l=o.legal,pre=feltPreflop(o.cards),position=(o.seat-o.button+6)%6;
  if(o.street===0)return {pre,threshold:feltOpeningThreshold(o),position,source:'Opening guide'};
  const f=feltFeatures(o.cards,o.board),eq=feltEquity(o,random,samples);
  // Cap unmatched/side-pot chips at the amount this player can contest.
  const cap=(o.total||0)+l.call,eligible=(o.contributions||[]).reduce((s,n)=>s+Math.min(n,cap),0);
  const pot=eligible>0?Math.min(o.pot,eligible):o.pot,odds=l.call/(pot+l.call||1);
  const realization=o.street===3?1:Math.max(.64,.90-(o.liveCount-2)*.05+(position===0?.08:0));
  return {...f,...eq,odds,effectiveEquity:eq.equity*realization,source:'Range model'};
}
function feltBot(o,random=Math.random,difficulty='Regular',options={}){
  const l=o.legal;if(!l)throw Error('Missing legal actions.');
  const traits=[0,.025,-.025,-.015,.015,0],loose=(difficulty==='Casual'?.025:difficulty==='Tough'?-.015:0)+(traits[o.seat]||0);
  const a=feltAnalyze(o,random,options.samples??(difficulty==='Tough'?320:difficulty==='Casual'?140:220));
  const raise=(to,reason)=>({type:'raise',to:Math.min(l.max,Math.max(l.min,Math.round(to))),reason});
  if(o.street===0){
    const raises=(o.actions||[]).filter(x=>x.street===0&&x.type==='raise').length,pair=(o.cards[0]>>2)===(o.cards[1]>>2),suited=o.cards[0]%4===o.cards[1]%4;
    if(raises===0){if(a.pre>=a.threshold-loose&&l.raise)return raise(5+(o.actions||[]).filter(x=>x.type==='call').length*2,'Open for position');if(l.check)return {type:'check',reason:'Free flop'};if(positionSB(o)&&a.pre>.42&&l.call===1)return {type:'call',reason:'Small blind price'};return {type:'fold',reason:'Outside opening guide'};}
    const threshold=Math.min(raises<=1?.89:.95,.55+Math.log2(Math.max(1,o.bet/2))*.065+raises*.035-loose);
    if(l.raise&&a.pre>=Math.min(.99,Math.max(raises>1?.95:.86,threshold+.16))&&random()<.75)return raise(o.bet*(a.position===0?3:3.5),'Strong value');
    const cheap=l.call/Math.max(1,o.pot+l.call)<.22,implied=pair&&l.call<=o.stack/18&&o.bet<=12;
    if(a.pre>=threshold||implied||cheap&&suited&&a.pre>.54&&raises<2)return {type:l.check?'check':'call',reason:implied?'Small pair at a modest price':'Range and price'};
    return {type:l.check?'check':'fold',reason:'Price exceeds starting-hand strength'};
  }
  const edge=a.effectiveEquity-a.odds,margin=(o.street===3?.035:.06)-loose/2;
  if(l.check){
    const value=a.equity>(o.liveCount===2?.65:.54)&&a.made>.5;
    const semi=a.draw&&a.equity>.24&&o.liveCount<=3&&random()<.25;
    const bluff=o.street===3&&o.liveCount===2&&a.ace&&a.cat<=1&&!a.playsBoard&&random()<.07;
    if(l.raise&&(value&&random()<.78||semi||bluff))return raise(o.committed+Math.max(2,o.pot*(value?.65:.5)),value?'Value bet':semi?'Draw with fold equity':'Occasional blocker bluff');
    return {type:'check',reason:'Control the pot'};
  }
  // No random calls. A draw must justify its price; dead high-card hands fold.
  if(o.street===3&&a.cat===0&&!a.ace&&a.equity<a.odds+.08)return {type:'fold',reason:'No credible showdown value'};
  if(edge<margin)return {type:'fold',reason:a.draw?'Draw priced out':'Not enough equity for the price'};
  if(l.raise&&a.equity>.79&&a.made>.72&&random()<.63)return raise(o.bet+Math.max(o.bet*1.5,(o.pot+l.call)*.7),'Value raise');
  return {type:'call',reason:a.draw?'Draw at a viable price':'Showdown value covers the price'};
}
function positionSB(o){return (o.seat-o.button+6)%6===1;}

/* Counterfactual shove value against an explicit continuation model, not Nash EV.
   Hidden cards are sampled before the runout. Losing/winning the real hand is never read. */
function feltShoveEV(o,random=Math.random,samples=900){
 const known=new Set([...o.cards,...o.board]),deck=Array.from({length:52},(_,i)=>i).filter(c=>!known.has(c)),opponents=o.opponents||[],to=o.legal.max;
 const ranges=opponents.map(op=>{let total=0;const rows=[];for(let a=0;a<deck.length-1;a++)for(let b=a+1;b<deck.length;b++){const cards=[deck[a],deck[b]];total+=feltRangeWeight(cards,op,o);rows.push({cards,end:total});}return {rows,total};});
 let sum=0,sum2=0,allFold=0;
 for(let n=0;n<samples;n++){
  const used=new Set(known),holes=[];
  for(const r of ranges){let cards;for(let tries=0;tries<1000;tries++){let lo=0,hi=r.rows.length-1;const draw=random()*r.total;while(lo<hi){const mid=(lo+hi)>>1;if(r.rows[mid].end<draw)lo=mid+1;else hi=mid;}cards=r.rows[lo].cards;if(cards.every(c=>!used.has(c)))break;cards=null;}if(!cards)cards=deck.filter(c=>!used.has(c)).slice(0,2);cards.forEach(c=>used.add(c));holes.push(cards);}
  const totals=o.contributions?[...o.contributions]:Array(6).fill(0),live=Array(6).fill(false);totals[o.seat]=o.total+o.stack;live[o.seat]=true;let calls=0;
  opponents.forEach((op,i)=>{
   const cost=Math.min(op.stack,Math.max(0,to-op.committed)),price=cost/Math.max(1,o.pot+o.stack+cost),pre=feltPreflop(holes[i]),raises=(o.actions||[]).filter(a=>a.street===0&&a.type==='raise').length+1;
   let continues=op.stack===0||cost===0;
   if(o.street===0){const threshold=Math.min(raises<=1?.89:.95,.55+Math.log2(Math.max(1,to/2))*.065+raises*.035);continues ||= pre>=threshold;}
   else {const f=feltFeatures(holes[i],o.board);continues ||= f.made>=.53+price*.55 || f.draw&&o.street<3&&price<.24;}
   if(continues){live[op.seat]=true;totals[op.seat]=(o.contributions?.[op.seat]??op.total)+cost;calls++;}
  });
  if(!calls){allFold++;sum+=o.pot;sum2+=o.pot*o.pot;continue;}
  const remaining=deck.filter(c=>!used.has(c)),board=[...o.board];while(board.length<5){const j=Math.floor(random()*remaining.length);board.push(remaining[j]);remaining.splice(j,1);}
  const ranks=Array(6).fill(-1);ranks[o.seat]=FeltRules.fastRank([...o.cards,...board]);opponents.forEach((op,i)=>{if(live[op.seat])ranks[op.seat]=FeltRules.fastRank([...holes[i],...board]);});
  const sorted=totals.map((t,i)=>({t,i})).sort((a,b)=>b.t-a.t);let refund=0;if(sorted[0].t>sorted[1].t){const excess=sorted[0].t-sorted[1].t;totals[sorted[0].i]-=excess;if(sorted[0].i===o.seat)refund=excess;}
  let payout=0,previous=0;
  for(const level of [...new Set(totals.filter(t=>t>0))].sort((a,b)=>a-b)){
   const eligible=totals.map((t,i)=>t>=level&&live[i]?i:-1).filter(i=>i>=0),amount=(level-previous)*totals.filter(t=>t>=level).length;previous=level;
   if(!eligible.includes(o.seat))continue;const top=Math.max(...eligible.map(i=>ranks[i]));if(ranks[o.seat]===top)payout+=amount/eligible.filter(i=>ranks[i]===top).length;
  }
  const ev=payout+refund-o.stack;sum+=ev;sum2+=ev*ev;
 }
 const ev=sum/samples;return {ev,se:Math.sqrt(Math.max(0,sum2/samples-ev*ev)/samples),foldRate:allFold/samples,samples};
}

/* Conservative, explicitly experimental practice feedback; never labelled optimal. */
function feltAssessBase(o,action,seed){
  const street=['preflop','flop','turn','river'][o.street],price=Math.round(o.legal.call/(o.pot+o.legal.call||1)*100);
  const descriptions={fold:['Folded to pressure',`You passed on ${o.legal.call/2} bb into a ${o.pot/2} bb pot. This fold is recorded, not graded.`],call:['Called the bet',`You called ${o.legal.call/2} bb into ${o.pot/2} bb. The immediate price is ${price}%; future betting and ranges still matter.`],check:['Checked the '+street,`You kept the pot at ${o.pot/2} bb with ${o.liveCount-1} opponent${o.liveCount===2?'':'s'} still in. No strategy grade for this spot.`],raise:['Applied pressure',`You ${o.bet?'raised to':'bet'} ${action.to/2} bb against ${o.liveCount-1} opponent${o.liveCount===2?'':'s'}. This sizing needs a stronger reference before grading.`]};
  const [label,reason]=descriptions[action.type];
  const base={street:o.street,type:action.type,source:'Unrated',score:null,weight:0,challenge:1000,label,reason};
  if(action.type==='raise'&&action.to===o.legal.max||action.type==='call'&&o.legal.call===o.stack){
    const estimate=feltShoveEV(o,feltRng(seed),1800),lossMargin=Math.max(3,estimate.se*2.6),bad=estimate.ev < -lossMargin;
    return {...base,source:'All-in model',score:bad?0:null,weight:bad?Math.min(1.5,Math.abs(estimate.ev)/Math.max(4,o.stack*.15)):0,challenge:1000,label:bad?(action.type==='call'?'Costly all-in call':'Costly shove in this model'):'All-in estimate',reason:`Estimated all-in value: ${estimate.ev>=0?'+':''}${(estimate.ev/2).toFixed(3)} bb versus folding now. You risked ${o.stack/2} bb. Assumed callers, not revealed cards; other bet sizes are not solved.`,estimate:{reference:'shove-v1',seed,input:o,ev:estimate.ev,se:estimate.se,foldRate:estimate.foldRate,samples:estimate.samples,risk:o.stack,alternatives:[{action:'fold',ev:0},{action:'all-in',ev:estimate.ev}]}};
  }
  if(o.street===0){
    const raised=(o.actions||[]).some(a=>a.type==='raise');
    // Authored opening guide only: no limpers, raises, blind completions or short stacks.
    if(raised||(o.actions||[]).some(a=>a.type==='call')||o.stack<80||o.legal.check||positionSB(o))return base;
    const pre=feltPreflop(o.cards),threshold=feltOpeningThreshold(o),distance=pre-threshold;
    if(Math.abs(distance)<.055)return {...base,label:'Close opening spot',reason:'Near the edge of the opening guide. No rating change.'};
    const open=distance>0,match=open?action.type==='raise':action.type==='fold',weight=Math.abs(distance)>.18?.22:.65;
    return {...base,source:'Opening guide',score:match?1:0,weight,challenge:Math.abs(distance)>.18?800:1100,label:match?(open?'Good opening choice':'Disciplined fold'):'Revisit your opening choice',reason:open?'This starting hand sits inside the practice opening range for your position.':'This starting hand sits outside the practice opening range for your position.'};
  }
  if(o.street!==3||o.liveCount!==2||o.legal.check||!['call','fold'].includes(action.type)||o.legal.call===o.stack||o.opponents.some(p=>p.stack===0))return base;
  const a=feltAnalyze(o,feltRng(seed),700),edge=a.equity-a.odds,uncertainty=Math.max(.09,2*a.se);
  if(Math.abs(edge)<uncertainty)return {...base,source:'Range model',label:'Close river decision',reason:'Too sensitive to the assumed range to move your rating.'};
  const call=edge>0,match=call?action.type==='call':action.type==='fold';
  return {...base,source:'Range model',score:match?1:0,weight:.55,challenge:1150,label:match?(call?'Price-aware call':'Good river fold'):'Review this river',reason:`Against the estimated range, your share is about ${Math.round(a.equity*100)}%; calling needs ${Math.round(a.odds*100)}%. Other actions are not solved.`,equity:a.equity,odds:a.odds};
}
function feltDecisionContext(o,action){
 const position=['BTN','SB','BB','UTG','HJ','CO'][(o.seat-o.button+6)%6],distance=seat=>(seat-o.button+6)%6||6;
 const opponents=o.opponents||[],order=[o.seat,...opponents.filter(p=>p.stack>0).map(p=>p.seat)].sort((a,b)=>distance(a)-distance(b));
 const effective=opponents.map(p=>({seat:p.seat,chips:Math.min(o.stack,Math.max(0,p.stack+(p.committed||0)-(o.committed||0)))}));
 const maxEffective=Math.max(0,...effective.map(p=>p.chips)),call=o.legal.call,cap=(o.total||0)+call;
 const contestable=o.contributions?.reduce((sum,n)=>sum+Math.min(n,cap),0)??o.pot,pricedPot=call>0?Math.min(o.pot,contestable):o.pot;
 const raiseBy=action.type==='raise'&&Number.isFinite(action.to)?action.to-o.bet:null;
 return {version:1,position,street:['Preflop','Flop','Turn','River'][o.street],opponents:opponents.length,
  order:o.street===0?'Position at the table':order.indexOf(o.seat)===0?'First to act':order.at(-1)===o.seat?'Last to act':'Between opponents',
  pot:o.pot,currentBet:o.bet,toCall:call,contestablePot:pricedPot,callPrice:call/(pricedPot+call||1),stack:o.stack,effective,maxEffective,stackToPot:maxEffective/Math.max(1,o.pot),
  raiseTo:action.type==='raise'?action.to:null,raiseBy,potAfterCall:o.pot+call,potFraction:raiseBy===null?null:raiseBy/Math.max(1,o.pot+call),
  raises:(o.actions||[]).filter(a=>a.street===o.street&&a.type==='raise').length,
  callers:(o.actions||[]).filter(a=>a.street===o.street&&a.type==='call').length,
  previousStreetCheckedThrough:o.street>1&&(o.actions||[]).filter(a=>a.street===o.street-1).length>1&&(o.actions||[]).filter(a=>a.street===o.street-1).every(a=>a.type==='check'),
  preflopCalls:(o.actions||[]).filter(a=>a.street===0&&a.type==='call').length,preflopRaises:(o.actions||[]).filter(a=>a.street===0&&a.type==='raise').length,
  board:[...o.board],hero:[...o.cards],made:o.street>0?FeltRules.label(FeltRules.fastRank([...o.cards,...o.board])):null};
}
function feltAssess(o,action,seed){
 const assessment=feltAssessBase(o,action,seed),context=feltDecisionContext(o,action);
 // The authored opening guide can support an ordinary opening choice, but has
 // no value function for unusually large sizes. Abstain; do not invent a loss.
 if(assessment.source==='Opening guide'&&assessment.score===1&&action.type==='raise'&&action.to>6)
  return {...assessment,context,score:null,weight:0,label:'Opening size ungraded',reason:'This hand fits the opening guide for '+context.position+', but this larger size is outside its ordinary opening example. We need a sizing reference before awarding or deducting points.'};
 return {...assessment,context};
}
function feltRate(previous,assessments,count=0){
  const rated=assessments.filter(a=>a.score!==null&&(a.weight>0||Number.isFinite(a.pointAdjustment)));
  if(!rated.length)return {before:previous,after:previous,delta:0,covered:0,decisions:assessments.length};
  const contribution=rated.filter(a=>!Number.isFinite(a.pointAdjustment)).reduce((s,a)=>s+a.weight*(a.score-1/(1+10**((a.challenge-previous)/400))),0);
  const ordinary=Math.round(20/Math.sqrt(1+count/100)*contribution),adjustments=rated.reduce((sum,a)=>sum+(a.pointAdjustment||0),0);
  const delta=Math.round(Math.max(-8,Math.min(8,ordinary+adjustments))*10)/10;
  return {before:previous,after:Math.round((previous+delta)*10)/10,delta,covered:rated.length,decisions:assessments.length};
}
if(typeof module!=='undefined'&&module.exports)module.exports={feltRangeWeight,feltDecisionContext,feltShoveEV,feltRng,feltPreflop,feltFeatures,feltEquity,feltAnalyze,feltBot,feltAssess,feltRate};
