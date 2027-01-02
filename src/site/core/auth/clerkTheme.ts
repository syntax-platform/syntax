import type { ClerkProviderProps } from '@clerk/react'

/**
 * How Clerk's screens wear Syntax's look (plan/DECISIONS.md N48).
 *
 * Every Clerk element we style gets one of our own classes through
 * `appearance.elements` (string values only), and clerkAppearance.css styles
 * those classes. No stylesheet rule names a `cl-` class and no element style
 * uses a nested selector: Clerk warns that those "depend on the internal DOM
 * structure" and may break on its updates. Colours, type and radius come in
 * through `variables`, all as our own CSS custom properties, so light and dark
 * follow the site with no second theme.
 */

type Appearance = NonNullable<ClerkProviderProps['appearance']>
type Localization = NonNullable<ClerkProviderProps['localization']>

export const clerkAppearance: Appearance = {
  options: {
    // Our window animates; Clerk's own height animations would fight it.
    animations: false,
    shimmer: false,
    socialButtonsVariant: 'blockButton',
    socialButtonsPlacement: 'top',
    logoPlacement: 'none',
  },
  variables: {
    colorPrimary: 'var(--sx-accent)',
    colorPrimaryForeground: 'var(--sx-accent-ink)',
    colorBackground: 'var(--sx-bg)',
    colorForeground: 'var(--sx-ink)',
    colorInput: 'var(--sx-bg)',
    colorInputForeground: 'var(--sx-ink)',
    colorMuted: 'var(--sx-tint-1)',
    colorMutedForeground: 'var(--sx-ink-muted)',
    colorNeutral: 'var(--sx-ink)',
    // The stronger line: the code boxes and fields must read as boxes in dark too.
    colorBorder: 'var(--sx-border-strong)',
    colorDanger: 'var(--sx-danger-ink)',
    colorRing: 'var(--sx-accent)',
    colorModalBackdrop: 'var(--sx-backdrop)',
    colorShadow: 'transparent',
    borderRadius: 'var(--sx-radius-md)',
    fontFamily: 'var(--sx-font-sans)',
    fontFamilyMono: 'var(--sx-font-mono)',
    // Semibold is for titles only (rule 5): Clerk's bold becomes semibold.
    fontWeight: { normal: 400, medium: 500, semibold: 600, bold: 600 },
    fontSize: {
      xs: 'var(--sx-text-meta)',
      sm: 'var(--sx-text-meta)',
      md: 'var(--sx-text-body)',
      lg: 'var(--sx-text-item)',
      xl: 'var(--sx-text-title)',
    },
  },
  elements: {
    rootBox: 'sx-ck-root',
    cardBox: 'sx-ck-card-box',
    card: 'sx-ck-card',
    header: 'sx-ck-header',
    headerTitle: 'sx-ck-title',
    headerSubtitle: 'sx-ck-subtitle',
    main: 'sx-ck-main',
    socialButtons: 'sx-ck-social',
    socialButtonsBlockButton: 'sx-ck-capsule',
    socialButtonsBlockButtonText: 'sx-ck-capsule-text',
    socialButtonsIconButton: 'sx-ck-capsule sx-ck-capsule-icon',
    lastAuthenticationStrategyBadge: 'sx-ck-badge',
    dividerRow: 'sx-ck-divider',
    dividerLine: 'sx-ck-divider-line',
    dividerText: 'sx-ck-divider-text',
    form: 'sx-ck-form',
    formFieldLabel: 'sx-ck-label',
    formFieldAction: 'sx-ck-link',
    formFieldRow: 'sx-ck-row',
    formFieldInput: 'sx-ck-input',
    formFieldInputShowPasswordButton: 'sx-ck-eye',
    formFieldErrorText: 'sx-ck-error',
    formFieldWarningText: 'sx-ck-hint',
    formFieldInfoText: 'sx-ck-hint',
    formFieldHintText: 'sx-ck-hint',
    formFieldSuccessText: 'sx-ck-hint',
    formFieldCheckboxInput: 'sx-ck-check',
    formButtonPrimary: 'sx-ck-primary',
    formButtonReset: 'sx-ck-quiet',
    formResendCodeLink: 'sx-ck-link',
    otpCodeFieldErrorText: 'sx-ck-error',
    alternativeMethodsBlockButton: 'sx-ck-capsule',
    backLink: 'sx-ck-link',
    headerBackLink: 'sx-ck-link',
    identityPreview: 'sx-ck-identity',
    identityPreviewText: 'sx-ck-identity-text',
    identityPreviewEditButton: 'sx-ck-link',
    alert: 'sx-ck-alert',
    alertText: 'sx-ck-alert-text',
    alertIcon: 'sx-ck-alert-icon',
    footer: 'sx-ck-footer',
    footerAction: 'sx-ck-footer-action',
    footerActionText: 'sx-ck-footer-text',
    footerActionLink: 'sx-ck-link',
    footerPagesLink: 'sx-ck-footer-text',
    // The account modal (Clerk's own window, opened from the profile menu).
    modalBackdrop: 'sx-ck-backdrop',
    modalContent: 'sx-ck-modal',
    modalCloseButton: 'sx-ck-close',
    navbar: 'sx-ck-navbar',
    navbarButton: 'sx-ck-nav-button',
    navbarMobileMenuRow: 'sx-ck-nav-mobile',
    scrollBox: 'sx-ck-scroll',
    pageScrollBox: 'sx-ck-scroll',
    profilePage: 'sx-ck-profile',
    profileSection: 'sx-ck-section',
    profileSectionTitleText: 'sx-ck-section-title',
    profileSectionPrimaryButton: 'sx-ck-link',
    badge: 'sx-ck-badge',
    menuList: 'sx-ck-menu',
    menuItem: 'sx-ck-menu-item',
    userButtonPopoverCard: 'sx-ck-popover',
    userButtonPopoverActionButton: 'sx-ck-menu-item',
    userButtonPopoverFooter: 'sx-ck-footer',
  },
}

/**
 * The forms on the sign-in screen: flat (the page is the card), and without Clerk's own line for
 * going to the other form. The screen's line does that, and works when Clerk's form has not loaded.
 */
export function clerkEmbedAppearance({ autoFocus }: { autoFocus: boolean }): Appearance {
  return {
    options: { elevation: 'flush', autoFocus },
    elements: {
      cardBox: 'sx-ck-flat',
      card: 'sx-ck-flat',
      footer: 'sx-ck-flat',
      footerAction: 'sx-ck-hidden',
    },
  }
}

/** The first step's heading of each form; the same words stand there while the form loads. */
export const FORM_TITLES = { 'sign-in': 'Welcome Back', 'sign-up': 'Create Your Account' } as const

export const clerkLocalization: Localization = {
  dividerText: 'or',
  socialButtonsBlockButton: 'Continue With {{provider|titleize}}',
  formButtonPrimary: 'Continue',
  formFieldLabel__emailAddress: 'Email Address',
  formFieldLabel__emailAddress_username: 'Email Address or Username',
  formFieldLabel__username: 'Username',
  formFieldLabel__password: 'Password',
  formFieldLabel__firstName: 'First Name',
  formFieldLabel__lastName: 'Last Name',
  formFieldAction__forgotPassword: 'Forgot Password?',
  formFieldHintText__optional: 'Optional',
  backButton: 'Back',
  signIn: {
    start: {
      title: FORM_TITLES['sign-in'],
      subtitle: 'Sign in to pick up where you left off.',
    },
    password: {
      title: 'Enter Your Password',
      subtitle: 'Enter the password for your Syntax account.',
    },
    emailCode: {
      title: 'Check Your Email',
      subtitle: 'Enter the code we sent to finish signing in.',
    },
    forgotPassword: {
      title: 'Reset Your Password',
      subtitle_email: 'Enter the code we sent to your email to choose a new password.',
    },
    resetPassword: { title: 'Choose a New Password' },
  },
  signUp: {
    start: {
      title: FORM_TITLES['sign-up'],
      subtitle: 'Save your courses and progress for free.',
    },
    emailCode: {
      title: 'Check Your Email',
      subtitle: 'Enter the code we sent to verify your email address.',
    },
  },
  userProfile: {
    navbar: { title: 'Your Account', description: 'Manage how you sign in to Syntax.' },
  },
  unstable__errors: {
    form_code_incorrect: 'That code did not match. Try again or request a new code.',
    form_identifier_not_found: "We couldn't find that account. Check the spelling, or create an account below.",
  },
}

/** The same words, naming the course that opens after signing in when a link led here. */
export function clerkWords(opensNext: string | null): typeof clerkLocalization {
  if (!opensNext) return clerkLocalization
  const { signIn, signUp } = clerkLocalization
  return {
    ...clerkLocalization,
    signIn: { ...signIn, start: { ...signIn?.start, subtitle: `Sign in to open ${opensNext}.` } },
    signUp: { ...signUp, start: { ...signUp?.start, subtitle: `Make a free account to open ${opensNext}.` } },
  }
}
