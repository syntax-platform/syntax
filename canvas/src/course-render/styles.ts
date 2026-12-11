/* The renderer's styles, inside the page's shadow root. Syntax's tokens (syntax-platform/syntax
   src/site/theme/tokens.css), light only for now: a course page is drawn as a learner sees it. */
export const PAGE_CSS = `
:host { all: initial; }
.root {
  --ink: #111318; --muted: #525866; --bg: #ffffff; --tint: #f4f5f7; --border: rgba(17, 19, 24, 0.12);
  --accent: #1d55ee; --accent-ink: #ffffff; --right: #15803d; --wrong: #b91c1c;
  font-family: 'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
  color: var(--ink); background: var(--bg); min-height: 100vh; box-sizing: border-box;
  padding: 48px 24px 32px; line-height: 1.5; -webkit-font-smoothing: antialiased;
}
.page { display: flex; flex-direction: column; gap: 16px; }
h1 { margin: 0; font-size: 1.75rem; line-height: 1.2; font-weight: 700; letter-spacing: -0.02em; }
.body, .prompt { margin: 0; font-size: 1.0625rem; }
.prompt { font-weight: 600; }
.kind { margin: 0; font-size: 0.8125rem; color: var(--muted); }
.note { margin: 0; font-size: 0.8125rem; color: var(--muted); }
.choices { display: flex; flex-direction: column; gap: 8px; }
.choice {
  font: inherit; text-align: left; padding: 14px 16px; border-radius: 14px; cursor: pointer;
  border: 2px solid var(--border); background: var(--bg); color: var(--ink);
}
.choice[aria-checked='true'] { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 8%, var(--bg)); }
.primary {
  font: inherit; font-weight: 600; margin-top: 8px; padding: 14px 20px; border: 0; border-radius: 9999px;
  background: var(--accent); color: var(--accent-ink); cursor: pointer;
}
.primary:disabled { opacity: 0.45; cursor: default; }
.verdict { margin: 0; font-weight: 600; }
.verdict.right { color: var(--right); }
.verdict.wrong { color: var(--wrong); }
button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
`
