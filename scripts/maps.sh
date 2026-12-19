#!/usr/bin/env bash
# Run at the repo root with curl and ImageMagick 6.
set -euo pipefail
work=$(mktemp -d)
for p in 11680 24027; do
  curl -fsSL "https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia${p:0:2}/pia$p/PIA$p.jpg" -o "$work/$p.jpg"
done
# Crop the border, title and coordinate ticks outside the 360 x 180 degree map.
convert -define jpeg:size=7480x3930 "$work/11680.jpg" -crop 7200x3600+165+140 +repage -resize 2560x1280 -strip -quality 84 public/visible.webp
convert "$work/24027.jpg" -resize 2048x1024 -strip -quality 86 public/infrared.webp
