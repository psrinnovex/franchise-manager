#!/bin/bash
# build.sh <owner|staff> <signing key .p12> <file holding its password> <version number> <version name>: makes store-owner.apk or store-staff.apk
# Needs Ubuntu's own packages only: aapt apksigner zipalign dalvik-exchange android-sdk-platform-23, and a JDK.
# The key never belongs in this repository. Its fingerprint must match site/.well-known/assetlinks.json.
set -e; cd "$(dirname "$0")"; unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS
case "$1" in
  owner) PKG=com.pshrinnovex.franchisemanager2; RES="-S res"; PATHS='<data android:path="/" /><data android:pathPrefix="/owner" />' ;;
  staff) PKG=com.pshrinnovex.franchisestaff2; RES="-S staff/res -S res"; PATHS='<data android:pathPrefix="/staff" />' ;;
  *) echo "say owner or staff"; exit 1 ;;
esac
W=store-$1.apk; shift
A=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}; O=$(mktemp -d); mkdir -p "$O/gen" "$O/classes"
sed -e "s/@PKG@/$PKG/" -e "s#@PATHS@#$PATHS#" -e "s/ fills in the two @ marks/ made this copy/" AndroidManifest.xml > "$O/AndroidManifest.xml"
aapt package -f -m -J "$O/gen" -M "$O/AndroidManifest.xml" --custom-package com.pshrinnovex.franchisemanager --auto-add-overlay $RES -I "$A" -F "$O/a.apk" -0 arsc --min-sdk-version 23 --target-sdk-version 36 --version-code "$3" --version-name "$4"
javac -nowarn -Xlint:-options -source 8 -target 8 -bootclasspath "$A" -d "$O/classes" $(find src "$O/gen" -name '*.java')
# Ubuntu's dalvik-exchange, or Android's own d8 when that is what is installed.
if command -v dalvik-exchange >/dev/null; then dalvik-exchange --dex --min-sdk-version=23 --output="$O/classes.dex" "$O/classes"
else D8=$(dirname "$(command -v aapt)")/lib/d8.jar; java -cp "$D8" com.android.tools.r8.D8 --lib "$A" --min-api 23 --output "$O" $(find "$O/classes" -name '*.class'); fi
(cd "$O" && aapt add a.apk classes.dex > /dev/null)
zipalign -f -p 4 "$O/a.apk" "$O/b.apk"
apksigner sign --ks "$1" --ks-type PKCS12 --ks-pass "file:$2" --ks-key-alias franchise --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --out "$W" "$O/b.apk"
ls -l "$W"
