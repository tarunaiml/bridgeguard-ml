"""Expose the frozen encoder's spatial features for class activation maps."""
from pathlib import Path
try:
    from onnx import onnx_ml_pb2 as proto
except ImportError:
    import onnx_ml_pb2 as proto

folder = Path(__file__).resolve().parents[1]/"public/vision"
model = proto.ModelProto.FromString((folder/"encoder.onnx").read_bytes())
pool = next(n for n in model.graph.node if "464" in n.output)
assert pool.op_type in ("GlobalAveragePool","AveragePool")
out = model.graph.output.add()
out.name = pool.input[0]
out.type.tensor_type.elem_type = 1
for size in (1,1280,7,7):
    out.type.tensor_type.shape.dim.add().dim_value = size
(folder/"regions.onnx").write_bytes(model.SerializeToString())
