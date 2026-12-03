# Ideias para a plataforma de residência (GO/ENARE) — registro, não implementar aqui

Este repositório é só de idiomas (D-09). Tudo abaixo veio da pesquisa com Grok (GK), Gemini (GM) e GPT (GP) em 2026-12-03 e deve ser levado ao repositório de residência (`mentor-residencia`, `enare` ou `simulador-emergencias`, conforme o Caio decidir). O GPT lembra: não deixar um simulador sofisticado atrasar o estudo para a prova, e preservar o que o Mentor Residência já tem (engenharia reversa de questões, taxonomia de pegadinhas, proveniência, tutor socrático, interleaving).

## Núcleo comum que vale copiar daqui
- Log de eventos e revlog (W01), FSRS-6 com prova-prazo e **escudo de plantão** (W02), gamificação por competência (W08), domínio e diretor explicável (W09), image occlusion (W07). Conceitos compartilhados; infraestrutura separada.

## Simulação clínica e paciente virtual
| Ideia | Fonte |
|---|---|
| Simulador de caso a partir de questão errada: Ground Truth oculto (`patient_persona`, `hidden_findings` trancados por exame, `rubric`), `PatientAgent` que só revela o que foi pedido, `PreceptorAgent` que avalia e cria cards | GM |
| Debriefing que distingue: não investigado, mal interpretado, hipótese não considerada, erro de conhecimento vs raciocínio, ancoragem, fechamento prematuro, excesso de confiança, dependência de pistas | GP §13.3 |
| Simulação dinâmica com relógio, vitals, intervenções e consequências; começar com estados discretos revisados; fisiologia contínua depois | GK, GP §13.4 |
| Cenários de plantão ramificados, erros viram cards | GK |
| Casos de GO/obstetrícia para ENARE primeiro | GK |
| Bases: MedAgentSim (MAXNORM8650), infirmary-integrated (tanjera), MedAgentBench (stanfordmlgroup), PatientSim (NeurIPS 2025), Awesome-LLM-Patient-Simulators (MedSimAI, Roleplay-doh), AgentClinic (prioridade alta: inverter para avaliar o humano), GTAgentClinic, Open Sim Lab (clay-good), Body Interact (só UX), Capno, Rohy, ClinicSim-AI, ScreenBasedSimulator, SimEHR, Pulse Physiology Engine, BioGears | GK, GM, GP |

## Questões e prova
| Ideia | Fonte |
|---|---|
| Uma questão oficial vira família de atividades (explicação, cards, cloze, caso, paciente virtual, diferencial, contrafactual, transferência) sem alterar a original | GP §13 |
| Questões mutantes: mudar idade, comorbidade, lab, estabilidade; validar gabarito antes de publicar | GP §13.1 |
| Arenas de diagnóstico diferencial (SIADH × hipovolemia × insuf. adrenal; pericardite × IAM × repolarização precoce; TEP × pneumonia × EAP; PTT × SHU × CIVD; etc.) | GP §13.2 |
| Modo prova cronometrado + radar de pontos fracos por grande área; boss battle = simulado dos cards com mais lapsos | GM |
| Um `knowledge_item` em vários formatos (flashcard, múltipla escolha, digitado, simulado) — Klappa | GM |
| Provas oficiais: FUVEST, UNIFESP, Einstein, USP-RP, UNICAMP, UNESP, Santa Casa, SUS-SP, IAMSPE, ENARE, ENAMED, INEP, Vunesp, FGV; editais, gabaritos preliminares/definitivos, anuladas, incidência | GP §12.1 |
| Diretrizes: CONITEC/PCDT, sociedades; separar gabarito histórico, conhecimento da época, recomendação atual | GP §12.9 |
| Bancos internacionais só como benchmark: MedMCQA, MedQA, MedXpertQA, PubMedQA | GP |

## Visual
| Ideia | Fonte |
|---|---|
| Image occlusion para RX, TC, ECG, US, anatomia pélvica, fluxogramas; máscaras 0–1 por grupo | GK, GM |
| Spaced radiology: priorizar diagnósticos errados, ligar imagem ao diferencial | GM |
| Bases: PTB-XL e PhysioNet (ECG), MIMIC-CXR (credenciado), ISIC, MedMNIST (só protótipo), MedPix, Open-i, NIH ChestX-ray, PadChest, VinDr-CXR, VQA-RAD, PathVQA, SLAKE; nunca enviar dado restrito a provedor externo sem autorização | GP §12 |

## Gamificação médica
- Retention Royale foi feito por estudantes de medicina contra burnout de Anki (GK). Campanhas com chefes temáticos que exigem desempenho em questões inéditas (GP §16). Escudo de plantão para dias de 24 h (GM).

## Contribuição do Meta (2026-12-03)
- Fatos clínicos: 1 card = 1 mecanismo, 1 sinal ou 1 conduta; todo conteúdo clínico com fonte e flag de revisão; proibido inventar dose ou conduta.
- `nearNeighbourGroup`: 3–5 diagnósticos confundíveis (IAM, pericardite, dissecção, TEP, pneumotórax) treinados juntos para discriminação.
- Pipeline de fatos (T05): de 1 guideline, 15 cards com fonte, 3 grupos de vizinhos, 0 cards com dose sem fonte. Bases: AnKing, Amboss, qbanks.
- Simulação RPG clínica (T07): engine determinístico em JSON, nota por dimensão (diagnóstico, manejo, seguimento), erro não trava, 3 cards derivados por caso (oclusão do exame, vizinho confundível, conduta), conteúdo em PT com flag de adaptação local. Bases: Twine/SugarCube, GMENEcho, OpenLabyrinth, Onco-Shikshak.
- Grafo de pré-requisitos clínico: fisiologia cardíaca → semiologia → ECG → diferencial de dor torácica → conduta.
- Critério de sucesso: 20 min/dia por 30 dias sem sobrecarga, melhorando a discriminação entre vizinhos confundíveis.

