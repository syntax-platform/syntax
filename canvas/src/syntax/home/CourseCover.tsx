/* Copied from syntax-platform/syntax src/site/components/CourseCover.tsx (its presentational part:
   the cover artwork and the cover box), with the course name under it. Keep the two in step. */
import './courseCover.css'

export type CourseCoverHue =
  | 'blue' | 'violet' | 'amber' | 'rose' | 'green' | 'teal' | 'indigo'
  | 'emerald' | 'sky' | 'orange' | 'coral' | 'plum' | 'neutral'

export type CourseArtKind =
  | 'slope' | 'path' | 'wave' | 'dice' | 'dots' | 'gate' | 'bars' | 'tree'
  | 'orbit' | 'angle' | 'arc' | 'sort' | 'pen' | 'formula' | 'letter'

const HUES: readonly CourseCoverHue[] = ['blue', 'violet', 'amber', 'rose', 'green', 'teal', 'indigo', 'emerald', 'sky', 'orange', 'coral', 'plum']
const ARTS: readonly CourseArtKind[] = ['slope', 'path', 'wave', 'dice', 'dots', 'gate', 'bars', 'tree', 'orbit', 'angle', 'arc', 'sort']

/** The same hash Syntax uses (courseColors.ts hashCourseId), so a course keeps one look. */
function hashCourseId(input: string): number {
  let hash = 0
  for (let i = 0; i < input.length; i += 1) hash = (hash * 31 + input.charCodeAt(i)) | 0
  return Math.abs(hash)
}

export function coverLook(id: string): { hue: CourseCoverHue; art: CourseArtKind } {
  const hash = hashCourseId(id)
  return { hue: HUES[hash % HUES.length]!, art: ARTS[Math.floor(hash / HUES.length) % ARTS.length]! }
}

function renderArtwork(art: CourseArtKind, firstLetter: string) {
  switch (art) {
    case 'slope':
      return (
        <>
          <g opacity="0.45" stroke="var(--sx-cov-md)" strokeWidth="1.5">
            <path d="M40 20v114M80 20v114M120 20v114M160 20v114M200 20v114M24 44h192M24 78h192M24 112h192" />
          </g>
          <path d="M76 112h84V44z" fill="var(--sx-cov-md)" opacity="0.7" />
          <path
            d="M76 112h84V44"
            fill="none"
            stroke="var(--sx-cov-ln)"
            strokeWidth="2.5"
            strokeDasharray="5 5"
            strokeLinecap="round"
          />
          <path
            d="M48 132 188 22"
            stroke="var(--sx-cov-ln)"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <circle
            cx="76"
            cy="112"
            r="9"
            fill="var(--sx-cov-bg)"
            stroke="var(--sx-cov-ln)"
            strokeWidth="4.5"
          />
          <circle cx="160" cy="44" r="9" fill="var(--sx-cov-ln)" />
        </>
      )

    case 'path':
      return (
        <>
          <g fill="var(--sx-cov-md)">
            <rect x="44" y="24" width="26" height="26" rx="7" />
            <rect x="78" y="24" width="26" height="26" rx="7" />
            <rect x="112" y="24" width="26" height="26" rx="7" />
            <rect x="146" y="24" width="26" height="26" rx="7" />
            <rect x="180" y="24" width="26" height="26" rx="7" />
            <rect x="44" y="58" width="26" height="26" rx="7" />
            <rect x="78" y="58" width="26" height="26" rx="7" />
            <rect x="112" y="58" width="26" height="26" rx="7" />
            <rect x="146" y="58" width="26" height="26" rx="7" />
            <rect x="180" y="58" width="26" height="26" rx="7" />
            <rect x="44" y="92" width="26" height="26" rx="7" />
            <rect x="78" y="92" width="26" height="26" rx="7" />
            <rect x="112" y="92" width="26" height="26" rx="7" />
            <rect x="146" y="92" width="26" height="26" rx="7" />
            <rect x="180" y="92" width="26" height="26" rx="7" />
          </g>
          <path
            d="M57 105V71h68V37h68"
            fill="none"
            stroke="var(--sx-cov-ln)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="47" y="95" width="20" height="20" rx="6" fill="var(--sx-cov-ln)" />
          <circle
            cx="193"
            cy="37"
            r="9"
            fill="var(--sx-cov-bg)"
            stroke="var(--sx-cov-ln)"
            strokeWidth="4.5"
          />
        </>
      )

    case 'wave':
      return (
        <>
          <path
            d="M24 78h192"
            stroke="var(--sx-cov-md)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M26 78c18-52 36-52 54 0s36 52 54 0 36-52 54 0c9 26 18 38 26 38"
            fill="none"
            stroke="var(--sx-cov-md)"
            strokeWidth="11"
            strokeLinecap="round"
            opacity="0.55"
          />
          <path
            d="M26 78c18-48 36-48 54 0s36 48 54 0 36-48 54 0c9 24 18 36 26 36"
            fill="none"
            stroke="var(--sx-cov-ln)"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <circle cx="53" cy="42" r="6" fill="var(--sx-cov-ln)" />
          <circle cx="161" cy="42" r="6" fill="var(--sx-cov-ln)" />
        </>
      )

    case 'dice':
      return (
        <>
          <g transform="rotate(-11 86 76)">
            <rect
              x="48"
              y="42"
              width="66"
              height="66"
              rx="14"
              fill="var(--sx-cov-bg)"
              stroke="var(--sx-cov-ln)"
              strokeWidth="4.5"
            />
            <circle cx="67" cy="61" r="5.5" fill="var(--sx-cov-ln)" />
            <circle cx="81" cy="75" r="5.5" fill="var(--sx-cov-ln)" />
            <circle cx="95" cy="89" r="5.5" fill="var(--sx-cov-ln)" />
          </g>
          <g transform="rotate(10 156 80)">
            <rect x="122" y="44" width="66" height="66" rx="14" fill="var(--sx-cov-ln)" />
            <circle cx="141" cy="63" r="5.5" fill="var(--sx-cov-bg)" />
            <circle cx="169" cy="63" r="5.5" fill="var(--sx-cov-bg)" />
            <circle cx="141" cy="91" r="5.5" fill="var(--sx-cov-bg)" />
            <circle cx="169" cy="91" r="5.5" fill="var(--sx-cov-bg)" />
          </g>
        </>
      )

    case 'dots':
      return (
        <>
          <circle cx="48" cy="108" r="10" fill="var(--sx-cov-ln)" />
          <circle cx="98" cy="108" r="10" fill="var(--sx-cov-ln)" />
          <circle cx="124" cy="108" r="10" fill="var(--sx-cov-ln)" />
          <circle
            cx="111"
            cy="84"
            r="10"
            fill="var(--sx-cov-md)"
            stroke="var(--sx-cov-ln)"
            strokeWidth="3.5"
          />
          <circle cx="160" cy="108" r="10" fill="var(--sx-cov-ln)" />
          <circle cx="186" cy="108" r="10" fill="var(--sx-cov-ln)" />
          <circle cx="212" cy="108" r="10" fill="var(--sx-cov-ln)" />
          <circle
            cx="173"
            cy="84"
            r="10"
            fill="var(--sx-cov-md)"
            stroke="var(--sx-cov-ln)"
            strokeWidth="3.5"
          />
          <circle
            cx="199"
            cy="84"
            r="10"
            fill="var(--sx-cov-md)"
            stroke="var(--sx-cov-ln)"
            strokeWidth="3.5"
          />
          <circle cx="186" cy="60" r="10" fill="var(--sx-cov-ln)" />
        </>
      )

    case 'gate':
      return (
        <>
          <path
            d="M36 56h48M36 100h48M156 78h48"
            stroke="var(--sx-cov-ln)"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <path
            d="M84 40h34c26 0 42 16 42 38s-16 38-42 38H84z"
            fill="var(--sx-cov-md)"
            stroke="var(--sx-cov-ln)"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <circle cx="42" cy="56" r="7" fill="var(--sx-cov-ln)" />
          <circle
            cx="42"
            cy="100"
            r="7"
            fill="var(--sx-cov-bg)"
            stroke="var(--sx-cov-ln)"
            strokeWidth="4"
          />
          <circle cx="196" cy="78" r="8" fill="var(--sx-cov-ln)" />
        </>
      )

    case 'bars':
      return (
        <>
          <path
            d="M38 122h164"
            stroke="var(--sx-cov-md)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <rect x="48" y="80" width="28" height="42" rx="7" fill="var(--sx-cov-md)" />
          <rect x="86" y="54" width="28" height="68" rx="7" fill="var(--sx-cov-ln)" opacity="0.72" />
          <rect x="124" y="34" width="28" height="88" rx="7" fill="var(--sx-cov-ln)" />
          <rect x="162" y="64" width="28" height="58" rx="7" fill="var(--sx-cov-md)" />
        </>
      )

    case 'tree':
      return (
        <>
          <path
            d="M120 34 74 74M120 34l46 40M74 74 50 116M74 74l24 42M166 74l-24 42M166 74l24 42"
            fill="none"
            stroke="var(--sx-cov-md)"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <path
            d="M120 34 74 74l24 42"
            fill="none"
            stroke="var(--sx-cov-ln)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="120" cy="34" r="10" fill="var(--sx-cov-ln)" />
          <circle cx="74" cy="74" r="9" fill="var(--sx-cov-ln)" />
          <circle
            cx="166"
            cy="74"
            r="9"
            fill="var(--sx-cov-bg)"
            stroke="var(--sx-cov-ln)"
            strokeWidth="4"
          />
          <circle
            cx="50"
            cy="116"
            r="8"
            fill="var(--sx-cov-bg)"
            stroke="var(--sx-cov-ln)"
            strokeWidth="4"
          />
          <circle cx="98" cy="116" r="9" fill="var(--sx-cov-ln)" />
          <circle
            cx="142"
            cy="116"
            r="8"
            fill="var(--sx-cov-bg)"
            stroke="var(--sx-cov-ln)"
            strokeWidth="4"
          />
          <circle
            cx="190"
            cy="116"
            r="8"
            fill="var(--sx-cov-bg)"
            stroke="var(--sx-cov-ln)"
            strokeWidth="4"
          />
        </>
      )

    case 'orbit':
      return (
        <>
          <ellipse
            cx="120"
            cy="78"
            rx="78"
            ry="30"
            transform="rotate(-18 120 78)"
            fill="none"
            stroke="var(--sx-cov-md)"
            strokeWidth="4"
          />
          <ellipse
            cx="120"
            cy="78"
            rx="52"
            ry="20"
            transform="rotate(-18 120 78)"
            fill="none"
            stroke="var(--sx-cov-ln)"
            strokeWidth="3"
            strokeDasharray="6 6"
          />
          <circle cx="120" cy="78" r="20" fill="var(--sx-cov-ln)" />
          <circle
            cx="186"
            cy="56"
            r="10"
            fill="var(--sx-cov-bg)"
            stroke="var(--sx-cov-ln)"
            strokeWidth="4.5"
          />
        </>
      )

    case 'angle':
      return (
        <>
          <circle
            cx="120"
            cy="78"
            r="46"
            fill="var(--sx-cov-md)"
            opacity="0.55"
            stroke="var(--sx-cov-ln)"
            strokeWidth="4.5"
          />
          <path d="M120 78h46a46 46 0 0 0-17-36z" fill="var(--sx-cov-ln)" opacity="0.35" />
          <path
            d="M120 78h46M120 78l30-35"
            stroke="var(--sx-cov-ln)"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <circle cx="120" cy="78" r="7" fill="var(--sx-cov-ln)" />
        </>
      )

    case 'arc':
      return (
        <>
          <path
            d="M36 122h168"
            stroke="var(--sx-cov-md)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M44 122Q118 16 192 122"
            fill="none"
            stroke="var(--sx-cov-ln)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray="7 7"
          />
          <path
            d="M118 68h40M150 60l10 8-10 8"
            fill="none"
            stroke="var(--sx-cov-ln)"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="118" cy="68" r="11" fill="var(--sx-cov-ln)" />
        </>
      )

    case 'sort':
      return (
        <>
          <rect x="44" y="88" width="26" height="34" rx="7" fill="var(--sx-cov-md)" />
          <rect x="82" y="54" width="26" height="68" rx="7" fill="var(--sx-cov-ln)" />
          <rect x="120" y="72" width="26" height="50" rx="7" fill="var(--sx-cov-ln)" opacity="0.6" />
          <rect x="158" y="38" width="26" height="84" rx="7" fill="var(--sx-cov-md)" />
          <path
            d="M95 44c10-16 28-16 38 0"
            fill="none"
            stroke="var(--sx-cov-ln)"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M126 42l8 4-1-9"
            fill="none"
            stroke="var(--sx-cov-ln)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )

    case 'pen':
      return (
        <>
          <path
            d="M36 118c22-34 44-34 60-12s34 22 52-6 34-30 52-8"
            fill="none"
            stroke="var(--sx-cov-md)"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M36 118c22-34 44-34 60-12s34 22 52-6"
            fill="none"
            stroke="var(--sx-cov-ln)"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <g transform="rotate(38 158 74)">
            <rect x="148" y="20" width="20" height="58" rx="6" fill="var(--sx-cov-ln)" />
            <path d="M148 78h20l-10 22z" fill="var(--sx-cov-md)" />
            <circle cx="158" cy="94" r="3" fill="var(--sx-cov-ln)" />
          </g>
        </>
      )

    case 'formula':
      return (
        <>
          <rect x="40" y="30" width="72" height="48" rx="10" fill="var(--sx-cov-md)" />
          <rect x="128" y="102" width="72" height="48" rx="10" fill="var(--sx-cov-md)" opacity="0.7" />
          <path
            d="M58 54h36M76 40v28"
            stroke="var(--sx-cov-ln)"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M146 120h36M146 132h36"
            stroke="var(--sx-cov-ln)"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M128 54h36a20 20 0 0 1 20 20v12"
            fill="none"
            stroke="var(--sx-cov-ln)"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray="6 7"
          />
          <path
            d="M176 80l8 9 8-9"
            fill="none"
            stroke="var(--sx-cov-ln)"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="60" cy="122" r="16" fill="none" stroke="var(--sx-cov-ln)" strokeWidth="5" />
          <path d="M82 104l-44 38" stroke="var(--sx-cov-ln)" strokeWidth="4" strokeLinecap="round" opacity="0.6" />
        </>
      )

    case 'letter':
    default:
      return (
        <text
          x="120"
          y="96"
          textAnchor="middle"
          fill="var(--sx-cov-ln)"
          fontSize="60"
          fontWeight="700"
          fontFamily="var(--sx-font-sans)"
          data-testid="plain-letter-cover"
        >
          {firstLetter}
        </text>
      )
  }
}

export function CourseCover({ name, hue, art }: { name: string; hue: CourseCoverHue; art: CourseArtKind }) {
  const firstLetter = (name.trim().charAt(0) || 'C').toUpperCase()
  return (
    <div className={`sx-lib-cover sx-lib-hue-${hue}`}>
      <svg className="sx-lib-cover-art" viewBox="0 0 240 180" aria-hidden="true">
        {renderArtwork(art, firstLetter)}
      </svg>
    </div>
  )
}
