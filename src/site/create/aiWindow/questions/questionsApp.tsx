// The first questions' page: one small HTML file (packages/mcp/questions.html), served by the MCP as an MCP App.
import { createRoot } from 'react-dom/client'
import { App, applyDocumentTheme, applyHostFonts, applyHostStyleVariables, type McpUiHostContext } from '@modelcontextprotocol/ext-apps'
import { asksTwice, type Experience, type Length } from '@syntax-platform/course/first-questions'
import '../../../core/theme/tokens.css'
import { FirstQuestions, type Answer } from './FirstQuestions'
import { questionsIn } from './questionsIn'

const app = new App({ name: 'Syntax First Questions', version: '1.0.0' }, {}, { autoResize: true })
const root = createRoot(document.getElementById('root')!)
let args: Record<string, unknown> = {}

function follow(context: Partial<McpUiHostContext> | undefined) {
  if (context?.theme) applyDocumentTheme(context.theme)
  if (context?.styles?.variables) applyHostStyleVariables(context.styles.variables)
  if (context?.styles?.css?.fonts) applyHostFonts(context.styles.css.fonts)
}

/** The answer goes into the chat as the person's own message, and beside it what to call with it, for a small AI. */
async function send({ experience, length, said }: Answer): Promise<boolean> {
  const call = `In the card the person chose: experience "${experience ?? 'unsaid'}", length "${length}"${asksTwice(length) ? ', and they are sure, so key "sure"' : ''}. Call plan_course with these now.`
  if (app.getHostCapabilities()?.updateModelContext) await app.updateModelContext({ content: [{ type: 'text', text: call }] }, { timeout: 3000 }).catch(() => undefined)
  const sent = await app.sendMessage({ role: 'user', content: [{ type: 'text', text: said }] }).then(({ isError }) => !isError, () => false)
  const keeps = app.getHostCapabilities()?.viewState
  if (sent && keeps && !keeps.readOnly) await app.setViewState({ experience: experience ?? null, length }).catch(() => undefined)
  if (!sent) void app.sendLog({ level: 'warning', logger: 'syntax-questions', data: 'The chat did not take the answer.' }).catch(() => undefined)
  return sent
}

app.ontoolinput = input => { args = input.arguments ?? {} }
app.ontoolcancelled = () => root.render(null)
app.ontoolresult = result => {
  const questions = questionsIn(result, args)
  const before = app.getHostContext()?.viewState as { experience?: Experience | null; length?: Length } | undefined
  root.render(questions && <FirstQuestions questions={questions} answered={before?.length ? { experience: before.experience ?? undefined, length: before.length } : undefined} send={send} />)
}
app.onhostcontextchanged = follow
void app.connect().then(() => follow(app.getHostContext()))
