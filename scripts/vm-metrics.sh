#!/usr/bin/env bash
set -euo pipefail

# Load TELEGRAM_BOT_TOKEN and ADMIN_TELEGRAM_GROUP_ID from backend/.env
ENV_FILE="$HOME/project-tracker/backend/.env"
if [ -f "$ENV_FILE" ]; then
  export $(grep -E '^(TELEGRAM_BOT_TOKEN|ADMIN_TELEGRAM_GROUP_ID)=' "$ENV_FILE" | xargs)
fi

STATE_FILE="/tmp/vm_metrics_alert_state"
touch "$STATE_FILE"

send_alert() {
  local msg="$1"
  if [ -n "${TELEGRAM_BOT_TOKEN:-}" ] && [ -n "${ADMIN_TELEGRAM_GROUP_ID:-}" ]; then
    curl -s -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
      -d "chat_id=${ADMIN_TELEGRAM_GROUP_ID}" \
      -d "parse_mode=Markdown" \
      -d "text=${msg}" > /dev/null
  fi
}

CPU=$(top -bn1 | grep "Cpu(s)" | awk '{print int(100 - $8)}')
RAM=$(free | awk '/Mem:/ {print int($3/$2 * 100)}')
DISK=$(df / | awk 'NR==2 {gsub("%",""); print $5}')

ALERTS=""
[ "$CPU" -gt 85 ] && ALERTS="${ALERTS}\n• CPU: *${CPU}%* (>85%)"
[ "$RAM" -gt 85 ] && ALERTS="${ALERTS}\n• RAM: *${RAM}%* (>85%)"
[ "$DISK" -gt 80 ] && ALERTS="${ALERTS}\n• Disk: *${DISK}%* (>80%)"

PREV_STATE=$(cat "$STATE_FILE")

if [ -n "$ALERTS" ]; then
  if [ "$PREV_STATE" != "ALERT" ]; then
    send_alert "🚨 *vm-app Resource Alert*${ALERTS}\nUptime: $(uptime -p)"
    echo "ALERT" > "$STATE_FILE"
  fi
else
  if [ "$PREV_STATE" = "ALERT" ]; then
    send_alert "✅ *vm-app Recovered*\nCPU: ${CPU}% | RAM: ${RAM}% | Disk: ${DISK}%"
    echo "OK" > "$STATE_FILE"
  fi
fi