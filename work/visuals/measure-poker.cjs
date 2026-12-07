const fs=require('node:fs'),assert=require('node:assert/strict');
const {FeltPoker}=require('./poker-engine.js'),{feltBot,feltRng}=require('./poker-intelligence.js');
const report={scope:'Seeded all-bot Regular-policy simulation, not human performance or a GTO benchmark',seed:618,handsPerMode:300,modes:[]};
for(const mode of ['classic','practice']){const rng=feltRng(report.seed),g=new FeltPoker(rng),streets=[0,0,0,0],actions={};for(let n=0;n<report.handsPerMode;n++){g.newHand(mode);let guard=0;while(!g.done){assert(++guard<400);const st=g.street,a=feltBot(g.observation(),rng);g.act(a.type,a.to);actions[a.type]=(actions[a.type]||0)+1;}for(let st=0;st<4;st++)if(g.result.actions.some(a=>a.street===st))streets[st]++;assert.equal(g.result.players.reduce((s,p)=>s+p.net,0),0);}
// Independent recount from saved action histories; counts actual decisions, not automatic runouts.
const recount=[0,1,2,3].map(st=>g.history.filter(h=>new Set(h.actions.map(a=>a.street)).has(st)).length);assert.deepEqual(streets,recount);
report.modes.push({mode,hands:g.history.length,handsWithDecisions:{preflop:streets[0],flop:streets[1],turn:streets[2],river:streets[3]},percentWithDecisions:streets.map(n=>Math.round(n/report.handsPerMode*1000)/10),actions});}
fs.writeFileSync(require('node:path').join(__dirname,'../../outputs/Poker-playability-check.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
