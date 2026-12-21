export interface Choice {
  key: string
  label: string
  /** How many are left if this is chosen. */
  count: number
}

/** One question a list can be narrowed by, such as its subject. Picking what is already picked lets go of it. */
export interface ChoiceGroup {
  key: string
  heading: string
  items: Choice[]
  active: string | null
  onPick: (key: string) => void
}
