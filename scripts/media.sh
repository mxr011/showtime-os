#!/usr/bin/env bash
# Web media exporter for the OS (adapted from Project Showtime's). Run from the project root.
# Masters stay in media-source/ (git-ignored); outputs go to public/media/.
#
#   scripts/media.sh film      <in> <out.mp4>                    film with sound; long edge ≤ 1920 landscape,
#                                                                 ≤ 1280 portrait/square (CRF=23)
#   scripts/media.sh loop      <in> <out.mp4> [start] [dur]      silent loop, long edge ≤ 1280 (CRF=28)
#   scripts/media.sh mobile    <in> <out.mp4>                    phone variant (mobileSrc): long edge ≤ 960 (CRF=28),
#                                                                 keeps sound if the source has it
#   scripts/media.sh still     <in> <out.jpg> [time]             poster/still, long edge ≤ 1920
#   scripts/media.sh composite <out-base> <dur> <in>...          16:9 Carbon canvas with N clips side by side
#                                                                 → <out-base>.mp4 (silent loop) + <out-base>.jpg
#   scripts/media.sh scrub     <in> <out.mp4>                    timeline-scrub encode: short GOP (keyframe every
#                                                                 12 frames) so seeking is smooth; keeps sound
#   scripts/media.sh audio     <in> <out.m4a>                    AAC 192k stereo for the Music app
#   scripts/media.sh peaks     <in> <out.json> [points]          waveform peaks (0-1) for the Music app
#   scripts/media.sh info      <file>                             duration, size, bitrate
#
# Env overrides: CRF, MAXEDGE.
set -euo pipefail

CARBON="0x101010"
cmd="${1:-}"; shift || true
ff() { ffmpeg -nostdin -hide_banner -loglevel error -y "$@"; }
landscape() { local wh; wh=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 "$1"); [ "${wh%,*}" -gt "${wh#*,}" ]; }
# Fit inside an e×e box, never upscaling smaller sources.
fit() { local e="$1"; echo "scale=w=min(iw\\,${e}):h=min(ih\\,${e}):force_original_aspect_ratio=decrease:force_divisible_by=2:flags=lanczos"; }

case "$cmd" in
  film)
    edge="${MAXEDGE:-$(landscape "$1" && echo 1920 || echo 1280)}"
    ff -i "$1" -vf "$(fit "$edge"),format=yuv420p" \
      -c:v libx264 -preset slow -crf "${CRF:-23}" -profile:v high \
      -c:a aac -b:a 128k -ac 2 -movflags +faststart "$2"
    ;;
  loop)
    ff -ss "${3:-0}" -i "$1" ${4:+-t "$4"} -vf "$(fit "${MAXEDGE:-1280}"),format=yuv420p" \
      -an -c:v libx264 -preset slow -crf "${CRF:-28}" -profile:v high -movflags +faststart "$2"
    ;;
  mobile)
    if ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$1" | grep -q .; then audio=(-c:a aac -b:a 96k -ac 2); else audio=(-an); fi
    ff -i "$1" -vf "$(fit "${MAXEDGE:-960}"),format=yuv420p" \
      "${audio[@]}" -dn -write_tmcd 0 -c:v libx264 -preset slow -crf "${CRF:-28}" -maxrate 1200k -bufsize 2400k -profile:v high -movflags +faststart "$2"
    ;;
  still)
    ff -ss "${3:-1}" -i "$1" -frames:v 1 -vf "$(fit "${MAXEDGE:-1920}")" -q:v 3 "$2"
    ;;
  composite)
    out="$1"; dur="$2"; shift 2
    files=("$@"); n=${#files[@]}; inputs=(); filter=""; stack=""
    for f in "${files[@]}"; do inputs+=(-stream_loop -1 -t "$dur" -i "$f"); done
    i=0
    for f in "$@"; do
      filter+="[$i:v]scale=-2:820:flags=lanczos,setsar=1,format=yuv420p[c$i];"
      stack+="[c$i]"
      if ((i < n - 1)); then filter+="color=c=${CARBON}:s=40x820:d=${dur}[g$i];"; stack+="[g$i]"; fi
      i=$((i + 1))
    done
    count=$((n * 2 - 1))
    if ((n == 1)); then filter+="[c0]"; else filter+="${stack}hstack=inputs=${count},"; fi
    filter+="scale=1760:900:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=${CARBON},format=yuv420p[v]"
    ff "${inputs[@]}" -filter_complex "$filter" -map "[v]" -t "$dur" -an \
      -c:v libx264 -preset slow -crf "${CRF:-27}" -profile:v high -movflags +faststart "$out.mp4"
    ff -ss "$(awk "BEGIN{print $dur*0.6}")" -i "$out.mp4" -frames:v 1 -q:v 3 "$out.jpg"
    ;;
  scrub)
    if ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$1" | grep -q .; then audio=(-c:a aac -b:a 128k -ac 2); else audio=(-an); fi
    ff -i "$1" -vf "$(fit "${MAXEDGE:-1280}"),format=yuv420p" "${audio[@]}" \
      -c:v libx264 -preset slow -crf "${CRF:-24}" -g 12 -keyint_min 12 -sc_threshold 0 -bf 0 \
      -profile:v high -movflags +faststart "$2"
    ;;
  audio)
    ff -i "$1" -vn -c:a aac -b:a 192k -ac 2 -movflags +faststart "$2"
    ;;
  peaks)
    n="${3:-800}"
    ffmpeg -nostdin -hide_banner -loglevel error -i "$1" -ac 1 -ar 8000 -f s16le - | python3 -c "
import sys, struct, json
d = sys.stdin.buffer.read(); s = struct.unpack('<%dh' % (len(d) // 2), d); n = $n; k = max(1, len(s) // n)
p = [max(abs(x) for x in s[i:i + k]) / 32768 for i in range(0, len(s) - k + 1, k)][:n]
print(json.dumps([round(v, 3) for v in p]))" > "$2"
    ;;
  info)
    ffprobe -v error -show_entries format=duration,size,bit_rate:stream=width,height \
      -of default=nw=1 "$1" | paste -sd' ' -
    ;;
  *)
    sed -n '2,20p' "$0"; exit 1
    ;;
esac
