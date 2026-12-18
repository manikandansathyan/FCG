#!/usr/bin/env bash
# Encode a film master to the HLS layout the players expect:
#   <out>/film.txt (playlist), init.mp4, seg000.mp4 …   fMP4, 20 s segments, 24 fps, AAC 48 kHz.
# Usage: packages/media/encode-hls.sh master.mov out/film
# Film 1 was delivered in exactly this layout (85 segments, 1,695 s).
set -euo pipefail
IN="$1"; OUT="$2"; mkdir -p "$OUT"
ffmpeg -hide_banner -y -i "$IN" \
  -map 0:v:0 -map 0:a:0 \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -r 24 -g 48 -keyint_min 48 -sc_threshold 0 \
  -force_key_frames "expr:gte(t,n_forced*20)" \
  -c:a aac -b:a 192k -ar 48000 -ac 2 \
  -f hls -hls_time 20 -hls_playlist_type vod -hls_segment_type fmp4 \
  -hls_fmp4_init_filename init.mp4 -hls_segment_filename "$OUT/seg%03d.mp4" \
  "$OUT/film.txt"
echo "Done: $(ls "$OUT"/seg*.mp4 | wc -l | tr -d ' ') segments in $OUT"
