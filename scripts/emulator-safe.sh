#!/usr/bin/env bash
# Boots the Android emulator headless inside a capped cgroup (4.8 GB RAM, 4 cores, low priority)
# and kills it automatically if the laptop's free RAM drops below 1.5 GB.
set -uo pipefail
export ANDROID_HOME="$HOME/Android/Sdk"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
AVD="${1:-verityx_phone}"

systemd-run --user --scope --quiet --unit=verityx-emulator \
  -p MemoryHigh=4300M -p MemoryMax=4800M -p MemorySwapMax=0 -p CPUQuota=400% \
  nice -n 15 emulator -avd "$AVD" -no-window -no-audio -no-boot-anim -no-metrics \
  -gpu swiftshader_indirect -no-snapshot-save -memory 2048 -cores 2 &
EMU_PID=$!

# Watchdog: protect the desktop first.
while kill -0 "$EMU_PID" 2>/dev/null; do
  avail=$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)
  if [ "$avail" -lt 1500 ]; then
    echo "WATCHDOG: only ${avail}MB RAM free — stopping emulator"
    adb emu kill >/dev/null 2>&1 || kill "$EMU_PID"
    sleep 5; kill -9 "$EMU_PID" 2>/dev/null
    exit 2
  fi
  sleep 3
done
echo "emulator exited"
