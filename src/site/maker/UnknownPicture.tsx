import './unknownPicture.css'

/** The picture of someone with no account on Syntax: nobody's face, and no colour of their own. It fills the round space it is put in. */
export const UnknownPicture = () => (
  <svg className="sx-unknown" viewBox="0 0 96 96" aria-hidden="true" data-testid="unknown-picture">
    <rect width="96" height="96" />
    <circle cx="48" cy="38" r="16" />
    <path d="M14 96a34 34 0 0 1 68 0z" />
  </svg>
)
