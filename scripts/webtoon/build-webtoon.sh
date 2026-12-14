#!/usr/bin/env bash
# Build a lesson's review webtoon images from a NotebookLM PDF.
#
# Usage: scripts/webtoon/build-webtoon.sh <pdf> <lab>/<slug> [--fixes <file.py>]
#   e.g. PYTHON=/path/to/venv/bin/python scripts/webtoon/build-webtoon.sh \
#          webtoon-sources/gear-spinner-01.pdf making/gear-spinner-01 \
#          --fixes scripts/webtoon/fixes/gear-spinner-01.py
#
# Writes public/assets/content/<lab>/<slug>/webtoon/p1.webp .. pN.webp
# (N = PDF page count, width 1600 px). Older pK.webp files with K > N are removed.
#
# Steps:
#   1. Render every page with pdftoppm at a resolution that gives width >= 1600 px.
#   2. edit_pages.py: remove the bottom-right watermark on every page. With
#      --fixes, then run that file's apply(page_no, img) for lesson-specific
#      edits (see scripts/webtoon/fixes/).
#   3. Encode with cwebp at width 1600; check each page <= 400 KB, total <= 2 MB.
#   4. Write before/after crops of each page's bottom-right corner to REVIEW_DIR
#      (default: a new temp dir) and print its path. Look at them before committing.
#   5. Print the pages[] JSON stub for the lesson's "webtoon" field. Fill in
#      each alt.ko with that page's dialogue and captions.
#
# Env:
#   PYTHON      Python with Pillow (default: python3). Pillow is a dev-only
#               tool, never a package.json dependency; a throwaway venv works.
#   WEBP_Q      cwebp quality (default 80). Lower toward 70 if a page is too big.
#   REVIEW_DIR  where review crops go (default: mktemp -d).
#
# Needs: pdfinfo + pdftoppm (poppler), cwebp (libwebp).
set -euo pipefail

usage() {
  echo "usage: $0 <pdf> <lab>/<slug> [--fixes <file.py>]" >&2
  exit 2
}

[ "$#" -ge 2 ] || usage
pdf=$1
lesson=$2
shift 2
fixes=""
while [ "$#" -gt 0 ]; do
  case $1 in
    --fixes)
      [ "$#" -ge 2 ] || usage
      fixes=$2
      shift 2
      ;;
    *) usage ;;
  esac
done

[[ $lesson =~ ^[a-z0-9-]+/[a-z0-9-]+$ ]] || { echo "lesson id must look like making/gear-spinner-01" >&2; exit 2; }
[ -f "$pdf" ] || { echo "no such PDF: $pdf" >&2; exit 1; }
[ -z "$fixes" ] || [ -f "$fixes" ] || { echo "no such fixes file: $fixes" >&2; exit 1; }

py=${PYTHON:-python3}
q=${WEBP_Q:-80}
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
src_rel="assets/content/$lesson/webtoon"
out="$root/public/$src_rel"
width=1600
max_page=409600   # 400 KB
max_total=2097152 # 2 MB

for tool in pdfinfo pdftoppm cwebp; do
  command -v "$tool" >/dev/null || { echo "missing tool: $tool" >&2; exit 1; }
done
"$py" -c 'import PIL' 2>/dev/null || { echo "Pillow not found for $py (set PYTHON)" >&2; exit 1; }

info=$(pdfinfo "$pdf")
pages=$(awk '/^Pages:/ {print $2}' <<<"$info")
page_w=$(awk '/^Page size:/ {print $3}' <<<"$info")
[ -n "$pages" ] && [ "$pages" -ge 1 ] || { echo "cannot read page count" >&2; exit 1; }
# Smallest dpi (>= 72) that renders the page at least $width px wide.
dpi=$(awk -v w="$page_w" -v t="$width" 'BEGIN { d = t * 72 / w; d = (d == int(d)) ? d : int(d) + 1; print (d < 72) ? 72 : d }')

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
review=${REVIEW_DIR:-$(mktemp -d)}
mkdir -p "$review"

echo "$pdf: $pages page(s), ${page_w} pt wide, rendering at $dpi dpi"
pdftoppm -png -r "$dpi" "$pdf" "$tmp/p"
rendered=$(find "$tmp" -maxdepth 1 -name 'p-*.png' | wc -l | tr -d ' ')
[ "$rendered" -eq "$pages" ] || { echo "rendered $rendered pages, expected $pages" >&2; exit 1; }

edit_args=("$tmp" "$tmp/edited" --review "$review")
[ -z "$fixes" ] || edit_args+=(--fixes "$fixes")
"$py" "$here/edit_pages.py" "${edit_args[@]}"

mkdir -p "$out"
for f in "$out"/p*.webp; do
  [ -e "$f" ] || continue
  n=${f##*/p}
  n=${n%.webp}
  if [[ $n =~ ^[0-9]+$ ]] && [ "$n" -gt "$pages" ]; then
    rm "$f"
    echo "removed stale $f"
  fi
done

total=0
fail=0
for n in $(seq 1 "$pages"); do
  cwebp -quiet -q "$q" -resize "$width" 0 "$tmp/edited/p$n.png" -o "$out/p$n.webp"
  size=$(wc -c <"$out/p$n.webp" | tr -d ' ')
  total=$((total + size))
  status=ok
  if [ "$size" -gt "$max_page" ]; then status="TOO BIG (> 400 KB)"; fail=1; fi
  printf 'p%s.webp  %7d bytes  %s\n' "$n" "$size" "$status"
done
printf 'total    %7d bytes  %s\n' "$total" "$([ "$total" -le "$max_total" ] && echo ok || echo 'TOO BIG (> 2 MB)')"
[ "$total" -le "$max_total" ] || fail=1
if [ "$fail" -ne 0 ]; then
  echo "size budget exceeded; retry with a lower WEBP_Q (now $q)" >&2
  exit 1
fi

echo
echo "review crops (bottom-right corner, before above / after below): $review"
echo
echo "pages[] stub for the lesson's \"webtoon\" field (fill in alt.ko):"
echo "["
for n in $(seq 1 "$pages"); do
  sep=","
  [ "$n" -eq "$pages" ] && sep=""
  printf '  { "id": "webtoon-p%s", "kind": "image", "src": "%s/p%s.webp", "alt": { "ko": "" } }%s\n' "$n" "$src_rel" "$n" "$sep"
done
echo "]"
