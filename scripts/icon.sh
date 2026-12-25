#!/bin/sh
# Rebuilds the app icon: a red sun behind a white peak.
for s in 192 512; do convert -size 512x512 xc:'#f6efe2' -fill '#a63429' -draw 'circle 256,220 256,70' -fill '#34507a' -draw 'polygon 40,440 256,190 472,440' -fill '#fffaf0' -draw 'polygon 256,190 196,260 226,280 256,258 286,280 316,260' -resize ${s}x${s} public/icon-$s.png; done
