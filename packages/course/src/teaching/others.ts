// The subjects that cannot be made as new courses yet, kept so that their courses still read and change as before.
import { registerSubject } from './subject.js'

export const language = registerSubject({
  key: 'language',
  pages: [['fill-gaps', 'say it'], ['match-pairs', 'tell them apart'], ['put-in-order', 'build the talk'], ['choose-one', 'what does it mean here']],
  special: ['accusative', 'adjective', 'adverb', 'article', 'clause', 'conjugate', 'conjugation', 'conjunction', 'dative', 'declension', 'gerund', 'imperative', 'imperfect', 'infinitive', 'intransitive', 'noun', 'participle', 'plural', 'possessive', 'predicate', 'preposition', 'preterite', 'pronoun', 'reflexive', 'singular', 'subjunctive', 'tense', 'transitive'],
  known: level => (level === 'professional' || level === 'advanced' || level === 'university' ? ['accusative', 'adjective', 'adverb', 'article', 'clause', 'conjugate', 'conjugation', 'conjunction', 'dative', 'declension', 'gerund', 'imperative', 'imperfect', 'infinitive', 'intransitive', 'noun', 'participle', 'plural', 'possessive', 'predicate', 'preposition', 'preterite', 'pronoun', 'reflexive', 'singular', 'subjunctive', 'tense', 'transitive'] : level === 'high-school' || level === 'intermediate' ? ['adjective', 'adverb', 'noun', 'plural', 'singular', 'tense', 'preposition'] : []),
})

export const history = registerSubject({
  key: 'history',
  pages: [['put-in-order', 'what led to what'], ['solve-clues', 'work it out from evidence'], ['choose-one', 'decide as they had to'], ['fill-gaps']],
  special: ['annex', 'annexed', 'annexation', 'armistice', 'autocracy', 'blockade', 'bourgeoisie', 'coalition', 'colonialism', 'communism', 'conscription', 'coup', 'diplomacy', 'embargo', 'fascism', 'hegemony', 'ideology', 'imperialism', 'inflation', 'mandate', 'militarism', 'mobilise', 'mobilize', 'mobilisation', 'mobilization', 'nationalism', 'nationalist', 'neutrality', 'proletariat', 'propaganda', 'protectorate', 'ratify', 'reparations', 'secession', 'socialism', 'sovereignty', 'successor state', 'suffrage', 'tariff', 'ultimatum'],
  known: level => (level === 'professional' || level === 'advanced' || level === 'university' ? ['annex', 'annexed', 'annexation', 'armistice', 'autocracy', 'blockade', 'bourgeoisie', 'coalition', 'colonialism', 'communism', 'conscription', 'coup', 'diplomacy', 'embargo', 'fascism', 'hegemony', 'ideology', 'imperialism', 'inflation', 'mandate', 'militarism', 'mobilise', 'mobilize', 'mobilisation', 'mobilization', 'nationalism', 'nationalist', 'neutrality', 'proletariat', 'propaganda', 'protectorate', 'ratify', 'reparations', 'secession', 'socialism', 'sovereignty', 'successor state', 'suffrage', 'tariff', 'ultimatum'] : level === 'high-school' || level === 'intermediate' ? ['inflation', 'propaganda'] : []),
})

export const writing = registerSubject({
  key: 'writing',
  pages: [['passage', 'read a source closely'], ['fill-gaps', 'finish the sentence'], ['put-in-order', 'build the paragraph'], ['match-pairs'], ['choose-one', 'which one works']],
})

export const other = registerSubject({
  key: 'other',
  pages: [['change-and-see', 'set things up and watch what happens; Syntax works it out from your formula'], ['solve-clues', 'work out an order or a match'], ['put-in-order'], ['keypad'], ['match-pairs'], ['choose-one', 'what to do now']],
})

export const puzzles = registerSubject({
  key: 'puzzles',
  pages: [['solve-clues', 'work out an order or a match'], ['choose-many', 'every place that is still open'], ['keypad', 'how many are left'], ['choose-one', 'what is sure']],
})
