"""Store the NDLOCR-Lite v2 50-character reader in FP16, compute in FP32.
Use Python 3.10 + onnx 1.17.0, numpy, PyYAML. Arguments: model and NDLmoji.yaml.
"""
import hashlib
import json
from pathlib import Path
import sys

import numpy as np
import onnx
from onnx import TensorProto, helper, numpy_helper
import yaml

model, config = map(Path, sys.argv[1:])
if hashlib.sha256(model.read_bytes()).hexdigest() != 'd3dd9e7733aeff5c9f50687c7da6e8d01915a0bf07cfbefe1d9ac58241c61471':
    raise ValueError('Expected NDLOCR-Lite v2 rec_weights50')
out = Path(__file__).resolve().parents[1] / 'static/japanese'
labels = list(yaml.safe_load(config.read_text('utf8'))['model']['charset_train'])
assert len(labels) == 7141
(out / 'print50.json').write_text(json.dumps(labels, ensure_ascii=False, separators=(',',':'))+'\n', encoding='utf8')
net = onnx.load(model)
casts = []
for weight in net.graph.initializer:
    if weight.data_type != TensorProto.FLOAT or len(weight.raw_data)<4096:
        continue
    name = weight.name
    reduced = numpy_helper.to_array(weight).astype(np.float16)
    assert np.isfinite(reduced).all()
    weight.CopyFrom(numpy_helper.from_array(reduced, name + '_half'))
    casts.append(helper.make_node('Cast', [weight.name], [name], to=TensorProto.FLOAT))
nodes = list(net.graph.node)
del net.graph.node[:]
net.graph.node.extend(casts + nodes)
onnx.checker.check_model(net)
onnx.save(net, out / 'print50.onnx')
