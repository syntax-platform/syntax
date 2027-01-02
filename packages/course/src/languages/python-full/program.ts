/**
 * Runs a learner's program and its tests in full Python, with the same answer as `parts/code/python-harness.ts`. Python
 * itself loads this once and calls `lesson_run` for each job, so it is Python in a string.
 *
 * The libraries take seconds to start, so one Python does job after job. What a program can leave behind is put back
 * before the next one: the modules, the names built into Python, chance, and the drawings.
 */
export const RUN_IN_PYTHON = String.raw`
import ast, base64, builtins, errno, importlib.abc, importlib.machinery, io, json, linecache, math, random, sys, types

MAX_LINES, MAX_TEXT, ENDLESS, MAX_PICTURES = 200, 2000, 2000, 6

class PrintLimit(BaseException): pass
class TimeLimit(BaseException): pass

class Said(io.TextIOBase):
    """What is printed. What is typed is seen too, and kept apart from what the program itself says."""
    def __init__(self, tell):
        self.all, self.own, self.bare, self.room, self.breaks, self.rest, self.sent, self.tell = [], [], [], 0, 0, "", 0, tell
    def writable(self): return True
    def write(self, text):
        self.add(text)
        self.own.append(text)
        self.bare.append(text)
        return len(text)
    def asked(self, text):
        # What input() shows before it waits. A test may be written with it or without it, so it is kept apart too.
        self.add(text)
        self.own.append(text)
    def add(self, text):
        self.room += len(text)
        self.breaks += text.count("\n")
        if self.room > MAX_LINES * MAX_TEXT or self.breaks > ENDLESS: raise PrintLimit()
        self.all.append(text)
        if not self.tell: return
        *lines, self.rest = (self.rest + text).split("\n")
        for line in lines:
            if self.sent < MAX_LINES: self.tell({"line": line[:MAX_TEXT]})
            self.sent += 1

class Files(importlib.abc.MetaPathFinder, importlib.abc.Loader):
    """The other files of a program, and of the libraries only those its lesson has."""
    def __init__(self, files, missing): self.files, self.missing = files, missing
    def find_spec(self, name, path=None, target=None):
        if name in self.files: return importlib.machinery.ModuleSpec(name, self)
        if name in self.missing: raise ModuleNotFoundError(f"No module named '{name}'", name=name)
    def create_module(self, spec): return None
    def exec_module(self, module): exec(compile(self.files[module.__name__], module.__name__ + ".py", "exec"), module.__dict__)

def plain(value):
    """A value as JSON could say it, so that a list of numpy or pandas is compared like any other."""
    kind = type(value).__module__.split(".")[0]
    if kind == "pandas" and hasattr(value, "to_dict") and hasattr(value, "columns"): return {str(name): plain(value[name]) for name in value.columns}
    if kind in ("numpy", "pandas") and hasattr(value, "tolist"): return plain(value.tolist())
    if isinstance(value, (list, tuple)): return [plain(one) for one in value]
    if isinstance(value, dict): return {(key if isinstance(key, str) else json.dumps(plain(key))): plain(one) for key, one in value.items()}
    if isinstance(value, float) and math.isnan(value): return None
    return value

def same(a, b):
    n = (int, float)
    if isinstance(a, bool) != isinstance(b, bool): return False
    if isinstance(a, n) and isinstance(b, n): return a == b or abs(a - b) <= 1e-9 * max(1, abs(a), abs(b))
    if isinstance(a, list) and isinstance(b, list): return len(a) == len(b) and all(map(same, a, b))
    if isinstance(a, dict) and isinstance(b, dict): return a.keys() == b.keys() and all(same(a[key], b[key]) for key in a)
    return a == b

def shown(value):
    scalar = type(value).__module__ == "numpy" and getattr(value, "ndim", 1) == 0
    return repr(value.item() if scalar else value)

def tidy(text): return "\n".join(line.rstrip() for line in text.split("\n")).rstrip("\n")
def lines_of(text): return [line[:MAX_TEXT] for line in text.removesuffix("\n").split("\n")[:MAX_LINES]] if text else []

def given(source, when):
    """The same program with other values in it, on the lines they stood on."""
    lines = source.split("\n")
    for name, value in (when or {}).items():
        for i, line in enumerate(lines):
            if line.startswith(name) and line[len(name):].lstrip().startswith("=") and not line[len(name):].lstrip().startswith("=="):
                lines[i] = f"{name} = {value!r}"
                break
    return "\n".join(lines)

def loop_at(source, line):
    """The loop a line is in: a while before a for, since only that one can go on for ever by itself."""
    try: loops = [one for one in ast.walk(ast.parse(source)) if isinstance(one, (ast.While, ast.For)) and one.lineno <= line <= one.end_lineno]
    except SyntaxError: return line
    whiles = [one for one in loops if isinstance(one, ast.While)]
    return max((one.lineno for one in whiles or loops), default=line)

KEPT_MODULES, KEPT_BUILTINS, KEPT_FINDERS = set(), {}, []
def keep():
    """What Python is before any program has run."""
    KEPT_MODULES.update(sys.modules)
    KEPT_BUILTINS.update(builtins.__dict__)
    KEPT_FINDERS[:] = sys.meta_path
def put_back(seed):
    for name in set(sys.modules) - KEPT_MODULES:
        if name.split(".")[0] in own_files: del sys.modules[name]
    builtins.__dict__.clear()
    builtins.__dict__.update(KEPT_BUILTINS)
    sys.meta_path[:] = KEPT_FINDERS
    random.seed(seed)
    for name, real in CHANCE.items(): setattr(random, name, real)
    if "numpy" in sys.modules: sys.modules["numpy"].random.seed(None if seed is None else seed % 2 ** 32)
    if "matplotlib.pyplot" in sys.modules:
        sys.modules["matplotlib.pyplot"].close("all")
        sys.modules["matplotlib"].rcdefaults()
own_files = set()
CHANCE = {name: getattr(random, name) for name in ("randint", "randrange", "choice", "random", "uniform")}
def fix_chance(values):
    """What chance gives in a test, in order."""
    if not values: return
    left = iter(values * 1000)
    for name in CHANCE: setattr(random, name, lambda *_, **__: next(left))

def lesson_run(asked, tell, watch):
    job = json.loads(asked)
    say = lambda step: tell(json.dumps(step))
    files = {file["name"]: file["code"] for file in job.get("files") or []}
    sources = {"main.py": job["source"], **{name + ".py": code for name, code in files.items()}}
    pictures = []

    def stop(error, source):
        name, message = type(error).__name__, str(error)
        if isinstance(error, KeyboardInterrupt): name, message = "TimeLimit", "The program ran too long."
        if isinstance(error, OSError) and error.errno == errno.ENOSPC: name, message = "MemoryError", ""
        if isinstance(error, PrintLimit): message = "The program printed too much."
        if isinstance(error, RecursionError): name, message = "RuntimeError", "maximum recursion depth exceeded"
        of, line = None, None
        if isinstance(error, SyntaxError):
            of, line, message = error.filename, error.lineno, error.msg or message
            if name == "TabError": name = "IndentationError"
        else:
            at = error.__traceback__
            while at:
                if at.tb_frame.f_code.co_filename in sources: of, line = at.tb_frame.f_code.co_filename, at.tb_lineno
                at = at.tb_next
        text = sources.get(of, "")
        if line and name in ("TimeLimit", "PrintLimit"): line = loop_at(text, line)
        end = len(text.rstrip().split("\n"))
        said = {"name": name, "message": message[:300], "line": min(line, end) if line else None, "atEnd": name == "SyntaxError" and bool(line) and line >= end}
        if of and of != "main.py": said["file"] = of[:-3]
        return said

    class One:
        """One start of the program, with names of its own."""
        def __init__(self, typed, live, chance=None):
            own_files.update(files)
            put_back(job.get("seed"))
            fix_chance(chance)
            sys.meta_path.insert(0, Files(files, set(job.get("without") or [])))
            self.typed, self.left, self.said = typed or [], list(typed or []), Said(say if live else None)
            self.live, self.names = live, {"__name__": "__main__", "__builtins__": builtins}
        def ask(self, words=""):
            self.said.asked(str(words))
            if not self.left: raise EOFError()
            line = str(self.left.pop(0))
            self.said.add(line + "\n")
            return line
        def drawn(self, *_, **__):
            plt = sys.modules.get("matplotlib.pyplot")
            if not plt: return
            for number in plt.get_fignums():
                if self.live and len(pictures) < MAX_PICTURES:
                    into = io.BytesIO()
                    plt.figure(number).savefig(into, format="png", dpi=144, bbox_inches="tight")
                    pictures.append("data:image/png;base64," + base64.b64encode(into.getvalue()).decode())
        def run(self, source, name="main.py", work=None):
            before = sys.stdout, sys.stderr
            sys.stdout, sys.stderr, builtins.input = self.said, io.StringIO(), self.ask
            plt = sys.modules.get("matplotlib.pyplot")
            if plt:
                def show(*_, **__):
                    self.drawn()
                    plt.close("all")
                plt.show = show
            try:
                watch(True)
                if work: work()
                else: exec(compile(source, name, "exec"), self.names)
            except SystemExit: pass
            except BaseException as error:
                watch(False)
                return stop(error, source)
            finally:
                watch(False)
                sys.stdout, sys.stderr = before

    tests = job["tests"]
    first = tests[0] if tests else {}
    began = given(job["source"], first.get("when"))
    main = One(first.get("types"), True, first.get("random"))
    stopped = main.run(began)
    if not stopped: stopped = main.run(began, work=main.drawn)
    heard = "".join(main.said.all)
    out = {"printed": lines_of(heard), "more": heard.count("\n") > MAX_LINES, "stopped": stopped, "tests": [], "pictures": pictures}
    if stopped and (not job.get("each") or stopped["name"] in ("SyntaxError", "IndentationError", "TimeLimit", "PrintLimit")): return json.dumps(out)

    for i, test in enumerate(tests):
        run, gives = test.get("run"), "gives" in test
        result = {"ok": True, "got": None, "type": None, "wanted": None, "printed": None, "stopped": None}
        is_main = i == 0 and not run
        one, source, before = main if is_main else One(test.get("types"), False, test.get("random")), given(job["source"], test.get("when")), None
        error = stopped if is_main else one.run(source)
        # It stopped after making its functions, so they can still be asked.
        if error and job.get("each") and run and not error["name"].endswith("Limit"): before, error = error, None
        if not error and run:
            one.said.own.clear()
            one.said.bare.clear()
            error = one.run("lesson_got = (" + run + "\n)", "the test")
            if error and before and error["name"] == "NameError" and not error["line"]: error = before
            if not error:
                got = one.names["lesson_got"]
                def judge():
                    result["got"] = shown(got)[:400]
                    kind = plain(got)
                    result["type"] = "undefined" if got is None else "string" if isinstance(kind, str) else "number" if isinstance(kind, (int, float)) and not isinstance(kind, bool) else "other"
                    if gives:
                        result["wanted"] = repr(test["gives"])
                        result["ok"] = bool(same(kind, plain(test["gives"])))
                error = one.run("", work=judge)
        if error: result["ok"], result["stopped"] = False, error
        printed = tidy("".join(one.said.own))
        if test.get("prints") is not None:
            result["printed"] = printed[:1000]
            if tidy(test["prints"]) == tidy("".join(one.said.bare)): result["printed"] = tidy("".join(one.said.bare))[:1000]
            if result["printed"] != tidy(test["prints"]): result["ok"] = False
        # A program of the learner's own: it asks as often as someone types, and says something back.
        if not error and not run and not gives and test.get("prints") is None:
            wanted, answered = len(one.typed), len(one.typed) - len(one.left)
            result["printed"] = printed[:1000]
            if answered < wanted: result["said"] = f"It asks {answered} question{'' if answered == 1 else 's'}, and it should ask {wanted}." if answered else "It asks nothing yet. A question is asked with ${'`input()`'}."
            elif not printed and not pictures: result["said"] = "It asks, and then says nothing back. Print a reply."
            if result.get("said"): result["ok"] = False
        out["tests"].append(result)
        say({"test": result})
    put_back(None)
    return json.dumps(out)
`
