#!/usr/bin/env bash
# Builds python.wasm: MicroPython 1.29.0 (MIT) with nothing in it that reaches outside a lesson. Only needed to change it.
#   bash python/build.sh <an empty folder to work in, about 2 GB>
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
cd "$1"
[ -d micropython ] || git clone -q --depth 1 --branch v1.29.0 https://github.com/micropython/micropython.git
[ -d emsdk ] || git clone -q --depth 1 --branch 7.0.5 https://github.com/emscripten-core/emsdk.git
(cd emsdk && ./emsdk install 7.0.5 >/dev/null && ./emsdk activate 7.0.5 >/dev/null)
set +u; . emsdk/emsdk_env.sh >/dev/null 2>&1; set -u
rm -rf lesson && mkdir lesson && cd lesson
cp "$here"/{main.c,mpconfigport.h,Makefile} .
make >/dev/null
P=micropython_embed; rm -f $P/port/embed_util.c $P/port/mphalport.c; cp ../micropython/extmod/modrandom.c $P/extmod/
python3 - <<'P'
import glob
def sub(f,a,b):
    s=open(f).read(); assert s.count(a)>=1,(f,a); open(f,'w').write(s.replace(a,b))
p='micropython_embed/py/'
# Dictionaries keep the order things were put in, as in Python.
s=open(p+'objdict.c').read(); i=s.index('void mp_obj_dict_init('); j=s.index('mp_map_init(&dict->map, n_args);',i)+len('mp_map_init(&dict->map, n_args);')
open(p+'objdict.c','w').write(s[:j]+'\n    dict->map.is_ordered = 1;'+s[j:])
# Nothing goes on for ever inside one step either.
sub(p+'runtime.c','    mp_cstack_check(); // enumerate','    lesson_tick();\n    mp_cstack_check(); // enumerate')
sub(p+'mpz.c','static void mpz_need_dig(mpz_t *z, size_t need) {','static void mpz_need_dig(mpz_t *z, size_t need) {\n    for (size_t n = 0; n <= need; n++) lesson_tick();\n    if (need > 1024) mp_raise_msg(&mp_type_OverflowError, MP_ERROR_TEXT("this number is too big"));')
s=open(p+'mpz.c').read(); open(p+'mpz.c','w').write(s.replace('#include "py/mpz.h"','#include "py/mpz.h"\n#include "py/runtime.h"',1))
s=open(p+'vstr.c').read(); a='static void vstr_ensure_extra(vstr_t *vstr, size_t size) {'; assert a in s
open(p+'vstr.c','w').write(s.replace(a,a+'\n    for (size_t n = 0; n <= vstr->len; n += 4096) lesson_tick();'))
# The words of Python itself.
sub(p+'runtime.c',"name '%q' isn't defined","name '%q' is not defined")
sub(p+'parsenum.c','invalid syntax for integer with base %d: ','invalid literal for int() with base %d: ')
sub(p+'runtime.c',"'%s' object isn't iterable","'%s' object is not iterable")
for f in glob.glob(p+'*.c'):
    s=open(f).read(); t=s.replace('"divide by zero"','"division by zero"')
    if s!=t: open(f,'w').write(t)
P
emcc -Oz -DNDEBUG -std=gnu99 -I. -I$P -I$P/port main.c $P/py/*.c $P/extmod/modrandom.c \
  -sSUPPORT_LONGJMP=wasm -sSTANDALONE_WASM --no-entry -sERROR_ON_UNDEFINED_SYMBOLS=1 -sSTACK_SIZE=524288 -sINITIAL_MEMORY=33554432 -sALLOW_MEMORY_GROWTH=0 -sFILESYSTEM=0 -o "$here/python.wasm"
ls -l "$here/python.wasm"
