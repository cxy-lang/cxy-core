#!/usr/bin/env bash
# Parse every Cxy source we care about with the tree-sitter grammar and list
# the files that have ERROR or MISSING nodes, with a total. Exits non-zero
# if any file has errors.
#
#   grammar/check-corpus.sh            all sources
#   grammar/check-corpus.sh FILE...    just these files
#
# MONO (default: two levels above this checkout) is the mono-cxy folder that
# holds cxy-cxy and the packages. Set TS to pick another tree-sitter CLI.
set -euo pipefail

GRAMMAR="$(cd "$(dirname "$0")" && pwd)"
CORE="$(dirname "$GRAMMAR")"
MONO="${MONO:-$(dirname "$CORE")}"
TS="${TS:-tree-sitter}"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/cxy-grammar.XXXXXX")"
trap 'rm -rf "$WORK"' EXIT

LIB="$GRAMMAR/cxy.dylib"
if [ ! -f "$LIB" ] || [ "$GRAMMAR/src/parser.c" -nt "$LIB" ] || [ "$GRAMMAR/src/scanner.c" -nt "$LIB" ]; then
  echo "building parser..." >&2
  (cd "$GRAMMAR" && "$TS" build -o "$LIB" >/dev/null)
fi

LIST="$WORK/files"
if [ $# -gt 0 ]; then
  printf '%s\n' "$@" > "$LIST"
else
  {
    find "$MONO/cxy-cxy/stdlib" -type f -name '*.cxy'
    find "$CORE" -type f -name '*.cxy' -not -path '*/.cxy/*' -not -path '*/grammar/*'
    for pkg in cli-kit ui-kit app-kit cxyml js-test tree-sitter lang-kit migent; do
      [ -d "$MONO/$pkg" ] || continue
      find "$MONO/$pkg" -type f -name '*.cxy' -not -path '*/.cxy/*' -not -path '*/node_modules/*' \
        -not -path '*/.claude/*' -not -path '*/.worktrees/*'
    done
  } | sort > "$LIST"
fi

printf '(ERROR) @e\n(MISSING) @m\n' > "$WORK/errors.scm"
if ! "$TS" query -l "$LIB" --lang-name cxy "$WORK/errors.scm" --paths "$LIST" > "$WORK/out" 2> "$WORK/err"; then
  cat "$WORK/err" >&2
  exit 2
fi

# Output: a line naming each file, then one line per capture.
awk -v list="$LIST" '
  BEGIN { while ((getline f < list) > 0) { total++; order[total] = f } }
  /^[^ \t]/ { file = $0; next }
  /capture:/ { n[file]++; errs++ }
  END {
    bad = 0
    for (i = 1; i <= total; i++) {
      f = order[i]
      if (n[f] > 0) { bad++; printf "%5d  %s\n", n[f], f }
    }
    printf "\n%d/%d files clean, %d error nodes\n", total - bad, total, errs + 0
    exit bad > 0 ? 1 : 0
  }' "$WORK/out"
