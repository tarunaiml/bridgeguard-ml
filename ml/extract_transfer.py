"""Run with 12150884_02.pdf, 12288031_01.pdf, CRRI report and mobilenetv2-12.onnx."""
import csv
import hashlib
import sys
from pathlib import Path

import numpy as np
import onnxruntime as rt
from pypdf import PdfReader
from extract_textures import descriptor, ROOT
from train_photos import sheets
from importlib.util import find_spec

sys.path.insert(0, str(Path(find_spec("onnx").origin).parent))
import onnx_ml_pb2 as pb


def encoder(path):
    data = Path(path).read_bytes()
    if hashlib.sha256(data).hexdigest() != "c0c3f76d93fa3fd6580652a45618618a220fced18babf65774ed169de0432ad5":
        raise ValueError("Expected ONNX Model Zoo MobileNet V2 opset 12")
    model = pb.ModelProto.FromString(data)
    graph = model.graph
    graph.output[0].name = graph.node[-1].input[0]
    graph.output[0].type.tensor_type.shape.dim[1].dim_value = 1280
    del graph.node[-1]
    opts = rt.SessionOptions()
    opts.intra_op_num_threads = 2
    opts.log_severity_level = 3
    return rt.InferenceSession(model.SerializeToString(), opts, providers=["CPUExecutionProvider"])


def extract(first, second, crri, weights):
    net = encoder(weights)
    docs = [PdfReader(p) for p in (first, second, crri)]
    with (ROOT/"ml/data/inspection_textures.csv").open() as f:
        original = list(csv.DictReader(f))
    groups = [(0, r["page"], r["bridge"], r["crack"],
               [int(a["image"]) for a in original if int(a["page"]) == r["page"]]) for r in sheets()]
    # One group per caption for mixed pages. R5/R8 share the same railway corridor.
    groups += [(1,70,"NH34 flyovers",1,[0]), (1,103,"Vasai Creek",1,[2,3]),
               (1,113,"Western Railway R5",0,[3,4]), (1,114,"Western Railway R8",0,[2]),
               (1,114,"Western Railway R8",1,[3]), (2,18,"Thamirabarani",1,[1,2,3,4]),
               (2,21,"Thamirabarani",1,[2,3,4])]
    seen, vectors, textures = set(), [], []
    with (ROOT/"ml/data/photo_groups.csv").open("w", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(["source","page","bridge","crack","images"])
        for doc, page, bridge, label, ids in groups:
            images = list(docs[doc].pages[page-1].images)
            batch, raw = [], []
            for i in ids:
                im = images[i].image.convert("RGB")
                digest = hashlib.sha256(im.tobytes()).hexdigest()
                if digest in seen:
                    raise ValueError((page,i))
                seen.add(digest)
                raw.append(descriptor(im))
                x = np.array(im.resize((224,224)), dtype=float)/255
                batch.append(((x-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1))
            z = net.run(None, {net.get_inputs()[0].name: np.array(batch, dtype="float32")})[0]
            vectors.append((z/np.linalg.norm(z,axis=1,keepdims=True)).mean(axis=0))
            textures.append(np.mean(raw,axis=0))
            writer.writerow([["JICA13","JICA16","CRRI"][doc],page,bridge,label," ".join(map(str,ids))])
    np.savez_compressed(ROOT/"ml/data/photo_features.npz", deep=np.array(vectors), texture=np.array(textures))


if __name__ == "__main__":
    extract(*sys.argv[1:])
