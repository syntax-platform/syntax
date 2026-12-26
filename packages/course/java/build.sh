#!/usr/bin/env bash
# Builds what Java needs here, from sources at fixed revisions: javac of OpenJDK 25 and TeaVM 0.17, as one WebAssembly
# module. Only needed to change them. The same revisions give the same files, byte for byte.
#   JAVA_HOME=<a JDK 25> bash java/build.sh <an empty folder to work in, about 3 GB>
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
cd "$1"
export GRADLE_USER_HOME="$PWD/gradle"
[ -d teavm-javac ] || git clone -q https://github.com/konsoletyper/teavm-javac.git
cd teavm-javac
git checkout -q b89345ad7448692ca06fc5e77dfef96eccdbea88
# The JDK's sources it fetches, and TeaVM's version.
grep -q 'jdk.revision=6c48f4ed707bf0b15f9b6098de30db8aae6fa40f' gradle.properties
grep -q 'teavm = "0.17.0"' gradle/libs.versions.toml
./gradlew --no-daemon --console=plain :compiler:createDist
made=compiler/build
cp $made/generated/teavm/wasm-gc/compiler.wasm "$here/compiler.wasm"
cp $made/classlib/runtime-classlib-teavm.bin "$here/classes.bin"
python3 "$here/library.py" $made/classlib/compile-classlib-teavm.bin "$here/library.bin"
unzip -p "$(find "$GRADLE_USER_HOME" -name 'teavm-wasm-gc-deobfuscator-0.17.0.jar' | head -1)" org/teavm/backend/wasm/deobfuscator.wasm > "$here/traces.wasm"
# The runtime as one expression that gives its `load`, for a worker that cannot import.
python3 - $made/generated/teavm/wasm-gc/compiler.wasm-runtime.js "$here/runtime.js" <<'P'
import sys
code, ends = open(sys.argv[1]).read().strip(), 'export{t as ExitError,k as defaults,r as load,e as wrapImport}'
assert code.rstrip(';').endswith(ends), code[-120:]
open(sys.argv[2], 'w').write("// TeaVM's runtime (Apache License 2.0), changed to be one expression that gives its `load`. See THIRD-PARTY-NOTICES.md.\n(function(){" + code[:code.rindex(ends)] + '\nreturn r})()\n')
P
ls -l "$here"
