import { navigate } from '../App'
import { useT, type PlainMessageKey } from '../lib/i18n'
import { ModelAccountPanel } from '../components/ModelAccount'
import { ImageModelCard } from '../components/ImageModelCard'
import { ImageDescriptionsCard } from '../components/ImageDescriptionsCard'
import { useAllowance } from '../components/TeamAllowance'
import { AccountSettings } from '../components/AccountSettings'
import { AppearanceSettings } from '../components/AppearanceSettings'
import { AgentKeys } from '../components/AgentKeys'
import { ConnectedAgents } from '../components/ConnectedAgents'
import { CustomAgents } from '../components/CustomAgents'
import { Skills } from '../components/Skills'
import { AccountMenu } from '../components/DashShell'
import { SyntaxWord } from '../components/CourseBar'
import { ChevronLeftIcon } from '../components/ui/icons'
import { Button } from '../components/ui/button'
import { Progress } from '../components/ui/progress'
import { DashContent, DashLayout, DashMain, DashSubtitle, DashTitle } from '../components/ui/dash'

type Pane = 'account' | 'agent' | 'keys'

/* the heading over a deep-linked section. Account and appearance share one page. */
const panes: Record<Exclude<Pane, 'account'>, { title: PlainMessageKey; blurb: PlainMessageKey }> = {
  agent: { title: 'settings.agentTitle', blurb: 'settings.agentBlurb' },
  keys: { title: 'settings.keysTitle', blurb: 'settings.keysBlurb' },
}

/** ?pane=keys is the connect modal. ?pane=agent is a model connection. Neither is a tab. */
function initialPane(): Pane {
  const pane = new URLSearchParams(location.search).get('pane')
  return pane === 'agent' || pane === 'keys' ? pane : 'account'
}

/**
 * The account page: who you are, then how this browser looks. A connect link
 * opens keys or the model connection on their own, with no tab strip.
 */
export function Settings() {
  const pane = initialPane()
  const t = useT()
  const { allowance, refresh } = useAllowance()
  const left = allowance ? Math.max(0, allowance.limit - allowance.used) : null
  /* arriving from a canvas (the free-tier wall) should not cost you your
     place — only same-origin canvas paths are honoured */
  const from = new URLSearchParams(location.search).get('from')
  const back = from && /^\/c\/[A-Za-z0-9_-]+$/.test(from) ? from : '/'

  /* with a connection of their own the table below says what runs; the
     line only counts free tasks, or names the operator's pilot */
  const meter = allowance
    ? allowance.byoModel
      ? allowance.byoKind === 'gemini-cloud'
        ? t('settings.meterGeminiCloud')
        : null
      : allowance.limit <= 0
        ? t('settings.meterNoFreeTasks')
        : left === 0
          ? t('settings.meterUsedUp')
          : t('settings.meterLeft', { left: left ?? 0, count: allowance.limit })
    : null

  return (
    <DashLayout className="syntax-courses teacher-type md:grid-cols-1">
      <DashMain>
        <header className="syntax-bar">
          <SyntaxWord onClick={() => navigate('/')} />
          {back !== '/' && (
            <Button variant="ghost" size="bar" onClick={() => navigate(back)}>
              <ChevronLeftIcon size="rail" /> {t('settings.backToCanvas')}
            </Button>
          )}
          <span className="ml-auto" />
          <AccountMenu face side="bottom" align="end" course />
        </header>

        <DashContent className="pt-2 md:pt-7">
          <div className="flex items-start gap-4 md:items-end">
            <div>
              <DashTitle>{t(pane === 'account' ? 'settings.accountTitle' : panes[pane].title)}</DashTitle>
              <DashSubtitle>{t(pane === 'account' ? 'settings.accountBlurb' : panes[pane].blurb)}</DashSubtitle>
            </div>
          </div>

          {pane === 'agent' ? (
            <>
              {/* the free-task count, while no connection of the person's own carries the agent */}
              {meter && (
                <div className="mt-4 flex max-w-[1000px] flex-col items-start gap-[7px] text-caption text-ink-faint sm:flex-row sm:items-center sm:gap-2.5">
                  {allowance && allowance.limit > 0 && !allowance.byoModel && (
                    <Progress
                      className="w-[min(100%,240px)] sm:w-[180px]"
                      value={left ?? 0}
                      max={allowance.limit}
                      aria-label={t('settings.freeTasksLeftLabel')}
                    />
                  )}
                  <span>{meter}</span>
                </div>
              )}
              <ModelAccountPanel onChange={refresh} />
              <ImageModelCard />
              <ImageDescriptionsCard />
              <CustomAgents />
              <Skills />
            </>
          ) : pane === 'keys' ? (
            <>
              <AgentKeys />
              <ConnectedAgents />
            </>
          ) : (
            <>
              <AccountSettings />
              <div className="mt-10">
                <DashTitle>{t('settings.appearanceTitle')}</DashTitle>
                <DashSubtitle>{t('settings.appearanceBlurb')}</DashSubtitle>
              </div>
              <AppearanceSettings />
            </>
          )}
        </DashContent>
      </DashMain>
    </DashLayout>
  )
}
