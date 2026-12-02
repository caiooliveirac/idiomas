// Catálogo dos idiomas. Proposta inicial em tiers (revisável pelo Caio).
// fsi: horas de aula até proficiência profissional para falantes de inglês (FSI), só como ordem de grandeza.
export type Level = 'A0' | 'A1' | 'A2' | 'B1' | 'B2' | 'B2.1' | 'B2.2' | 'C1' | 'C2'
export type Status = 'focus' | 'maintain' | 'later'

export interface Lang {
  code: string        // BCP 47 base, usado em TTS, ditado e caminhos de dados
  pt: string          // nome em português
  native: string      // autônimo
  tier: 1 | 2 | 3 | 4
  family: string
  script: 'latin' | 'cyrillic' | 'greek' | 'arabic' | 'hebrew' | 'han' | 'kana' | 'hangul' | 'devanagari' | 'thai'
  rtl?: boolean
  fsi: number
  exam: string        // exame de referência para vocabulário e formatos de tarefa
  font?: string
  why: string
}

export const LANGS: Lang[] = [
  { code: 'de', pt: 'Alemão', native: 'Deutsch', tier: 1, family: 'germânica', script: 'latin', fsi: 900, exam: 'Goethe-Zertifikat / telc (inkl. telc Medizin)', why: 'Medicina na Alemanha, DiGA, nível mais alto hoje' },
  { code: 'en', pt: 'Inglês', native: 'English', tier: 1, family: 'germânica', script: 'latin', fsi: 0, exam: 'IELTS / Cambridge C1', why: 'Língua franca de IA, papers e conferências' },
  { code: 'es', pt: 'Espanhol', native: 'Español', tier: 1, family: 'românica', script: 'latin', fsi: 600, exam: 'DELE / SIELE', why: 'B1 rapidíssimo vindo do português; América Latina' },
  { code: 'fr', pt: 'Francês', native: 'Français', tier: 1, family: 'românica', script: 'latin', fsi: 750, exam: 'DELF / DALF', why: 'Medicina francófona, Europa e África' },
  { code: 'it', pt: 'Italiano', native: 'Italiano', tier: 1, family: 'românica', script: 'latin', fsi: 600, exam: 'CILS / CELI', why: 'Transferência alta do português; viagem' },
  { code: 'zh', pt: 'Mandarim', native: '中文', tier: 2, family: 'sino-tibetana', script: 'han', fsi: 2200, exam: 'HSK 3.0', font: 'Noto Sans SC', why: 'Maior ecossistema de IA fora dos EUA' },
  { code: 'ja', pt: 'Japonês', native: '日本語', tier: 2, family: 'japônica', script: 'kana', fsi: 2200, exam: 'JLPT', font: 'Noto Sans JP', why: 'Tecnologia, saúde de população idosa, viagem' },
  { code: 'ko', pt: 'Coreano', native: '한국어', tier: 2, family: 'coreânica', script: 'hangul', fsi: 2200, exam: 'TOPIK', font: 'Noto Sans KR', why: 'Healthtech e eletrônica fortes' },
  { code: 'ar', pt: 'Árabe', native: 'العربية', tier: 2, family: 'semítica', script: 'arabic', rtl: true, fsi: 2200, exam: 'ALPT / CEFR', font: 'Noto Naskh Arabic', why: 'Golfo investe pesado em saúde digital' },
  { code: 'ru', pt: 'Russo', native: 'Русский', tier: 2, family: 'eslava', script: 'cyrillic', fsi: 1100, exam: 'TORFL (ТРКИ)', why: 'Ciência, matemática e programação' },
  { code: 'hi', pt: 'Hindi', native: 'हिन्दी', tier: 2, family: 'indo-ariana', script: 'devanagari', fsi: 1100, exam: 'CEFR', font: 'Noto Sans Devanagari', why: 'Índia: maior mercado de devs e telemedicina' },
  { code: 'nl', pt: 'Holandês', native: 'Nederlands', tier: 3, family: 'germânica', script: 'latin', fsi: 600, exam: 'NT2 / CNaVT', why: 'Próximo do alemão; healthtech holandesa' },
  { code: 'sv', pt: 'Sueco', native: 'Svenska', tier: 3, family: 'germânica', script: 'latin', fsi: 600, exam: 'Swedex / TISUS', why: 'Escandinávia, sistemas de saúde digitais' },
  { code: 'pl', pt: 'Polonês', native: 'Polski', tier: 3, family: 'eslava', script: 'latin', fsi: 1100, exam: 'Certyfikat B1', why: 'Polo de software na Europa' },
  { code: 'tr', pt: 'Turco', native: 'Türkçe', tier: 3, family: 'túrquica', script: 'latin', fsi: 1100, exam: 'TYS / CEFR', why: 'Turismo médico, ponte Europa-Ásia' },
  { code: 'el', pt: 'Grego', native: 'Ελληνικά', tier: 3, family: 'helênica', script: 'greek', fsi: 1100, exam: 'Ellinomatheia', why: 'Raízes da terminologia médica' },
  { code: 'ca', pt: 'Catalão', native: 'Català', tier: 3, family: 'românica', script: 'latin', fsi: 600, exam: 'CIFP', why: 'Barcelona: hub de startups e saúde' },
  { code: 'ro', pt: 'Romeno', native: 'Română', tier: 3, family: 'românica', script: 'latin', fsi: 750, exam: 'CEFR', why: 'Românica com influência eslava; barata a partir do PT' },
  { code: 'he', pt: 'Hebraico', native: 'עברית', tier: 4, family: 'semítica', script: 'hebrew', rtl: true, fsi: 1100, exam: 'CEFR', font: 'Noto Sans Hebrew', why: 'Israel: densidade de startups de saúde' },
  { code: 'fa', pt: 'Persa', native: 'فارسی', tier: 4, family: 'iraniana', script: 'arabic', rtl: true, fsi: 1100, exam: 'CEFR', font: 'Noto Naskh Arabic', why: 'Cultura e medicina persa' },
  { code: 'id', pt: 'Indonésio', native: 'Bahasa Indonesia', tier: 4, family: 'austronésia', script: 'latin', fsi: 900, exam: 'UKBI', why: 'Gramática simples, 280 milhões de pessoas' },
  { code: 'vi', pt: 'Vietnamita', native: 'Tiếng Việt', tier: 4, family: 'austroasiática', script: 'latin', fsi: 1100, exam: 'CEFR', why: 'Economia em alta, viagem' },
  { code: 'th', pt: 'Tailandês', native: 'ไทย', tier: 4, family: 'tai-kadai', script: 'thai', fsi: 1100, exam: 'CU-TFL', font: 'Noto Sans Thai', why: 'Turismo médico e viagem' },
  { code: 'uk', pt: 'Ucraniano', native: 'Українська', tier: 4, family: 'eslava', script: 'cyrillic', fsi: 1100, exam: 'CEFR', why: 'Transferência alta depois do russo/polonês' },
  { code: 'sw', pt: 'Suaíli', native: 'Kiswahili', tier: 4, family: 'banta', script: 'latin', fsi: 900, exam: 'CEFR', why: 'Saúde global na África Oriental' },
]

export const byCode = (c: string) => LANGS.find(l => l.code === c) || LANGS[0]
export const LEVELS: Level[] = ['A0', 'A1', 'A2', 'B1', 'B2', 'B2.1', 'B2.2', 'C1', 'C2']
export const levelIdx = (l: Level) => ['A0', 'A1', 'A2', 'B1', 'B2', 'B2', 'B2', 'C1', 'C2'].indexOf(l === 'B2.1' || l === 'B2.2' ? 'B2' : l)
export const isBeginner = (l: Level) => levelIdx(l) <= 2
export const nonLatin = (l: Lang) => l.script !== 'latin'
export const TIER_NAMES = { 1: 'Foco agora', 2: 'Grandes mercados de saúde e tecnologia', 3: 'Europa e viagem', 4: 'Horizonte' } as const
