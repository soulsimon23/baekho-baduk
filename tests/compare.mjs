// Optional regression sample, NOT a rating. Fixed openings, both colors.
// Korean board estimate only: no manual dead-stone removal. An unfinished game
// has no result. Wall-clock cutoffs can change choices on another device.
import {newGame,tryMove,passTurn,scoreGame} from '../go-core.mjs';
import {pickMove} from '../ai.mjs';
import assert from 'node:assert/strict';
const level=Number(process.argv[2]||15);
assert(Number.isInteger(level)&&level>=11&&level<=15);
for(const opening of [[20,60],[40,24]]){
  for(const color of [1,-1]){
    let s=newGame({size:9});
    for(const p of opening)s=tryMove(s,p);
    const reads=[];
    while(s.passes<2&&s.moveNumber<160){
      const isNew=s.turn===color;
      const m=pickMove(s,isNew?level:10);
      if(isNew&&!m.pass)reads.push(m.depth);
      s=m.pass?passTurn(s):tryMove(s,m.point);
      assert(s);
    }
    const score=scoreGame(s);
    console.log(JSON.stringify({opening,level,color:color===1?'black':'white',moves:s.moveNumber,
      reachedTwoPasses:s.passes===2,estimatedLead:s.passes===2?(score.black-score.white)*color:null,
      captures:s.captures,maxDepth:Math.max(...reads)}));
  }
}
