// Palavras de cena por morador (D-90, adendo de 2026-12-04). A frase humana que o morador "diz" ao abrir a conversa
// tem de ter a ver com a cena: a Frau Yilmaz fala de feira, o Dr. Weber de pronto-socorro. Sem frase da cena, o morador
// não toca gravação nenhuma e vai direto para a fala dele (Caio: a frase gravada aleatória não fazia sentido ali).
// Chave = papel do city.ts (português) ou id da missão, a mesma de voices.json `npcs`.
const DE: Record<string, string[]> = {
  mercado: ['obst', 'gemüse', 'markt', 'kaufen', 'kosten', 'kostet', 'euro', 'kilo', 'apfel', 'äpfel', 'erdbeere', 'tomate', 'frisch', 'brot', 'billig', 'teuer', 'bezahlen', 'preis', 'banane', 'kartoffel', 'käse'],
  consulta: ['arzt', 'ärztin', 'krankenhaus', 'patient', 'schmerz', 'schmerzen', 'krank', 'fieber', 'medikament', 'tablette', 'doktor', 'notaufnahme', 'blut', 'kopfschmerzen', 'gesund', 'husten', 'krankenschwester', 'verletzt'],
  pitch: ['idee', 'firma', 'unternehmen', 'projekt', 'kunde', 'kunden', 'produkt', 'investieren', 'erfolg', 'team', 'geschäft', 'chef', 'gründen', 'plan', 'verkaufen'],
  Arquivista: ['karte', 'archiv', 'erinnern', 'vergessen', 'lernen', 'wiederholen', 'gedächtnis'],
  'Bibliotecária': ['buch', 'bücher', 'lesen', 'bibliothek', 'geschichte', 'zeitung', 'seite', 'roman'],
  Radialista: ['radio', 'hören', 'musik', 'sendung', 'nachrichten', 'zuhören', 'lied'],
  Pregoeiro: ['sprechen', 'sagen', 'platz', 'laut', 'reden', 'rufen', 'leute'],
  'Escrivã': ['schreiben', 'brief', 'satz', 'stift', 'papier', 'aufsatz'],
  'Mestre de Combos': ['üben', 'training', 'trainieren', 'spiel', 'gewinnen', 'mannschaft'],
  Domadora: ['tier', 'tiere', 'hund', 'katze', 'pferd', 'zähmen', 'wort'],
  'Guarda da Arena': ['kampf', 'kämpfen', 'tor', 'gefahr', 'mut', 'stark', 'halt', 'gewinnen'],
  Viajante: ['bahnhof', 'zug', 'weg', 'straße', 'hotel', 'reise', 'reisen', 'links', 'rechts', 'stadtplan', 'fahrkarte'],
}
DE['herr-meier'] = DE.mercado
DE['herr-brandt'] = ['antik', 'antiquität', 'alt', 'karte', 'sammlung', 'wert', 'geschichte', 'kaufen', 'jahrhundert', 'buch']
// RPG piloto (região fr-saint-claire): padaria e café
const FR: Record<string, string[]> = {
  'mme-laurent': ['pain', 'boulangerie', 'croissant', 'baguette', 'gâteau', 'acheter', 'euro', 'farine'],
  'theo-laurent': ['café', 'thé', 'boire', 'table', 'serveur', 'carte', 'commander', 'addition'],
}
const SCENES: Record<string, Record<string, string[]>> = { de: DE, fr: FR }

export const sceneWords = (code: string, key: string): string[] => SCENES[code]?.[key] ?? []

const low = (s: string) => s.normalize('NFC').toLocaleLowerCase()
/** A frase é da cena quando um lema dela ou uma palavra do texto começa por uma palavra da cena (pega compostos: Obststand). */
export function inScene(text: string, lemmas: string[], words: string[]): boolean {
  if (!words.length) return false
  const toks = [...lemmas.map(low), ...low(text).split(/[^\p{L}]+/u).filter(Boolean)]
  return words.some(w => toks.some(t => t === w || (w.length >= 4 && t.startsWith(w))))
}
