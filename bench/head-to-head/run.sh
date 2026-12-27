#!/bin/bash
# One benchmark run: one tool, one site, one headless Claude Code session, nobody steering.
# usage: run.sh <site> <link|cloner|roto> <port>
set -uo pipefail
SITE=$1; TOOL=$2; PORT=$3
ROOT=${ROOT:-$HOME/rotoscoper-bench}
URL=https://$SITE.framer.website
DIR=$ROOT/$SITE/$TOOL
LOG=$ROOT/logs/$SITE-$TOOL
mkdir -p "$ROOT/logs"
REQUEST="Rebuild $URL in this repo. Match its layout and motion on desktop, tablet and phone."
case $TOOL in
  link)   PROMPT="$REQUEST" ;;
  cloner) PROMPT="/clone-website $REQUEST" ;;
  roto)   PROMPT="/rotoscoper $REQUEST" ;;
esac
SYSTEM="No one is watching this session: nobody will answer questions or approve anything, so make your own decisions and keep going until the work is finished. Run any dev or preview server on port $PORT; other work on this machine uses other ports, so leave processes on other ports alone. When you are done, leave a file RUN.md in the project root saying how to start the finished site."
printf '%s\n\n--- appended to the system prompt ---\n%s\n' "$PROMPT" "$SYSTEM" > "$LOG.prompt.txt"
cd "$DIR"
START=$(date +%s)
ROTO_SHARE=0 ROTO_TELEMETRY=0 NEXT_TELEMETRY_DISABLED=1 CLAUDE_CONFIG_DIR=$ROOT/.claude-clean \
  timeout 18000 claude -p "$PROMPT" \
  --model claude-opus-5-5 --dangerously-skip-permissions --setting-sources project \
  --mcp-config "$ROOT/mcp.json" --strict-mcp-config --append-system-prompt "$SYSTEM" \
  --output-format stream-json --verbose > "$LOG.jsonl" 2> "$LOG.err"
CODE=$?
END=$(date +%s)
echo "{\"site\":\"$SITE\",\"tool\":\"$TOOL\",\"url\":\"$URL\",\"port\":$PORT,\"exit\":$CODE,\"seconds\":$((END-START)),\"started\":$START}" > "$LOG.meta.json"
# stop anything this run left serving
for pid in $(lsof -ti tcp -sTCP:LISTEN 2>/dev/null || true); do
  cwd=$(lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p')
  case "$cwd" in "$DIR"*) kill "$pid" 2>/dev/null || true ;; esac
done
