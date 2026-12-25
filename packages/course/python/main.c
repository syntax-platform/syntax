// The whole of what this Python can reach: `say` hands text out, `ask` fetches the next line of input, `seed` a number.
#include <string.h>
#include "py/builtin.h"
#include "py/compile.h"
#include "py/gc.h"
#include "py/runtime.h"
#include "py/stackctrl.h"

#define FROM(name) __attribute__((import_module("lesson"), import_name(name)))
#define TO(name) __attribute__((export_name(name)))
FROM("say") extern void say(int what, const char *text, size_t length);
FROM("ask") extern int ask(char *into, size_t most);
FROM("seed") extern unsigned int seed(void);
FROM("late") extern int late(void);
enum { PRINTED, ERROR_NAME, ERROR_TEXT, ERROR_LINE, ASKED };

#define HEAP (24 * 1024 * 1024)
#define LINE 1000
static char heap[HEAP];
static char source[65536];

unsigned int lesson_seed(void) { return seed(); }
void mp_hal_stdout_tx_strn_cooked(const char *text, size_t length) { say(PRINTED, text, length); }

// Nothing is given back while a program runs. Each run starts afresh, and one that uses all of this is told so.
void gc_collect(void) {}

void nlr_jump_fail(void *val) { (void)val; __builtin_trap(); }

/** The host ends the program itself: its answer never comes back when the time is up. */
void lesson_tick(void) {
    static unsigned int count;
    if ((++count & 0x3fff) == 0 && late()) __builtin_trap();
}

/** Searching text is comparing it at every place, in a loop the program itself does not turn. */
#undef memcmp
int lesson_compare(const void *one, const void *other, size_t length) {
    for (size_t n = 0; n <= length; n += 64) lesson_tick();
    return memcmp(one, other, length);
}

mp_lexer_t *mp_lexer_new_from_file(qstr name) {
    mp_raise_msg_varg(&mp_type_OSError, MP_ERROR_TEXT("there are no files here"));
}

static void say_asked(void *env, const char *text, size_t length) { (void)env; say(ASKED, text, length); }

static mp_obj_t lesson_input(size_t n, const mp_obj_t *args) {
    if (n) {
        mp_print_t question = {NULL, say_asked};
        mp_obj_print_helper(&question, args[0], PRINT_STR);
    }
    char line[LINE];
    int length = ask(line, LINE);
    if (length < 0) mp_raise_type(&mp_type_EOFError);
    return mp_obj_new_str(line, length);
}
MP_DEFINE_CONST_FUN_OBJ_VAR_BETWEEN(lesson_input_obj, 0, 1, lesson_input);

static void say_print(void *env, const char *text, size_t length) { vstr_add_strn((vstr_t *)env, text, length); }

TO("source") char *lesson_source(void) { return source; }
TO("room") size_t lesson_room(void) { return sizeof(source); }

TO("start") void lesson_start(void) {
    gc_init(heap, heap + HEAP);
    mp_init();
}

/** Runs what stands in `source`, after whatever ran before it. 0 when it came to its end. */
TO("run") int lesson_run(size_t length) {
    int top;
    mp_stack_set_top(&top);
    mp_stack_set_limit(200 * 1024);
    qstr file = qstr_from_str("main.py");
    nlr_buf_t nlr;
    if (nlr_push(&nlr) == 0) {
        mp_lexer_t *lex = mp_lexer_new_from_str_len(file, source, length, 0);
        mp_parse_tree_t tree = mp_parse(lex, MP_PARSE_FILE_INPUT);
        mp_call_function_0(mp_compile(&tree, file, false));
        nlr_pop();
        return 0;
    }
    mp_obj_t error = MP_OBJ_FROM_PTR(nlr.ret_val);
    const char *name = mp_obj_get_type_str(error);
    say(ERROR_NAME, name, strlen(name));
    size_t n, *trace, line = 0;
    mp_obj_exception_get_traceback(error, &n, &trace);
    if (n >= 3) line = trace[1];
    if (nlr_push(&nlr) == 0) {
        vstr_t text;
        vstr_init(&text, 64);
        mp_print_t to = {&text, say_print};
        mp_obj_print_helper(&to, error, PRINT_STR);
        say(ERROR_TEXT, text.buf, text.len);
        nlr_pop();
    }
    say(ERROR_LINE, "", line);
    return 1;
}
