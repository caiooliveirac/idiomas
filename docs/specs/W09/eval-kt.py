# Avaliação offline de modelos de knowledge tracing para o W09. Roda fora do app.
# Uso: curl -LO https://raw.githubusercontent.com/CAHLR/pyBKT-examples/master/data/as.csv && python3 eval-kt.py as.csv
import pandas as pd, numpy as np, math, itertools, sys
df=pd.read_csv(sys.argv[1],encoding='latin1',usecols=['order_id','user_id','skill_name','correct','original','hint_count'],low_memory=False)
df=df[df.original==1].dropna(subset=['skill_name']).sort_values('order_id')
seqs=[(u,s,g.correct.values.astype(int)) for (u,s),g in df.groupby(['user_id','skill_name'],sort=False)]
users=sorted(df.user_id.unique()); rng=np.random.default_rng(0); test=set(rng.choice(users,len(users)//5,replace=False))
tr=[x for x in seqs if x[0] not in test]; te=[x for x in seqs if x[0] in test]
print('seqs',len(seqs),'obs',len(df))
def bkt(seq,p0,T,G,S,F=0.0):
  out=[];p=p0
  for c in seq:
    pc=p*(1-S)+(1-p)*G; out.append(pc)
    post = p*(1-S)/pc if c else p*S/(1-pc)
    p=post*(1-F)+(1-post)*T
  return out
def elo(seq,a=1.0,b=0.05,th0=0.0,scale=1.0):
  out=[];th=th0;n=0
  for c in seq:
    pc=1/(1+math.exp(-th)); out.append(pc); K=a/(1+b*n); th+=K*(c-pc); n+=1
  return out
def pfa(seq,b0,gs,gf):
  out=[];s=f=0
  for c in seq:
    m=b0+gs*s+gf*f; pc=1/(1+math.exp(-m)); out.append(pc); s+=c; f+=1-c
  return out
def ldec(seq,b0,g,d):
  out=[];cor=1.0;inc=1.0
  for c in seq:
    m=b0+g*math.log(cor/inc); pc=1/(1+math.exp(-m)); out.append(pc)
    cor=cor*d+c; inc=inc*d+(1-c)
  return out
def ev(f,data):
  y=[];p=[]
  for _,_,s in data: p+=f(s); y+=list(s)
  y=np.array(y);p=np.clip(np.array(p),1e-4,1-1e-4)
  ll=-np.mean(y*np.log(p)+(1-y)*np.log(1-p)); rmse=math.sqrt(np.mean((y-p)**2))
  o=np.argsort(p); r=np.empty(len(p)); r[o]=np.arange(len(p)); npos=y.sum(); auc=(r[y==1].sum()-npos*(npos-1)/2)/(npos*(len(y)-npos))
  return round(ll,4),round(rmse,4),round(auc,4)
sub=tr[::3]
def best(name,f,grid):
  b=min(grid,key=lambda g: ev(lambda s:f(s,*g),sub)[0]); print(name,b,'test',ev(lambda s:f(s,*b),te)); return b
print('BKT default (.3,.15,.2,.1)', ev(lambda s:bkt(s,.3,.15,.2,.1),te))
best('BKT grid',bkt,list(itertools.product([.2,.4,.6],[.05,.15,.3],[.1,.2,.3],[.05,.1,.2])))
best('BKT+forget',lambda s,*g:bkt(s,*g),list(itertools.product([.4,.6],[.15,.3],[.2,.3],[.1,.2],[.02,.05])))
best('Elo',elo,list(itertools.product([.4,.8,1.2],[.05,.2],[0.,.5,1.])))
best('PFA',pfa,list(itertools.product([0.,.5,1.],[.1,.2,.4],[-.3,-.1,0.,.1])))
best('logitdec',ldec,list(itertools.product([0.,.5,1.],[.3,.6,1.],[.6,.8,.9])))
