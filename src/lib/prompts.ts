import { byCode, isBeginner, nonLatin, type Level } from './languages'

export const LEARNER = 'a Brazilian physician (native Portuguese, German B2, good English) who builds digital-health startups and programs with AI'

export const THEMES: Record<string, { pt: string; d: string }> = {
  serie: { pt: 'Série (história contínua)', d: 'continuation of the learner\'s serial story' },
  medicina: { pt: 'Medicina e clínica', d: 'clinical life: history taking, ward rounds, discharge letters, informed consent, talking to patients and nurses' },
  viagem: { pt: 'Viagem e dia a dia', d: 'a traveller\'s everyday situations in a country where the language is spoken: transport, hotel, restaurant, pharmacy, small talk, problems' },
  ia: { pt: 'Programação com IA', d: 'software development with AI assistants: prompts, code review, bugs, deployment, data protection in health tech, startup team talk' },
  prova: { pt: 'Temas de prova', d: 'typical proficiency-exam topics (work, environment, media, health, education, housing, society) written like a magazine article with clear arguments' },
}

export const ERROR_CATS = ['Caso/Declinação', 'Gênero/Artigo', 'Concordância', 'Ordem das palavras', 'Conjugação', 'Tempo/Aspecto', 'Preposição/Partícula', 'Conectivo', 'Escolha de palavra', 'Colocação', 'Ortografia/Escrita', 'Registro', 'Outro']

const glossLang = (lv: Level) => (isBeginner(lv) ? 'Portuguese' : 'very simple target-language words')

export function readingPrompt(o: { lang: string; level: Level; theme: string; words: number; series?: { title: string; folge: number; summary: string }; coverage: string; recycle: string[]; gaps: string[] }) {
  const L = byCode(o.lang), beg = isBeginner(o.level)
  const themeTxt = o.theme === 'serie' && o.series
    ? `Write episode ${o.series.folge + 1} of the learner's serial story "${o.series.title}". Story so far: ${o.series.summary || '(this is the first episode: invent a protagonist the learner can identify with: a Brazilian doctor who moves to a city where ' + L.pt + ' (' + L.native + ') is spoken and starts a health-tech project)'} Keep the same characters, move the plot forward, end with a small hook.`
    : `Theme: ${THEMES[o.theme]?.d}. Write an engaging, realistic text (story, report or dialogue) about one concrete situation.`
  return `You write graded reading texts (comprehensible input, Krashen i+1) in ${L.pt === 'Inglês' ? 'English' : L.native} (language code ${o.lang}) for ${LEARNER}. Their level in this language: ${o.level} (CEFR). Target: about 98% of running words already known.
${themeTxt}
Length: about ${o.words} words${['zh', 'ja', 'th'].includes(o.lang) ? ' (count characters/words sensibly for this script)' : ''}, ${beg ? '3-6 short' : '4-8'} paragraphs.
${beg ? 'Beginner rules: only the most frequent ~500 words plus cognates of Portuguese, short sentences, lots of repetition of the same structures (circling), present tense first. Every glossary entry needs a Portuguese translation.' : ''}
Difficulty calibration: ${o.coverage}
Recycle naturally (do not highlight) words the learner is currently learning: ${o.recycle.join(', ') || '(none yet)'}.
${o.gaps.length ? `Use often and naturally (input flood, no explanation) the structures behind the learner's most frequent error types: ${o.gaps.join(', ')}.` : ''}
Prefer vocabulary that is frequent in the ${L.exam} exams and in real use for this theme. Natural, modern language.
Return ONLY JSON: {"title":string,"paragraphs":[string]${beg ? ',"paragraphs_pt":["Portuguese translation of each paragraph"]' : ''}${nonLatin(L) ? ',"paragraphs_translit":["romanization of each paragraph (pinyin with tones / romaji / standard transliteration)"]' : ''},"glossary":[{"w":"exact word as written in the text","lemma":"dictionary form (nouns with article/gender and plural where relevant)"${nonLatin(L) ? ',"translit":"romanization"' : ''},"gloss":"short explanation in ${glossLang(o.level)}","pt":"Portuguese translation"}],"questions":["3 open questions in the target language${beg ? ' (very simple)' : ''} that need inference or personal medical/travel/tech experience"]${o.theme === 'serie' ? ',"summary":"the whole story so far including this episode, max 6 sentences, in Portuguese"' : ''}}
Glossary: 15-30 entries for the words most likely unknown at this level.`
}

export function glossPrompt(lang: string, level: Level, items: { w: string; s: string }[]) {
  const L = byCode(lang)
  return `For each ${L.pt} (${lang}) word in its sentence, return ONLY JSON {"items":[{"w":"word exactly as given","lemma":"dictionary form"${nonLatin(L) ? ',"translit":"romanization"' : ''},"gloss":"short explanation in ${glossLang(level)}","pt":"Portuguese translation in this context"}]}.
${items.map(i => `- ${i.w} | ${i.s}`).join('\n')}`
}

export function cardsPrompt(lang: string, level: Level, domain: string, n: number, existing: string[]) {
  const L = byCode(lang)
  return `Create ${n} ${L.pt} (${lang}) vocabulary flashcards for ${LEARNER}, level ${level}. Domain: ${THEMES[domain]?.d || domain}.
Pick the highest-utility words or chunks for this level: frequent in the ${L.exam} exams and in real use in this domain${isBeginner(level) ? '; start from the most frequent words and survival phrases' : ''}. Do not repeat: ${existing.slice(-400).join('; ') || '(none)'}.
Return ONLY JSON {"cards":[{"lemma":"dictionary form or chunk","front":"one natural sentence at level ${level} using it, with the word form wrapped in **double asterisks**"${nonLatin(L) ? ',"translit":"romanization of the sentence"' : ''},"gloss":"short explanation in ${glossLang(level)}","pt":"Portuguese translation","why":"3-8 Portuguese words on why it matters"}]}`
}

export function taskPrompt(lang: string, level: Level, kind: string) {
  const L = byCode(lang)
  return `Create one ${L.pt} (${lang}) ${level} ${kind === 'falar' ? 'speaking' : 'writing'} task for ${LEARNER}. Format inspired by ${L.exam} at about level ${level}. Make the situation concrete and personally relevant (medicine, travel, startups, AI programming).
Return ONLY JSON {"title":string,"task":"task text in the target language${isBeginner(level) ? ' (very simple) followed by a Portuguese translation in parentheses' : ''}","points":["0-4 content points"],"size":"e.g. 80 words / 1 minute","phrases":[{"t":"useful phrase in the target language","pt":"Portuguese"}]}`
}

export function recastPrompt(lang: string, level: Level, ctx: string, text: string, speech: boolean) {
  const L = byCode(lang)
  return `You are a ${L.pt} (${lang}) teacher giving recast feedback to ${LEARNER}, level ${level}. Context/task: ${ctx}
${speech ? 'The text was dictated (speech-to-text): ignore punctuation/capitalization problems, focus on grammar and word choice.' : ''}
Learner text:
"""${text.slice(0, 6000)}"""
Return ONLY JSON {"recast":"the learner's text minimally corrected (keep meaning and correct parts)","natural":"how an educated native speaker would say it","errors":[{"orig":"wrong fragment","fix":"corrected fragment","cat":"one of: ${ERROR_CATS.join(', ')}","hint":"very short explanation in Portuguese"}],"praise":"one specific thing done well, in Portuguese","comment":"1-2 sentences in Portuguese on content and task fulfilment","chunks":[{"t":"useful chunk to adopt","pt":"Portuguese"}],"cefr":"estimated level of this text"}
Max 4 chunks. List every real error, not style preferences.`
}

export const LISTEN_TOPICS: Record<string, string> = {
  ia: 'a tech podcast: two developers discuss a concrete topic about building software with AI assistants (agents, code review, evaluation, privacy in health tech)',
  medicina: 'a medical podcast: two physicians discuss a clinical case or a new guideline, with real clinical vocabulary',
  startup: 'a startup podcast: a founder of a digital-health company is interviewed about product, regulation and fundraising',
  viagem: 'an everyday conversation recorded on a trip: two people solve a practical problem (train, pharmacy, apartment, restaurant)',
  noticias: 'a short news show about science and health, one host reading 3 short news items',
}

export function listenPrompt(lang: string, level: Level, topic: string, minutes: number) {
  const L = byCode(lang), beg = isBeginner(level)
  return `Write the script of ${LISTEN_TOPICS[topic]} in ${L.pt} (${lang}) for listening practice by ${LEARNER}, level ${level}. Spoken, natural style${beg ? ', but slow and simple: very frequent words, short turns, repetition' : ' with fillers, interruptions and reformulations typical of real podcasts, slightly above the learner\'s reading level'}. About ${Math.round(minutes * (beg ? 90 : 140))} words.
Return ONLY JSON {"title":string,"speakers":{"A":"name","B":"name"},"lines":[{"s":"A"|"B","t":"what they say (one turn)"}],"questions":["4 questions in Portuguese, answerable only by listening, from gist to detail"],"key":["4 short answers in Portuguese"],"vocab":[{"w":"word or chunk as heard","pt":"Portuguese"}]}
vocab: 6-10 items the learner probably did not know.`
}

export function analysisPrompt(lang: string, level: Level, data: unknown) {
  const L = byCode(lang)
  return `You are an evidence-based language-acquisition coach. Analyse this learner's ${L.pt} data (${LEARNER}, level ${level}, goal: at least B1 and understanding videos/podcasts about medicine and tech without subtitles). Method: comprehensible input at ~98% coverage, narrow input, FSRS spaced repetition, output with recast, daily listening. Be concrete and honest; cite the numbers.
Return ONLY JSON {"summary":"3-4 sentences in Portuguese","focus":["3-4 concrete priorities for next week, Portuguese"],"risk":"one risk or imbalance to watch, Portuguese (or empty)","levelEstimate":"CEFR estimate with one-line justification"}
DATA:
${JSON.stringify(data)}`
}
