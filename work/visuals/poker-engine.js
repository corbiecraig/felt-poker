/* Local practice engine. Chip unit = half a big blind. No solver claims. */
class FeltPoker {
  constructor(random = Math.random, buyIn = 200) {
    this.random=random; this.buyIn=buyIn; this.button=2; this.handNo=0; this.history=[]; this.street=0; this.board=[]; this.done=true; this.actor=-1;
    this.players=['You','Mara','Rook','Jules','Otis','Cleo'].map((name,i)=>({name,stack:buyIn,index:i}));
  }
  static startingStrength(cards){const [a,b]=cards,v=[(a>>2)+2,(b>>2)+2].sort((x,y)=>y-x);return v[0]===v[1]?.5+v[0]/28:Math.min(.99,.1+(v[0]+v[1])/40-(v[0]-v[1])*.03+(a%4===b%4?.10:0)+(v[0]===14?.08:0));}
  static rank5(cards){
    const vals=cards.map(c=>Math.floor(c/4)+2).sort((a,b)=>b-a), counts=new Map();
    vals.forEach(v=>counts.set(v,(counts.get(v)||0)+1));
    const groups=[...counts].map(([v,n])=>[n,v]).sort((a,b)=>b[0]-a[0]||b[1]-a[1]);
    const u=[...counts.keys()].sort((a,b)=>b-a), flush=cards.every(c=>c%4===cards[0]%4);
    const straight=u.length===5?(u[0]-u[4]===4?u[0]:(u.join(',')==='14,5,4,3,2'?5:0)):0;
    let score;
    if(flush&&straight)score=[8,straight];
    else if(groups[0][0]===4)score=[7,groups[0][1],groups[1][1]];
    else if(groups[0][0]===3&&groups[1][0]===2)score=[6,groups[0][1],groups[1][1]];
    else if(flush)score=[5,...vals];
    else if(straight)score=[4,straight];
    else if(groups[0][0]===3)score=[3,groups[0][1],...groups.slice(1).map(x=>x[1])];
    else if(groups[0][0]===2&&groups[1][0]===2)score=[2,groups[0][1],groups[1][1],groups[2][1]];
    else if(groups[0][0]===2)score=[1,groups[0][1],...groups.slice(1).map(x=>x[1])];
    else score=[0,...vals];
    while(score.length<6)score.push(0);
    return score.reduce((a,v)=>a*15+v,0);
  }
  static rank(cards){
    if(cards.length<5)return null;
    let best=0;
    for(let a=0;a<cards.length-4;a++)for(let b=a+1;b<cards.length-3;b++)for(let c=b+1;c<cards.length-2;c++)for(let d=c+1;d<cards.length-1;d++)for(let e=d+1;e<cards.length;e++)best=Math.max(best,FeltPoker.rank5([cards[a],cards[b],cards[c],cards[d],cards[e]]));
    return best;
  }
  static category(rank){return Math.floor(rank/(15**5));}
  static fastRank(cards){
    const counts=Array(15).fill(0),suits=[[],[],[],[]];
    for(const c of cards){const v=(c>>2)+2;counts[v]++;suits[c%4].push(v);}
    const vals=[];for(let v=14;v>=2;v--)if(counts[v])vals.push(v);
    const straight=vs=>{const set=new Set(vs);if(set.has(14))set.add(1);for(let high=14;high>=5;high--)if([0,1,2,3,4].every(d=>set.has(high-d)))return high;return 0;};
    const flush=suits.find(s=>s.length>=5),sf=flush&&straight(flush),four=vals.find(v=>counts[v]===4),trips=vals.filter(v=>counts[v]>=3),pairs=vals.filter(v=>counts[v]>=2),st=straight(vals);let score;
    if(sf)score=[8,sf];else if(four)score=[7,four,vals.find(v=>v!==four)];
    else if(trips.length&&pairs.some(v=>v!==trips[0]))score=[6,trips[0],pairs.find(v=>v!==trips[0])];
    else if(flush)score=[5,...flush.sort((a,b)=>b-a).slice(0,5)];else if(st)score=[4,st];
    else if(trips.length)score=[3,trips[0],...vals.filter(v=>v!==trips[0]).slice(0,2)];
    else if(pairs.length>=2)score=[2,...pairs.slice(0,2),vals.find(v=>v!==pairs[0]&&v!==pairs[1])];
    else if(pairs.length)score=[1,pairs[0],...vals.filter(v=>v!==pairs[0]).slice(0,3)];else score=[0,...vals.slice(0,5)];
    while(score.length<6)score.push(0);return score.reduce((a,v)=>a*15+v,0);
  }
  static label(rank){return ['High card','One pair','Two pair','Three of a kind','Straight','Flush','Full house','Four of a kind','Straight flush'][FeltPoker.category(rank)];}
  get pot(){return this.players.reduce((s,p)=>s+p.total,0);}
  get live(){return this.players.filter(p=>!p.folded);}
  canAct(i){const p=this.players[i];return !p.folded&&p.stack>0;}
  next(from,predicate){for(let k=1;k<=6;k++){const i=(from+k)%6;if(predicate(i))return i;}return -1;}
  commit(i,amount){const p=this.players[i],n=Math.min(p.stack,Math.max(0,Math.floor(amount)));p.stack-=n;p.total+=n;p.street+=n;return n;}
  newHand(mode='classic'){
    if(!this.done)throw Error('Finish the current hand before dealing.');
    this.handNo++;this.button=(this.button+1)%6;this.street=0;this.board=[];this.log=[];this.done=false;this.result=null;this.bet=2;this.lastRaise=2;
    this.players.forEach(p=>{if(p.stack<20)p.stack=this.buyIn;Object.assign(p,{start:p.stack,total:0,street:0,folded:false,cards:[],action:'',actedBet:null,actedRaise:2});});
    this.initialChips=this.players.reduce((s,p)=>s+p.stack,0);
    // Practice samples a starting-hand family before dealing. Never changes a runout.
    const family=[0,1,2,1,3,0,1,2,1,4][(this.handNo-1)%10];this.dealMode=mode;this.burns=[];
    for(let attempt=0;attempt<2000;attempt++){
      this.deck=Array.from({length:52},(_,i)=>i);this.players.forEach(p=>p.cards=[]);
      for(let i=51;i>0;i--){const j=Math.floor(this.random()*(i+1));[this.deck[i],this.deck[j]]=[this.deck[j],this.deck[i]];}
      for(let c=0;c<2;c++)for(let i=1;i<=6;i++)this.players[(this.button+i)%6].cards.push(this.deck.pop());
      if(mode!=='practice')break;
      const [a,b]=this.players[0].cards,v=[(a>>2)+2,(b>>2)+2].sort((x,y)=>y-x),suited=a%4===b%4,pair=v[0]===v[1];
      const match=[pair&&v[0]>=10||v[0]===14&&v[1]>=12,suited&&v[0]-v[1]<=3&&v[0]>=8,pair&&v[0]<10||v[0]>=11&&v[1]>=9,v[0]===14&&v[1]<=9||v[0]===13&&v[1]<=10,!pair&&!suited&&v[0]<=11&&v[0]-v[1]>=3][family];
      // Curated practice selects competitive hole cards for two opponents before
      // any action. Ordinary random dealing is untouched; boards stay shuffled.
      const competitors=this.players.slice(1).map(p=>FeltPoker.startingStrength(p.cards)).filter(v=>v>=.68&&v<.87);
      if(match&&competitors.length>=2&&competitors.some(v=>v>=.72))break;
    }
    this.smallBlind=(this.button+1)%6;this.bigBlind=(this.button+2)%6;
    this.commit(this.smallBlind,1);this.commit(this.bigBlind,2);
    this.players[this.smallBlind].action='0.5';this.players[this.bigBlind].action='1';
    this.pending=new Set(this.players.filter(p=>this.canAct(p.index)).map(p=>p.index));
    this.actor=this.next(this.bigBlind,i=>this.pending.has(i));
    return this;
  }
  legal(i=this.actor){
    if(this.done||i<0||i!==this.actor||!this.canAct(i))return null;
    const p=this.players[i],need=Math.max(0,this.bet-p.street),max=p.street+p.stack;
    const reopened=p.actedBet===null||this.bet-p.actedBet>=p.actedRaise;
    return {call:Math.min(need,p.stack),check:need===0,max,min:this.bet===0?2:this.bet+this.lastRaise,raise:reopened&&max>this.bet&&this.players.some(q=>q.index!==i&&!q.folded&&q.stack>0)};
  }
  observation(i=this.actor){const p=this.players[i];return {seat:i,button:this.button,cards:[...p.cards],board:[...this.board],street:this.street,stack:p.stack,total:p.total,committed:p.street,pot:this.pot,bet:this.bet,liveCount:this.live.length,legal:this.legal(i),contributions:this.players.map(q=>q.total),opponents:this.players.filter(q=>q.index!==i&&!q.folded).map(q=>({seat:q.index,stack:q.stack,total:q.total,committed:q.street})),actions:this.log.map(a=>({seat:a.seat,street:a.street,type:a.type,paid:a.paid,to:a.to,pot:a.pot,facing:a.facing}))};}
  act(type,to){
    const i=this.actor,p=this.players[i],l=this.legal();if(!l)throw Error('No action available.');
    const before={street:this.street,seat:i,type,board:[...this.board],pot:this.pot,facing:l.call,cards:i===0?[...p.cards]:undefined};
    let paid=0;
    if(type==='fold'){p.folded=true;p.action='Fold';}
    else if(type==='check'){if(!l.check)throw Error('Cannot check facing a bet.');p.action='Check';}
    else if(type==='call'){if(l.check)throw Error('Nothing to call.');paid=this.commit(i,l.call);p.action=p.stack===0?'All in':'Call';}
    else if(type==='raise'){
      if(!l.raise||!Number.isInteger(to)||to>l.max||to<=this.bet||(to<l.min&&to!==l.max))throw Error('Illegal raise.');
      const old=this.bet,increment=to-old;paid=this.commit(i,to-p.street);this.bet=to;
      if(increment>=this.lastRaise){this.lastRaise=increment;this.pending=new Set(this.players.filter(q=>q.index!==i&&this.canAct(q.index)).map(q=>q.index));}
      else this.players.forEach(q=>{if(q.index!==i&&this.canAct(q.index)&&q.street<this.bet)this.pending.add(q.index);});
      p.action=p.stack===0?'All in':old===0?'Bet':'Raise';
    }else throw Error('Unknown action.');
    p.actedBet=this.bet;p.actedRaise=this.lastRaise;this.pending.delete(i);
    for(const j of [...this.pending])if(!this.canAct(j))this.pending.delete(j);
    this.log.push({...before,paid,to:p.street,label:p.action});
    if(this.live.length===1){this.finish();return;}
    if(this.pending.size){
      if(this.pending.size===1){const j=[...this.pending][0];if(this.players[j].street>=this.bet&&this.players.filter(q=>this.canAct(q.index)).length<=1)this.pending.clear();}
    }
    if(this.pending.size){this.actor=this.next(i,j=>this.pending.has(j));return;}
    this.advance();
  }
  advance(){
    if(this.street===3){this.finish();return;}
    if(this.players.filter(p=>this.canAct(p.index)).length<=1){while(this.board.length<5){this.burns.push(this.deck.pop());const n=this.board.length===0?3:1;for(let k=0;k<n;k++)this.board.push(this.deck.pop());}this.street=3;this.finish();return;}
    this.street++;this.burns.push(this.deck.pop());const n=this.street===1?3:1;for(let k=0;k<n;k++)this.board.push(this.deck.pop());
    this.bet=0;this.lastRaise=2;this.players.forEach(p=>{p.street=0;p.actedBet=null;p.actedRaise=2;if(!p.folded)p.action='';});
    this.pending=new Set(this.players.filter(p=>this.canAct(p.index)).map(p=>p.index));this.actor=this.next(this.button,i=>this.pending.has(i));
  }
  finish(){
    const sorted=[...this.players].sort((a,b)=>b.total-a.total);
    if(sorted[0].total>sorted[1].total){const excess=sorted[0].total-sorted[1].total;sorted[0].total-=excess;sorted[0].stack+=excess;sorted[0].street=Math.max(0,sorted[0].street-excess);}
    const payouts=Array(6).fill(0),ranks=this.players.map(p=>!p.folded&&this.board.length===5?FeltPoker.rank([...p.cards,...this.board]):0);
    const levels=[...new Set(this.players.map(p=>p.total).filter(x=>x>0))].sort((a,b)=>a-b);let prev=0;
    for(const level of levels){const contributors=this.players.filter(p=>p.total>=level),amount=(level-prev)*contributors.length;prev=level;
      const eligible=contributors.filter(p=>!p.folded);if(!eligible.length)throw Error('No eligible pot recipient.');
      const top=Math.max(...eligible.map(p=>ranks[p.index]));const winners=eligible.filter(p=>ranks[p.index]===top).map(p=>p.index).sort((a,b)=>((a-this.button+5)%6)-((b-this.button+5)%6));
      winners.forEach((w,k)=>payouts[w]+=Math.floor(amount/winners.length)+(k<amount%winners.length?1:0));
    }
    const finalPot=this.pot;payouts.forEach((n,i)=>this.players[i].stack+=n);
    if(this.players.reduce((s,p)=>s+p.stack,0)!==this.initialChips)throw Error('Chip conservation failure.');
    const winners=payouts.map((n,i)=>n?i:-1).filter(i=>i>=0);
    this.done=true;this.actor=-1;this.pending.clear();
    this.result={number:this.handNo,button:this.button,mode:this.dealMode,board:[...this.board],hero:[...this.players[0].cards],net:this.players[0].stack-this.players[0].start,pot:finalPot,winners,payouts,ranks,showdown:this.live.length>1,players:this.players.map(p=>({name:p.name,cards:[...p.cards],folded:p.folded,net:p.stack-p.start})),actions:this.log.map(a=>({...a}))};
    this.history.push(this.result);
  }
}

if(typeof module!=='undefined'&&module.exports)module.exports={FeltPoker};
