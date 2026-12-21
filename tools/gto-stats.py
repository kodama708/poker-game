# 表どおりの参加率・レイズ率・3ベット率を数える（12/21、分析画面の「上手い人の物差し」用）
# 使い方: python3 tools/gto-stats.py ../poker-data/preflop.json 200000 1
# 6人全員が ART/GTO の表どおりに打つ卓を回して数える。結果（2回）: 参加率 24.0%・レイズ率 18.7〜18.8%・3ベット率 9.0〜9.1%
import json, random, sys, collections
d = json.load(open(sys.argv[1])); S = d['spots']
POS = ['UTG','HJ','CO','BTN','SB','BB']
R = '23456789TJQKA'
def cls(a, b):
    ra, sa = a; rb, sb = b
    if R.index(ra) < R.index(rb): ra, rb, sa, sb = rb, ra, sb, sa
    if ra == rb: return ra+rb
    return ra+rb+('s' if sa == sb else 'o')
deck = [r+s for r in R for s in 'cdhs']
LV = {2:'RFI',3:'3bet',4:'4bet',6:'6bet'}
hist_keys = set(k.split('|')[1] for k in S)
def raise_label(h, pos, lvl):
    if lvl != 5: return LV.get(lvl, f'{lvl}bet')
    for lab in ('5bet','5bet_small'):
        t = (h+'_' if h else '')+pos+'_'+lab
        if any(k == t or k.startswith(t+'_') for k in hist_keys): return lab
    return '5bet'
def sim(rng, n):
    st = {p: collections.Counter() for p in POS}
    miss = collections.Counter()
    for _ in range(n):
        cards = rng.sample(deck, 12)
        hand = {p: cls((cards[2*i][0],cards[2*i][1]),(cards[2*i+1][0],cards[2*i+1][1])) for i,p in enumerate(POS)}
        h = ''; lvl = 1; inpot = set(); folded = set(); acted_at = {}
        vp = set(); pr = set(); tb_opp = set(); tb = set()
        order = POS[:]; i = 0; last_raiser = None; guard = 0
        while guard < 60:
            guard += 1
            p = order[i % 6]; i += 1
            if p in folded: continue
            if lvl > 1 and p == last_raiser: break
            if p in inpot and acted_at.get(p) == lvl: 
                if all(q in folded or acted_at.get(q) == lvl for q in POS): break
                continue
            if lvl == 1 and p == 'BB': break  # walk
            key = p+'|'+h
            sp = S.get(key)
            if sp is None:
                if p in inpot or lvl > 1: miss[(p in inpot, lvl)] += 1
                act = 'fold'
            else:
                rr = sp.get('r',{}).get(hand[p],0); cc = sp.get('c',{}).get(hand[p],0)
                if max([*sp.get('r',{}).values(),*sp.get('c',{}).values(),0]) > 1.5: rr/=100; cc/=100
                x = rng.random(); act = 'raise' if x < rr else ('call' if x < rr+cc else 'fold')
            if lvl == 2: tb_opp.add(p)
            if act == 'fold':
                folded.add(p)
                if p in inpot: h += ('_' if h else '')+p+'_fold'
                if lvl > 1 and sum(1 for q in POS if q not in folded) == 1: break
                continue
            vp.add(p)
            if act == 'call':
                inpot.add(p); acted_at[p] = lvl; h += ('_' if h else '')+p+'_call'
            else:
                pr.add(p); 
                if lvl == 2: tb.add(p)
                lvl += 1; lab = raise_label(h, p, lvl); inpot.add(p); acted_at[p] = lvl; last_raiser = p
                h += ('_' if h else '')+p+'_'+lab
            if lvl > 1 and all(q in folded or acted_at.get(q) == lvl for q in POS): break
        for p in POS:
            c = st[p]; c['n'] += 1; c['vpip'] += p in vp; c['pfr'] += p in pr
            c['3opp'] += p in tb_opp; c['3b'] += p in tb
    return st, miss
st, miss = sim(random.Random(int(sys.argv[3])), int(sys.argv[2]))
tot = collections.Counter()
for p in POS:
    c = st[p]; tot.update(c)
    print(f"{p:4} VPIP {c['vpip']/c['n']*100:5.1f}  PFR {c['pfr']/c['n']*100:5.1f}  3bet {c['3b']/max(1,c['3opp'])*100:5.1f}")
print(f"ALL  VPIP {tot['vpip']/tot['n']*100:5.1f}  PFR {tot['pfr']/tot['n']*100:5.1f}  3bet {tot['3b']/tot['3opp']*100:5.1f}  (3bet opp {tot['3opp']})")
print('missing spots', dict(miss))
