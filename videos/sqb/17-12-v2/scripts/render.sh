#!/bin/bash
# usage: render.sh page.html OUTDIR [nick csv]   (4 process en parallèle)
P=$1; O=$2; export XQ=${3:+&nicks=$3}
rm -rf $O; mkdir -p $O
for k in 0 1 2 3; do PORT=$((8800+k)) node capture.js $P "" $O $((k*230)) $([ $k = 3 ] && echo 1000 || echo $((k*230+230))) > $O.log$k 2>&1 & done; wait
PORT=8899 node capture.js $P "" $O 0 0 > /dev/null 2>&1
