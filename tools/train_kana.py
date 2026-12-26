"""Train the optional single-character kuzushiji classifier on CODH K49.
Run in a folder containing the original k49-{train,test}-{imgs,labels}.npz
and k49_classmap.csv. Requires NumPy, PyTorch 2.8 and ONNX 1.17.
This model maps the historical shapes to the dataset's kana labels.
"""
from pathlib import Path
import numpy as np
import torch as t
from torch import nn
from torch.nn import functional as fn
import csv, json
t.manual_seed(6102)
t.set_num_threads(4)
device='cuda' if t.cuda.is_available() else 'cpu'
def data(split):
 def read(x):return t.as_tensor(np.load(f'k49-{split}-{x}.npz')['arr_0'],device=device)
 return read('imgs').unsqueeze(1),read('labels').long()
x,y=data('train')
test,truth=data('test')
with open('k49_classmap.csv',encoding='utf-8-sig') as stream:
 names=[r[-1] for r in list(csv.reader(stream))[1:]]
assert len(names)==49
print(device, x.shape,flush=True)
layers=[]
ch=1
for out in (32,64,96):
 for _ in range(2):
  layers.extend([nn.Conv2d(ch,out,3,padding=1,bias=False),nn.BatchNorm2d(out),nn.ReLU()])
  ch=out
 layers.extend([nn.MaxPool2d(2),nn.Dropout2d(.1)])
model=nn.Sequential(*layers,nn.Flatten(),nn.Linear(96*9,192),nn.BatchNorm1d(192),nn.ReLU(),nn.Dropout(.25),nn.Linear(192,49)).to(device)
optim=t.optim.AdamW(model.parameters(),lr=.003)
bs=768
epochs=9
sched=t.optim.lr_scheduler.OneCycleLR(optim,.003,epochs=epochs,steps_per_epoch=(len(y)+bs-1)//bs,pct_start=.13)
weight=(y.bincount().float().mean()/y.bincount())**.35
eye=t.eye(2,3,device=device)
for epoch in range(epochs):
 model.train()
 for idx in t.randperm(len(y),device=device).split(bs):
  batch=x[idx].float()/255.
  theta=eye+t.randn((len(idx),2,3),device=device)*.061
  grid=fn.affine_grid(theta,batch.size(),align_corners=False)
  batch=fn.grid_sample(batch,grid,align_corners=False)
  optim.zero_grad(set_to_none=True)
  with t.autocast(device_type=device,dtype=t.bfloat16,enabled=device=='cuda'):
   loss=fn.cross_entropy(model(batch),y[idx],weight=weight,label_smoothing=.016)
  loss.backward()
  optim.step()
  sched.step()
 print(epoch+1,round(loss.item(),3),flush=True)
 model.eval()
 t.save(model.state_dict(),'k49-state.pt')
model.eval()
with t.no_grad():
 pred=t.cat([model(z.float()/255.).topk(5).indices for z in test.split(bs)])
 match=pred==truth[:,None]
 print('K49 test',len(test),'top1',match[:,0].sum().item(),'top5',match.any(dim=1).sum().item(),
       'macro top1',sum(match[truth==i,0].float().mean().item()for i in range(49))/49,flush=True)
t.onnx.export(model.to('cpu'),t.zeros((1,1,28,28)),'kana49.onnx',opset_version=17,dynamo=False,
 input_names=['image'],output_names=['logits'],dynamic_axes={'image':{0:'n'},'logits':{0:'n'}})
Path('kana49.json').write_text(json.dumps(names,ensure_ascii=False),encoding='utf8')
