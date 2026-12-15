#!/bin/sh
# Fetch the CC0 MakeHuman assets the survivor build uses into $1 (default
# /tmp/mh-cache): base mesh, default skeleton and weights, eyes and the
# macro shape targets. See tools/survivors/README.md.
set -e
OUT=${1:-/tmp/mh-cache}
B=https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data
mkdir -p "$OUT"
get() { mkdir -p "$OUT/$(dirname "$1")"; [ -s "$OUT/$1" ] || curl -sfL -o "$OUT/$1" "$B/$1"; }
for f in 3dobjs/base.obj rigs/default.mhskel rigs/default_weights.mhw \
  eyes/low-poly/low-poly.obj eyes/low-poly/low-poly.mhclo eyes/materials/brown_eye.png; do
  get "$f"
done
for e in african caucasian asian; do
  for g in male female; do
    for a in young old; do get "targets/macrodetails/$e-$g-$a.target"; done
  done
done
for g in male female; do
  for a in young old; do
    for w in averageweight maxweight; do
      get "targets/macrodetails/universal-$g-$a-averagemuscle-$w.target"
    done
  done
done
echo "MakeHuman assets in $OUT"
