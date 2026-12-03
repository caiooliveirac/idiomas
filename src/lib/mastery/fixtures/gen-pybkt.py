import numpy as np, json
from pyBKT.fit import predict_onestep
out=[]
for (prior,learn,guess,slip) in [(.3,.15,.2,.1),(.1,.3,.05,.15),(.5,.05,.25,.1)]:
  seqs=[[1,1,0,1,1],[0,0,0,1,1,1],[1,0,1,0,1,0,1]]
  flat=[]; starts=[]; lengths=[]
  for s in seqs: starts.append(len(flat)+1); lengths.append(len(s)); flat+=s
  data={'data':np.array([[c+1 for c in flat]],dtype=np.int32),'starts':np.array(starts),'lengths':np.array(lengths),'resources':np.ones(len(flat),dtype=np.int64),'gs_classes':np.zeros(len(flat),dtype=np.int64)}
  As=np.array([[[1-learn,0.],[learn,1.]]])
  model={'learns':np.array([learn]),'forgets':np.array([0.]),'guesses':np.array([guess]),'slips':np.array([slip]),'prior':prior,'As':As,'emissions':np.array([[[1-guess,guess],[slip,1-slip]]]),'pi_0':np.array([[1-prior],[prior]])}
  cp,sp=predict_onestep.run(model,data)
  i=0
  for s in seqs:
    out.append({'params':{'prior':prior,'learn':learn,'guess':guess,'slip':slip},'seq':s,'pCorrect':[round(float(x),6) for x in cp[i:i+len(s)]],'pKnown':[round(float(x),6) for x in sp[1][i:i+len(s)]]}); i+=len(s)
json.dump(out,open('bkt-pybkt.json','w'),indent=1)
print(out[0])
