"""Verify the two accepted photographs in the finished single-file HTML (not in public/)."""
import argparse, base64, hashlib, json, pathlib, sys

EXPECTED = {
    "gallery/gum-entry-crop.jpg": ("51c4d569dd8d202ec65f2fb4a04d9a77a76f6249522136ea2a7e4f33bd7eaa01", 242783),
    "gallery/gum-oculi-crop.jpg": ("d9024373a4c8b5675c508173b3b0e8867ae178cac648a389ea5c82edef14ddc9", 110660),
}

def verify(p):
    source = p.read_bytes()
    # Parse only the JSON object emitted by the production bundler, not strings in app code.
    marker = b"const ASSETS="
    if source.count(marker) != 1:
        raise ValueError("ambiguous ASSETS initializer")
    text = source[source.index(marker) + len(marker):].decode("utf8")
    assets, end = json.JSONDecoder().raw_decode(text)
    if text[end:end+1] != ";":
        raise ValueError("unexpected ASSETS boundary")
    result = {"htmlSha256":hashlib.sha256(source).hexdigest(), "bytes":len(source), "assets":{}}
    for key, (digest, size) in EXPECTED.items():
        uri = assets.get(key, "")
        kind, _, data = uri.partition(",")
        if kind != "data:image/jpeg;base64":
            result["assets"][key] = {"embedded":False}
            continue
        blob = base64.b64decode(data, validate=True)
        value = hashlib.sha256(blob).hexdigest()
        result["assets"][key] = {"embedded":True, "sha256":value, "bytes":len(blob), "exact":(value,len(blob))==(digest,size)}
    result["ok"] = all(v.get("exact") for v in result["assets"].values())
    return result

if __name__ == "__main__":
    p=argparse.ArgumentParser();p.add_argument("html", type=pathlib.Path)
    result=verify(p.parse_args().html); print(json.dumps(result,indent=2));sys.exit(0 if result["ok"] else 1)
