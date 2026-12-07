/* Authored river drills. Exact enumeration against a STATED range, not GTO. */
const DailyRules=typeof module!=='undefined'&&module.exports?require('./poker-engine.js').FeltPoker:FeltPoker;
const dailyRate=typeof module!=='undefined'&&module.exports?require('./poker-intelligence.js').feltRate:feltRate;
const dailyCards=s=>s.split(' ').map(c=>'23456789TJQKA'.indexOf(c[0])*4+'shdc'.indexOf(c[1]));
const FELT_DAILY_BANK=[
 {id:'heart-blocker',title:'The missing bluffs',hero:'Ah Kd',board:'Ks 9h 7h 3c 2d',range:['K9s','99','77','AhQh','AhJh','QhJh','JhTh'],pot:200,call:60,lesson:'Your ace of hearts removes two missed draws. Blocking bluffs makes this bluff-catcher less attractive.'},
 {id:'unblocked-draws',title:'Let them bluff',hero:'Ac Kd',board:'Ks 9h 7h 3c 2d',range:['K9s','99','77','AhQh','AhJh','QhJh','JhTh'],pot:200,call:100,lesson:'The ace of clubs leaves the missed heart draws available. Count those combinations before making the call.'},
 {id:'set-on-flush',title:'A set under pressure',hero:'Qh Qs',board:'Kh 9h 4h 2s Qc',range:['AhJh','AhTh','JhTh','KK','99'],pot:120,call:70,lesson:'A set is strong, but the stated range contains flushes and bigger sets. Absolute hand strength is not enough.'},
 {id:'river-straight',title:'The fourth straight card',hero:'9s 9d',board:'Ks Qh Jc Td 2c',range:['AQ','AT','KQ','99'],pot:150,call:60,lesson:'Your straight is not the highest possible straight. Account for better straights, worse hands and splits.'},
 {id:'flush-blocker',title:'One heart matters',hero:'Jh Jd',board:'Ah Kh 8h 5c 2s',range:['QhTh','Qh9h','Th9h','AK','QQ','TT'],pot:160,call:60,lesson:'A heart in your hand is not a flush. Compare how often this pair wins against every allowed combination.'},
 {id:'paired-river',title:'Two pair, one decision',hero:'Ah Qd',board:'Qs 9c 9h 4d 2c',range:['KQ','AQ','99','A9s','44','KK'],pot:160,call:110,lesson:'Some apparent value hands tie with you; others beat two pair. Count wins and splits separately.'},
 {id:'overpair-price',title:'An expensive overpair',hero:'Qs Qd',board:'Jh 8c 5d 2s 3h',range:['JJ','88','55','AA','KK','TT','AKs'],pot:200,call:90,lesson:'An overpair can beat both a smaller pair and missed overcards. The price determines how many wins you need.'},
 {id:'top-pair-blockers',title:'The king on the river',hero:'Ac Jh',board:'Js 8d 5c 2h Kd',range:['KJs','KQ','JJ','88','AQs','QTs'],pot:180,call:90,lesson:'The river improves part of the opponent’s range. Your ace also removes some missed ace-queen combinations.'},
 {id:'board-two-pair',title:'Whose kicker plays?',hero:'Ah 3d',board:'Ks Kc 9h 9d 2s',range:['AQ','QJs','KQ','99','AA'],pot:180,call:90,lesson:'Your ace plays as the kicker to the board’s two pair. Account for ties against other aces and losses to stronger made hands.'}
].map(p=>({...p,hero:dailyCards(p.hero),board:dailyCards(p.board)}));
function dailyRange(p){
 const blocked=new Set([...p.hero,...p.board]),unique=new Map();
 for(const token of p.range){
  const candidates=[];
  if(token.length===4)candidates.push(dailyCards(token.slice(0,2)+' '+token.slice(2)));
  else {const a='23456789TJQKA'.indexOf(token[0]),b='23456789TJQKA'.indexOf(token[1]);if(a<0||b<0)throw Error('Invalid range');
   for(let s=0;s<4;s++)for(let t=0;t<4;t++){if(a===b&&s>=t||token[2]==='s'&&s!==t||token[2]==='o'&&s===t)continue;candidates.push([a*4+s,b*4+t]);}}
  for(const cards of candidates){if(cards[0]===cards[1]||cards.some(c=>blocked.has(c)||c<0||c>51))continue;unique.set([...cards].sort((a,b)=>a-b).join(','),cards);}
 }
 return [...unique.values()];
}
function dailySolve(p,rank=cards=>DailyRules.fastRank(cards)){
 const range=dailyRange(p);if(!range.length)throw Error('Empty daily range');const hero=rank([...p.hero,...p.board]);let wins=0,ties=0;
 for(const cs of range){const rival=rank([...cs,...p.board]);if(hero>rival)wins++;if(hero===rival)ties++;}
 const equity=(wins+ties/2)/range.length,callEV=equity*(p.pot+p.call)-p.call;
 return {wins,ties,total:range.length,equity,price:p.call/(p.pot+p.call),callEV,best:callEV>1e-8?'call':callEV < -1e-8?'fold':'either'};
}
function dailyDate(now=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(p=>[p.type,p.value]));return `${parts.year}-${parts.month}-${parts.day}`;
}
function dailySet(date){
 const day=Math.floor(Date.parse(date+'T00:00:00Z')/86400000);if(!Number.isFinite(day))throw Error('Invalid daily date');
 // Three distinct drills, fixed for the Chicago calendar day. Starter bank repeats.
 return [0,1,2].map(i=>FELT_DAILY_BANK[(day*3+i)%FELT_DAILY_BANK.length]);
}
function dailyClaim(ledger,date,index,choice,rating,count=0,today=dailyDate()){
 if(date!==today||ledger.latest&&date<ledger.latest)return {ok:false,reason:'This set has ended. Open today’s hands.'};
 const old=ledger.days?.[date]||[],p=dailySet(date)[index];
 if(!p||!['fold','call'].includes(choice)||old[index]||index!==old.length)return {ok:false,reason:'This attempt is already saved.'};
 const result=dailySolve(p),score=result.best==='either'||result.best===choice?1:0,base=dailyRate(rating,[{score,weight:1,challenge:1200}],count),delta=base.delta*3;
 const attempt={id:p.id,choice,score,delta,baseDelta:base.delta,before:rating,after:rating+delta};
 const days={...(ledger.days||{}),[date]:[...old,attempt]};for(const key of Object.keys(days).sort().slice(0,-7))delete days[key];
 return {ok:true,attempt,result,ledger:{version:1,latest:date,days}};
}
if(typeof module!=='undefined'&&module.exports)module.exports={FELT_DAILY_BANK,dailyCards,dailyRange,dailySolve,dailyDate,dailySet,dailyClaim};
