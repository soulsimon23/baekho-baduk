/** Offline AI, levels 11–15. All actual moves (including reading) use go-core rules. */
import {allGroups, countTerritory, groupAt, neighbors, tryMove} from './go-core.mjs';
import {EXPERT} from './levels.mjs';
const clock=()=>typeof performance==='undefined'? Date.now():performance.now();
const play=(s,p)=>tryMove(s,p,{record:false});
const geometryCache=new Map();
function geometry(n){
  if(geometryCache.has(n))return geometryCache.get(n);
  const star=n===9?2:3;
  const points=Array.from({length:n*n},(_,p)=>{
    const x=p%n,y=Math.floor(p/n),dx=Math.min(x,n-1-x),dy=Math.min(y,n-1-y);
    const diag=[],field=[],near=[];
    for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){
      if(x+i<0||x+i>=n||y+j<0||y+j>=n)continue;
      const d=Math.abs(i)+Math.abs(j),q=p+j*n+i;
      if(Math.abs(i)===1&&Math.abs(j)===1)diag.push(q);
      if(d>0&&d<=3)field.push(q,d===1?6:d===2?3:1);
      if(d>0&&d<=4)near.push(q,d);
    }
    return {adj:neighbors(p,n),diag,field,near,edge:Math.min(dx,dy),
      corner:Math.abs(dx-star)+Math.abs(dy-star)};
  });
  geometryCache.set(n,points);return points;
}

// Static evaluation in Black's perspective, in approximate stone units.
// Potential on empty intersections is deliberately bounded. A stone's value
// drops sharply in atari, especially when the opponent can capture it now.
function analyse(s,geo){
  const b=s.board,n=s.size,N=b.length,chains=allGroups(b,n),at=Array(N);
  const influence=new Int16Array(N);
  let value=s.captures.black-s.captures.white,occupied=0;
  for(const g of chains){
    const c=g.color,k=g.stones.length,l=g.liberties.length;
    occupied+=k;
    let strength=k;
    if(l===1){
      const hanging=s.turn!==c && s.ko!==g.liberties[0];
      strength-=(hanging ? 1.76 : 0.73)*k+(hanging ? 0.65 : 0.32);
    }else if(l===2)strength-=.23*Math.min(k,8)+.26;
    else if(l===3)strength-=.055*Math.min(k,7);
    else strength+=.038*Math.min(l-3,6);
    value+=c*strength;
    for(const p of g.stones){
      at[p]=g;
      const field=geo[p].field;
      for(let t=0;t<field.length;t+=2)influence[field[t]]+=field[t+1]*c;
    }
  }
  let space=0;
  for(let p=0;p<N;p++)if(!b[p]){
    const f=influence[p];
    space+=f/(Math.abs(f)+6)*(geo[p].edge===0?1.12:1);
  }
  value+=space*(.43+.32*occupied/N);
  return {at,influence,occupied,value};
}

// Ordering only. Account for shared liberties and connected groups before
// classifying a liberty as an escape. Self-atari, ko and captures are then
// verified exactly by tryMove on the retained candidates.
function candidates(s,pos,geo,limit,settled=null){
  const b=s.board,c=s.turn,n=s.size,{at,influence,occupied}=pos;
  const early=occupied<n*1.3,late=occupied>b.length*.50;
  const list=[];
  for(let p=0;p<b.length;p++){
    if(b[p]||p===s.ko)continue;
    const {adj,diag,edge,corner,near}=geo[p];
    let friendly=0,hostile=0,own=0,foe=0,get=0,save=0,push=0,threats=0;
    let support=0,diagonalEnemies=0,extra=0;
    for(let j=0;j<adj.length;j++){
      const q=adj[j],g=at[q];if(!g)continue;
      if(g.color===c)friendly++;else hostile++;
      if((j>0&&g===at[adj[0]])||(j>1&&g===at[adj[1]])||(j>2&&g===at[adj[2]]))continue;
      const l=g.liberties.length,k=g.stones.length;
      if(g.color===c){
        own++;extra+=l-1;
        if(l===1)save+=k;
        if(l===2)support+=Math.min(5,k);
      }else{
        foe++;
        if(l===1)get+=k;
        if(l===2){threats++;push+=Math.min(k,8);}
      }
    }
    const air=adj.length-friendly-hostile;
    if(!air&&!extra&&!get)continue;
    if(settled?.[p]&&!save&&!get&&!threats&&!support)continue;
    for(const q of diag)if(b[q]===-c)diagonalEnemies++;
    if(friendly===adj.length&&!save&&diagonalEnemies<=(diag.length===4?1:0))continue;
    const selfAtari=!get&&air+extra<=1;
    if(selfAtari&&!threats)continue;
    let rank=get?36+37*get:0;
    if(save)rank+=selfAtari?-60:30+35*save;
    if(threats)rank+=6+4*push+Math.max(0,threats-1)*34;
    if(support)rank+=4+support*2;
    if(own>1)rank+=12+(foe?7:0);
    if(foe>1)rank+=own?12:5;
    if(friendly&&hostile)rank+=9;
    if(selfAtari)rank-=80;
    if(!friendly&&hostile&&air<=2)rank-=12;
    if(!hostile&&friendly>=2&&!save&&!support)rank-=own>1?5:19;
    if(!get&&!save&&!support&&!threats){
      const f=influence[p]*c;
      if(f>15||f< -15)rank-=Math.abs(f)-10;
      if(late&&!hostile&&f>=12&&own<2)rank-=26;
    }
    rank+=edge===0?(late?-5:-15):edge===1?(late?0:-5):edge===2?5:edge===3?6:2;
    if(early||(!friendly&&!hostile)){
      let us=8,them=8;
      for(let j=0;j<near.length;j+=2){
        const col=b[near[j]];
        if(col===c)us=Math.min(us,near[j+1]);
        if(col===-c)them=Math.min(them,near[j+1]);
      }
      if(early&&Math.min(us,them)>=3)rank+=Math.max(0,20-5*corner);
      if(us===1&&!hostile)rank-=6;
      if(us===2||us===3)rank+=5;
      if(them>=2&&them<=4)rank+=4;
      if(early&&us>4&&them>4)rank+=5;
    }
    if(s.lastMove!=null&&adj.includes(s.lastMove))rank+=1.5;
    if(rank>-20||get||save)list.push({p,rank,get,save,threats});
  }
  list.sort((a,b)=>b.rank-a.rank);
  const moves=[];
  for(const m of list){
    const next=play(s,m.p);if(!next)continue;
    const g=groupAt(next.board,n,m.p);
    if(g.liberties.length===1&&next.ko===-1){
      const recapture=play(next,g.liberties[0]);
      if(recapture&&recapture.board[m.p]===0&&g.stones.length>m.get)continue;
    }
    m.next=next;m.group=g;moves.push(m);
    if(moves.length>=limit)break;
  }
  return moves;
}

// A bounded proof of a forced capture. Attacker needs one successful line,
// defender can refute it by extending OR capturing an adjacent atari chain.
// Hitting a cutoff, a ko, or a third liberty never counts as proof.
export function ladderCaught(s,anchor,depth,check=()=>{}){
  const defender=s.board[anchor];if(!defender)return false;
  let left=160;
  function read(state,d){
    check();
    if(!state.board[anchor])return true;
    if(d<=0||--left<0||state.ko>=0)return false;
    const g=groupAt(state.board,state.size,anchor);
    if(g.liberties.length>2)return false;
    if(state.turn!==defender){
      for(const p of g.liberties){
        const next=play(state,p);
        if(next&&next.ko<0&&read(next,d-1))return true;
      }
      return false;
    }
    if(g.liberties.length!==1)return false;
    const escapes=new Set(g.liberties),seen=new Set();
    for(const p of g.stones)for(const q of neighbors(p,state.size)){
      if(state.board[q]!==-defender||seen.has(q))continue;
      const enemy=groupAt(state.board,state.size,q);
      for(const r of enemy.stones)seen.add(r);
      if(enemy.liberties.length===1)escapes.add(enemy.liberties[0]);
    }
    for(const p of escapes){
      const next=play(state,p);
      if(next&&!read(next,d-1))return false;
    }
    return true;
  }
  return read(s,depth);
}

function tacticalBias(s,m,cfg,geo,check){
  let bias=0;
  if(m.group.liberties.length===2&&ladderCaught(m.next,m.p,cfg.ladder,check)){
    bias-=1.6*Math.min(10,m.group.stones.length);
  }else if(m.save&&(m.group.liberties.length>=3||(cfg.ladder>=24&&m.group.liberties.length===2))){
    bias+=.45*Math.min(3,m.save);
  }
  if(m.threats){
    const seen=new Set();
    for(const q of geo[m.p].adj){
      if(m.next.board[q]!==-s.turn||seen.has(q))continue;
      const g=groupAt(m.next.board,s.size,q);
      for(const x of g.stones)seen.add(x);
      if(g.liberties.length===1&&ladderCaught(m.next,q,cfg.ladder,check))
        bias+=1.3*Math.min(8,g.stones.length);
    }
  }
  return bias;
}

export function expertMove(s,level){
  const cfg=EXPERT[level],start=clock(),end=start+cfg.ms,geo=geometry(s.size);
  let nodes=0,checks=0,depth=0,searched=0,ladderNodes=0;
  const cutoff={};
  function check(){
    if(nodes>=cfg.nodes||((++checks&15)===0&&clock()>=end))throw cutoff;
  }
  const report=()=>({strength:level,elapsedMs:Math.round(clock()-start),searched,
    iterations:nodes,depth,ladderNodes});
  const root=analyse(s,geo);
  // Avoid filling small pockets of settled territory in the endgame.
  const settled=new Uint8Array(s.board.length);
  if(root.occupied>s.board.length*.45){
    for(const region of countTerritory(s.board,s.size).regions){
      if(region.owner===s.turn&&region.points.length<=10)
        for(const p of region.points)settled[p]=1;
    }
  }
  let moves=candidates(s,root,geo,cfg.root,settled);
  if(!moves.length)return {pass:true,reason:'no-productive-move',...report()};
  if(root.occupied>s.board.length*.55&&moves[0].rank<0&&!moves.some(m=>m.get||m.save))
    return {pass:true,reason:'settled',...report()};
  let best=moves[0];
  // Iterative deepening with alpha-beta pruning. Reuse ordered children only
  // for shallow plies so a phone doesn't retain thousands of board snapshots.
  function negamax(node,d,alpha,beta,ply){
    nodes++;check();
    const state=node.next;
    const pos=node.pos||analyse(state,geo);
    if(ply<=2)node.pos=pos;
    if(d===0)return pos.value*state.turn;
    const replies=node.children||candidates(state,pos,geo,Math.max(3,cfg.width-Math.floor(ply/3)));
    if(ply<=2)node.children=replies;
    if(!replies.length)return pos.value*state.turn;
    let value=-Infinity,choice=0;
    for(let i=0;i<replies.length;i++){
      const v=-negamax(replies[i],d-1,-beta,-alpha,ply+1);
      if(v>value){value=v;choice=i;}
      alpha=Math.max(alpha,v);
      if(alpha>=beta)break;
    }
    if(choice&&node.children)replies.unshift(...replies.splice(choice,1));
    return value;
  }
  try{
    for(const m of moves){
      m.bias=tacticalBias(s,m,cfg,geo,()=>{ladderNodes++;check();});
      // Small shape prior resolves very similar evaluations.
      m.bias+=Math.min(32,Math.max(-20,m.rank))*.022;
    }
    // Try the likely principal variation first, which increases pruning.
    moves.sort((a,b)=>(b.rank+24*b.bias)-(a.rank+24*a.bias));
    for(let d=1;d<=cfg.depth;d++){
      let alpha=-Infinity,choice=null;
      for(const m of moves){
        const val=m.bias-negamax(m,d-1,-Infinity,m.bias-alpha,1);
        if(val>alpha){alpha=val;choice=m;}
      }
      // Partial rounds are never compared with fully searched moves.
      best=choice;depth=d;searched=moves.length;
      moves=[best,...moves.filter(m=>m!==best)];
    }
  }catch(error){if(error!==cutoff)throw error;}
  return {point:best.p,reason:'expert-search',...report()};
}
