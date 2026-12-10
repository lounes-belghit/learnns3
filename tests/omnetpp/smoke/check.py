"""Reads the result files with OMNeT++'s own Python package and checks the delay."""
import sys
from omnetpp.scave import results

df = results.read_result_files("results/*.vec", filter_expression="type =~ vector")
df = results.get_vectors(df)
df = df[(df["module"] == "Smoke.b.app[0]") & (df["name"] == "endToEndDelay:vector")]
delays = [float(v) for values in df["vecvalue"] for v in values]
print(f"delays {delays}, expected [0.003656]")
sys.exit(0 if len(delays) == 1 and abs(delays[0] - 0.003656) < 1e-12 else 1)
