// Python for a lesson. It can compute, print and ask for a line. It has no files, no clock and no way out.
#include <stdint.h>
#include <alloca.h>
#define MICROPY_CONFIG_ROM_LEVEL (MICROPY_CONFIG_ROM_LEVEL_EXTRA_FEATURES)
#define MICROPY_MPHALPORT_H "port/mphalport.h"
typedef long mp_off_t;
#define MICROPY_ENABLE_COMPILER (1)
#define MICROPY_ENABLE_GC (1)
#define MICROPY_ENABLE_SOURCE_LINE (1)
#define MICROPY_ENABLE_DOC_STRING (1)
#define MICROPY_ERROR_REPORTING (MICROPY_ERROR_REPORTING_DETAILED)
#define MICROPY_FLOAT_IMPL (MICROPY_FLOAT_IMPL_DOUBLE)
#define MICROPY_LONGINT_IMPL (MICROPY_LONGINT_IMPL_MPZ)
#define MICROPY_NLR_SETJMP (1)
#define MICROPY_KBD_EXCEPTION (0)
#define MICROPY_ENABLE_SCHEDULER (0)
#define MICROPY_ENABLE_EXTERNAL_IMPORT (0)
#define MICROPY_READER_VFS (0)
#define MICROPY_PERSISTENT_CODE_LOAD (0)
#define MICROPY_HELPER_REPL (0)
#define MICROPY_VFS (0)
#define MICROPY_PY_IO (0)
#define MICROPY_PY_BUILTINS_INPUT (0)
#define MICROPY_PY_BUILTINS_HELP (0)
#define MICROPY_PY_GC (0)
#define MICROPY_PY_MICROPYTHON (0)
#define MICROPY_PY_THREAD (0)
#define MICROPY_PY_SYS (0)
#define MICROPY_PY_SYS_PS1_PS2 (0)
#define MICROPY_PY_SYS_ATTR_DELEGATION (0)
#define MICROPY_PY_SYS_PATH (0)
#define MICROPY_PY_SYS_ARGV (0)
#define MICROPY_PY_SYS_TRACEBACKLIMIT (0)
#define MICROPY_PY_ASYNCIO (0)
#define MICROPY_PY_SELECT (0)
#define MICROPY_PY_TIME (0)
#define MICROPY_PY_OS (0)
#define MICROPY_PY_UCTYPES (0)
#define MICROPY_PY_DEFLATE (0)
#define MICROPY_PY_JSON (0)
#define MICROPY_PY_RE (0)
#define MICROPY_PY_HEAPQ (0)
#define MICROPY_PY_HASHLIB (0)
#define MICROPY_PY_BINASCII (0)
#define MICROPY_PY_PLATFORM (0)
#define MICROPY_PY_MACHINE (0)
#define MICROPY_PY_FRAMEBUF (0)
#define MICROPY_PY_ERRNO (0)
#define MICROPY_PY_STRUCT (0)
#define MICROPY_PY_MATH (1)
#define MICROPY_PY_RANDOM (1)
#define MICROPY_PY_RANDOM_EXTRA_FUNCS (1)
extern unsigned int lesson_seed(void);
#define MICROPY_PY_RANDOM_SEED_INIT_FUNC (lesson_seed())
extern const struct _mp_obj_fun_builtin_var_t lesson_input_obj;
#define MICROPY_PORT_BUILTINS { MP_ROM_QSTR(MP_QSTR_input), MP_ROM_PTR(&lesson_input_obj) },
#define MP_STATE_PORT MP_STATE_VM
#define MICROPY_PY_BUILTINS_EXECFILE (0)
// Asks the host now and then whether the time is up, wherever a program can go round and round.
extern void lesson_tick(void);
#define MICROPY_VM_HOOK_LOOP lesson_tick();
#define MICROPY_VM_HOOK_RETURN lesson_tick();
#include <string.h>
extern int lesson_compare(const void *one, const void *other, size_t length);
#define memcmp lesson_compare
