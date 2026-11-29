#!/usr/bin/env bash
# Builds the courier app release APK without freezing the laptop:
#  - runs inside a user cgroup capped at 5.5 GB RAM (no swap) and 8 of 16 cores, at lowest priority,
#    so if it overgrows only the build is killed, not the desktop;
#  - Gradle limited to 3 workers and a 2 GB heap; native (CMake/ninja) jobs limited to 3.
# Never run the Android emulator at the same time as this build.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export JAVA_HOME="$HOME/.local/jdk-17"
export ANDROID_HOME="$HOME/Android/Sdk"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"
export CMAKE_BUILD_PARALLEL_LEVEL=3
export NINJA_JOBS=3

cd "$ROOT/mobile"
npx expo prebuild -p android --no-install >/dev/null

exec systemd-run --user --scope --quiet \
  -p MemoryHigh=4500M -p MemoryMax=5500M -p MemorySwapMax=0 -p CPUQuota=800% \
  nice -n 19 ionice -c 3 \
  bash -c 'cd android && ./gradlew assembleRelease --no-daemon --max-workers=3 \
    -PreactNativeArchitectures=arm64-v8a,x86_64 \
    -Dorg.gradle.jvmargs="-Xmx2g -XX:MaxMetaspaceSize=512m" \
    -Dkotlin.daemon.jvm.options=-Xmx1g'
