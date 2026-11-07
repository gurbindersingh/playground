#!/usr/bin/env bash

set -euo pipefail

usage() {
  cat >&2 <<'EOF'
Usage: cut-fast.sh INPUT RANGE [RANGE ...]

Cut INPUT into one file for each RANGE without re-encoding.

Ranges have these forms:
  -END        from the beginning through END
  START-END   from START through END
  START-      from START through the end

Example:
  cut-fast.sh vid.mp4 -2:00 2:00-3:00 3:45-

Output files use the form INPUT.1.EXT, INPUT.2.EXT, and so on.
Existing output numbers are skipped.
EOF
}

fail() {
  printf 'cut-fast.sh: %s\n' "$*" >&2
  exit 1
}

if (($# < 2)); then
  usage
  exit 1
fi

command -v ffmpeg >/dev/null 2>&1 || fail 'ffmpeg is not installed or is not on PATH'

input="$1"
shift

[[ -f "$input" ]] || fail "input file does not exist: $input"

input_dir="${input%/*}"
if [[ "$input_dir" == "$input" ]]; then
  input_dir=.
fi

input_name="${input##*/}"
if [[ "$input_name" != *.* || "$input_name" == .* ]]; then
  fail "input file must have an extension: $input"
fi

stem="${input_name%.*}"
extension=".${input_name##*.}"

clip_number=1
for range in "$@"; do
  # If it's an empty string, skip it
  [[ -n "$range" ]] || continue
  [[ "$range" == *-* ]] || fail "invalid range: $range"

  start="${range%%-*}"
  end="${range#*-}"

  [[ "$end" != *-* ]] || fail "invalid range: $range"
  [[ -n "$start" || -n "$end" ]] || fail "invalid range: $range"

  output="${input_dir}/${stem}.${clip_number}${extension}"
  while [[ -e "$output" || -L "$output" ]]; do
    ((clip_number += 1))
    output="${input_dir}/${stem}.${clip_number}${extension}"
  done

  ffmpeg_args=(ffmpeg -hide_banner -nostdin)
  [[ -n "$start" ]] && ffmpeg_args+=(-ss "$start")
  [[ -n "$end" ]] && ffmpeg_args+=(-to "$end")
  ffmpeg_args+=(-i "$input" -c copy -avoid_negative_ts make_zero -n "$output")

  "${ffmpeg_args[@]}"
  ((clip_number += 1))
done
