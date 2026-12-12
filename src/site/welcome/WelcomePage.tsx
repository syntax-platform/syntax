import { useCallback, useState } from 'react'
import { OnboardingFlow } from '../onboarding/OnboardingFlow'
import type { OnboardingState } from '../onboarding/onboardingModel'
import { loadSitePrefs, saveSitePrefs } from '../settings/settingsModel'

export interface WelcomePageProps {
  onNavigate: (path: string) => void
  onOpenSignIn: () => void
  onOpenSignUp?: () => void
  isSignedIn: boolean
  onboarding?: OnboardingState
  onUpdateOnboarding?: (next: OnboardingState) => boolean
  isOfflineOverride?: boolean
  seenAgainFromSettings?: boolean
  samplesOverride?: boolean
  showSema?: boolean
  storageUnavailableOverride?: boolean
}

export function WelcomePage({
  onNavigate,
  onOpenSignIn,
  onOpenSignUp,
  isSignedIn,
  onboarding,
  onUpdateOnboarding,
  seenAgainFromSettings = false,
  samplesOverride,
  showSema = true,
  storageUnavailableOverride = false,
}: WelcomePageProps) {
  const [localOnboarding, setLocalOnboarding] = useState<OnboardingState>(
    () => onboarding ?? loadSitePrefs().onboarding,
  )

  const effectiveOnboarding = onboarding ?? localOnboarding

  const handleUpdateOnboarding = useCallback(
    (next: OnboardingState): boolean => {
      if (onUpdateOnboarding) {
        return onUpdateOnboarding(next)
      }
      setLocalOnboarding(next)
      const current = loadSitePrefs()
      return saveSitePrefs({ ...current, onboarding: next })
    },
    [onUpdateOnboarding],
  )

  return (
    <OnboardingFlow
      onboarding={effectiveOnboarding}
      onUpdateOnboarding={handleUpdateOnboarding}
      onNavigate={onNavigate}
      onOpenSignIn={onOpenSignIn}
      onOpenSignUp={onOpenSignUp}
      isSignedIn={isSignedIn}
      seenAgainFromSettings={seenAgainFromSettings}
      samplesOverride={samplesOverride}
      showSema={showSema}
      storageUnavailableOverride={storageUnavailableOverride}
    />
  )
}
