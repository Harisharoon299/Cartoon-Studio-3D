#!/usr/bin/env bash
# Build Cartoon Studio 3D APK without Gradle (aapt2 + javac + d8 + zipalign + apksigner).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

# ---- Toolchain detection -------------------------------------------------
if [ -z "${JAVA_HOME:-}" ]; then
  if [ -x "/tmp/tools/jdk-17.0.21.1+2/bin/javac" ]; then
    export JAVA_HOME="/tmp/tools/jdk-17.0.21.1+2"
  elif command -v javac >/dev/null 2>&1; then
    export JAVA_HOME="$(dirname "$(dirname "$(readlink -f "$(command -v javac)")")")"
  else
    echo "Java 17 was not found. Set JAVA_HOME first." >&2
    exit 1
  fi
fi
export PATH="$JAVA_HOME/bin:$PATH"

ANDROID_HOME="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/tmp/tools/android-sdk}}"
BT="$ANDROID_HOME/build-tools/34.0.0"
PLATFORM_JAR="$ANDROID_HOME/platforms/android-34/android.jar"
if [ ! -x "$BT/aapt2" ] || [ ! -f "$PLATFORM_JAR" ]; then
  echo "Android SDK 34 was not found at $ANDROID_HOME." >&2
  echo "Install platforms;android-34 and build-tools;34.0.0 with sdkmanager." >&2
  exit 1
fi
if ! command -v zip >/dev/null 2>&1; then
  echo "The 'zip' command is required." >&2
  exit 1
fi

OUT="build/apk"
rm -rf "$OUT"
mkdir -p "$OUT/gen" "$OUT/classes" "$OUT/dex" build

echo "[1/7] Compiling Android resources..."
"$BT/aapt2" compile --dir app/src/main/res -o "$OUT/res.zip"

echo "[2/7] Linking resources and assets..."
"$BT/aapt2" link \
  -I "$PLATFORM_JAR" \
  --manifest app/src/main/AndroidManifest.xml \
  -A app/src/main/assets \
  -o "$OUT/base.apk" \
  --java "$OUT/gen" \
  --min-sdk-version 29 \
  --target-sdk-version 34 \
  --version-code 1 \
  --version-name 1.0 \
  "$OUT/res.zip"

echo "[3/7] Compiling Java..."
find app/src/main/java "$OUT/gen" -name "*.java" | sort > "$OUT/sources.txt"
"$JAVA_HOME/bin/javac" \
  -source 8 -target 8 -encoding UTF-8 \
  -bootclasspath "$PLATFORM_JAR" \
  -classpath "$PLATFORM_JAR" \
  -d "$OUT/classes" \
  @"$OUT/sources.txt"

echo "[4/7] Converting to DEX..."
"$JAVA_HOME/bin/jar" cf "$OUT/classes.jar" -C "$OUT/classes" .
"$BT/d8" --release --lib "$PLATFORM_JAR" --min-api 29 --output "$OUT/dex" "$OUT/classes.jar"

echo "[5/7] Packaging APK..."
cp "$OUT/base.apk" "$OUT/unsigned.apk"
(cd "$OUT/dex" && zip -q -j ../unsigned.apk classes.dex)
"$BT/zipalign" -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"

echo "[6/7] Signing APK..."
mkdir -p android
if [ ! -f android/debug.keystore ]; then
  "$JAVA_HOME/bin/keytool" -genkeypair -v \
    -keystore android/debug.keystore \
    -storepass android -keypass android \
    -alias androiddebugkey \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Cartoon Studio 3D, O=Cartoon Studio, C=US" >/dev/null 2>&1
fi
"$BT/apksigner" sign \
  --ks android/debug.keystore \
  --ks-key-alias androiddebugkey \
  --ks-pass pass:android \
  --key-pass pass:android \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --v3-signing-enabled true \
  --out build/CartoonStudio3D.apk \
  "$OUT/aligned.apk"

echo "[7/7] Verifying APK..."
"$BT/apksigner" verify --verbose build/CartoonStudio3D.apk | sed -n '1,8p'
"$BT/aapt" dump badging build/CartoonStudio3D.apk | sed -n '1,4p'
mkdir -p dist
cp build/CartoonStudio3D.apk dist/CartoonStudio3D.apk
ls -lh build/CartoonStudio3D.apk dist/CartoonStudio3D.apk
echo "APK ready: build/CartoonStudio3D.apk and dist/CartoonStudio3D.apk"
