import assert from 'node:assert/strict';
import {BLACK,WHITE,newGame,tryMove,passTurn,groupAt} from '../go-core.mjs';
import {pickMove} from '../ai.mjs';
const p=(x,y,n=9)=>y*n+x;
// A one-stone enemy group in atari: highest difficulty takes the stone.
let g=newGame({size:9,level:10});
g.turn=BLACK;g.moveNumber=4;g.board[p(4,4)]=WHITE;
for(const [x,y] of [[3,4],[4,3],[5,4]])g.board[p(x,y)]=BLACK;
for(const level of [8,9,10]){
  const m=pickMove(g,level,()=>0.5);
  assert.equal(m.point,p(4,5),`level ${level} takes enemy stone in atari`);
  assert.equal(tryMove(g,m.point).captures.black,1);
  assert(Number.isFinite(m.elapsedMs));
  assert(m.searched>0);
}
// A friendly group in atari: save the stone when an escape exists.
g=newGame({size:9,level:10});g.turn=BLACK;g.moveNumber=4;g.board[p(4,4)]=BLACK;
for(const [x,y] of [[3,4],[4,3],[5,4]])g.board[p(x,y)]=WHITE;
for(const level of [8,9,10]){
  const m=pickMove(g,level,()=>0.5);
  assert.equal(m.point,p(4,5),`level ${level} rescues group in atari`);
  assert(groupAt(tryMove(g,m.point).board,9,p(4,4)).liberties.length>=2);
}
// Do not invade a true, enclosed single-point eye without tactical benefit.
g=newGame({size:9,level:10});g.turn=BLACK;
for(const [x,y] of [[3,4],[5,4],[4,3],[4,5],[3,3],[5,3],[3,5],[5,5]])g.board[p(x,y)]=BLACK;
for(const level of [5,8,9,10]){
  const m=pickMove(g,level,()=>0.5);
  assert.notEqual(m.point,p(4,4),`level ${level} avoids filling an eye`);
}
// Nontrivial games: AI always produces legal moves and on-board state changes.
for(const n of [9,13,19]){
  let s=newGame({size:n,level:10});
  for(let turn=0;turn<Math.min(65,n*n-2);turn++){
    const level=turn%3===0?10:turn%3===1?9:5;
    const m=pickMove(s,level,()=>0.5);
    if(m.pass){s=passTurn(s);break;}
    const next=tryMove(s,m.point);
    assert(next,`legal ${n}x${n} move number ${turn} level ${level}`);
    assert.equal(next.board.length,n*n);
    s=next;
  }
}
console.log('AI v1.1: tactical capture, atari escape, eye protection, 9/13/19 legal playouts passed');
