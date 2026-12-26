"""Repack KanjiDNN v4 weights as FP16 storage. Inference stays FP32.
Run in the directory containing the original ONNX and classes JSON.
Upstream gaiseras/kanjiDNN. See static/japanese/NOTICE.txt.
"""
from pathlib import Path
import json,hashlib,onnx,numpy as np
from onnx import helper,numpy_helper,TensorProto
src=Path("KanjiDNN_v4.onnx")
assert hashlib.sha256(src.read_bytes()).hexdigest()=="46f4aa4d32a2c6d7e4eb5f0186cf0eb77cd13f46968ee14bfb81fa6699e091f7"
m=onnx.load(src)
for t in m.graph.initializer:
 if t.data_type!=TensorProto.FLOAT or len(t.dims)<2:continue
 name=t.name
 t.CopyFrom(numpy_helper.from_array(numpy_helper.to_array(t).astype(np.float16),name+'_half'))
 m.graph.node.insert(0,helper.make_node('Cast',[t.name],[name],to=TensorProto.FLOAT))
onnx.checker.check_model(m)
onnx.save(m,'hand.onnx')
classes=json.loads(Path('KanjiDNN_v4_classes.json').read_bytes())
assert len(classes)==6541 and classes[-1]=='REJECT'
Path("hand.json").write_text(json.dumps(classes,ensure_ascii=False,separators=(',',':')),encoding="utf8")
