(()=>{
const root=document.getElementById('felt-play'),q=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)];
const game=new FeltPoker();let timer=null,screen='table',theme='green',difficulty='Regular',mode='practice',amount=5,lastBoard='',lastHero='',replay=null,replayStep=0,chart='rating',decisions=[],touched=false,turnKey='',lastAnimatedHand=0,lastAnimatedAction=0,lastPaidHand=0,nextStake=1,activeStake=1,stackDepth=100,activeDepth=100,pace='normal',showOdds=false,activeDifficulty='Regular';
let dailyLedger={version:1,latest:'',days:{}},dailyViewingDate='',dailyIndex=0,lastFeedback=null,lastRatingEvent=null,handRatingBasis=null,feedbackKey='',pendingAnalyses=0,analysisQueue=Promise.resolve();
let progress={rating:1000,net:0,count:0,covered:0,decisions:0,matched:0,entries:0,facing:0,calls:0,folds:0,series:[]};
// One engine chip is $1 in play money; blinds are $1/$2. Saved chip amounts stay intact.
const dollars=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:0,maximumFractionDigits:1}).format(n),fmt=(n,scale=activeStake)=>dollars(n*scale),signed=(n,scale=activeStake)=>(n>0?'+':n<0?'−':'')+fmt(Math.abs(n),scale),points=n=>(n>0?'+':n<0?'−':'')+Math.round(Math.abs(n)*10)/10,esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const displayReason=(s,scale=activeStake)=>String(s).replace(/(\d+(?:\.\d+)?) bb\b/g,(_,n)=>fmt(Number(n)*2,scale));
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
const chipDenominations=[[500,'#766198'],[100,'#404851'],[25,'#387d65'],[5,'#bb5652'],[1,'#6595bb']];
function chipsFor(amount){let remaining=Math.round(amount);return chipDenominations.flatMap(([value,color])=>{const count=Math.floor(remaining/value);remaining%=value;return count?[{value,color,count}]:[];});}
function potChips(){q('#fp-pot-chips').innerHTML=chipsFor((game.done?game.result.pot:game.pot)*activeStake).map(c=>`<span class="fp-chip-tower" role="img" aria-label="${c.count} chips of ${dollars(c.value)}" data-tooltip="${c.count} × ${dollars(c.value)}" style="--chip-color:${c.color}">${Array.from({length:Math.min(6,c.count)},(_,i)=>`<span class="fp-stacked-chip" style="bottom:${i*4}px"></span>`).join('')}${c.count>6?`<small>×${c.count}</small>`:''}</span>`).join('');}
const motion=(el,frames,options)=>{if(!el||reduced.matches||!el.animate)return null;return el.animate(frames,{duration:420,easing:'cubic-bezier(.22,.8,.25,1)',...options});};
function deal(el,delay=0){const rest=getComputedStyle(el).transform;motion(el,[{transform:'translateY(-30px) scale(.82) rotateY(-85deg)',opacity:0},{transform:rest==='none'?'none':rest,opacity:1}],{duration:460,delay,fill:'backwards'});}
function flyChips(from,to,units,delay=0){
 if(reduced.matches||screen!=='table')return;
 const stage=q('.fp-stage'),s=stage.getBoundingClientRect(),a=from.getBoundingClientRect(),b=to.getBoundingClientRect();
 const pieces=chipsFor(units*activeStake).flatMap(c=>Array.from({length:Math.min(6,c.count)},()=>c)).slice(0,18);
 for(let i=0;i<pieces.length;i++){const chip=document.createElement('span');chip.className='fp-flying-chip';chip.style.background=pieces[i].color;chip.setAttribute('aria-hidden','true');chip.style.left=(a.x+a.width/2-s.x-9)+'px';chip.style.top=(a.y+a.height/2-s.y-9)+'px';q('#fp-effects').append(chip);
 const dx=b.x+b.width/2-a.x-a.width/2,dy=b.y+b.height/2-a.y-a.height/2,animation=motion(chip,[{transform:'translate(0,0) rotate(-20deg)',opacity:0},{offset:.12,opacity:1},{offset:.85,transform:`translate(${dx}px,${dy}px) rotate(110deg)`,opacity:1},{transform:`translate(${dx}px,${dy}px) scale(.7)`,opacity:0}],{duration:520,delay:delay+i*55,fill:'both'});if(animation)animation.finished.then(()=>chip.remove()).catch(()=>chip.remove());else chip.remove();}
}
function animateAction(){
 if(game.handNo!==lastAnimatedHand){lastAnimatedHand=game.handNo;lastAnimatedAction=0;lastPaidHand=0;all('.fp-mini-cards .fp-card').forEach((el,i)=>deal(el,i*35));}
 if(game.log.length>lastAnimatedAction){const a=game.log.at(-1),seat=q('#fp-seat-'+a.seat);lastAnimatedAction=game.log.length;
 if(a.paid)flyChips(q(`[data-stack="${a.seat}"]`),q('.fp-pot'),a.paid);
 if(a.type==='check')motion(seat.querySelector('.fp-avatar')||q('#fp-hero'),[{transform:'translateY(0)'},{transform:'translateY(5px)',offset:.4},{transform:'translateY(0)'}],{duration:260});
 if(a.type==='fold'&&a.seat===0)motion(q('#fp-hero'),[{opacity:.65},{opacity:1}],{duration:280});
 if(a.type==='raise')motion(q('.fp-pot'),[{transform:'scale(1)'},{transform:'scale(1.12)',offset:.5},{transform:'scale(1)'}],{duration:320});
 }
 if(game.done&&lastPaidHand!==game.handNo){lastPaidHand=game.handNo;game.result.winners.forEach(i=>{flyChips(q('.fp-pot'),q(`[data-stack="${i}"]`),game.result.payouts[i],320);motion(q('#fp-seat-'+i),[{filter:'brightness(1)'},{filter:'brightness(1.3)',offset:.5},{filter:'brightness(1)'}],{duration:850,delay:320});});motion(q('#fp-end'),[{transform:'translateY(12px)',opacity:0},{transform:'translateY(0)',opacity:1}],{duration:500});}
}
const suits=['♠','♥','♦','♣'],ranks='23456789TJQKA',classes=['','fp-red','fp-blue','fp-green'];
const card=c=>`<div class="fp-card ${classes[c%4]}" role="img" aria-label="${ranks[Math.floor(c/4)]} ${['spades','hearts','diamonds','clubs'][c%4]}"><span class="fp-corner">${ranks[Math.floor(c/4)]}</span><span class="fp-suit">${suits[c%4]}</span></div>`;
const backs='<div class="fp-card fp-back"></div><div class="fp-card fp-back"></div>';
q('#fp-seats').innerHTML=game.players.map((p,i)=>i===0?`<div class="fp-seat fp-seat-0" id="fp-seat-0"><div class="fp-hero-cards" id="fp-hero"></div><div class="fp-hero-info"><span class="fp-small" id="fp-hero-state">You</span><span class="fp-stack" data-stack="0"></span><span class="fp-dealer" data-dealer="0" hidden>D</span></div></div>`:`<div class="fp-seat fp-seat-${i}" id="fp-seat-${i}"><div class="fp-avatar fp-av-${i}" aria-hidden="true"></div><span class="fp-dealer" data-dealer="${i}" hidden>D</span><span class="fp-seat-name">${p.name}</span><span class="fp-stack" data-stack="${i}"></span><div class="fp-mini-cards" data-hole="${i}" aria-label="${p.name}'s cards"></div><span class="fp-bubble" data-bubble="${i}"></span></div>`).join('');
function packDecision(d){
 if(!d.comparison)return d;
 const round=n=>Number.isFinite(n)?Math.round(n*1000)/1000:n;
 return {...d,comparison:{...d.comparison,packed:true,alternatives:d.comparison.alternatives.map(a=>[a.type,a.to??null,round(a.ev),round(a.se),round(a.lowerAdvantage),round(a.upperAdvantage),a.samples])}};
}
function unpackDecision(d){
 if(!d.comparison?.packed)return d;
 return {...d,comparison:{...d.comparison,packed:false,alternatives:d.comparison.alternatives.map(a=>({type:a[0],to:a[1]??undefined,id:a[0]+(a[0]==='raise'?':'+a[1]:''),ev:a[2],se:a[3],lowerAdvantage:a[4],upperAdvantage:a[5],samples:a[6]}))}};
}
function pack(h){return {n:h.number,z:h.reviewVersion||1,k:h.stake||1,b:h.button,m:h.mode,c:h.board,h:h.hero,v:h.net,p:h.pot,w:h.winners,s:h.showdown,r:h.ranks,ps:h.players.map(p=>[p.folded,p.net]),a:h.actions.map(a=>[a.street,a.seat,a.type,a.paid,a.to,a.facing,a.pot,a.label]),d:h.decisions.map(packDecision),e:h.rating};}
function unpack(h){return {number:h.n,reviewVersion:h.z||1,stake:h.k||1,button:h.b,mode:h.m,board:h.c,hero:h.h,net:h.v,pot:h.p,winners:h.w,showdown:h.s,ranks:h.r,players:h.ps.map((p,i)=>({name:game.players[i].name,folded:p[0],net:p[1]})),actions:h.a.map(a=>({street:a[0],seat:a[1],type:a[2],paid:a[3],to:a[4],facing:a[5],pot:a[6],label:a[7]})),decisions:h.d.map(unpackDecision),rating:h.e,registered:true};}
function save(){
 touched=true;if(!window.openai?.setWidgetState)return;
 const p={version:3,theme,difficulty,mode,nextStake,stackDepth,pace,showOdds,progress,dailyLedger,lastRatingEvent,recent:game.history.filter(h=>h.registered).slice(-10).map(pack)};
 const last=game.history.filter(h=>h.registered).at(-1);
 const modelContent={completedHands:progress.count,dailyHands:progress.puzzleCount||0,dailyCompleted:dailyLedger.days[dailyDate()]?.length||0,practiceRating:progress.rating,ratingStatus:'Experimental opponent model, not GTO',netPlayDollars:progress.cash??progress.net,stakes:fmt(1)+'/'+fmt(2)+' play money',lastHand:last?{number:last.number,hero:last.hero,board:last.board,stake:last.stake,decisions:last.decisions.slice(-6).map(d=>({street:d.street,position:d.context?.position,type:d.type,to:d.context?.raiseTo,call:d.context?.toCall,pot:d.context?.pot,feedback:d.label,points:d.ratingImpact})),partial:last.decisions.length>6}:null};
 const bytes=()=>new TextEncoder().encode(JSON.stringify({modelContent,privateContent:p})).length;
 while(bytes()>15500&&p.recent.length>1)p.recent.shift();
 while(bytes()>15500&&p.progress.series.length>10)p.progress.series.splice(1,1);
 if(bytes()>15500)modelContent.lastHand=null;
 while(bytes()>15500&&p.recent.length)p.recent.shift();
 window.openai.setWidgetState({modelContent,privateContent:p}).catch(()=>{});
}
function paintTheme(){root.style.setProperty('--table',{green:'#316958',blue:'#355e77',violet:'#63557c'}[theme]);all('[data-theme]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.theme===theme)));q('#fp-difficulty').value=difficulty;q('#fp-mode').value=mode;q('#fp-stakes').value=String(nextStake);q('#fp-depth').value=String(stackDepth);q('#fp-pace').value=pace;q('#fp-odds').checked=showOdds;[...q('#fp-depth').options].forEach(o=>o.textContent=fmt(Number(o.value)*2,nextStake));}
function pendingHandRating(){
 const b=handRatingBasis||{rating:progress.rating,count:progress.count+(progress.puzzleCount||0)};
 const rated=feltRate(b.rating,decisions,b.count);
 return {...rated,basisRating:b.rating,basisCount:b.count,version:'decision-sum-v1',before:progress.rating,after:Math.round((progress.rating+rated.delta)*10)/10};
}
function actionName(a,scale=activeStake,currentBet=0){return a.type==='raise'?((currentBet?'Raise to ':'Bet ')+fmt(a.to,scale)):a.type==='call'?'Call':a.type==='fold'?'Fold':'Check';}
function comparisonDetails(d,scale){
 const m=d.comparison;if(!m)return '';
 const selected=m.alternatives.find(a=>a.id===m.chosen),best=m.alternatives.find(a=>a.id===(m.robustAlternative||m.best));
 return `<div class="fp-coach-takeaway">${esc(d.reason)}</div><div class="fp-small">Estimated return from this decision · future bets included</div><div class="fp-choice-values">${m.alternatives.map(a=>`<div class="fp-choice-value ${a.id===m.chosen?'fp-choice-picked':''}"><span>${actionName(a,scale,d.context.currentBet)}${a.id===m.chosen?' · You':''}</span><strong>${signed(a.ev,scale)}</strong></div>`).join('')}</div><div class="fp-small">${m.status==='costly'?`${actionName(best,scale,d.context.currentBet)} led your choice by about ${fmt(best.ev-selected.ev,scale)} in the central model.`:m.status==='strong'?'Your choice led across the tested range assumptions.':'The estimates overlap or depend on the range assumptions. There is not enough evidence to change points.'}</div><details class="fp-model-method"><summary>How we checked</summary><p class="fp-small">${m.samples} sampled deals per range assumption, ${m.rangeExponents.length} assumptions.${m.refinement?` Large commitment: ${m.refinement.samples} deals per range for an extra comparison with folding or checking.`:''} Every choice uses the same deals and random seeds. Future actions use an approximate continuation policy. Actual opponent cards and future deck are excluded.</p><p class="fp-small">No rake. Model estimates, not GTO or guaranteed profit. The noise estimate does not cover a wrong opponent model. Only a clear disadvantage across every tested range changes points negatively; uncertain comparisons are neutral.</p><p class="fp-small">Your choice: ${signed(selected.ev,scale)}, simulation standard error ${fmt(selected.se,scale)}. ${m.status==='costly'?'Conservative modeled disadvantage: '+fmt(m.robustLoss,scale)+'.':''} Rating points are an experimental product rule, separate from dollars.</p><p class="fp-small"><a href="https://blog.gtowizard.com/equity-realization/" target="_blank" rel="noopener">Why future bets matter</a> · <a href="https://blog.gtowizard.com/10-tips-multiway-pots-in-poker/" target="_blank" rel="noopener">Playing against several ranges</a></p></details>`;
}
function contextDetails(d,scale=activeStake){
 const c=d.context;if(!c)return '';
 const checkedThrough=c.previousStreetCheckedThrough;
 const opening=d.source==='Opening guide';
 const facts=[c.position+' · '+c.order,c.opponents+' opponent'+(c.opponents===1?'':'s'),
 'Preflop · '+c.preflopRaises+' raises · '+c.preflopCalls+' calls','Pot '+fmt(c.pot,scale),c.toCall?'Call '+fmt(c.toCall,scale)+' · '+(c.callPrice*100).toFixed(1)+'% immediate price':'Nothing to call',
 'Your stack '+fmt(c.stack,scale),...c.effective.map(e=>'Against '+esc(game.players[e.seat].name)+' · '+fmt(e.chips,scale)+' effective')];
 if(c.potFraction!==null)facts.push((c.currentBet?'Raise increment':'Bet')+' · '+Math.round(c.potFraction*100)+'% pot'+(c.toCall?' after calling':''));
 const notes=[];
 if(c.position==='BB'&&d.street===0&&!c.raises&&!c.toCall)notes.push('No raise to face. Checking keeps the pot small; raising can build value and reduce the field. The blind is already in the pot. Neither choice earns an automatic grade.');
 if(checkedThrough)notes.push('The previous street checked through. That narrows the action history, but does not prove anyone missed the board.');
 if(d.street>0&&c.opponents>1)notes.push('Multiple opponents can continue. A heads-up recommendation does not settle this spot.');
 if(opening)notes.push('This reference grades the opening choice only. It does not grade the size.');
 return comparisonDetails(d,scale)+`<div class="fp-context-facts">${facts.map(x=>`<span>${x}</span>`).join('')}</div>${d.comparison?'':`<div class="fp-small">${esc(displayReason(d.reason,scale))}</div>`}${notes.map(n=>`<p class="fp-small">${esc(n)}</p>`).join('')}<div class="fp-context-source">${esc(d.source)} · ${d.pending?'Analysis in progress':d.score===null?'No rating grade':'Experimental practice grade'}${Number.isFinite(d.ratingImpact)?' · '+points(d.ratingImpact)+' this choice':''}</div>`;
}
function renderFeedback(){
 const d=lastFeedback,lane=q('#fp-feedback'),key=d?game.handNo+':'+d.actionIndex+':'+(d.pending?'pending':'ready'):'';
 if(key===feedbackKey)return;feedbackKey=key;
 if(!d){lane.replaceChildren();q('#fp-feedback-details').hidden=true;return;}
 const c=d.context,delta=d.ratingImpact||0,graded=d.score!==null&&(d.weight>0||Number.isFinite(d.pointAdjustment));
 const action=d.type==='raise'?(c.currentBet?'Raise to ':'Bet ')+fmt(c.raiseTo):d.type==='call'?'Call '+fmt(c.toCall):d.type==='check'?'Check':'Fold';
 lane.innerHTML=`<button class="fp-feedback-bubble ${delta<0?'fp-feedback-down':delta>0?'fp-feedback-up':''}" aria-expanded="false" aria-controls="fp-feedback-details"><span>${esc(d.label)} <strong>${graded?(delta>0?'↑ ':delta<0?'↓ ':'')+points(delta):d.pending?'…':'Unavailable'}</strong></span><small>${c.position} · ${c.street} · ${action} · ${d.pending?'Comparing choices':'Model · Why?'}</small></button>`;
 const details=q('#fp-feedback-details');details.hidden=true;details.innerHTML=contextDetails(d)+(graded?`<p class="fp-small">${'Settles once when this hand finishes.'} The hand limit is ±8. ${delta===0?(d.comparison?.status==='close'?'Uncertain comparisons are neutral.':'This choice adds no points after the hand limit.'):''}</p>`:'');
 lane.querySelector('button').onclick=e=>{details.hidden=!details.hidden;e.currentTarget.setAttribute('aria-expanded',String(!details.hidden));};
 motion(lane.firstElementChild,[{transform:'translateY(9px) scale(.96)',opacity:0},{transform:'translateY(0) scale(1)',opacity:1}],{duration:280});
}
function recordHand(){
 if(!game.done||game.result.registered||pendingAnalyses)return;
 const h=game.result;h.reviewVersion=4;h.stake=activeStake;h.decisions=decisions.map(x=>({...x}));h.rating=pendingHandRating();h.registered=true;lastRatingEvent={kind:'Hand complete',delta:h.rating.delta};
 progress.rating=h.rating.after;progress.net+=h.net;progress.cash=(progress.cash??0)+h.net*activeStake;progress.count++;progress.covered+=h.rating.covered;progress.decisions+=h.rating.decisions;progress.matched+=h.decisions.filter(d=>d.score!==null&&d.score>0).length;
 const actions=h.actions.filter(a=>a.seat===0),facing=actions.filter(a=>a.facing>0);progress.entries+=Number(actions.some(a=>a.street===0&&['call','raise'].includes(a.type)));progress.facing+=facing.length;progress.calls+=facing.filter(a=>a.type==='call').length;progress.folds+=facing.filter(a=>a.type==='fold').length;
 progress.series.push([progress.count+(progress.puzzleCount||0),progress.rating,progress.cash,h.rating.delta,h.rating.covered,h.rating.decisions,Date.now(),'table',h.number]);if(progress.series.length>120)progress.series.splice(1,1);
 if(game.history.length>60)game.history.shift();save();
}
function render(){
 recordHand();renderLiveRating();renderFeedback();q('#fp-hand-number').textContent='Hand '+game.handNo;q('#fp-stakes-label').textContent=fmt(1)+' / '+fmt(2)+' · Play money';q('#fp-pot-value').textContent=fmt(game.done?game.result.pot:game.pot);potChips();
 q('#fp-wagers').innerHTML=game.done?'':game.players.map((p,i)=>p.street?`<span class="fp-wager fp-wager-${i}" aria-label="${p.name} committed ${fmt(p.street)} this street"><i style="--chip-color:${chipsFor(p.street*activeStake)[0]?.color}"></i>${fmt(p.street)}</span>`:'').join('');

 const boardKey=game.handNo+':'+game.board.join(',');if(boardKey!==lastBoard){const previous=lastBoard.split(':')[0]===String(game.handNo)?lastBoard.split(':')[1].split(',').filter(Boolean).length:0;q('#fp-board').innerHTML=game.board.map(card).join('')+Array.from({length:5-game.board.length},()=>'<div class="fp-card fp-empty" aria-hidden="true"></div>').join('');all('#fp-board .fp-card:not(.fp-empty)').forEach((el,i)=>{if(i>=previous)deal(el,(i-previous)*110);});lastBoard=boardKey;}
 const heroKey=game.handNo+':'+game.players[0].cards.join(',');if(heroKey!==lastHero){q('#fp-hero').innerHTML=game.players[0].cards.map(card).join('');all('#fp-hero .fp-card').forEach((el,i)=>deal(el,160+i*160));lastHero=heroKey;}
 game.players.forEach((p,i)=>{const seat=q('#fp-seat-'+i);seat.classList.toggle('fp-folded',i!==0&&p.folded&&!game.done);seat.classList.toggle('fp-current',!game.done&&game.actor===i);seat.classList.toggle('fp-winner',game.done&&game.result.winners.includes(i));q(`[data-stack="${i}"]`).textContent=fmt(p.stack);const marker=q(`[data-dealer="${i}"]`),role=['D','SB','BB','UTG','HJ','CO'][(i-game.button+6)%6];marker.hidden=false;marker.textContent=role;marker.setAttribute('aria-label',{D:'Dealer button',SB:'Small blind',BB:'Big blind',UTG:'Under the gun',HJ:'Hijack',CO:'Cutoff'}[role]);marker.dataset.tooltip=marker.getAttribute('aria-label');marker.classList.toggle('fp-button-marker',role==='D');if(i){const el=q(`[data-hole="${i}"]`),show=game.done&&!p.folded,html=show?p.cards.map(card).join(''):p.folded?'':backs;if(el.innerHTML!==html){el.innerHTML=html;if(show)[...el.children].forEach((c,j)=>deal(c,j*100));}el.classList.toggle('fp-revealed',show);q(`[data-bubble="${i}"]`).textContent=(/^\d/.test(p.action)?(i===game.smallBlind?'SB ':'BB ')+fmt(Number(p.action)*2):p.action)+(p.action==='Bet'||p.action==='Raise'?' '+fmt([...game.log].reverse().find(a=>a.seat===i)?.to||p.street):'');}});
 q('#fp-board-status').textContent=game.done?(game.result.showdown?FeltPoker.label(Math.max(...game.result.ranks)):'Everyone folded'):['','Flop','Turn','River'][game.street];
 q('#fp-hero-state').textContent=game.players[0].folded?'You · folded':'You';q('#fp-hero').setAttribute('aria-label',game.players[0].folded?'Your folded cards':'Your cards');
 q('#fp-session-net').textContent=signed(progress.cash??progress.net,1)+' · '+progress.count+' hands';q('#fp-live-controls').hidden=game.done||game.players[0].folded;q('#fp-watching').hidden=game.done||!game.players[0].folded;q('#fp-end').hidden=!game.done;

 if(game.done){const r=game.result,rating=r.rating||pendingHandRating();q('#fp-next').disabled=pendingAnalyses>0;q('#fp-end-review').disabled=pendingAnalyses>0;q('#fp-result').textContent=r.payouts[0]>0?(r.winners.length>1?'You take a share · ':'You win · ')+signed(r.net):r.winners.map(i=>game.players[i].name).join(' & ')+' '+(r.winners.length>1?'win':'wins');q('#fp-hand-rating').textContent=pendingAnalyses?'Finishing your hand review…':(rating.covered?points(rating.delta)+' practice Elo':'Rating unchanged')+' · '+rating.covered+' of '+rating.decisions+' choices assessed';turnKey='';animateAction();return;}
 const yourTurn=game.actor===0,l=game.legal();turnKey=game.handNo+':'+game.log.length+':'+game.actor;
 q('#fp-turn').textContent=yourTurn?(l.check?'Your turn · nothing to call':'Your turn · '+fmt(l.call)+' to call'+(showOdds?' · '+Math.round(l.call/(game.pot+l.call)*100)+'% pot odds':'')):game.players[game.actor].name+' is playing';
 for(const id of ['fold','check','call','raise']){q('#fp-'+id).disabled=!yourTurn;q('#fp-'+id).dataset.turn=turnKey;}
 q('#fp-check').hidden=!yourTurn||!l.check;q('#fp-call').hidden=yourTurn&&l.check;q('#fp-fold').hidden=yourTurn&&l.check;
 q('#fp-call').textContent=yourTurn?'Call '+fmt(l.call):'Waiting';q('#fp-raise').textContent=game.bet?'Raise':'Bet';q('#fp-raise').disabled=!yourTurn||!l.raise;q('#fp-sizing').hidden=!yourTurn||!l.raise;
 if(yourTurn&&l.raise){const min=Math.min(l.min,l.max);amount=Math.max(min,Math.min(l.max,amount));const slider=q('#fp-amount');slider.min=min;slider.max=l.max;slider.value=amount;slider.setAttribute('aria-valuetext',fmt(amount));q('#fp-size-value').textContent=fmt(amount);q('#fp-raise').textContent=(game.bet?'Raise to ':'Bet ')+fmt(amount);}
 animateAction();
}
function finishHand(){if(game.done||!game.players[0].folded)return;clearTimeout(timer);let actions=0;while(!game.done&&actions++<500){const a=feltBot(game.observation(),Math.random,activeDifficulty);game.act(a.type,a.to);}render();save();}
q('#fp-finish').onclick=finishHand;
function pump(){clearTimeout(timer);if(screen!=='table'||game.done||game.actor===0)return;timer=setTimeout(()=>{if(screen!=='table'||game.done||game.actor===0)return;const a=feltBot(game.observation(),Math.random,activeDifficulty);game.act(a.type,a.to);amount=game.bet?Math.round(game.bet*2.5):Math.max(2,Math.round(game.pot*.6));render();pump();},pace==='fast'?220:pace==='relaxed'?950:game.players[0].folded?400:620);}
function doHero(type,to,key){
 if(game.done||game.actor!==0||key!==turnKey)return;
 const l=game.legal();if(type==='check'&&!l.check||type==='call'&&l.check){render();return;}
 handRatingBasis??={rating:progress.rating,count:progress.count+(progress.puzzleCount||0)};
 const snapshot=coachSnapshot(game),chosen={type,to},index=decisions.length,actionIndex=game.log.length,seed=game.handNo*7919+actionIndex*97;
 const assessment={street:game.street,type,actionIndex,pending:true,score:null,weight:0,label:'Reading the hand',reason:'Comparing this choice with legal alternatives, including future betting.',source:'Continuation model',context:feltDecisionContext(snapshot.o,chosen)};
 game.act(type,to);decisions.push(assessment);pendingAnalyses++;lastFeedback=assessment;
 amount=game.bet?Math.round(game.bet*2.5):Math.max(2,Math.round(game.pot*.6));render();save();pump();
 const difficultyAtChoice=activeDifficulty;
 analysisQueue=analysisQueue.then(()=>coachSolveAsync(snapshot,chosen,seed,{difficulty:difficultyAtChoice})).then(model=>{
  decisions[index]={...coachAssessment(snapshot,chosen,model),actionIndex};
 }).catch(error=>{
  decisions[index]={...assessment,pending:false,label:'Analysis unavailable',reason:'This comparison could not finish. No rating penalty was applied.'};console.error('Poker analysis failed:',error.message);
 }).finally(()=>{
  pendingAnalyses--;let previous=0;const b=handRatingBasis;
  decisions.forEach((d,i)=>{const delta=feltRate(b.rating,decisions.slice(0,i+1),b.count).delta;d.ratingImpact=Math.round((delta-previous)*10)/10;previous=delta;});
  lastFeedback=decisions.at(-1);render();if(screen==='review')renderReview();save();
 });
}
for(const type of ['fold','check','call','raise'])q('#fp-'+type).onclick=e=>doHero(type,type==='raise'?Number(q('#fp-amount').value):undefined,e.currentTarget.dataset.turn);
q('#fp-amount').oninput=e=>{amount=Number(e.target.value);e.target.setAttribute('aria-valuetext',fmt(amount));q('#fp-size-value').textContent=fmt(amount);q('#fp-raise').textContent=(game.bet?'Raise to ':'Bet ')+fmt(amount);};
all('[data-size]').forEach(b=>b.onclick=()=>{const l=game.legal();if(game.actor!==0||!l?.raise)return;amount=b.dataset.size==='all'?l.max:Math.min(l.max,Math.max(l.min,game.bet+Math.round((game.pot+l.call)*(b.dataset.size==='half'?.5:1))));render();});
function configureHand(){activeStake=nextStake;activeDifficulty=difficulty;if(activeDepth!==stackDepth){game.players.forEach(p=>p.stack=stackDepth*2);activeDepth=stackDepth;}game.buyIn=stackDepth*2;}
q('#fp-next').onclick=()=>{if(!game.done||pendingAnalyses)return;decisions=[];lastFeedback=null;handRatingBasis=null;q('#fp-effects').replaceChildren();configureHand();game.newHand(mode);amount=5;render();pump();save();};
function changeScreen(next){screen=next;all('[data-page]').forEach(p=>p.hidden=p.dataset.page!==screen);all('[data-screen]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.screen===screen)));clearTimeout(timer);if(screen==='review'){renderReview();renderLiveRating();}else if(screen==='daily')renderDaily();else{render();pump();}save();}
all('[data-screen]').forEach(b=>b.onclick=()=>b.dataset.screen==='daily'?openDaily():changeScreen(b.dataset.screen));all('[data-back]').forEach(b=>b.onclick=()=>changeScreen('table'));q('#fp-end-review').onclick=()=>{replay=game.result.number;replayStep=0;changeScreen('review');};
all('[data-theme]').forEach(b=>b.onclick=()=>{theme=b.dataset.theme;paintTheme();save();});q('#fp-difficulty').onchange=e=>{difficulty=e.target.value;save();};q('#fp-mode').onchange=e=>{mode=e.target.value;save();};q('#fp-about-button').onclick=()=>{const hide=!q('#fp-about').hidden;q('#fp-about').hidden=hide;q('#fp-about-button').setAttribute('aria-expanded',String(!hide));};
q('#fp-stakes').onchange=e=>{nextStake=Number(e.target.value);paintTheme();save();};q('#fp-depth').onchange=e=>{stackDepth=Number(e.target.value);save();};q('#fp-pace').onchange=e=>{pace=e.target.value;save();};q('#fp-odds').onchange=e=>{showOdds=e.target.checked;render();save();};
all('[data-chart]').forEach(b=>b.onclick=()=>{chart=b.dataset.chart;renderChart();});
function selectHand(n){replay=n;replayStep=0;renderReplay();renderHandList();q('#fp-chart-note').textContent='Hand #'+n+' selected below.';}
function bindHands(){all('[data-hand]').forEach(b=>b.onclick=()=>selectHand(Number(b.dataset.hand)));}
function renderChart(){
 const svg=q('#fp-chart'),w=Math.max(260,svg.getBoundingClientRect().width),h=185,left=chart==='rating'?43:Math.min(82,32+String(Math.max(1,...progress.series.map(d=>Math.abs(d[2])))).length*7),right=17,top=18,bottom=28;
 svg.setAttribute('viewBox',`0 0 ${w} ${h}`);all('[data-chart]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.chart===chart)));
 const rounds=progress.count+(progress.puzzleCount||0),data=[[0,1000,0,0,0,0,0],...progress.series],index=chart==='rating'?1:2,values=data.map(d=>chart==='rating'?d[1]:d[2]),min=Math.min(...values),max=Math.max(...values),pad=Math.max(chart==='rating'?8:2,(max-min)*.2),lo=min-pad,hi=max+pad;
 const x=n=>left+n/Math.max(1,rounds)*(w-left-right),y=v=>top+(hi-v)/(hi-lo)*(h-top-bottom);
 const ticks=[lo,(lo+hi)/2,hi],path=data.map((d,i)=>(i?'L':'M')+x(d[0]).toFixed(1)+','+y(values[i]).toFixed(1)).join(' ');
 svg.innerHTML=`<title>${chart==='rating'?'Experimental practice rating':'Cumulative result in play dollars'} over ${rounds} completed hands and daily decisions</title>`+ticks.map(v=>`<line class="fp-grid" x1="${left}" x2="${w-right}" y1="${y(v)}" y2="${y(v)}"/><text x="${left-9}" y="${y(v)+4}" text-anchor="end">${chart==='rating'?Math.round(v):dollars(Math.round(v))}</text>`).join('')+`<text x="${left}" y="${h-4}">Start</text><text x="${w-right}" y="${h-4}" text-anchor="end">Round ${rounds}</text><path class="fp-curve" d="${path}"/>`+data.map((d,i)=>`<circle class="fp-chart-point" cx="${x(d[0])}" cy="${y(values[i])}" r="${i===data.length-1?4:2.5}" data-tooltip="${d[0]?(d[7]==='daily'?'Daily '+d[8]:'Hand '+(d[8]||d[0])):'Start'}: ${chart==='rating'?values[i]+' practice Elo':dollars(values[i])}"/>`).join('');
 q('#fp-chart-note').textContent=chart==='rating'?progress.covered+' table choices · '+(progress.puzzleCount||0)+' daily hands · results do not affect rating.':'Actual results. A winning hand is not always a well-played hand.';
}
function bestDecision(h){return h.decisions.find(d=>d.score===0)||h.decisions.find(d=>d.score===1)||h.decisions.find(d=>d.source!=='Unrated')||h.decisions[0];}
function renderHandList(){q('#fp-handlist').innerHTML=[...game.history].filter(h=>h.registered).reverse().slice(0,20).map(h=>{const d=bestDecision(h);return `<button class="fp-handrow" data-hand="${h.number}" aria-pressed="${replay===h.number}"><span class="fp-cards">${h.hero.map(card).join('')}</span><span><div class="fp-handrow-label">${esc(d?.label||'Hand saved')}</div><span class="fp-small">#${h.number} · ${h.rating.covered}/${h.rating.decisions} assessed · ${signed(h.net,h.stake||1)}</span></span><span class="fp-handrow-end ${h.rating.delta>0?'fp-positive':h.rating.delta<0?'fp-negative':''}">${h.rating.delta?points(h.rating.delta):'—'}<div class="fp-small">${h.rating.covered?'Elo':'unrated'}</div></span></button>`;}).join('');bindHands();}
function renderReview(){
 const hasProgress=progress.count+(progress.puzzleCount||0)>0;q('#fp-empty-review').hidden=hasProgress;q('#fp-review-content').hidden=!hasProgress;if(!hasProgress)return;
 q('#fp-review-total').textContent=progress.rating.toLocaleString('en-US');q('#fp-review-meta').textContent=progress.count+(progress.count===1?' hand':' hands')+' · '+(progress.puzzleCount||0)+' daily · provisional';q('#fp-rating-change').textContent=points(progress.rating-1000)+' from start';
 const goal=Math.max(1200,Math.ceil((progress.rating+1)/200)*200),base=goal-200;q('#fp-race-label').textContent='Your next milestone';q('#fp-race-next').textContent=goal.toLocaleString('en-US');q('#fp-race-fill').style.width=Math.max(0,Math.min(100,(progress.rating-base)/200*100))+'%';
 q('#fp-patterns').innerHTML=[['Entered pots',progress.entries,progress.count],['Called bets',progress.calls,progress.facing],['No flagged loss',progress.matched,progress.covered]].map(([label,n,d])=>`<div><div class="fp-small">${label}</div><div class="fp-pattern-value">${d?Math.round(n/d*100)+'%':'—'}</div><div class="fp-track"><span style="width:${d?n/d*100:0}%"></span></div><div class="fp-small" style="margin-top:7px">${n} of ${d}</div></div>`).join('');
 const assessed=game.history.filter(h=>h.registered).flatMap(h=>h.decisions).filter(d=>d.comparison),costly=assessed.filter(d=>d.comparison.status==='costly');
 const tags={};for(const d of costly)tags[d.lesson]=(tags[d.lesson]||0)+1;
 const focus=Object.entries(tags).sort((a,b)=>b[1]-a[1])[0],lessons={sizing:'Compare a smaller size before committing.',price:'Check the price before continuing.', 'pot-control':'Compare checking before growing the pot.',continuing:'Look for calls you can profitably continue with.',pressure:'Compare a bet before taking the passive line.'};
 q('#fp-insight').textContent=focus?`${focus[1]>=3?'Next session':'A hand to revisit'}: ${lessons[focus[0]]||'Review the repeated decisions below.'} ${focus[1]} recent model comparisons flagged this.`:assessed.length?'No repeated costly pattern yet. Uncertain comparisons stay neutral.':'Your next hands will compare choices on every street.';

 const wins=game.history.filter(h=>h.registered&&h.net>0).sort((a,b)=>b.net*(b.stake||1)-a.net*(a.stake||1)),losses=game.history.filter(h=>h.registered&&h.net<0).sort((a,b)=>a.net*(a.stake||1)-b.net*(b.stake||1));
 q('#fp-highlights').innerHTML=[[wins[0],'Biggest win'],[losses[0],'Biggest loss']].filter(x=>x[0]).map(([h,label])=>`<button class="fp-highlight" data-hand="${h.number}"><span class="fp-small">${label}</span><strong>${signed(h.net,h.stake||1)}</strong><span class="fp-small">Hand #${h.number} · ${h.rating.delta?points(h.rating.delta)+' Elo':'rating unchanged'}</span></button>`).join('');
 q('#fp-daily-history').innerHTML=Object.entries(dailyLedger.days).sort((a,b)=>b[0].localeCompare(a[0])).map(([date,answers])=>`<button class="fp-text-button" data-daily-date="${date}"><span>Daily · ${date} · ${answers.length}/3</span><strong>${points(answers.reduce((n,a)=>n+a.delta,0))} Elo</strong></button>`).join('');all('[data-daily-date]').forEach(b=>b.onclick=()=>openDaily(b.dataset.dailyDate,0));
 renderChart();renderHandList();renderReplay();
}
function renderReplay(){
 const h=game.history.find(h=>h.registered&&h.number===replay),el=q('#fp-replay');el.hidden=!h;if(!h)return;
 replayStep=Math.max(0,Math.min(replayStep,h.decisions.length-1));const focus=h.decisions[replayStep],action=focus?h.actions[focus.actionIndex]:null,visibleBoard=focus?h.board.slice(0,focus.street===0?0:focus.street+2):h.board;
 el.innerHTML=`<div class="fp-replay-head"><span>Hand #${h.number} · ${points(h.rating.delta)} Elo</span><button class="fp-text-button" id="fp-close-replay">Close</button></div><div class="fp-replay-cards"><div class="fp-cards">${h.hero.map(card).join('')}</div><div class="fp-cards">${visibleBoard.map(card).join('')||'<span class="fp-small">Before the flop</span>'}</div></div>${focus?`<div class="fp-replay-steps"><button class="fp-text-button" id="fp-prev-choice" ${replayStep===0?'disabled':''}>Previous</button><span class="fp-small">Decision ${replayStep+1} / ${h.decisions.length}</span><button class="fp-text-button" id="fp-next-choice" ${replayStep===h.decisions.length-1?'disabled':''}>Next</button></div><div class="fp-replay-context"><span>Pot <strong>${fmt(action?.pot||0,h.stake||1)}</strong></span><span>To call <strong>${fmt(action?.facing||0,h.stake||1)}</strong></span></div>`:''}<div class="fp-small">${h.reviewVersion<2&&h.actions.some(a=>a.seat===0&&a.label==='All in')?'Recorded before all-in evaluation was added. ':''}${h.rating.before} → ${h.rating.after} · ${h.rating.covered} of ${h.rating.decisions} decisions assessed</div>`+h.decisions.slice(replayStep,replayStep+1).map(d=>{const a=h.actions[d.actionIndex];return `<div class="fp-review-decision"><span class="fp-decision-dot ${d.score===1?'fp-positive':d.score===0?'fp-negative':''}">${d.score===1?'✓':d.score===0?'!':'·'}</span><div><div class="fp-decision-title">${['Preflop','Flop','Turn','River'][d.street]} · ${esc(a?.label||d.type)}${a?.paid?' '+fmt(a.type==='raise'?a.to:a.paid,h.stake||1):''} · ${esc(d.label)}</div><div class="fp-small">${esc(displayReason(d.reason,h.stake||1))}</div>${d.context?`<details class="fp-context-review"><summary>Position and reasoning</summary>${contextDetails(d,h.stake||1)}</details>`:''}${d.estimate?`<div class="fp-ev-comparison"><span>Fold <strong>$0</strong></span><span>All in <strong class="${d.estimate.ev<0?'fp-negative':'fp-positive'}">${signed(d.estimate.ev,h.stake||1)}</strong></span><span>Risk <strong>${fmt(d.estimate.risk,h.stake||1)}</strong></span></div>`:''}<div class="fp-small" style="margin-top:4px">${esc(d.source)}${d.weight?' · contributes to this hand’s rating':''}</div></div></div>`;}).join('')+`<details><summary class="fp-small" style="margin-top:15px">All actions</summary>`+[0,1,2,3].map(st=>{const actions=h.actions.filter(a=>a.street===st);if(!actions.length)return '';return `<div class="fp-log-street">${['Preflop','Flop','Turn','River'][st]}</div><div class="fp-action-log">${actions.map(a=>`<span class="fp-action-pill ${a.seat===0?'hero':''}">${game.players[a.seat].name} · ${esc(a.label)}${a.paid?' '+fmt(a.type==='raise'?a.to:a.paid,h.stake||1):''}</span>`).join('')}</div>`;}).join('')+'</details>';
 if(focus){q('#fp-prev-choice').onclick=()=>{replayStep--;renderReplay();};q('#fp-next-choice').onclick=()=>{replayStep++;renderReplay();};}
 q('#fp-close-replay').onclick=()=>{replay=null;renderReplay();renderHandList();};
}
/* DAILY_UI_SLOT */
function restore(state){
 const p=state?.privateContent;if(!p||![2,3].includes(p.version))return;
 if(['violet','green','blue'].includes(p.theme))theme=p.theme;if(['Casual','Regular','Tough'].includes(p.difficulty))difficulty=p.difficulty;if(['practice','classic'].includes(p.mode))mode=p.mode;
 if([1,2,5].includes(p.nextStake))nextStake=p.nextStake;if([50,100,200].includes(p.stackDepth))stackDepth=p.stackDepth;if(['fast','normal','relaxed'].includes(p.pace))pace=p.pace;showOdds=p.showOdds===true;
 if(p.version===3&&p.progress&&Number.isFinite(p.progress.rating)&&Array.isArray(p.progress.series)){
  progress={...progress,...p.progress};progress.cash??=progress.net;game.history=(p.recent||[]).map(unpack);game.handNo=progress.count;if(!game.done)game.handNo++;
 }
 if(p.dailyLedger?.version===1&&p.dailyLedger.days&&typeof p.dailyLedger.days==='object')dailyLedger=p.dailyLedger;if(p.lastRatingEvent)lastRatingEvent=p.lastRatingEvent;
 paintTheme();
}
restore(window.openai?.widgetState);window.addEventListener('openai:set_globals',e=>{if(touched)return;restore(e.detail?.globals?.widgetState);render();if(screen==='review')renderReview();});
if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{if(screen==='review'&&(progress.count+(progress.puzzleCount||0)))renderChart();}).observe(q('#fp-review-content'));
q('#fp-chip-legend').innerHTML=chipDenominations.map(([v,c])=>`<span><i style="background:${c}"></i>${dollars(v)}</span>`).join('');paintTheme();configureHand();game.button=(2+progress.count)%6;game.newHand(mode);render();pump();
})();
