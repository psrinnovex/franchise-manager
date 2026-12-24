#!/bin/bash
# build.sh <signing key .p12> <file holding its password> <version number> <version name>: makes franchise-manager.apk
# Needs Ubuntu's own packages only: aapt apksigner zipalign dalvik-exchange android-sdk-platform-23, and a JDK.
# The key never belongs in this repository. Its fingerprint must match site/.well-known/assetlinks.json.
set -e; cd "$(dirname "$0")"; unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS
A=/usr/lib/android-sdk/platforms/android-23/android.jar; O=$(mktemp -d); mkdir -p "$O/gen" "$O/classes"
aapt package -f -m -J "$O/gen" -M AndroidManifest.xml -S res -I "$A" -F "$O/a.apk" -0 arsc --min-sdk-version 23 --target-sdk-version 36 --version-code "$3" --version-name "$4"
javac -nowarn -Xlint:-options -source 8 -target 8 -bootclasspath "$A" -d "$O/classes" $(find src "$O/gen" -name '*.java')
dalvik-exchange --dex --min-sdk-version=23 --output="$O/classes.dex" "$O/classes"
(cd "$O" && aapt add a.apk classes.dex > /dev/null)
zipalign -f -p 4 "$O/a.apk" "$O/b.apk"
apksigner sign --ks "$1" --ks-type PKCS12 --ks-pass "file:$2" --ks-key-alias franchise --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --out franchise-manager.apk "$O/b.apk"
rm -rf "$O" franchise-manager.apk.idsig; ls -l franchise-manager.apk
