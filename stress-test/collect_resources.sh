#!/usr/bin/env bash
set -euo pipefail

MODE="${MODE:-local}"
INTERVAL_SECONDS="${INTERVAL_SECONDS:-2}"
SSH_TARGET="${SSH_TARGET:-}"
SSH_KEY="${SSH_KEY:-}"
OUT="${OUT:-stress-test/raw/resources.csv}"
mkdir -p "$(dirname "$OUT")"
if [[ ! "$INTERVAL_SECONDS" =~ ^[1-9][0-9]*$ ]]; then echo 'INTERVAL_SECONDS must be a positive integer' >&2; exit 2; fi
if [[ "$MODE" != local && "$MODE" != ssh ]]; then echo 'MODE must be local or ssh' >&2; exit 2; fi
if [[ "$MODE" == ssh && ( -z "$SSH_TARGET" || -z "$SSH_KEY" ) ]]; then echo 'SSH_TARGET and SSH_KEY are required for MODE=ssh' >&2; exit 2; fi

db_connections() {
  local container query
  container="$(sudo -n docker ps --filter 'ancestor=postgres:16-alpine' --format '{{.Names}}' 2>/dev/null | head -n1 || true)"
  if [[ -z "$container" ]]; then printf ','; return; fi
  query="SELECT count(*) FILTER (WHERE state = 'active'), count(*) FILTER (WHERE wait_event_type = 'Lock') FROM pg_stat_activity;"
  sudo -n docker exec -e "STRESS_QUERY=$query" "$container" sh -lc 'psql -X -qAt -U "${POSTGRES_USER:-postgres}" -d "${POSTGRES_DB:-postgres}" -c "$STRESS_QUERY"' 2>/dev/null | head -n1 | tr '|' ',' || true
}

sample_loop() {
  local output="$1" include_header="${2:-1}" timestamp cpu ram_mb host_total_mb ram_pct db_counts stats
  if [[ "$include_header" == 1 ]]; then
    printf 'timestamp,cpu_percent,ram_used_mb,ram_percent,db_active_connections,db_waiting_connections\n' > "$output"
  fi
  while true; do
    timestamp="$(date -u +'%Y-%m-%dT%H:%M:%SZ')"
    stats="$(sudo -n docker stats --no-stream --format '{{.CPUPerc}}|{{.MemUsage}}' 2>/dev/null || true)"
    if [[ -z "$stats" ]]; then
      cpu=""; ram_mb=""; ram_pct=""
    else
      read -r cpu ram_mb < <(awk -F'|' 'function to_mb(value,number,unit){gsub(/^[[:space:]]+|[[:space:]]+$/, "", value);number=value;gsub(/[^0-9.]/,"",number);unit=value;gsub(/[0-9.[:space:]]/,"",unit);if(unit=="KiB")return number/1024;if(unit=="MiB")return number;if(unit=="GiB")return number*1024;if(unit=="kB")return number/1000;if(unit=="GB")return number*1000;if(unit=="B")return number/(1024*1024);return 0}{cpu=$1;gsub(/[^0-9.]/,"",cpu);c+=cpu;split($2,memory,"/");r+=to_mb(memory[1])}END{printf "%.2f %.2f\n",c,r}' <<< "$stats")
      host_total_mb="$(awk '/MemTotal:/ {printf "%.2f", $2/1024}' /proc/meminfo)"
      ram_pct="$(awk -v used="$ram_mb" -v total="$host_total_mb" 'BEGIN {if(total>0)printf "%.2f",used*100/total; else printf ""}')"
    fi
    db_counts="$(db_connections 2>/dev/null || true)"
    [[ "$db_counts" == *,* ]] || db_counts=','
    printf '%s,%s,%s,%s,%s\n' "$timestamp" "$cpu" "$ram_mb" "$ram_pct" "$db_counts" >> "$output"
    sleep "$INTERVAL_SECONDS"
  done
}

if [[ "${STRESS_REMOTE_SAMPLER:-0}" == 1 ]]; then
  sample_loop "$OUT" 0
elif [[ "$MODE" == local ]]; then
  sample_loop "$OUT"
else
  printf 'timestamp,cpu_percent,ram_used_mb,ram_percent,db_active_connections,db_waiting_connections\n' > "$OUT"
  ssh -i "$SSH_KEY" -o BatchMode=yes -o StrictHostKeyChecking=yes "$SSH_TARGET" \
    "MODE=local OUT=/dev/stdout STRESS_REMOTE_SAMPLER=1 INTERVAL_SECONDS=$INTERVAL_SECONDS bash -s" < "$0" >> "$OUT"
fi
