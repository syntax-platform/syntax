"""Checks a Java course file with the local JDK: every workspace solution passes its tests, no starter passes,
and every code sample in the words, choices and notes compiles or fails the way the page says.

Run: python3 -I check_java.py COURSE.syntax
Prints a report; exit code 1 if a workspace check fails.
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

WRAP = "public class Main {\n    public static void main(String[] args) {\n%s\n    }\n}\n"

unavailable = []
for name in ("javac", "java"):
    executable = shutil.which(name)
    if executable is None or subprocess.run([executable, "-version"], capture_output=True).returncode:
        unavailable.append(name)
if unavailable:
    sys.exit(f"Cannot check Java examples: {', '.join(unavailable)} cannot start; install a JDK and JRE or fix PATH.")


def run_java(source):
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "Main.java")
        with open(path, "w") as f:
            f.write(source)
        comp = subprocess.run(["javac", "-d", tmp, path], capture_output=True, text=True)
        if comp.returncode:
            errors = [line.split("error: ", 1)[1] for line in comp.stderr.splitlines() if "error: " in line]
            return None, errors
        ran = subprocess.run(["java", "-cp", tmp, "Main"], capture_output=True, text=True, timeout=20)
        return ran.stdout, ran.stderr.strip()


def wrap(snippet):
    if "class Main" in snippet:
        return snippet
    return WRAP % "\n".join("        " + line for line in snippet.splitlines())


def fences(text):
    return re.findall(r"```java\n(.*?)```", text or "", re.S)


failed = False
course = json.load(open(sys.argv[1]))
for lesson in course["lessons"]:
    for page in lesson["pages"]:
        where = f'{lesson["id"]}/{page["id"]}'
        inp = page["input"]
        if page["kind"] == "workspace":
            for f in inp["files"]:
                out, err = run_java(f["solution"])
                for t in inp["tests"]:
                    ok = out is not None and out.rstrip("\n") == t["prints"]
                    print(f"{where}: solution {'PASS' if ok else 'FAIL'}", "" if ok else repr(out or err))
                    failed |= not ok
                sout, serr = run_java(f["code"])
                already = sout is not None and all(sout.rstrip("\n") == t["prints"] for t in inp["tests"])
                print(f"{where}: starter {'ALREADY RIGHT' if already else 'not right yet'} -> {repr(sout) if sout is not None else serr}")
                failed |= already
            for i, snippet in enumerate(fences(inp.get("teach")) + fences(inp.get("prompt"))):
                out, err = run_java(wrap(snippet))
                print(f"{where}: teach sample {i}: {repr(out) if out is not None else 'ERROR ' + str(err)}")
        texts = []
        if page["kind"] == "text":
            texts = fences(inp["body"])
        for part in page.get("before", []):
            texts += fences(part.get("text"))
        for i, snippet in enumerate(texts):
            out, err = run_java(wrap(snippet))
            print(f"{where}: sample {i}: {repr(out) if out is not None else 'ERROR ' + str(err)}")
        if page["kind"] == "read-code":
            out, err = run_java(inp["code"] + "\n")
            print(f"{where}: program: {repr(out) if out is not None else 'ERROR ' + str(err)}")
            for n in inp["notes"]:
                if "try" in n:
                    changed = inp["code"].replace(n["on"], n["try"]["put"], 1)
                    out, err = run_java(changed + "\n")
                    print(f"{where}: try {n['try']['put']!r}: {repr(out) if out is not None else 'ERROR ' + str(err)} | page says {n['try']['see']!r}")
        if page["kind"] in ("choose-one", "choose-many"):
            for ch in inp["choices"]:
                label = ch["label"].strip("`")
                if label.startswith(("System.", "system.", "//")):
                    out, err = run_java(wrap(label))
                    print(f"{where}: choice {ch['id']}: {repr(out) if out is not None else 'ERROR ' + str(err)}")
sys.exit(1 if failed else 0)
