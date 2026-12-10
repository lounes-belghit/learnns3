"""Usage: read.py <results folder>. Prints every scalar and vector as JSON."""
import glob, json, sys
from omnetpp.scave import results

out = {"sca": {}, "vec": {}}
files = [f for p in ("*.sca", "*.vec") for f in glob.glob(sys.argv[1] + "/" + p)]
df = results.read_result_files(files)
for _, r in df[df["type"] == "scalar"].iterrows():
    out["sca"].setdefault(f"{r['module']} {r['name']}", []).append(float(r["value"]))
stats = df[df["type"].isin(["statistic", "histogram"])]
for _, r in stats.iterrows():
    out["sca"].setdefault(f"{r['module']} {r['name']} mean", []).append(float(r["mean"]))
for _, r in df[df["type"] == "vector"].iterrows():
    if len(r["vectime"]) < 50:
        out["vec"][f"{r['module']} {r['name']}"] = [float(t) for t in r["vectime"]]
    else:
        out["vec"][f"{r['module']} {r['name']}"] = []
print(json.dumps(out).replace("NaN", "null").replace("-Infinity", "null").replace("Infinity", "null"))
