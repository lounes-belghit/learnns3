"""Usage: delays.py <results folder> <host>. Prints the delay of each packet the host got, in seconds."""
import json, sys
from omnetpp.scave import results

df = results.read_result_files(sys.argv[1] + "/*.vec")
df = df[(df["type"] == "vector") & (df["module"] == f"Sandbox.{sys.argv[2]}.app[0]") & (df["name"] == "endToEndDelay:vector")]
print(json.dumps([float(v) for values in df["vecvalue"] for v in values]))
