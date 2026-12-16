#!/usr/bin/env bash
# Launch, check, or stop the Talespec verification server.
# Records the pid it starts. Never kills by process name.
set -euo pipefail

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ROOT="$(cd "$SKILL_DIR/../../.." && pwd)"
RUN_DIR="$SKILL_DIR/.run"
HOST="127.0.0.1"
PORT="${VERIFY_PORT:-3476}"

usage() {
  echo "usage: server.sh launch|doctor|cleanup" >&2
  exit 2
}

require_port() {
  if ! [[ "$PORT" =~ ^[0-9]+$ ]] || [[ "$PORT" -lt 1 || "$PORT" -gt 65535 ]]; then
    echo "VERIFY_PORT must be a TCP port between 1 and 65535 (got ${PORT})" >&2
    exit 2
  fi
}

listen_inodes() {
  local port_hex
  port_hex="$(printf '%04X' "$1")"
  awk -v port="$port_hex" '$4 == "0A" && $2 ~ ":" port "$" { print $10 }' /proc/net/tcp /proc/net/tcp6 2>/dev/null
}

load_listen_inodes() {
  LISTEN_INODES=()
  local inode
  while read -r inode; do
    [[ -z "$inode" || "$inode" == "0" ]] && continue
    LISTEN_INODES+=("$inode")
  done < <(listen_inodes "$PORT")
}

pid_holds_listen_socket() {
  local pid="$1" fd target inode
  [[ -d "/proc/${pid}/fd" ]] || return 1
  for fd in "/proc/${pid}/fd"/*; do
    target="$(readlink "$fd" 2>/dev/null || true)"
    for inode in "${LISTEN_INODES[@]}"; do
      if [[ "$target" == "socket:[${inode}]" ]]; then
        return 0
      fi
    done
  done
  return 1
}

# Echo the recorded pid, or a descendant that holds the listen socket.
our_listener() {
  local root="$1" status child ppid changed
  load_listen_inodes
  [[ ${#LISTEN_INODES[@]} -gt 0 ]] || return 1
  declare -A is_ours=()
  is_ours["$root"]=1
  changed=1
  while [[ "$changed" -eq 1 ]]; do
    changed=0
    for status in /proc/[0-9]*/status; do
      child="${status#/proc/}"
      child="${child%/status}"
      [[ -n "${is_ours[$child]:-}" ]] && continue
      ppid="$(awk '/^PPid:/ { print $2; exit }' "$status" 2>/dev/null || true)"
      if [[ -n "$ppid" && -n "${is_ours[$ppid]:-}" ]]; then
        is_ours["$child"]=1
        changed=1
      fi
    done
  done
  for child in "${!is_ours[@]}"; do
    if pid_holds_listen_socket "$child"; then
      echo "$child"
      return 0
    fi
  done
  return 1
}

read_run() {
  if [[ ! -f "$RUN_DIR/server.pid" || ! -f "$RUN_DIR/server.port" || ! -f "$RUN_DIR/server.build" ]]; then
    echo "doctor: fail" >&2
    echo "no verification server recorded. Launch one with: $0 launch" >&2
    exit 1
  fi
  PID="$(tr -d '[:space:]' < "$RUN_DIR/server.pid")"
  PORT="$(tr -d '[:space:]' < "$RUN_DIR/server.port")"
  RECORDED_BUILD="$(tr -d '[:space:]' < "$RUN_DIR/server.build")"
  require_port
}

cmdline_of() {
  tr '\0' ' ' < "/proc/$1/cmdline" 2>/dev/null || true
}

stop_pid() {
  local pid="$1"
  if ! kill -0 "$pid" 2>/dev/null; then
    return 0
  fi
  kill "$pid" 2>/dev/null || true
  local i
  for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
    kill -0 "$pid" 2>/dev/null || return 0
    sleep 0.25
  done
  # The pid we started ignored SIGTERM. Signal that pid only.
  kill -KILL "$pid" 2>/dev/null || true
  sleep 0.2
  if kill -0 "$pid" 2>/dev/null; then
    echo "cleanup: pid ${pid} is still alive" >&2
    return 1
  fi
}

cmd_launch() {
  require_port
  mkdir -p "$RUN_DIR"
  if [[ -f "$RUN_DIR/server.pid" ]]; then
    local old
    old="$(tr -d '[:space:]' < "$RUN_DIR/server.pid")"
    if [[ -n "$old" ]] && kill -0 "$old" 2>/dev/null; then
      echo "verification server already running (pid ${old}). Run doctor, or cleanup before launching again." >&2
      exit 1
    fi
  fi
  load_listen_inodes
  if [[ ${#LISTEN_INODES[@]} -gt 0 ]]; then
    echo "port ${PORT} is already taken." >&2
    echo "The occupant was not started by this skill. Do not kill it. Pick a free port: VERIFY_PORT=<free> $0 launch" >&2
    exit 1
  fi
  if [[ ! -f "$ROOT/.next/BUILD_ID" ]]; then
    echo "no production build at ${ROOT}/.next/BUILD_ID. From ${ROOT} run: npm run build" >&2
    exit 1
  fi
  local build_id
  build_id="$(tr -d '[:space:]' < "$ROOT/.next/BUILD_ID")"
  # node stays in the foreground of this pid. nohup keeps it after the script exits.
  # AI_* is set in the environment so a developer's .env.local cannot flip this server to live.
  nohup env AI_PROVIDER=demo AI_MODEL= AI_API_KEY= AI_GATEWAY_API_KEY= \
    node "$ROOT/node_modules/next/dist/bin/next" start -p "$PORT" -H "$HOST" \
    > "$RUN_DIR/server.log" 2>&1 &
  local pid=$!
  printf '%s\n' "$pid" > "$RUN_DIR/server.pid"
  printf '%s\n' "$PORT" > "$RUN_DIR/server.port"
  printf '%s\n' "$build_id" > "$RUN_DIR/server.build"
  disown "$pid" 2>/dev/null || true

  # Doctor is retried: next can accept the port a moment before the home document is served.
  local i
  for i in $(seq 1 40); do
    if ! kill -0 "$pid" 2>/dev/null; then
      echo "server process ${pid} exited before it became usable. Log:" >&2
      tail -n 40 "$RUN_DIR/server.log" >&2 || true
      exit 1
    fi
    if our_listener "$pid" >/dev/null 2>&1 && "$0" doctor >"$RUN_DIR/doctor.out" 2>"$RUN_DIR/doctor.err"; then
      cat "$RUN_DIR/doctor.out"
      echo "ready http://${HOST}:${PORT} pid ${pid} build ${build_id}"
      return 0
    fi
    sleep 0.5
  done
  echo "timed out waiting for a usable server on ${HOST}:${PORT}. Stopping the pid this launch started." >&2
  [[ -f "$RUN_DIR/doctor.err" ]] && cat "$RUN_DIR/doctor.err" >&2
  tail -n 40 "$RUN_DIR/server.log" >&2 || true
  stop_pid "$pid" || true
  exit 1
}

cmd_doctor() {
  read_run
  local base="http://${HOST}:${PORT}"
  if ! kill -0 "$PID" 2>/dev/null; then
    echo "doctor: fail" >&2
    echo "recorded pid ${PID} is not running. Do not attach to whatever else is on port ${PORT}." >&2
    exit 1
  fi
  local listener
  if ! listener="$(our_listener "$PID")"; then
    echo "doctor: fail" >&2
    echo "port ${PORT} is not owned by recorded pid ${PID} (or a child of it)." >&2
    echo "Refuse this port. Do not kill the occupant. Launch on another VERIFY_PORT." >&2
    exit 1
  fi
  local disk_build=""
  if [[ -f "$ROOT/.next/BUILD_ID" ]]; then
    disk_build="$(tr -d '[:space:]' < "$ROOT/.next/BUILD_ID")"
  fi
  if [[ -z "$disk_build" || "$disk_build" != "$RECORDED_BUILD" ]]; then
    echo "doctor: fail" >&2
    echo "right-build: .next/BUILD_ID (${disk_build:-missing}) does not match the build this server was launched with (${RECORDED_BUILD})." >&2
    exit 1
  fi

  local html_file
  html_file="$(mktemp)"
  if ! curl -fsS --max-time 10 "$base/" -o "$html_file"; then
    rm -f "$html_file"
    echo "doctor: fail" >&2
    echo "usable: GET ${base}/ failed" >&2
    exit 1
  fi
  if ! node --input-type=module - "$disk_build" "$html_file" <<'JS'
import { readFileSync } from "node:fs";
const buildId = process.argv[2];
const html = readFileSync(process.argv[3], "utf8");
// Same encoding as Next.js escapeBuildId / doesExportedHtmlMatchBuildId
// (shared/lib/segment-cache/output-export-prefetch-encoding). The comment
// sits immediately after the doctype. Hyphens become underscores so an id
// ending in "-" cannot produce "<!--id--->" and close the comment early.
// Only the first 24 characters are written. The file .next/BUILD_ID keeps
// the raw id, so a raw `<!--${buildId}-->` search misses every id that
// contains "-".
const escaped = buildId.slice(0, 24).replace(/-/g, "_");
const marker = `<!DOCTYPE html><!--${escaped}-->`;
if (buildId.includes("-->")) {
  console.error("right-build: build id contains -->, so Next.js inserts no HTML comment and this response cannot prove the build.");
  process.exit(1);
}
if (!html.startsWith(marker)) {
  const prefix = html.slice(0, 80).replace(/\s+/g, " ");
  console.error(`right-build: home HTML does not start with the build comment for ${buildId}`);
  console.error(`expected: ${marker}`);
  console.error(`got: ${prefix}`);
  process.exit(1);
}
if (!html.includes("工作區")) {
  console.error("usable: home document does not contain the heading 工作區");
  process.exit(1);
}
console.log(`right-build: home HTML starts with ${marker}`);
console.log("usable: home document contains 工作區");
JS
  then
    rm -f "$html_file"
    echo "doctor: fail" >&2
    exit 1
  fi
  rm -f "$html_file"

  local status_file
  status_file="$(mktemp)"
  if ! curl -fsS --max-time 10 "$base/api/ai-status" -o "$status_file"; then
    rm -f "$status_file"
    echo "doctor: fail" >&2
    echo "ai-status: GET ${base}/api/ai-status failed. next start exposes this route. A static GitHub Pages export does not." >&2
    exit 1
  fi
  if ! node --input-type=module - "$status_file" <<'JS'
import { readFileSync } from "node:fs";
let body;
try {
  body = JSON.parse(readFileSync(process.argv[2], "utf8"));
} catch {
  console.error("ai-status: response is not JSON");
  process.exit(1);
}
if (body.mode !== "demo") {
  console.error(`ai-status: mode is ${body.mode} provider ${body.provider ?? ""}. Verification drives demo mode only.`);
  process.exit(1);
}
console.log(`ai-status: mode=${body.mode} provider=${body.provider}`);
JS
  then
    rm -f "$status_file"
    echo "doctor: fail" >&2
    exit 1
  fi
  rm -f "$status_file"

  echo "doctor: ok"
  echo "base: ${base}"
  echo "pid: ${PID}"
  echo "port-owner: ${listener}"
  echo "build: ${disk_build}"
}

cmd_cleanup() {
  if [[ ! -f "$RUN_DIR/server.pid" ]]; then
    echo "cleanup: no recorded pid. Nothing to stop. Evidence under ${SKILL_DIR}/evidence is left in place."
    exit 0
  fi
  local pid port cmd
  pid="$(tr -d '[:space:]' < "$RUN_DIR/server.pid")"
  port="$(tr -d '[:space:]' < "$RUN_DIR/server.port" 2>/dev/null || true)"
  if [[ -z "$pid" ]]; then
    echo "cleanup: pid file is empty. Not killing anything." >&2
    exit 1
  fi
  if ! kill -0 "$pid" 2>/dev/null; then
    rm -f "$RUN_DIR/server.pid" "$RUN_DIR/server.port" "$RUN_DIR/server.build"
    echo "cleanup: pid ${pid} is already gone. Evidence under ${SKILL_DIR}/evidence is left in place."
    exit 0
  fi
  cmd="$(cmdline_of "$pid")"
  PORT="$port"
  load_listen_inodes
  if [[ "$cmd" != *next* ]] || ! pid_holds_listen_socket "$pid"; then
    echo "cleanup: refusing to kill pid ${pid}; it is not a next process still listening on port ${port}." >&2
    echo "cmdline: ${cmd}" >&2
    exit 1
  fi
  stop_pid "$pid"
  rm -f "$RUN_DIR/server.pid" "$RUN_DIR/server.port" "$RUN_DIR/server.build"
  echo "cleanup: stopped pid ${pid}. Evidence under ${SKILL_DIR}/evidence is left in place."
}

[[ $# -eq 1 ]] || usage
case "$1" in
  launch) cmd_launch ;;
  doctor) cmd_doctor ;;
  cleanup) cmd_cleanup ;;
  *) usage ;;
esac
