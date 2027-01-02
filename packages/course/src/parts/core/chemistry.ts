// Chemistry inside maths. A formula stands upright, H₂O, where a letter of maths leans. An AI writes it as plain maths,
// `H_2O`, or as `\ce{H2O}`, which KaTeX cannot draw. Both are known here, for the eye and for the ear.
const ELEMENTS = new Set(('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Nd Sm Eu Gd W Os Ir Pt Au Hg Tl Pb Bi Rn Ra Th U Pu').split(' '))
const ARROW = /\\(?:to|rightarrow|longrightarrow|rightleftharpoons)(?![a-zA-Z])|\\xrightarrow\{[^{}]*\}|→|⇌/g
/** A gas as it stands alone. N₂, I₂ and F₂ are as often a force, a current or a count. */
const ALONE = /^(?:O_[23]|H_2|Cl_2|Br_2)$/

/** `\ce{2H2 + O2 -> 2H2O}` as maths is written. */
const ceSaid = (latex: string) => latex.replace(/\\ce\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g, (_, inside: string) => inside
  .replace(/<=>|<->/g, '\\rightleftharpoons ').replace(/->\[([^\]]*)\]/g, '\\xrightarrow{\\text{$1}} ').replace(/->/g, '\\to ')
  .replace(/\^(\d*[+-])/g, '^{$1}').replace(/([A-Za-z)\]])(\d+)/g, '$1_{$2}').replace(/([A-Za-z\])}])([+-])(?=\s|$)/g, '$1^{$2}'))

const bareOf = (latex: string) => latex.replace(/\\(?:mathrm|text|mark)\s*\{([^{}]*)\}/g, '$1').replace(/\\[,;! ]/g, ' ').replace(/([_^])\{([^{}]*)\}/g, '$1$2')

function isChemistry(bare: string): boolean {
  const arrow = bare.search(ARROW) >= 0
  const said = bare.replace(ARROW, ' + ').replace(/\((?:s|l|g|aq)\)/g, '')
  if (!/^(?:[A-Z][a-z]?|_\d+|\^\d*[+-]|[\d()[\]+\s])+$/.test(said)) return false
  const elements = said.match(/[A-Z][a-z]?/g) ?? []
  if (!elements.length || !elements.every(one => ELEMENTS.has(one))) return false
  if (ALONE.test(said.trim()) || /[A-Za-z\d)\]]\^\d*[+-]/.test(said)) return true
  // P_1V_1 is a pressure and a volume: nobody writes a small 1 in chemistry.
  if (/_[01](?!\d)/.test(said)) return false
  const counts = said.match(/_\d+/g) ?? []
  if (arrow) return !!counts.length || elements.some(one => one.length === 2) || /[A-Z][a-z]?[A-Z]/.test(said)
  if (!/[a-zA-Z\d)][A-Z(]/.test(said.replace(/(^|[\s+])\d+/g, '$1'))) return false
  return counts.length ? counts.length < elements.length || new Set(counts).size > 1 : elements.length > 1 && elements.some(one => one.length === 2)
}

/** Maths to be drawn, with its chemistry upright. */
export function chemistryDrawn(latex: string): string {
  const maths = ceSaid(latex)
  return maths !== latex || isChemistry(bareOf(latex)) ? `\\mathrm{${maths}}` : latex
}

/** Chemistry for the ear, each letter by its name: "2 H 2 plus O 2 gives 2 H 2 O". Nothing when it is maths. */
export function chemistryAloud(latex: string): string | null {
  const maths = ceSaid(latex), bare = bareOf(maths)
  if (maths === latex && !isChemistry(bare)) return null
  return bare.replace(ARROW, ' gives ').replace(/\((?:s|l|g|aq)\)/g, ' ').replace(/\^(\d*)\+/g, ' $1 plus ').replace(/\^(\d*)-/g, ' $1 minus ').replace(/\+/g, ' plus ')
    .replace(/[A-Z][a-z]?(?![a-z])/g, one => ` ${[...one.toUpperCase()].join(' ')} `).replace(/[_()[\]{}\\]/g, ' ').replace(/(\d)(?=[A-Z])/g, '$1 ').replace(/\s+/g, ' ').trim()
}
