// Inside the main UI closure. The ledger and rating snapshot are saved atomically.
function renderLiveRating(){
 const pending=screen==='table'&&(!game.done||pendingAnalyses)&&decisions.length?pendingHandRating():null;
 const last=screen==='table'&&game.done?{delta:game.result.rating?.delta??pendingHandRating().delta,kind:pendingAnalyses?'Reviewing hand':'Hand complete'}:screen==='daily'&&lastRatingEvent?.kind==='Daily'?lastRatingEvent:null;
 const delta=pending?.delta??last?.delta??0,value=pending?.after??progress.rating,el=q('#fp-live-value'),old=el.dataset.value;
 el.textContent=value.toLocaleString('en-US');el.dataset.value=String(value);
 if(old&&old!==String(value))motion(el,[{transform:'translateY(5px)',opacity:.4},{transform:'translateY(0)',opacity:1}],{duration:240});
 const chip=q('#fp-live-delta');chip.textContent=delta?points(delta)+(pending?' pending':' Elo'):pending?'No change':last?'No change':'Provisional';chip.className='fp-live-delta '+(delta>0?'fp-positive':delta<0?'fp-negative':'');
 q('#fp-live-note').textContent=screen==='table'?(game.done?(pendingAnalyses?'Finishing hand review':'Hand complete'):lastFeedback?lastFeedback.pending?'Comparing your choices':lastFeedback.score===null?'Analysis unavailable':lastFeedback.label:'Your decisions move your rating'):screen==='daily'?'First daily attempts count 3×':'Decision quality, not winnings';
 const goal=Math.max(1200,Math.ceil((value+1)/200)*200);q('#fp-live-goal').textContent=goal.toLocaleString('en-US');q('#fp-live-fill').style.width=Math.max(0,Math.min(100,(value-(goal-200))/200*100))+'%';
 q('#fp-daily-entry').textContent=(dailyLedger.days[dailyDate()]?.length===3?'Daily complete':'Daily · 3× Elo');
 q('#fp-header-rating').textContent=value.toLocaleString('en-US')+' practice';
}
function openDaily(date=dailyDate(),index){
 dailyViewingDate=date;const answered=dailyLedger.days[date]?.length||0;dailyIndex=index??Math.min(2,answered);changeScreen('daily');
}
function renderDaily(){
 if(!dailyViewingDate)dailyViewingDate=dailyDate();const date=dailyViewingDate,set=dailySet(date),answers=dailyLedger.days[date]||[],p=set[dailyIndex],a=answers[dailyIndex],solved=a?dailySolve(p):null,expired=date!==dailyDate()||dailyLedger.latest&&date<dailyLedger.latest;
 const shownRange=p.range.map(t=>t.length===4?t.slice(0,2).replace(/[shdc]/g,s=>suits['shdc'.indexOf(s)])+' '+t.slice(2).replace(/[shdc]/g,s=>suits['shdc'.indexOf(s)]):t).join(' · ');
 q('#fp-daily-content').innerHTML=`<div class="fp-daily-heading"><span>Daily three <b class="fp-daily-multiplier">3×</b></span><span class="fp-small">${esc(date)} · ${answers.length}/3</span></div>
 <div class="fp-daily-dots">${set.map((x,i)=>`<button class="fp-round ${answers[i]?.score===1?'fp-round-good':answers[i]?'fp-round-miss':''}" data-round="${i}" aria-label="Hand ${i+1}${answers[i]?' completed':''}" aria-pressed="${i===dailyIndex}" ${i>answers.length?'disabled':''}>${i+1}</button>`).join('')}<span class="fp-small">First attempt · 3× gains and losses</span></div>
 <div class="fp-puzzle-table">
 <div class="fp-puzzle-villain"><div class="fp-avatar fp-av-3" aria-hidden="true"></div><span>Jules</span><span class="fp-puzzle-shove">All in ${dollars(p.call)}</span></div>
 <div class="fp-puzzle-board"><div class="fp-puzzle-pot">Pot ${dollars(p.pot)}</div><div class="fp-cards">${p.board.map(card).join('')}</div><span class="fp-small">River · four players folded</span></div>
 <div class="fp-puzzle-hero"><div class="fp-hero-cards">${p.hero.map(card).join('')}</div><span>You · ${dollars(p.call)} left</span></div>
 </div>
 <div class="fp-daily-range"><span class="fp-small">Jules can have</span><div>${esc(shownRange)}</div><span class="fp-small">Every available combination equally likely.</span></div>
 ${a?`<div class="fp-daily-answer" aria-live="polite"><div class="fp-daily-answer-top"><strong>${a.score?(a.choice==='call'?'Good call':'Good fold'):(a.choice==='call'?'Folding was stronger':'Calling was stronger')}</strong><strong class="${a.delta>0?'fp-positive':a.delta<0?'fp-negative':''}">${points(a.delta)} Elo</strong></div><div class="fp-small">${a.before} → ${a.after} · ${points(a.baseDelta)} × 3 · saved</div><div class="fp-ev-comparison"><span>Fold <strong>$0</strong></span><span>Call <strong class="${solved.callEV<0?'fp-negative':'fp-positive'}">${signed(solved.callEV,1)}</strong></span></div><p>${esc(p.lesson)}</p><details><summary>See the calculation</summary><p>${solved.wins} winning combinations, ${solved.ties} ties out of ${solved.total}. Your share: ${(solved.equity*100).toFixed(1)}%. Calling needs ${(solved.price*100).toFixed(1)}%. These values are exact for the stated range, not a GTO solution.</p></details></div>`:`<div class="fp-daily-prompt">${dollars(p.call)} to call. What’s your move?</div><div class="fp-actions fp-daily-actions"><button class="fp-action" data-daily-choice="fold" ${expired?'disabled':''}>Fold</button><button class="fp-action fp-call" data-daily-choice="call" ${expired?'disabled':''}>Call ${dollars(p.call)}</button></div>`}
 <div class="fp-daily-bottom">${expired?'<button class="fp-action fp-call" id="fp-today">Open today’s hands</button>':a&&dailyIndex<2?'<button class="fp-action fp-call" id="fp-daily-next">Next hand</button>':answers.length===3?`<div><strong>${points(answers.reduce((n,x)=>n+x.delta,0))} Elo today</strong><div class="fp-small">All three saved. A new set at midnight Chicago time.</div></div><button class="fp-text-button" id="fp-daily-back">Back to table</button>`:'<span class="fp-small">No hints until you choose. Review as often as you like.</span>'}</div>`;
 all('[data-round]').forEach(b=>b.onclick=()=>{dailyIndex=Number(b.dataset.round);renderDaily();});
 all('[data-daily-choice]').forEach(b=>b.onclick=()=>answerDaily(b.dataset.dailyChoice));
 if(q('#fp-daily-next'))q('#fp-daily-next').onclick=()=>{dailyIndex++;renderDaily();};
 if(q('#fp-today'))q('#fp-today').onclick=()=>openDaily();
 if(q('#fp-daily-back'))q('#fp-daily-back').onclick=()=>changeScreen('table');
 renderLiveRating();
}
function answerDaily(choice){
 const claim=dailyClaim(dailyLedger,dailyViewingDate,dailyIndex,choice,progress.rating,progress.count+(progress.puzzleCount||0));
 if(!claim.ok){renderDaily();return;}
 dailyLedger=claim.ledger;progress.rating=claim.attempt.after;progress.puzzleCount=(progress.puzzleCount||0)+1;
 lastRatingEvent={kind:'Daily',delta:claim.attempt.delta};
 progress.series.push([progress.count+progress.puzzleCount,progress.rating,progress.cash??progress.net,claim.attempt.delta,1,1,Date.now(),'daily',dailyViewingDate+' / '+(dailyIndex+1)]);if(progress.series.length>120)progress.series.splice(1,1);
 save();renderDaily();motion(q('.fp-daily-answer'),[{opacity:.3,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],{duration:260});
}
q('#fp-daily-entry').onclick=()=>openDaily();
