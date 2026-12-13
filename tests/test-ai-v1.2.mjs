import assert from 'node:assert/strict';
import {newGame,tryMove,passTurn,toSGF,groupAt} from '../go-core.mjs';
import {EXPERT,MAX_LEVEL} from '../levels.mjs';
import {pickMove} from '../ai.mjs';
import {ladderCaught} from '../expert.mjs';
const levels=Object.keys(EXPERT).map(Number);
assert.deepEqual(levels,[11,12,13,14,15]);
assert.equal(MAX_LEVEL,15);
assert.equal(newGame({level:22}).level,15);
assert.equal(newGame({level:'11'}).level,11);
assert.equal(newGame({level:-1}).level,1);
assert.equal(newGame().level,5);
function position(black,white,turn=1){
  const s=newGame({size:9});s.turn=turn;s.moveNumber=black.length+white.length;
  for(const p of black)s.board[p]=1;
  for(const p of white)s.board[p]=-1;
  return s;
}
const rescue=position([40],[39,41,31]),capture=position([39,41,31],[40]);
const snap=position([2,9],[0,3,10,11]);
assert.equal(tryMove(tryMove(snap,1),0).captures.white,2);
const eye=position([30,31,32,39,41,48,49,50],[]);
const ko=tryMove(position([9,1,11],[10,18,20,28]),19);
assert.equal(ko.ko,10);
const ladder=position([20],[19,11,21,28]);
const broken=position([20,59],[19,11,21,28]);
assert.equal(ladderCaught(ladder,20,16),false);
assert.equal(ladderCaught(ladder,20,24),true);
assert.equal(ladderCaught(broken,20,68),false);
for(const size of [9,13,19]){
  const s=newGame({size}),p=size*2+2;
  s.board[p]=1;
  for(const q of [p-1,p-size,p+1,p+size-1])s.board[q]=-1;
  assert(ladderCaught(s,p,EXPERT[15].ladder));
  s.board[6*size+5]=1;
  assert(!ladderCaught(s,p,EXPERT[15].ladder));
}
const finished=newGame({size:9});
finished.board.fill(1);finished.board[20]=finished.board[60]=0;
for(const level of levels){
  const cfg=EXPERT[level];
  assert.equal(pickMove(capture,level).point,49,'capture');
  assert.equal(pickMove(rescue,level).point,49,'escape');
  assert.notEqual(pickMove(snap,level).point,1,'avoid snapback');
  assert.notEqual(pickMove(eye,level).point,40,'protect eye');
  assert.notEqual(pickMove(ko,level).point,10,'ko');
  assert(pickMove(finished,level).pass,'two eyes are left intact');
  const m=pickMove(ladder,level);
  assert(m.ladderNodes>0);
  if(level>=13)assert.notEqual(m.point,29,'avoid chasing a lost ladder');
  assert.equal(m.strength,level);
  assert(m.depth>0&&m.depth<=cfg.depth);
  assert(m.iterations>0&&m.iterations<=cfg.nodes);
  assert(m.searched>0&&m.searched<=cfg.root);
  assert(tryMove(ladder,m.point));
  console.log('Level',level,'ladder play',m.point,'depth',m.depth,'nodes',m.iterations);
}
for(const size of [9,13,19]){
  let s=newGame({size,handicap:size===13?4:0});
  for(const level of [...levels,...levels]){
    s.level=level;
    const orig=JSON.stringify(s),m=pickMove(s);
    assert.equal(JSON.stringify(s),orig,'search must not mutate saved games');
    assert.equal(m.strength,level);assert(!m.pass);
    const next=tryMove(s,m.point);
    assert(next);assert.equal(next.level,level);
    assert(groupAt(next.board,size,m.point).liberties.length>0);
    s=next;
  }
  assert.match(toSGF(s),/AP\[BaekhoBaduk:1.2\]/);
}
assert.equal(passTurn(passTurn(finished)).passes,2);
console.log('v1.2 levels, tactics, ladder breakers, board sizes, handicaps, passing and SGF passed');
