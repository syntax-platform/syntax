# Clerk screens

Clerk's account screens use the same outline, controls and type as Syntax. The existing Clerk SDK owns the flows and the account bridge continues to handle identity, redirects and sync.

- In `src/site/clerkAuth.tsx`, the provider passes one appearance and a small localization override to Clerk. Appearance names map to classes in `clerkAppearance.css`, which has no exports. It follows Syntax's root tokens live, including when the device setting changes while a dialog is open.
- `src/site/sema/pixel/clerk-sema.png` is a transparent still of the 32px tier of Syntax's own pixel Sema. It sits next to the heading, with no keyboard stop or animation. There is no material from the product study.
- The desktop dialog is one Thick tab with 24px padding and a reserved space for its close button. Phones get a full-height surface with 18px padding and their own vertical scroll when needed. The developer badge, security text and any configured legal links remain visible. Edits and verification keep their existing focus and dismissal behaviour.
- Keep one filled action in an auth form. Use shared input and button styles where Clerk allows a class, plus field and code sizing and rings for Clerk's compound controls. Account navigation and popovers use the same page surface and ink. The site's account menu already uses shared menu controls.
- Reusing Clerk's supported appearance hooks keeps its React tree intact. A custom form would duplicate security and account flows. A separate dialog around Clerk would duplicate focus handling and dismissal. Styled slots keep those in one place.
- Extend `src/site/__tests__/clerk-auth.test.tsx` to check the delegated appearance and account actions. Walk sign-in, sign-up, code and recovery, account menu and sign-out against the development instance. Measure at desktop and phone widths in both colour modes, including keyboard focus, long forms and 4x scroll traces.
