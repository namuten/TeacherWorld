#!/usr/bin/env bash
# Run the A04 QA/Reviewer teammate (Gemini model via Antigravity CLI `agy`, headless) on one task.
# Gemini CLI is not used: Google rejects personal accounts on it (IneligibleTierError).
#
# Usage: scripts/gemini-qa.sh <task-slug> <prompt-file>
#   task-slug   short kebab-case id, e.g. stage1-review
#   prompt-file markdown file with the task brief (written by the Team Leader)
#
# Env:
#   GEMINI_QA_BIN      agy binary (default ~/.gemini/bin/agy, else `agy` on PATH)
#   GEMINI_QA_MODEL    model (default gemini-4-neon-high). Must stay a Gemini model:
#                      A04's value is a non-Claude review. List: `agy models`
#   GEMINI_QA_TIMEOUT  print-mode time limit (default 45m)
#   GEMINI_QA_SANDBOX  1 (default) = run with --sandbox (terminal restrictions), 0 = off
#   GEMINI_QA_NO_TMUX  1 = do not open/reuse the tmux log pane
#
# Output: docs/qa/runs/<timestamp>-<task-slug>/{prompt.md,output.log,guard.txt}
# Exit codes: agy's exit code; 3 = files outside A04 ownership changed; 4 = non-Gemini model requested.
set -u

if [ $# -ne 2 ]; then
  echo "usage: $0 <task-slug> <prompt-file>" >&2
  exit 2
fi

TASK="$1"
PROMPT_FILE="$2"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT" || exit 2

[ -f "$PROMPT_FILE" ] || { echo "prompt file not found: $PROMPT_FILE" >&2; exit 2; }
AGY="${GEMINI_QA_BIN:-$HOME/.gemini/bin/agy}"
[ -x "$AGY" ] || AGY="$(command -v agy || true)"
[ -n "$AGY" ] || { echo "Antigravity CLI (agy) not found" >&2; exit 2; }
MODEL="${GEMINI_QA_MODEL:-gemini-4-neon-high}"
case "$MODEL" in gemini-*) ;; *) echo "A04 must use a Gemini model, got: $MODEL" >&2; exit 4;; esac

STAMP="$(date +%Y%m%d-%H%M%S)"
RUN_DIR="docs/qa/runs/${STAMP}-${TASK}"
mkdir -p "$RUN_DIR"
LOG="$RUN_DIR/output.log"
GUARD="$RUN_DIR/guard.txt"
cp "$PROMPT_FILE" "$RUN_DIR/prompt.md"
: > "$LOG"

# Paths A04 may write (see docs/agent-responsibilities.md).
ALLOWED_RE='^\./(docs/qa/|tests/e2e/)'

snapshot() {
  find . -type f \
    -not -path './node_modules/*' -not -path './.git/*' \
    -not -path './dist/*' -not -path './dist-e2e/*' -not -path './coverage/*' -not -path './test-results/*' \
    -not -path './playwright-report/*' -not -path './docs/qa/runs/*' \
    -print0 | xargs -0 shasum 2>/dev/null | sort -k2
}

BEFORE="$(mktemp)"; AFTER="$(mktemp)"
snapshot > "$BEFORE"

# tmux log pane (reused across runs, identified by pane title).
if [ "${GEMINI_QA_NO_TMUX:-0}" != "1" ] && [ -n "${TMUX:-}" ]; then
  PANE="$(tmux list-panes -a -F '#{pane_id} #{pane_title}' | awk '$2=="gemini-qa"{print $1; exit}')"
  if [ -n "$PANE" ]; then
    tmux respawn-pane -k -t "$PANE" "tail -n +1 -F '$ROOT/$LOG'"
  else
    PANE="$(tmux split-window -h -d -P -F '#{pane_id}' -c "$ROOT" "tail -n +1 -F '$ROOT/$LOG'")"
    tmux select-pane -t "$PANE" -T gemini-qa
  fi
fi

FULL_PROMPT="You are A04 QA/Reviewer on the TeacherWorld project. First read GEMINI.md in the project root and follow it exactly.

Task id: ${TASK}
Run directory for this task: ${RUN_DIR}

$(cat "$PROMPT_FILE")"

ARGS="--dangerously-skip-permissions --output-format text --model $MODEL --print-timeout ${GEMINI_QA_TIMEOUT:-45m}"
[ "${GEMINI_QA_SANDBOX:-1}" = "1" ] && ARGS="$ARGS --sandbox"

{
  echo "=== gemini-qa | task=${TASK} | $(date '+%F %T') | args: ${ARGS} ==="
  echo
} >> "$LOG"

# shellcheck disable=SC2086
"$AGY" $ARGS -p "$FULL_PROMPT" < /dev/null >> "$LOG" 2>&1
CODE=$?

snapshot > "$AFTER"
CHANGED="$(diff "$BEFORE" "$AFTER" | awk '/^[<>]/{print $3}' | sort -u)"
VIOLATIONS="$(printf '%s\n' "$CHANGED" | grep -v '^$' | grep -Ev "$ALLOWED_RE" || true)"
rm -f "$BEFORE" "$AFTER"

{
  echo "task: ${TASK}"
  echo "agy_exit: ${CODE}"
  echo "changed_files:"
  printf '%s\n' "$CHANGED" | sed '/^$/d; s/^/  /'
  echo "ownership_violations:"
  printf '%s\n' "$VIOLATIONS" | sed '/^$/d; s/^/  /'
} > "$GUARD"

{
  echo
  echo "=== done | exit=${CODE} | $(date '+%F %T') ==="
  cat "$GUARD"
} >> "$LOG"

if [ -n "$VIOLATIONS" ]; then
  echo "OWNERSHIP VIOLATION — see $GUARD" >&2
  exit 3
fi
exit "$CODE"
