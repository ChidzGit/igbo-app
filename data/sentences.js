/* Extra practice sentences, one list per lesson id (optional: the app works without this file).
   window.SENTENCES = { "<lessonId>": [ { ig, en, alt?, note?, unsure?, src? } ] };
   - ig: 3 to 8 words. It must be NEW: it may not equal any ig in data/curriculum.js or another entry here (progress is keyed by ig; tools/selftest.js checks this).
   - en: the English meaning. alt: other accepted English/Igbo answers (same as curriculum items). note: shown after answering.
   - unsure: true when the Igbo is not confirmed (also add a row to QUESTIONS-FOR-PARENT.md). src: where it came from (free source only).
   Used first when a Build or Recap level picks sentence exercises for that lesson; graded like any item (S.words[ig]).
   Generated 2026-11-15 from sources/research/sentence-bank.js: all unsure items await parent check (QUESTIONS-FOR-PARENT.md section R). */
window.SENTENCES = {
 "greet-welcome": [
  {
   "ig": "Ee, adị m mma",
   "en": "Yes, I am fine",
   "note": "Adị m mma = I am fine",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Mba, ọ dị mma",
   "en": "No, it is fine",
   "note": "Ọ dị mma = it is fine",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "greet-times": [
  {
   "ig": "Ndewo, ị bọọla chi?",
   "en": "Hello, good morning",
   "note": "greeting + greeting",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "intro-pronouns": [
  {
   "ig": "Ọ bụ enyi m",
   "en": "He/she is my friend",
   "note": "X bụ Y = X is Y; noun + m = my",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ha bụ enyi anyị",
   "en": "They are our friends",
   "note": "X bụ Y = X is Y",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ọ bụ enyi gị",
   "en": "He/she is your friend",
   "note": "X bụ Y = X is Y",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "intro-iam": [
  {
   "ig": "A bụ m enyi gị",
   "en": "I am your friend",
   "note": "A bụ m + noun = I am ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ị bụ enyi m?",
   "en": "Are you my friend?",
   "note": "Statement said as a question (rising voice)",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "intro-name": [
  {
   "ig": "Aha ya bụ Ada",
   "en": "Her name is Ada",
   "note": "aha + pronoun = name of ...; bụ = is",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Aha enyi m bụ Ada",
   "en": "My friend's name is Ada",
   "note": "Owner follows the noun: aha enyi m = my friend's name",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "intro-from": [
  {
   "ig": "Ọ bi n'Enugu",
   "en": "He/she lives in Enugu",
   "note": "n' + place; adapted from the Wikipedia example \"O bì n'Enugwū\"",
   "unsure": true,
   "src": "source-adapted"
  },
  {
   "ig": "E si m Enugu",
   "en": "I am from Enugu",
   "note": "E si m + place = I am from ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ebi m n'England",
   "en": "I live in England",
   "note": "Ebi m n' + place = I live in ...",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "intro-learning": [
  {
   "ig": "Ana m amụ Bekee",
   "en": "I am learning English",
   "note": "Ana m amụ + language = I am learning ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Aghọtara m Igbo",
   "en": "I understand Igbo",
   "note": "Aghọtara m + noun = I understand ...",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "fam-core": [
  {
   "ig": "Nne m bụ onye Igbo",
   "en": "My mother is an Igbo person",
   "note": "X bụ onye Y = X is a Y person",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nna m bụ onye Igbo",
   "en": "My father is an Igbo person",
   "note": "X bụ onye Y = X is a Y person",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nwanne m nwoke bụ enyi m",
   "en": "My brother is my friend",
   "note": "X bụ Y = X is Y",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nne m dị mma",
   "en": "My mother is well",
   "note": "X dị mma = X is well",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ezinaụlọ m dị mma",
   "en": "My family is well",
   "note": "X dị mma = X is well",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "fam-extended": [
  {
   "ig": "Di m bụ onye Igbo",
   "en": "My husband is an Igbo person",
   "note": "X bụ onye Y = X is a Y person",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nwunye m dị mma",
   "en": "My wife is well",
   "note": "X dị mma = X is well",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nne ochie m dị mma",
   "en": "My grandmother is well",
   "note": "X dị mma = X is well",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nna ochie m bụ onye Igbo",
   "en": "My grandfather is an Igbo person",
   "note": "X bụ onye Y = X is a Y person",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "fam-sentences": [
  {
   "ig": "Nke a bụ nwanne m nwoke",
   "en": "This is my brother",
   "note": "Nke a bụ ... = This is ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ahụrụ m nna m n'anya",
   "en": "I love my father",
   "note": "Ahụrụ m ... n'anya = I love ...",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "food-basics": [
  {
   "ig": "Nke a bụ ji",
   "en": "This is yam",
   "note": "Nke a bụ ... = This is ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nke a bụ osikapa",
   "en": "This is rice",
   "note": "Nke a bụ ... = This is ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nke a bụ ofe",
   "en": "This is soup",
   "note": "Nke a bụ ... = This is ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ọ bụ azụ",
   "en": "It is fish",
   "note": "Ọ bụ ... = It is ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ọ bụ ọkụkọ",
   "en": "It is chicken",
   "note": "Ọ bụ ... = It is ...",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "food-more": [
  {
   "ig": "Nke a bụ achịcha",
   "en": "This is bread",
   "note": "Nke a bụ ... = This is ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nke a bụ nnu",
   "en": "This is salt",
   "note": "Nke a bụ ... = This is ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nke a bụ mmanụ",
   "en": "This is oil",
   "note": "Nke a bụ ... = This is ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ọ bụ ose",
   "en": "It is pepper",
   "note": "Ọ bụ ... = It is ...",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "food-phrases": [
  {
   "ig": "Achọrọ m osikapa",
   "en": "I want rice",
   "note": "Achọrọ m + noun = I want ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Achọrọ m ịzụta azụ",
   "en": "I want to buy fish",
   "note": "Achọrọ m ị + verb = I want to ...; ịzụta copied from the taught phrase",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "num-1-5": [
  {
   "ig": "Nne m nwere ụmụaka abụọ",
   "en": "My mother has two children",
   "note": "nwere + noun + number = has N ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nna m nwere ụmụaka anọ",
   "en": "My father has four children",
   "note": "nwere + noun + number = has N ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ọ nwere ji ise",
   "en": "He/she has five yams",
   "note": "nwere + noun + number = has N ...",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "num-6-10": [
  {
   "ig": "Nne m nwere ọkụkọ isii",
   "en": "My mother has six chickens",
   "note": "nwere + noun + number",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Anyị nwere ji asaa",
   "en": "We have seven yams",
   "note": "nwere + noun + number",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nwanne m nwere ụmụaka asatọ",
   "en": "My sibling has eight children",
   "note": "nwere + noun + number",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "num-11-19": [
  {
   "ig": "Nne m nwere ji iri na ise",
   "en": "My mother has fifteen yams",
   "note": "nwere + noun + number",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nna m nwere ọkụkọ iri atọ",
   "en": "My father has thirty chickens",
   "note": "nwere + noun + number",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Anyị nwere azụ iri abụọ",
   "en": "We have twenty fish",
   "note": "nwere + noun + number",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "num-using": [
  {
   "ig": "Enwere m nwanne nwaanyị abụọ",
   "en": "I have two sisters",
   "note": "Enwere m + noun + number = I have N ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nri a bụ naịra narị abụọ",
   "en": "This food is two hundred naira",
   "note": "X bụ naịra + number = X is N naira",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "eat-order": [
  {
   "ig": "Nye m osikapa",
   "en": "Give me rice",
   "note": "Nye m + noun = Give me ... (imperative nye copied from \"Nye m ofe\")",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Biko, nye m anụ",
   "en": "Please give me meat",
   "note": "Biko + imperative",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Ị chọrọ ọkụkọ?",
   "en": "Do you want chicken?",
   "note": "Statement said as a question",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ị nwere osikapa?",
   "en": "Do you have rice?",
   "note": "Statement said as a question",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "eat-table": [
  {
   "ig": "Nye m efere",
   "en": "Give me a plate",
   "note": "Nye m + noun = Give me ...",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Nye m iko",
   "en": "Give me a cup",
   "note": "Nye m + noun = Give me ...",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Biko, nye m ngaji",
   "en": "Please give me a spoon",
   "note": "Biko + imperative",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Achọrọ m iko mmiri",
   "en": "I want a cup of water",
   "note": "noun + noun = cup of water",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "eat-pay": [
  {
   "ig": "Azụ a dị ụtọ",
   "en": "This fish is tasty",
   "note": "X a dị ụtọ = this X is tasty",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ji a dị ụtọ",
   "en": "This yam is tasty",
   "note": "X a dị ụtọ = this X is tasty",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "eat-buka": [
  {
   "ig": "Ọkụkọ a dị ụtọ",
   "en": "This chicken is tasty",
   "note": "X a dị ụtọ = this X is tasty",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ee, achọrọ m azụ",
   "en": "Yes, I want fish",
   "note": "Ee + Achọrọ m + noun",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "mkt-money": [
  {
   "ig": "Nne m bụ onye ahịa",
   "en": "My mother is a trader",
   "note": "X bụ onye Y = X is a Y",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nna m bụ onye ahịa",
   "en": "My father is a trader",
   "note": "X bụ onye Y = X is a Y",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nke a bụ naịra narị abụọ",
   "en": "This is two hundred naira",
   "note": "Nke a bụ ... = This is ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Azụ a bụ naịra narị ise",
   "en": "This fish is five hundred naira",
   "note": "X bụ naịra + number",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "mkt-haggle": [
  {
   "ig": "Ji a dị oke ọnụ",
   "en": "This yam is too expensive",
   "note": "X a dị oke ọnụ = this X is too expensive",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Azụ a dị ọnụ ala",
   "en": "This fish is cheap",
   "note": "X a dị ọnụ ala = this X is cheap",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "mkt-talk": [
  {
   "ig": "Ị nwere azụ?",
   "en": "Do you have fish?",
   "note": "Statement said as a question",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Naịra ole bụ azụ a?",
   "en": "How many naira is this fish?",
   "note": "Naịra ole bụ ... = How many naira is ...",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "verb-commands": [
  {
   "ig": "Gaa rie nri",
   "en": "Go and eat food",
   "note": "Two imperatives in a row",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Bịa ṅụọ mmiri",
   "en": "Come and drink water",
   "note": "Two imperatives in a row",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Biko, nọdụ ala",
   "en": "Please sit down",
   "note": "Biko + imperative",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Biko, chere m",
   "en": "Please wait for me",
   "note": "Biko + imperative + object",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Biko, rie ji",
   "en": "Please eat yam",
   "note": "Imperative + noun",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "verb-more": [
  {
   "ig": "Dee aha gị",
   "en": "Write your name",
   "note": "Imperative + noun",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Biko, zụta azụ",
   "en": "Please buy fish",
   "note": "Imperative + noun",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Kpọọ nne gị",
   "en": "Call your mother",
   "note": "Imperative + noun",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Kwuo aha gị",
   "en": "Say your name",
   "note": "Imperative + noun",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Biko, were mmiri",
   "en": "Please take water",
   "note": "Imperative + noun",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "verb-sentences": [
  {
   "ig": "Ana m eri ji",
   "en": "I am eating yam",
   "note": "Ana m + verb + noun = I am ...-ing",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Achọrọ m ịga ahịa",
   "en": "I want to go to the market",
   "note": "Achọrọ m ị + verb",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "sch-things": [
  {
   "ig": "Nke a bụ akwụkwọ m",
   "en": "This is my book",
   "note": "Nke a bụ ... = This is ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nke a bụ pensụl m",
   "en": "This is my pencil",
   "note": "Nke a bụ ... = This is ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ọ bụ onyenkụzi m",
   "en": "He/she is my teacher",
   "note": "X bụ Y = X is Y",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nwanne m nwoke bụ nwa akwụkwọ",
   "en": "My brother is a student",
   "note": "X bụ Y = X is Y",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Enwere m ajụjụ",
   "en": "I have a question",
   "note": "Enwere m + noun = I have ...",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "sch-talk": [
  {
   "ig": "Nwanne m nwaanyị bụ nwa akwụkwọ",
   "en": "My sister is a student",
   "note": "X bụ Y = X is Y",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Biko, za ajụjụ m",
   "en": "Please answer my question",
   "note": "Biko + imperative + noun",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "every-places": [
  {
   "ig": "Nne m nọ n'ụlọ",
   "en": "My mother is at home",
   "note": "X nọ n' + place = X is in/at ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nna m nọ n'ụlọ ọrụ",
   "en": "My father is at the office",
   "note": "X nọ n' + place",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nwanne m nọ n'ụlọ akwụkwọ",
   "en": "My sibling is at school",
   "note": "X nọ n' + place",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Enyi m nọ n'ụlọ ọgwụ",
   "en": "My friend is at the hospital",
   "note": "X nọ n' + place",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ana m aga ụka",
   "en": "I am going to church",
   "note": "Ana m aga + place = I am going to ...",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "trv-go": [
  {
   "ig": "Nna m nọ n'ụgbọ elu",
   "en": "My father is on the plane",
   "note": "X nọ n' + place",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Enwere m ụgbọala",
   "en": "I have a car",
   "note": "Enwere m + noun = I have ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ana m aga njem",
   "en": "I am going on a journey",
   "note": "Ana m aga + noun",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Nne m nọ n'ọdụ ụgbọala",
   "en": "My mother is at the motor park",
   "note": "X nọ n' + place",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "trv-where": [
  {
   "ig": "Gịnị bụ aha ebe a?",
   "en": "What is the name of this place?",
   "note": "From the Wikivoyage phrasebook (\"Gịnị bụ aha ebe a?\"); Gịnị bụ ... = What is ...",
   "unsure": true,
   "src": "source-adapted"
  },
  {
   "ig": "Ọdụ ụgbọala dị nso",
   "en": "The motor park is near",
   "note": "X dị nso = X is near",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "trv-talk": [
  {
   "ig": "Ana m aga ụlọ ọrụ",
   "en": "I am going to the office",
   "note": "Ana m aga + place",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Biko, buga m ụlọ ọgwụ",
   "en": "Please take me to the hospital",
   "note": "Biko + buga m + place (buga copied from \"buga m ebe ahụ\")",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "every-questions": [
  {
   "ig": "Ebee ka ị nọ?",
   "en": "Where are you?",
   "note": "Igboguide: \"ebee ka ị nọ?\"; Ebee ka X nọ = Where is X",
   "unsure": true,
   "src": "source-adapted"
  },
  {
   "ig": "Onye bụ enyi gị?",
   "en": "Who is your friend?",
   "note": "Onye bụ ... = Who is ...",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "q-words": [
  {
   "ig": "Onye bụ onyenkụzi gị?",
   "en": "Who is your teacher?",
   "note": "Onye bụ ... = Who is ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ebee ka nne gị nọ?",
   "en": "Where is your mother?",
   "note": "Pattern \"ebee ka ị nọ?\" (Igboguide) with a noun subject",
   "unsure": true,
   "src": "source-adapted"
  }
 ],
 "q-why": [
  {
   "ig": "Gịnị mere ị chọrọ ji?",
   "en": "Why do you want yam?",
   "note": "Gịnị mere + clause = Why ...?",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Gịnị mere ị na-aga ụka?",
   "en": "Why are you going to church?",
   "note": "Gịnị mere + clause = Why ...?",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "day-morning": [
  {
   "ig": "Ana m eri ji n'ụtụtụ",
   "en": "I eat yam in the morning",
   "note": "Ana m + verb + noun + n'ụtụtụ",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Ọ na-eri nri n'ụtụtụ",
   "en": "He/she eats food in the morning",
   "note": "Ọ na-eri + noun (na-eri copied from \"Anyị na-eri nri\")",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "day-work": [
  {
   "ig": "Ana m aga ụlọ ọrụ n'ụtụtụ",
   "en": "I go to the office in the morning",
   "note": "Ana m aga + place + time",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Nna m na-aga ọrụ n'ụtụtụ",
   "en": "My father goes to work in the morning",
   "note": "na-aga copied from \"Ọ na-aga ụlọ akwụkwọ\"",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "day-night": [
  {
   "ig": "Ana m eri nri n'abalị",
   "en": "I eat food at night",
   "note": "Ana m + verb + noun + time",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Ana m arahụ ụra n'abalị",
   "en": "I sleep at night",
   "note": "Ana m + verb; arahụ copied from \"m na-arahụ ụra\"",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "home-rooms": [
  {
   "ig": "Nne m nọ n'usekwu",
   "en": "My mother is in the kitchen",
   "note": "X nọ n' + place",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Oche nọ n'imụlọ",
   "en": "The chair is in the room",
   "note": "X nọ n' + place",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Enyo nọ n'imụlọ",
   "en": "The mirror is in the room",
   "note": "X nọ n' + place",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Enwere m igodo",
   "en": "I have a key",
   "note": "Enwere m + noun = I have ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nwanne m nwoke nọ n'imụlọ",
   "en": "My brother is in the room",
   "note": "X nọ n' + place",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "home-things": [
  {
   "ig": "Ite nọ n'usekwu",
   "en": "The pot is in the kitchen",
   "note": "X nọ n' + place",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Akpa m nọ n'imụlọ",
   "en": "My bag is in the room",
   "note": "X nọ n' + place",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "home-more": [
  {
   "ig": "Akwandina nọ n'imụlọ",
   "en": "The bed is in the room",
   "note": "X nọ n' + place",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Mma nọ n'usekwu",
   "en": "The knife is in the kitchen",
   "note": "X nọ n' + place",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "where-places": [
  {
   "ig": "Nne m nọ n'ime usekwu",
   "en": "My mother is inside the kitchen",
   "note": "X nọ n'ime + place = X is inside ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ite nọ n'elu ochenkwago",
   "en": "The pot is on the table",
   "note": "X nọ n'elu + noun = X is on ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Akpa m nọ n'okpuru oche",
   "en": "My bag is under the chair",
   "note": "X nọ n'okpuru + noun = X is under ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nna m nọ n'azụ ụlọ",
   "en": "My father is behind the house",
   "note": "X nọ n'azụ + noun = X is behind ...",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "where-talk": [
  {
   "ig": "Igodo m nọ n'okpuru oche",
   "en": "My key is under the chair",
   "note": "X nọ n'okpuru + noun",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Enyo nọ n'akụkụ ibo",
   "en": "The mirror is beside the door",
   "note": "X nọ n'akụkụ + noun = X is beside ...",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "job-words": [
  {
   "ig": "Nwanne m nwoke bụ onye ugbo",
   "en": "My brother is a farmer",
   "note": "X bụ Y = X is Y",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nne m bụ nọọsụ",
   "en": "My mother is a nurse",
   "note": "X bụ Y = X is Y",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Di m bụ dibịa",
   "en": "My husband is a traditional healer",
   "note": "X bụ Y = X is Y",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nna m nọ n'ubi",
   "en": "My father is on the farm",
   "note": "X nọ n' + place",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Onye isi m bụ nwoke",
   "en": "My boss is a man",
   "note": "X bụ Y = X is Y",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "job-talk": [
  {
   "ig": "Nwanne m nwaanyị bụ nọọsụ",
   "en": "My sister is a nurse",
   "note": "X bụ Y = X is Y",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ị bụ onye ugbo?",
   "en": "Are you a farmer?",
   "note": "Statement said as a question",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "ani-farm": [
  {
   "ig": "Nkịta nọ n'ụlọ",
   "en": "The dog is in the house",
   "note": "X nọ n' + place",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Enwere m nwamba",
   "en": "I have a cat",
   "note": "Enwere m + noun",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ewu nọ n'ubi",
   "en": "The goat is on the farm",
   "note": "X nọ n' + place",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nne m nwere atụrụ atọ",
   "en": "My mother has three sheep",
   "note": "nwere + noun + number",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ọ bụ ehi",
   "en": "It is a cow",
   "note": "Ọ bụ ... = It is ...",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "ani-wild": [
  {
   "ig": "Ọ bụ agwọ",
   "en": "It is a snake",
   "note": "Ọ bụ ... = It is ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Agwọ nọ n'ubi",
   "en": "The snake is on the farm",
   "note": "X nọ n' + place",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Mbe nọ n'ụlọ",
   "en": "The tortoise is in the house",
   "note": "X nọ n' + place",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "ani-talk": [
  {
   "ig": "Nkịta na-eri anụ",
   "en": "Dogs eat meat",
   "note": "X na-eri + noun (na-eri copied from \"Anyị na-eri nri\")",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Ehi na-eri ahịhịa",
   "en": "Cows eat grass",
   "note": "X na-eri + noun",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "clo-wear": [
  {
   "ig": "Nke a bụ okpu m",
   "en": "This is my hat",
   "note": "Nke a bụ ... = This is ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Okpu m dị mma",
   "en": "My hat is nice",
   "note": "X dị mma = X is nice",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Akpụkpụụkwụ m nọ n'imụlọ",
   "en": "My shoes are in the room",
   "note": "X nọ n' + place",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Enwere m abada",
   "en": "I have a wrapper",
   "note": "Enwere m + noun",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nne m nwere ịchafụ",
   "en": "My mother has a head tie",
   "note": "nwere + noun",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "clo-talk": [
  {
   "ig": "Okpu gị dị mma",
   "en": "Your hat is nice",
   "note": "X dị mma = X is nice",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Achọrọ m ịzụta akpụkpụụkwụ",
   "en": "I want to buy shoes",
   "note": "Achọrọ m ị + verb",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "des-size": [
  {
   "ig": "Ụlọ a dị ukwu",
   "en": "This house is big",
   "note": "X a dị ukwu = this X is big",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nwanne m nwoke dị ogologo",
   "en": "My brother is tall",
   "note": "X dị ogologo = X is tall",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Enwere m akpa ọhụrụ",
   "en": "I have a new bag",
   "note": "noun + adjective = akpa ọhụrụ (new bag)",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nne m nwere ụlọ ochie",
   "en": "My mother has an old house",
   "note": "noun + adjective",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Anyị nwere ọtụtụ ji",
   "en": "We have a lot of yam",
   "note": "ọtụtụ = many/a lot",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "des-quality": [
  {
   "ig": "Nne m bụ nwaanyị ọma",
   "en": "My mother is a good woman",
   "note": "noun + ọma = good ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Enyi m bụ nwa akwụkwọ ọma",
   "en": "My friend is a good student",
   "note": "noun + ọma = good ...",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "op-think": [
  {
   "ig": "Nri a masịrị m",
   "en": "I like this food",
   "note": "X masịrị m = I like X (copied from \"Ọ masịrị m\")",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ekwenyere m, ọ dị mma",
   "en": "I agree, it is fine",
   "note": "Ekwenyere m = I agree",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "op-advice": [
  {
   "ig": "Ị kwesịrị ịzụta ji",
   "en": "You should buy yam",
   "note": "Ị kwesịrị ị + verb = You should ...",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Ị kwesịrị ịga ụlọ ọgwụ",
   "en": "You should go to the hospital",
   "note": "Ị kwesịrị ị + verb",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "ppl-words": [
  {
   "ig": "Nne m bụ onye Yoruba",
   "en": "My mother is a Yoruba person",
   "note": "X bụ onye Y",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ọ bụ onye Amerika",
   "en": "He/she is American",
   "note": "X bụ onye Y",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nna m na-asụ Bekee",
   "en": "My father speaks English",
   "note": "na-asụ copied from \"Ị na-asụ Igbo?\"",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Enyi m bụ onye ọcha",
   "en": "My friend is a white person",
   "note": "X bụ onye Y",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "ppl-talk": [
  {
   "ig": "Nne m na-asụ Igbo",
   "en": "My mother speaks Igbo",
   "note": "na-asụ copied from \"Ị na-asụ Yoruba?\"",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Nna m na-asụ Awụsa",
   "en": "My father speaks Hausa",
   "note": "na-asụ + language",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "link-words": [
  {
   "ig": "Achọrọ m ji na azụ",
   "en": "I want yam and fish",
   "note": "na = and",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ọ dị ụtọ, mana ọ dị ọnụ",
   "en": "It is tasty, but it is expensive",
   "note": "mana = but",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Achọrọ m azụ kama anụ",
   "en": "I want fish instead of meat",
   "note": "kama = instead of",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Achọrọ m mmiri ọzọ",
   "en": "I want more water",
   "note": "ọzọ = more/another",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ọ dị ụtọ nke ukwuu",
   "en": "It is very tasty",
   "note": "nke ukwuu = very",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "link-talk": [
  {
   "ig": "Nne m na nna m nọ n'ụlọ",
   "en": "My mother and my father are at home",
   "note": "na = and",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Achọrọ m osikapa, mana enweghị m ego",
   "en": "I want rice, but I have no money",
   "note": "mana = but",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "time-days": [
  {
   "ig": "Ana m aga ahịa taa",
   "en": "I am going to the market today",
   "note": "time word at the end",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Ana m eri ji ugbu a",
   "en": "I am eating yam now",
   "note": "time word at the end",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Ụbọchị taa dị mma",
   "en": "Today is a good day",
   "note": "X dị mma = X is good",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "time-parts": [
  {
   "ig": "Ana m aga ụlọ akwụkwọ n'ụtụtụ",
   "en": "I go to school in the morning",
   "note": "n' + time of day",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Nna m nọ n'ụlọ n'abalị",
   "en": "My father is at home at night",
   "note": "X nọ n' + place",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "time-market": [
  {
   "ig": "Taa bụ Eke",
   "en": "Today is Eke",
   "note": "X bụ Y = X is Y",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Echi bụ Orie",
   "en": "Tomorrow is Orie",
   "note": "X bụ Y = X is Y",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "plan-days": [
  {
   "ig": "Taa bụ Mọnde",
   "en": "Today is Monday",
   "note": "X bụ Y = X is Y",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Echi bụ Tuuzde",
   "en": "Tomorrow is Tuesday",
   "note": "X bụ Y = X is Y",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "body-head": [
  {
   "ig": "Isi m dị mma",
   "en": "My head is fine",
   "note": "X dị mma = X is fine",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Anya gị dị mma",
   "en": "Your eyes are fine",
   "note": "X dị mma = X is fine",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ntutu m dị ogologo",
   "en": "My hair is long",
   "note": "X dị ogologo = X is long",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ntị m dị mma",
   "en": "My ears are fine",
   "note": "X dị mma",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "body-limbs": [
  {
   "ig": "Aka m dị mma",
   "en": "My hand is fine",
   "note": "X dị mma",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ụkwụ m dị mma",
   "en": "My foot is fine",
   "note": "X dị mma",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Olu nwanne m dị ogologo",
   "en": "My sibling's neck is long",
   "note": "X dị ogologo",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Mkpịsị aka gị dị ogologo",
   "en": "Your fingers are long",
   "note": "X dị ogologo",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "every-heart": [
  {
   "ig": "Ahụrụ m enyi m n'anya",
   "en": "I love my friend",
   "note": "Ahụrụ m ... n'anya = I love ...",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ahụrụ m ya n'anya",
   "en": "I love him/her",
   "note": "Ahụrụ m ... n'anya",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "every-help": [
  {
   "ig": "Kpọọ nne m!",
   "en": "Call my mother!",
   "note": "Imperative + noun",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Nyere m aka, biko!",
   "en": "Help me, please!",
   "note": "Imperative nyere m aka + biko",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "clk-words": [
  {
   "ig": "Ọ nọ elekere abụọ",
   "en": "It is two o'clock",
   "note": "Ọ nọ elekere + number (pattern of \"Ọ nọ elekere otu\")",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ọ nọ elekere isii",
   "en": "It is six o'clock",
   "note": "Ọ nọ elekere + number",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ọ nọ elekere iri",
   "en": "It is ten o'clock",
   "note": "Ọ nọ elekere + number",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "clk-talk": [
  {
   "ig": "Ana m eri nri n'elekere abụọ",
   "en": "I eat at two o'clock",
   "note": "n'elekere + number",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Anyị na-aga ụlọ akwụkwọ n'elekere asaa",
   "en": "We go to school at seven o'clock",
   "note": "n'elekere + number",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "past-form": [
  {
   "ig": "Nne m gara ahịa",
   "en": "My mother went to the market",
   "note": "Past gara copied from \"M gara ahịa\"",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Nna m riri ji",
   "en": "My father ate yam",
   "note": "Past riri copied from \"Ọ riri nri\"",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "past-talk": [
  {
   "ig": "Nne m bịara ụnyaahụ",
   "en": "My mother came yesterday",
   "note": "Past bịara copied from \"Ọ bịara ụnyaahụ\"",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Anyị riri ji ụnyaahụ",
   "en": "We ate yam yesterday",
   "note": "Past riri copied from \"Ọ riri nri\"",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "fut-form": [
  {
   "ig": "Nne m ga-abịa echi",
   "en": "My mother will come tomorrow",
   "note": "ga-abịa copied from \"Ha ga-abịa echi\"",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Ọ ga-eri ji echi",
   "en": "He/she will eat yam tomorrow",
   "note": "ga-eri copied from the taught form",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "fut-talk": [
  {
   "ig": "Nna m ga-aga ahịa echi",
   "en": "My father will go to the market tomorrow",
   "note": "ga-aga copied from the taught form",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Anyị ga-eri ji n'anyasị",
   "en": "We will eat yam in the evening",
   "note": "ga-eri + noun + time",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "feel-words": [
  {
   "ig": "Obi ụtọ na-eme nne m",
   "en": "My mother is happy",
   "note": "Obi ụtọ na-eme + person (copied from \"Obi ụtọ na-eme m\")",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Obi ụtọ na-eme ya",
   "en": "He/she is happy",
   "note": "Obi ụtọ na-eme + person",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Iwe na-ewe nna m",
   "en": "My father is angry",
   "note": "Iwe na-ewe + person (copied from \"Iwe na-ewe m\")",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Ike gwụrụ nne m",
   "en": "My mother is tired",
   "note": "Ike gwụrụ + person (copied from \"Ike gwụrụ m\")",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "feel-talk": [
  {
   "ig": "Ụjọ na-atụ ya",
   "en": "He/she is afraid",
   "note": "Ụjọ na-atụ + person (copied from \"Ụjọ na-atụ m\")",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Ike gwụrụ ya",
   "en": "He/she is tired",
   "note": "Ike gwụrụ + person",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "pers-words": [
  {
   "ig": "Nwata ahụ nọ n'ụlọ",
   "en": "That child is in the house",
   "note": "X ahụ nọ n' + place (copied from \"Nwoke ahụ nọ n'ụlọ\")",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Onye agbata obi m dị mma",
   "en": "My neighbour is well",
   "note": "X dị mma",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nne ochie m bụ agadị",
   "en": "My grandmother is an elderly person",
   "note": "X bụ Y",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nwa m na-achị ọchị",
   "en": "My child is laughing",
   "note": "na-achị copied from \"Ọ na-achị ọchị\"",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "pers-talk": [
  {
   "ig": "Nna m toro ogologo",
   "en": "My father is tall",
   "note": "toro ogologo copied from \"Ọ toro ogologo\"",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Enyi m dị mkpụmkpụ",
   "en": "My friend is short",
   "note": "X dị mkpụmkpụ",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "fam-more": [
  {
   "ig": "Anti m bụ nọọsụ",
   "en": "My aunt is a nurse",
   "note": "X bụ Y",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nne di m dị mma",
   "en": "My mother-in-law is well",
   "note": "X dị mma",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nna di m bụ onye ugbo",
   "en": "My father-in-law is a farmer",
   "note": "X bụ Y",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "chat-wow": [
  {
   "ig": "Enyi m, bịa ebe a",
   "en": "My friend, come here",
   "note": "Vocative + imperative",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Enyi m, chere m",
   "en": "My friend, wait for me",
   "note": "Vocative + imperative",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Ka anyị rie nri",
   "en": "Let us eat",
   "note": "Ka anyị + verb (copied from \"Ka anyị gaa ahịa\")",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "city-words": [
  {
   "ig": "Enugu bụ obodo ukwu",
   "en": "Enugu is a big town",
   "note": "X bụ obodo ukwu (copied from \"Onitsha bụ obodo ukwu\")",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nne m bi n'Onitsha",
   "en": "My mother lives in Onitsha",
   "note": "X bi n' + place",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "nat-world": [
  {
   "ig": "Osisi nọ n'ubi",
   "en": "The tree is on the farm",
   "note": "X nọ n' + place",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Kpakpando dị n'igwe",
   "en": "The stars are in the sky",
   "note": "X dị n' + place",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ugwu dị ukwu",
   "en": "The hill is big",
   "note": "X dị ukwu",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Anyanwụ dị n'igwe",
   "en": "The sun is in the sky",
   "note": "X dị n' + place",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Osimiri dị nso",
   "en": "The river is near",
   "note": "X dị nso",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "nat-talk": [
  {
   "ig": "Anụmanụ nọ n'ugwu",
   "en": "The animals are on the hill",
   "note": "X nọ n' + place",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ọdụm bụ anụmanụ",
   "en": "The lion is an animal",
   "note": "X bụ Y",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "art-words": [
  {
   "ig": "Egwu na-amasị m",
   "en": "I like music",
   "note": "X na-amasị m = I like X (copied from \"Ọ na-amasị m ...\")",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Akụkọ na-amasị nwa m",
   "en": "My child likes stories",
   "note": "X na-amasị + person",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Bọọlụ na-amasị nwanne m nwoke",
   "en": "My brother likes football",
   "note": "X na-amasị + person",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "art-talk": [
  {
   "ig": "Anyị na-egwu bọọlụ",
   "en": "We play football",
   "note": "na-egwu copied from \"Anyị na-egwu mmiri\"",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "disc-agree": [
  {
   "ig": "Echeghị m na ọ dị mma",
   "en": "I do not think it is fine",
   "note": "Echeghị m na ... (copied from \"Echeghị m na ọ bụ eziokwu\")",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Nke a bụ eziokwu",
   "en": "This is true",
   "note": "Nke a bụ ... = This is ...",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "body-health": [
  {
   "ig": "Nne m bụ dọkịta",
   "en": "My mother is a doctor",
   "note": "X bụ Y",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Dọkịta nọ n'ụlọ ọgwụ",
   "en": "The doctor is at the hospital",
   "note": "X nọ n' + place",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Achọrọ m ọgwụ",
   "en": "I want medicine",
   "note": "Achọrọ m + noun",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Mgbu na-eme nwa m",
   "en": "My child is in pain",
   "note": "X na-eme + person (copied from \"Afọ na-eme m\")",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "doc-sick": [
  {
   "ig": "Enwere m ụkwara",
   "en": "I have a cough",
   "note": "Enwere m + noun (copied from \"Enwere m isiọwụwa\")",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Isi na-awa nne m",
   "en": "My mother has a headache",
   "note": "Isi na-awa + person (copied from \"Isi na-awa m\")",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "doc-care": [
  {
   "ig": "Dọkịta nyere m ọgwụ",
   "en": "The doctor gave me medicine",
   "note": "nyere copied from \"Nyere m aka\"",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Achọrọ m ịga ụlọ ọgwụ",
   "en": "I want to go to the hospital",
   "note": "Achọrọ m ị + verb",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "wea-seasons": [
  {
   "ig": "Mmiri ga-ezo echi",
   "en": "It will rain tomorrow",
   "note": "ga-ezo copied from \"mmiri ga-ezo\"",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Oyi na-atụ taa",
   "en": "It is cold today",
   "note": "time word at the end",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "cook-dishes": [
  {
   "ig": "Ofe onugbu dị ụtọ",
   "en": "Bitterleaf soup is tasty",
   "note": "X dị ụtọ",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nne m na-eri ofe egusi",
   "en": "My mother eats egusi soup",
   "note": "na-eri + noun",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "chore-clean": [
  {
   "ig": "Biko, hicha usekwu",
   "en": "Please clean the kitchen",
   "note": "Biko + hicha + noun (copied from \"Biko, hicha ụlọ m\")",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Biko, sa ite",
   "en": "Please wash the pot",
   "note": "Biko + sa + noun (copied from \"Biko, sa efere ndị a\")",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "chore-help": [
  {
   "ig": "M ga-enyere nne m aka",
   "en": "I will help my mother",
   "note": "copied from \"M ga-enyere gị aka\"",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "dir-turn": [
  {
   "ig": "Ụlọ ọgwụ dị n'aka nri",
   "en": "The hospital is on the right",
   "note": "X dị n'aka nri (copied from \"Ahịa ahụ dị n'aka ekpe\")",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Ụlọ akwụkwọ dị n'aka ekpe",
   "en": "The school is on the left",
   "note": "X dị n'aka ekpe",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "dir-ask": [
  {
   "ig": "Ụlọ ọgwụ dị n'ihu ụlọ ụka",
   "en": "The hospital is in front of the church",
   "note": "X dị n'ihu + noun (copied from \"Ọ dị n'ihu ụlọ ụka\")",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "tech-phone": [
  {
   "ig": "Enwere m kọmputa",
   "en": "I have a computer",
   "note": "Enwere m + noun",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Nna m zụtara kọmputa",
   "en": "My father bought a computer",
   "note": "zụtara copied from \"Ọ zụtara ekwentị ọhụrụ\"",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  }
 ],
 "media-film": [
  {
   "ig": "Ana m anụ redio n'abalị",
   "en": "I listen to the radio at night",
   "note": "copied from \"Ana m anụ redio kwa ụtụtụ\"",
   "unsure": true,
   "src": "template:risky-verb-form-copied-from-curriculum"
  },
  {
   "ig": "Enwere m igwe onyonyo",
   "en": "I have a television",
   "note": "Enwere m + noun",
   "unsure": true,
   "src": "template:safe"
  }
 ],
 "groom-words": [
  {
   "ig": "Nna m bụ ọkpụisi",
   "en": "My father is a barber",
   "note": "X bụ Y",
   "unsure": true,
   "src": "template:safe"
  },
  {
   "ig": "Achọrọ m ncha",
   "en": "I want soap",
   "note": "Achọrọ m + noun",
   "unsure": true,
   "src": "template:safe"
  }
 ]
};
