#!/bin/sh
# From repository root. Caller must reserve a GPU slot before GL=1.
set -eu
: "${GL:?Use GL=0 for static or GL=1 for a reserved WebGL lane}"
: "${INPUT_DIR:=../mw79-input}"
for W in 390 1350; do
  for MODE in base after; do
    printf '%s · GL=%s W=%s MODE=%s\n' "$(date -u +%FT%TZ)" "$GL" "$W" "$MODE"
    W="$W" MODE="$MODE" GL="$GL" python tools/coverage79/browser.py >"$INPUT_DIR/r2-profile-$MODE-$W-gl$GL.log" 2>&1 || {
      tail -35 "$INPUT_DIR/r2-profile-$MODE-$W-gl$GL.log"
      exit 1
    }
    tail -1 "$INPUT_DIR/r2-profile-$MODE-$W-gl$GL.log"
  done
done
