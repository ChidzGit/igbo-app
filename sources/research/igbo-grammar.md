# Standard Igbo sentence grammar for the app generator

Purpose: rules and sentence templates a generator can use to build simple, correct Igbo sentences from words a learner has already been taught. Research only. No app files were changed.

Date: 2026-11-15. Researcher: Haiku subagent.

## 0. Source key and reliability

Every example below carries a source tag. Tags are listed here with a reliability note.

| Tag | Source | Reliability for the generator |
|---|---|---|
| [NKO] | Nkọwa okwu dictionary example sentences, saved copies in `sources/web-pages/nkowaokwu-com-search-word-*.md` (live: https://nkowaokwu.com/search?word=WORD) | High for real usage. Sentences are native-authored dictionary examples. Some headword spellings (gaa, aga, bịara) are not headwords. |
| [W] | Wikipedia "Igbo language" https://en.wikipedia.org/wiki/Igbo_language (saved copy `sources/web-pages/en-wikipedia-org-wiki-igbo-language.md`) | High for general claims, thin for grammar. Glosses from Emenanjo (2015). |
| [WB] | Wikibooks "Igbo" https://en.wikibooks.org/wiki/Igbo | Medium. Fetched via summary tool. A notice on the page says community members suspect parts were LLM-generated, and review is pending. Use only as a cross-check. |
| [IG] | Igboguide "Igbo Grammar" https://www.igboguide.org/HT-igbogrammar.htm and conversation page https://www.igboguide.org/HT-igboconversation.htm (saved copy `sources/web-pages/igboguide-org-ht-igboconversation-htm.md`) | Medium-high. Old orthography (ö, ü, ï); normalised here to ọ, ụ, ị. Grammar section is the best single explainer found. |
| [WV] | Wikivoyage "Igbo phrasebook" https://en.wikivoyage.org/wiki/Igbo_phrasebook (saved copy `sources/web-pages/en-wikivoyage-org-wiki-igbo-phrasebook.md`) | Medium. Community phrases with IPA. Good for attested phrases, not for rules. |
| [ELIAS] | Harvard ELIAS Igbo Unit 12 daily routine (saved copy `sources/web-pages/elias-unix-fas-harvard-edu-languages-igbo-beginning-12-daily-routine.md`); Unit 15 URL https://elias.fas.harvard.edu/index.php/languages/Igbo/Beginning/15/MAKING-PLANS-FUTURE (live fetch failed: DNS) | High for course text. |
| [R6] | Our own notes `sources/research-s6-day3.md` (cites NKO, IGS and IGC) | Use as a pointer only. Several items there are flagged "not confirmed". |
| COMPOSED | Written by the researcher from a verified pattern, not copied from a source | Must be checked by a parent before use. |

Orthography note: [IG] and some [WV] text use old spellings (ö, ü, ï, ç). This file writes the standard dotted forms (ọ, ụ, ị, ṅ). The app should store dotted forms.

Overall caveat: no source found gives a complete, citable Igbo grammar. The key reference, Emenanjo (2015), A Grammar of Contemporary Igbo, is not free online. The rules below are the parts that two or more sources support. Anything that rests on one source is marked.

## 1. Basic word order (SVO) and the copulas bụ, dị, nọ

Plain English: Igbo sentences go subject, then verb, then object. Word order is the only way grammatical roles are shown (there are no case endings). Three small verbs act as "to be":
- **bụ** links two nouns (X is a Y). Use it for identity and for naming.
- **dị** links a thing to a quality or state (X is good / far / near). Igbo has very few adjectives, so dị plus a state word does most of the work.
- **nọ** places a thing or person in a location (X is in / at / on Y).

Pattern:
- Identity: `[SUBJ-NOUN] (a|ahụ)? bụ [NOUN]`
- Quality: `[SUBJ-NOUN] (a|ahụ)? dị [STATE-WORD]`
- Location: `[SUBJ] nọ [LOCATION]` (LOCATION usually starts with na/n' + noun, or ebe a / ebe ahụ)
- Transitive: `[SUBJ] [VERB] [OBJECT]`

Examples:
1. "Nwoke ahụ bụ onye nkuzi." = "The man is a teacher." [WB] (also cited in [R6] as a Wikibooks Lesson 1 example)
2. "Ọkpụisi ahụ bụ nwanne m nwoke." = "That barber is my brother." [NKO] (word: barber)
3. "Nri a dị ụtọ." = "This food is delicious." [WV]
4. "Ọ dị mma." = "It is fine / good." [WB] and [WV] ("Ọ dị mma")
5. "Nwoke ahụ nọ n'ụlọ." = "The man is in the house." [WB] and [IG] (pattern "ö nö n'ülö")

Notes:
- The subject can be a pronoun (ọ, anyị, ...) or a noun phrase.
- "Enyo a dị ọnụ." = "This lens is costly." [R6, NKO]. Shows dị + state word with a demonstrative.
- Word order is consistent across dialects [IG].

## 2. Subject pronouns and how they attach

Pronouns (standard forms): m (I), ị (you sg), ọ (he / she / it), anyị (we), unu (you pl), ha (they).

Plain English: Igbo pronouns do not show gender. ọ means he, she or it. Short forms (m, ị, ọ) attach to the verb as the subject. Full forms (mụ, gị, anyị, unu, ha) stand alone as subject, object or possessor [IG].

Pattern:
- Subject before verb: `[PRON] na-[ROOT] ...` (present) or `[PRON] ga-[ROOT] ...` (future).
- First person sentences often start with "Ana m" or "A na m": `Ana m [ROOT-FORM] [OBJ]`.
- Object pronoun after verb: `... [VERB] m / gị / ya / anyị / unu / ha`.

Vowel harmony on the verb prefix (see section 3 table): the a-/e- prefix on the verb agrees with the root vowel, not with the pronoun.

Examples:
1. "Ọ na-akpọ m." = "He/she is calling me." [WV] (line: "Ọ na-akpọ m")
2. "Ọ na-akpọ unu." = "He/she is calling you (pl)." [WV]
3. "Ha na-akpọ anyị." = "They are calling us." [WV]
4. "Anyị ga-ahụ echi." = "We will see tomorrow." [NKO] (word: see)
5. "Ị na-asụ Igbo ọfụma?" = "Do you speak Igbo well?" [WV]. Also "Ï na-asü bekee?" = "Do you speak English?" [IG]

Subject-verb attachment for 1sg and 2sg:
- 1sg: "M na-" + root (e.g. "M na-eme ọtụtụ ihe kwa ụbọchi." = "I do many things every day." [ELIAS]). Also "Ana m" + verb-form (e.g. "Ana m asụ bekee." = "I speak English." [WV]; "Ana m aga ụlọ akwụkwọ." type sentences [IG]).
- 2sg: "Ị na-" + root (e.g. "Ị na-aga?" = "Are you going?" [WV]).

Note on spelling: [WV] and [IG] write "I na-" and "E na-" in places. The standard form is Ị na-.

## 3. Verb morphology: aspect, tense, negation, imperatives

Plain English: Igbo verbs have a root and add small particles before (na-, ga-, a-/e-) or after (-rV past suffix, -la/-le completive, -ghị negative). A generator must choose the right form. The vowel of the prefix or suffix is chosen from the root vowel (vowel harmony).

### 3a. Vowel harmony table for the verb prefix a-/e-

Observed in attested forms (sources below). Use this for na-, ga-, ana m, and anaghị forms.

| Root vowel | Prefix | Attested examples |
|---|---|---|
| ọ, ụ, a, ị | a- | na-akpọ (kpọ), na-asụ (sụ), na-aga (ga), na-arịa (rịa), ga-abịa (bịa), ga-ahụ (hụ), ana m aga (ga) |
| e, i, o | e- | na-eme (me), na-esi (si), na-eli (li), na-ekwo (kwo), ga-eri (ri), ga-enye (nye), anaghị m eri (ri) |

Sources: [WV] (na-akpọ, na-asụ, na-aga, na-eme, na-arịa); [IG] ("ö na-esi anü", "anaghï m azü anü", "ö ga-esi anü"); [NKO] ("ga-abịa", "ga-ahụ", "ga-eri", "ga-enye" in "Ị ga-enye m ego m taa" [R6 pulls it from NKO]). The rule is consistent across these, but it is a generalisation from a small set. Flag any new root for parent check.

### 3b. Present progressive: na-

Pattern: `[SUBJ] na-[a/e-ROOT] [OBJ]`

Plain English: na- marks an action in progress or a habit happening now. In the Igbo of learners' materials it is used for present and for "usually". Wikipedia glosses na as an auxiliary [W].

Examples:
1. "Ọ na-aga ije." = "He/she is walking." [NKO] (word: ije) (also in [R6])
2. "Nnukwu mmīri nà-ezò n'iro." = "Heavy rain is falling outside." [W] (glossed AUX-fall)
3. "Nna m na-eme ihe bụ okenọọrụ ya..." = "My father is doing ..." [NKO] (partial sentence, word: eme)
4. "Ọ na-agbọ ụfụfụ nke ọma." = "He/she is ... well" [NKO] (use only as attested pattern)
5. "Ọ na-akpọ gị." = "He/she is calling you." [WV]

### 3c. Future: ga-

Pattern: `[SUBJ] ga-[a/e-ROOT] [OBJ] [TIME]`

Plain English: ga- marks the future (will / is going to). It is written with a hyphen to the verb. The verb after ga- takes the a-/e- prefix by the table in 3a.

Examples:
1. "Ha ga-abịa echi." = "They will come tomorrow." [NKO] (word: bịa) (already in the app)
2. "Anyị ga-ahụ echi." = "We will see tomorrow." [NKO] (word: hụ)
3. "Ị ga-enye m ego m taa." = "You will give me my money today." [NKO] (word: nye)
4. "Aga m ewetara gị akwa ahụ n'ụtụtụ." = "I will bring you that cloth in the morning." [NKO] (uses standalone "Aga m" plus a verb with the -ra applicative/past-like suffix; do not generate "aga m" + ewetara without parent check)
5. "Nwoke a ga-ada ebe a." = "This man will fall here." [NKO] (word: da)

Note: "Aga m" written separately appears in [NKO] and [IG] ("Aga m azü anü" = I will buy meat [IG]). Use the joined form ga-/ana-style in generated sentences unless the parent prefers the separated spelling.

### 3d. Past: -rV suffix (vowel copies the root vowel)

Pattern: `[SUBJ] [ROOT]-rV [OBJ]`, where V copies the last vowel of the root. [W] states this for the applicative and notes it is identical in form to the past suffix.

Plain English: The past suffix -r + the root's vowel. Examples: ri → riri, bi → biri, ga → gara, bịa → bịara.

Examples:
1. "Ọ riri anụ." = "He/she ate meat." [IG] ("o riri anü", normalised)
2. "Ọ biri ebea." = "He/she lived here." [IG] ("o biri ebea")
3. "Ọ bịara mgbe anyị na-egbuji nkụ." = "He/she came when we were ..." [NKO] (word: bịa)
4. "Ijeọma na-ama akwa mgbe m biara." = "Ijeoma was tying wrapper when I came." [NKO] (uses biara for "came")
5. "Nne m gara..." / "M gara ahịa." = "I went to the market." [R6, from IGS via ELIAS research note]. Also in [NKO] pattern for gara ("gá" past).

Caution: [IG] also lists -tara / -tere for some verbs (zụ → "ö zütara anü" = he bought meat). Do not generate -tara forms unless the exact form is attested.

### 3e. Perfect/completive: -la / -le / -go

Sources disagree. [IG] gives "o gwüla" (it is finished; -la) and "o rigo anü" (he has eaten meat; -go). [W] shows a perfect "-re" in an applicative gloss. No single rule was found.

Decision for the generator: do not generate perfect forms. Flag as risky.

### 3f. Negation

Present negative (1sg): `Anaghị m [a/e-ROOT] [OBJ]`
- Examples: "Anaghị m eri anụ ma ṅchá." = "I do not eat meat ..." [WV] (partial gloss, the rest of sentence unclear); "anaghï m azü anü" = "I am not buying meat" [IG] (normalised: "anaghị m azụ anụ").
- Use only the 1sg form until more is checked. [IG] names -ghị on an auxiliary with a/e- prefix; the 2sg/3sg forms are not sourced.

Negative copula (bụ): `[X] bụghị [NOUN]`
- "Ọ bụghị oge niile ka m na-akwọ nwa." = "It is not every time that I bathe the baby." [NKO] (word: bụghị; gloss from dictionary example, check)

Negative quality (dị): `[X] adịghị [STATE]` / `[X] dịghị [STATE]`
- "Ahụ adịghị m." = "I do not feel well." [WV] (in the phrase "Ahụ na-arịa m / Ahụ adịghị m")
- "Ihie adịghị ebe ahụ ị na-aga." = "The place you are going is not dangerous/ bad." [NKO] (word: dịghị; gloss not confirmed)

Negative future: `[SUBJ] agaghị [a/e-ROOT] [OBJ]` or `[SUBJ] gaghị [ROOT]`
- "M gaghị aga ahịa." = "I will not go to the market." [R6 citing IGS] (not verified in NKO or fetched source). RISKY.
- Note the conflict: the same form gaghị is given as negative past in some sources. Do not generate past negative.

Negative past: `root + ghị` (per [R6], IGS/AJOL). Not confirmed by NKO or [IG]. "erighị" (did not eat) is not attested anywhere checked. Do not generate.

### 3g. Imperatives

Pattern (positive): `[VERB-ROOT] m [OBJ]!` (bare root, no prefix) or `Biko, [VERB-ROOT]...`

Plain English: The imperative is the bare root. Tone can differ from the statement form (for bịa: imperative "bịa" comes vs statement "O bịa" = he came, [W]). Tone is not marked in standard learner materials, so imperatives are risky.

Examples:
1. "Nye m ego." = "Give me money." [IG] (normalised: "nye m ego")
2. "Biko, gbaghara m." = "Please forgive me." [NKO] (word: gbaghara; also in [R6])
3. "Bịa!" = "Come!" [W] (tone differs from statement "O bịa"; generator must flag)

Negative imperative (e... la / a... la): `e-/a- + ROOT + ne/la`
- "Erine." = "Do not eat." [IG] (pattern: e- + root + -ne)
- "Azala." = "Do not sweep." [IG] (pattern: a- + root + -la)
- The learner app's example "Emela!" is NOT attested in any source checked. RISKY. Flag.

## 4. Possession: noun + pronoun, and nke

Plain English: The possessed noun comes first, then the possessor pronoun (short form after noun). "My mother" is nne m (mother my). A few kinship nouns are common.

Pattern:
- `[NOUN] [POSS-PRON]` e.g. nne m, ụlọ ya, akwụkwọ anyị
- `[NOUN] [POSS-PRON]` with a noun phrase in the subject slot: `[SUBJ] nwere [NOUN]`

Examples:
1. "Nne m nwere ụgbụgba atọ." = "My mother has three ..." [NKO] (word: nwere)
2. "Emeka na-ekupu mmiri batara n'ụlọ ya." = "Emeka [went/ran] into his house ..." [NKO] (the house is ụlọ ya = his house)
3. "Aha m bụ Adaọra Obi." = "My name is Adaọra Obi." [ELIAS] (aha m = my name)
4. "Nwanne m nwoke bụ osiite n'ụlọ oriri." = "My younger brother is a ... in a restaurant." [NKO] (nwanne m nwoke = my brother, male; gloss partial)
5. "Ọjịugo bụ nwanne m nwaanyị." = "Ọjịugo is my sister." [NKO] (nwanne m nwaanyị = my sister)

Nke: "nke" marks "of/belongs to" and also "the one/which one" in some sentences.
- "Gịnị kwa bụdụ nke a?" = "What is this (one)?" [NKO] (nke a = this one)
- "Nke dị mma maka gburugburu..." [WV] (nke = "the one that...")
- "Ọ bụ nke m." (= "It is mine.") COMPOSED from pattern. Not in sources. Do not use without parent check.

## 5. Questions

Plain English: Question words go at the start or in place of the answer. Yes/no questions have no question word: say the sentence with rising pitch. Answer "Ee" (yes) or "Mba" (no) [IG].

Patterns:
- Yes/no: `[SENTENCE]?` (intonation only). Example: "Ï na-asü bekee?" = "Do you speak English?" [IG]. Answer: "Mba, ana m asü Igbo." = "No, I speak Igbo." [IG]
- What: `Gịnị bụ [NOUN]?` = "What is [NOUN]?" Examples: "Gịnị bụ aha ebe a?" = "What is the name of this place?" [WV]; "Ọ gịnị?" = "What is it?" [WV]
- What do you want: `Olee ihe [SUBJ] chọrọ?` = "What do you want?" [IG] ("Olee ihe ï chörö biko?")
- Who: `Onye ka [SUBJ] bụ?` = "Who are you?" [IG] ("onye ka ï bü?")
- Where: `Ebee ka [SUBJ] nọ?` = "Where are you?" [IG] ("ebee ka ï nö?"). Also `Olee ebe [SUBJ] dị?` = "Where is it?" [IG] ("Olee ebe ö dï?")
- How much: `Ego ole ka [NOUN-PHRASE] bụ?` = "How much is it?" [IG] ("ego ole ka ö bü?")
- What are you doing / where going: `Kedụ ebe [SUBJ] na-aga?` = "Where are you going?" [WV] ("Kedụ ebe Ị na-aga?")
- How are you / how is it: `Kedụ...?` pattern from [WV].

Note: "Ébée ka ... nwere...?" = "Where is there a ...?" [WV] (ebee ka + noun + nwere/dị pattern).

## 6. Prepositions and "na"

Plain English: Igbo has one preposition, na (flexible meaning). Before a vowel it becomes n' (the vowel is taken without a space). "na" also means "and" and "with" [W] [IG]. Preposition meaning depends on context [W].

Patterns:
- Location: `nọ / dị / bi + n'[PLACE]` (n' before vowel-initial noun)
- Destination: `[VERB] na [PLACE]` (e.g. "na ahịa" = to the market)
- Conjunction: `[NOUN] na [NOUN]` = "X and Y"

Examples:
1. "Nwoke ahụ nọ n'ụlọ." = "The man is in the house." [WB] (n'ụlọ: na + ụlọ)
2. "Akwụkwọ ahụ nọ n'elu tebụl." = "The book is on the table." [WB] (n'elu = on top)
3. "Anyị na-eje na ahịa." = "We are going to the market." [IG] ("anyï na-eje na ahïa")
4. "Mụ na enyi m ga amụ akwụkwọ anyị..." = "My friend and I will study our book ..." [ELIAS] (na = and)
5. "O bì n'Enugwū." = "He/she lives in Enugu." [W] (n' before Enugwū)

Note: "n'" elision means the generator must check the first letter of the place noun. Vowel-initial nouns (ụlọ, elu, ahịa) take n' (ahịa is vowel-initial, so: "n'ahịa"). For sentences with the "to the market" sense, use "na ahịa" (no n'), as in [IG].

## 7. Adjectives and numbers

Adjectives: Igbo has very few true adjectives [W]. Most state words follow dị, or are placed after a noun. Two patterns:
- Noun + adjective: `[NOUN] [ADJ]` ("akwụkwọ öcha" = white paper, [IG]). Also "Adaọra mara mma" = "Adaọra is beautiful." [NKO] (mma = beautiful; here mara is the verb "to be beautiful/mma")
- Dị + state: `[NOUN] dị [STATE]` ("Nri a dị ụtọ" = "This food is delicious" [WV]; "Akwụkwọ dị ọcha" = "the paper is white" [IG] pattern)

Common state words attested: mma (good, fine, beautiful), ụtọ (tasty / sweet), nso (near), anya (far), ọnụ (costly, expensive) [NKO, WV, WB].

Numbers: Numbers usually come after the noun, and the noun does not change in the plural [IG]. Exceptions: "otu" (one) and "ọkara" (half) come before the noun [IG].
- "ụlọ isii" pattern: "[NOUN] [NUMBER]" e.g. "ülö ise" (five houses) [IG] (ise = five; normalise to ụlọ ise)
- "otu ụlọ" = "one house" [IG] ("otu ülö")
- "Iri abụọ na anọ" = "twenty-four" [WV] (number sequence, not noun)

COMPOSED: "ụmụaka abụọ" = "two children". Pattern from [IG] (noun + number); the word ụmụaka is standard but not verified in this combination. Flag.

## 8. Common learner mistakes and pitfalls

1. Vowel harmony on the prefix: na-/ga-/ana m verbs take a- or e- depending on the root vowel (see 3a). A generator that always uses one prefix will produce wrong forms.
2. Dotted vs undotted vowels: ọ vs o, ụ vs u, ị vs i change meaning and sometimes harmony. [IG] uses ö/ü/ï and [W] uses tonal diacritics. Store and display dotted forms consistently.
3. ọ is both he/she/it and the "it is" in some sentences. Igbo has no gender. Do not render ọ as "he" by default; the English gloss must be chosen from context.
4. Tone changes meaning: akwa = cry / egg / cloth / sew by tone [W]. Imperative "bịa" (come!) has a different tone from statement "O bịa" (he came) [W]. Standard orthography does not mark tone, so learners can misread.
5. n' elision: "na" becomes n' before a vowel (n'ụlọ, n'elu). Some learner materials write "na ụlọ" with no elision. Generator should use n' before vowel-initial place nouns.
6. na is three things: preposition ("in", "to"), conjunction ("and", "with"), and the na- progressive prefix on verbs. Templates must not mix them (e.g. "na-" is never a preposition).
7. dị is three things: copula ("is" for state), "exist / be at", and the negative root adịghị. Do not use dị for identity (use bụ).
8. gaghị is used for both negative future and (in some sources) negative past. Do not generate either without parent check.
9. Past forms: -rV copies the root vowel, but some verbs take -tara/-tere (zụtara). Generate only attested forms.
10. Two homographs flagged in [R6]: "bịara" (NKO entry compress, past of bịa) and "gara" (past of gaa). Check the headword spelling in NKO before use.
11. Spacing: "Aga m" (separated) and "aga m" vs "agam" differ across sources. Pick one spelling and keep it.
12. Plurals: Igbo does not mark plural on the noun; number words or ụmụ- prefixes (ụmụ = children) do the work. Do not add a plural suffix.

## 9. Safe templates for the generator

Each template lists the slots, the exact form rules, the example(s), and a risk level. Risk "LOW" means the template uses only attested forms. Risk "MED" means the verb prefix rule (3a) must be applied. Risk "HIGH" means always flag for parent check.

### T1. Identity (LOW)
- Slots: `[SUBJ-NOUN] [DEM]? bụ [NOUN]`. DEM is a (this) or ahụ (that), placed after the subject noun.
- Form rules: bụ + noun only. Never bụ + adjective. Use dị for states.
- Examples: "Nwoke ahụ bụ onye nkuzi." [WB]; "Ọkpụisi ahụ bụ nwanne m nwoke." [NKO]

### T2. Quality (LOW)
- Slots: `[SUBJ-NOUN] [DEM]? dị [STATE]`. STATE from the attested list: mma, ụtọ, nso, anya, ọnụ.
- Form rules: dị + state only. Use bụ for identity.
- Examples: "Nri a dị ụtọ." [WV]; "Ebe a dị mma." [WV] ("ebe a dị mma" in phrasebook); "Ọ dị nso." [WB]

### T3. Location (LOW)
- Slots: `[SUBJ] nọ n'[PLACE]` or `[SUBJ] nọ [EBE A/AHỤ]`
- Form rules: n' before vowel-initial place noun (ụlọ, elu, ahịa is vowel-initial); ebe a/ebe ahụ for "here/there".
- Examples: "Nwoke ahụ nọ n'ụlọ." [WB]; "Ọ nọ ebe ahụ." = "He is there." [WB]; "Anọ m ya." = "I am with him." [WV]

### T4. Where-is question (LOW)
- Slots: `Olee ebe [SUBJ] dị?` / `Ebee ka [SUBJ] nọ?`
- Form rules: dị for things; nọ for people.
- Examples: "Olee ebe ö dï?" = "Where is it?" [IG] (normalised "Olee ebe ọ dị?"); "Ebee ka ï nö?" = "Where are you?" [IG]

### T5. What-is question (LOW)
- Slots: `Gịnị bụ [NOUN]?`
- Form rules: gịnị and bụ + noun.
- Examples: "Gịnị bụ aha ebe a?" = "What is the name of this place?" [WV]; "Ọ gịnị?" = "What is it?" [WV]

### T6. Existence / have (LOW for nwere with noun; MED for "Enwere m")
- Slots: `[SUBJ] nwere [NOUN]` (MED: `Enwere m [NOUN]`, pattern from "enwere m ike" = "I can" [WV])
- Form rules: nwere + object noun. Subject before nwere. Note "Enwere m" is COMPOSED for "I have".
- Examples: "Nne m nwere ụgbụgba atọ." [NKO]; "Ébée ka e nwere ụlọ mkpụrụ ọgwụ kacha dị nso?" = "Where is the nearest pharmacy?" [WV] (question form, "e nwere" = "there is")

### T7. Want a noun (LOW)
- Slots: `Achọrọ m [NOUN].`
- Form rules: fixed "Achọrọ m" + noun (no harmony issue).
- Examples: "Achọrọ m ákàrà ekwentị gị." = "I need your phone charger." [WV] (Achọrọ m akàrà ekwentị gị); "Achọrọ m osikapa." (COMPOSED from "achọrọ m iri osikapa" [WV])

### T8. Want to do (MED)
- Slots: `Achọrọ m ị[VERB-ROOT] [OBJ].` (infinitive with ị or i prefix)
- Form rules: infinitive prefix ị-/i- on the root (iri = eat, ịga = go, ịkpụ = shave). Apply the vowel rule as far as attested.
- Examples: "Achọrọ m iri osikapa." = "I want to eat rice." [WV]; "Achọrọ m ịga." = "I want to go." [WV]; "Achọrọ m ịkpụ afụọnụ." = "I want to shave." [R6, NKO]

### T9. Present progressive (MED)
- Slots: `[SUBJ] na-[a/e-ROOT] [OBJ]`. SUBJ in {M, Ị, Ọ, Anyị, Unu, Ha}.
- Form rules: a-/e- from 3a table. Pronoun object after verb (m, gị, ya, anyị, unu, ha).
- Examples: "Ọ na-akpọ gị." = "He/she is calling you." [WV]; "Ha na-akpọ anyị." = "They are calling us." [WV]; "M na-eme ọtụtụ ihe kwa ụbọchi." = "I do many things every day." [ELIAS]

### T10. First-person "Ana m" (MED)
- Slots: `Ana m [a/e-ROOT] [OBJ]`
- Form rules: a-/e- from 3a. Object follows.
- Examples: "Ana m asụ bekee." = "I speak English." [WV]; "Ana m aga ebe dị anya." = "I am going to a faraway place." [WV] (partial)

### T11. Future (MED)
- Slots: `[SUBJ] ga-[a/e-ROOT] [OBJ] [TIME]`. TIME: echi (tomorrow), taa (today), n'ụtụtụ (in the morning).
- Form rules: a-/e- from 3a. Time word at end.
- Examples: "Anyị ga-ahụ echi." [NKO]; "Ha ga-abịa echi." [NKO]; "Ị ga-enye m ego m taa." [NKO]

### T12. Past (HIGH)
- Slots: `[SUBJ] [ROOT]-rV [OBJ]` (rV copies the root vowel; limit to attested verbs riri, biri, gara, bịara)
- Form rules: only attested verbs; do not extend to other roots. Check the headword in NKO first.
- Examples: "Ọ riri anụ." = "He/she ate meat." [IG]; "Ọ bịara mgbe anyị na-egbuji nkụ." [NKO]; "M gara ahịa." = "I went to the market." [R6, IGS]

### T13. Negative present, 1sg only (HIGH)
- Slots: `Anaghị m [a/e-ROOT] [OBJ].`
- Form rules: 1sg subject only. Verb prefix from 3a.
- Examples: "Anaghị m azụ anụ." = "I am not buying meat." [IG] (normalised from "anaghï m azü anü"); "Anaghị m eri anụ." [WV]

### T14. Imperative (HIGH)
- Slots: `[ROOT] m [OBJ]!` or `Biko, [ROOT] ...`
- Form rules: bare root, no prefix. Tone risk (bịa!). Use only attested roots.
- Examples: "Nye m ego." = "Give me money." [IG]; "Biko, gbaghara m." = "Please forgive me." [NKO]

### T15. Negative imperative (HIGH)
- Slots: `e-/a- + ROOT + ne/la`
- Form rules: only the forms attested in [IG]: erine (do not eat), azala (do not sweep).
- Examples: "Erine." [IG]; "Azala." [IG]. "Emela!" is NOT attested; do not generate.

### T16. Possession (LOW)
- Slots: `[KINSHIP/OBJECT NOUN] [POSS-PRON]` (m, gị, ya, anyị, unu, ha)
- Form rules: noun first, possessor after. Use the short form m.
- Examples: "nne m" (my mother); "ụlọ ya" (his/her house) [NKO]; "Aha m bụ Adaọra Obi." [ELIAS]

## 10. Riskiest areas (flag all for parent check)

1. Verb prefix a-/e- and the -rV past suffix (T9, T10, T11, T12). Attested forms are few. A wrong prefix is the most likely error.
2. Negation beyond the 1sg present (T13): gaghị, erighị, agaghị. Sources conflict. Do not generate negative past at all.
3. Imperatives and tone (T14, T15): tone is not marked; "Emela!" is not attested.
4. Perfect -la/-le/-go: sources disagree. Do not generate.
5. Possession with nke (section 4) and noun + number (section 7): patterns found, but few full sentences.
6. Any template that uses a verb or noun not in NKO or the phrasebook: check the word first.

Open items for the parent:
- Confirm the Wikibooks "Igbo" page (flagged as possibly LLM-generated) before using it as a source.
- Obtain Emenanjo (2015) or Green and Igwe (1963) for the perfect, past and negative rules. Neither is free online.
- Re-fetch the ELIAS Unit 15 page when the network allows (live fetch failed: DNS).

## 11. Sources (links)

- Wikipedia Igbo language: https://en.wikipedia.org/wiki/Igbo_language
- Wikibooks Igbo: https://en.wikibooks.org/wiki/Igbo
- Igboguide grammar: https://www.igboguide.org/HT-igbogrammar.htm
- Igboguide conversation: https://www.igboguide.org/HT-igboconversation.htm
- Wikivoyage Igbo phrasebook: https://en.wikivoyage.org/wiki/Igbo_phrasebook
- Nkọwa okwu (dictionary examples, search by word): https://nkowaokwu.com/search?word=WORD (e.g. word=barber, word=comb, word=mma, word=bịa)
- Harvard ELIAS Igbo Unit 15: https://elias.fas.harvard.edu/index.php/languages/Igbo/Beginning/15/MAKING-PLANS-FUTURE
- Local saved copies: `sources/web-pages/` (Wikipedia, Igboguide, Wikivoyage, ELIAS unit 12, NKO search pages) and `sources/research-s6-day3.md`.
