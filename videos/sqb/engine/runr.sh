#!/bin/bash
# usage: runr.sh page seed nf outdir baseport
cd /home/user/w/src; page=$1; seed=$2; nf=$3; fr=$4; base=$5; q=$(( (nf+3)/4 ))
for p in 0 1 2 3; do a=$((p*q)); b=$(((p+1)*q)); PORT=$((base+p)) node capture.js $page $seed $fr $a $b > /home/user/w/log_$(basename $fr)_$p.txt 2>&1 & done; wait
echo done > /home/user/w/$(basename $fr).done
