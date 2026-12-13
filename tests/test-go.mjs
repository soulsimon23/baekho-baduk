import assert from 'node:assert/strict';
import {BLACK,WHITE,newGame,handicapPoints,tryMove,passTurn,scoreGame,groupAt,toSGF} from '../go-core.mjs';
import {pickMove} from '../ai.mjs';
const point=(x,y,n=9)=>y*n+x;
for(const n of [9,13,19]){
 for(let h=0;h<=9;h++){
  const s=newGame({size:n,handicap:h,level:10,humanColor:WHITE});
  assert.equal(s.board.filter(x=>x===BLACK).length,h<2?0:h);
  assert.equal(s.turn,h>=2?WHITE:BLACK);
  assert.equal(s.komi,h===0?6.5:0.5);
  assert.equal(new Set(handicapPoints(n,h)).size,h<2?0:h);
  assert.equal(s.board.length,n*n);
 }
}
let s=newGame({size:9});
for(const [x,y] of [[4,3],[3,4],[5,4]])s.board[point(x,y)]=BLACK;
s.board[point(4,4)]=WHITE;
let next=tryMove(s,point(4,5));
assert(next);assert.equal(next.board[point(4,4)],0);assert.equal(next.captures.black,1);
assert.equal(next.turn,WHITE);
assert.equal(tryMove({...next,turn:BLACK},point(4,5)),null);
// Suicide is illegal
s=newGame({size:9});s.turn=WHITE;
for(const [x,y] of [[4,3],[3,4],[5,4],[4,5]])s.board[point(x,y)]=BLACK;
assert.equal(tryMove(s,point(4,4)),null);
// Ko: capture one white stone; immediate recapture is forbidden.
s=newGame({size:9});
for(const [x,y] of [[0,1],[1,0],[2,1]])s.board[point(x,y)]=BLACK;
for(const [x,y] of [[1,1],[0,2],[2,2],[1,3]])s.board[point(x,y)]=WHITE;
next=tryMove(s,point(1,2));assert(next);assert.equal(next.ko,point(1,1));
assert.equal(tryMove(next,point(1,1)),null);
// Two consecutive passes are detectable.
s=newGame({size:9});s=passTurn(s);assert.equal(s.passes,1);s=passTurn(s);assert.equal(s.passes,2);
// Korean territory scoring uses captured prisoners plus territory, not occupied stones.
s=newGame({size:9});s.captures={black:3,white:1};
let scored=scoreGame(s);
assert.equal(scored.black,3);assert.equal(scored.white,7.5);assert.equal(scored.blackTerritory,0);
s.board[point(3,3)]=WHITE;
scored=scoreGame(s,[point(3,3)]);
assert.equal(scored.blackPrisoners,4);
assert.equal(scored.black,4);
// Undo snapshots can be used unchanged; SGF contains Korean rules.
s=newGame({size:19,handicap:4});next=tryMove(s,point(9,9,19));
assert(next);assert.equal(s.board[point(9,9,19)],0);
assert.match(toSGF(next),/RU\[Korean\]/);assert.match(toSGF(next),/AB\[/);
// Every AI level produces an ordinary legal move on a fresh board.
for(const n of [9,13,19]) for(const level of [1,3,5,8,10]){
  s=newGame({size:n,level});
  const m=pickMove(s,level);assert(Number.isInteger(m.point),`AI level ${level} ${n} board`);
  assert(tryMove(s,m.point));
}
console.log('All 47 rule / handicap / scoring / AI scenarios passed');
