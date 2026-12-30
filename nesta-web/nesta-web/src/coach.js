import { getLang } from "./data.js";

// Built-in real-time English coach fallback.
// Corrects 60+ grammar, preposition, tense, article, Indian-English, and Tanglish mistakes
// and ALWAYS explains mistakes in the learner's selected native language (ta, ml, te, hi, mr, or en).

const LOCAL_NOTES = {
  ta: {
    "Verb use": "இங்கே verb பயன்பாடு தவறா இருக்கு. 'I agree' / 'I have' / 'I can' மாதிரி நேரடியா சொல்லணும் (extra 'am' / 'able to' வேண்டாம்).",
    "Agreement": "He / She / It கூட verb-ல '-s' / 'doesn't' / 'has' தான் வரும். Plural 'people' கூட 'are' வரும்.",
    "Past tense": "'didn't' பிறகு எப்போதும் verb-இன் base form தான் வரும் (go, get, see, eat, come, take, know, do).",
    "Prepositions": "இங்கே preposition ('about', 'to', 'for', 'up') பயன்பாட்டைச் சரி பண்ணணும் — மேலே உள்ள சரியான வாக்கியத்தைப் பாருங்க.",
    "Word choice": "சரியான, இயல்பான English வார்த்தையைப் பயன்படுத்துங்க (எ.கா. 'return', 'reply', 'graduated', 'said').",
    "Comparatives": "இரண்டு comparative வார்த்தைகளை ('more better', 'more easier') சேர்த்துப் பயன்படுத்தக் கூடாது.",
    "Plurals": "'one of my' / 'one of the' பிறகு plural noun ('friends', 'movies') தான் வரும்.",
    "Introductions": "உங்களை அறிமுகப்படுத்தும்போது 'Myself ___' வேண்டாம் — 'I am ___' அல்லது 'My name is ___' என்று சொல்லுங்க.",
    "Natural phrasing": "இதை இன்னும் இயல்பான modern English-ல இப்படிச் சொன்னா super-ஆ இருக்கும்.",
    "Time phrases": "நேரத்தைச் சொல்ல சரியான phrase பயன்படுத்துங்க: 'this morning', 'tonight', 'last night', 'years ago'.",
    "Spacing": "'I' எப்போதும் capital letter-ஆவும், 'I am' தனித்தனியாகவும் எழுதணும்.",
    "Capitalization": "'I' எப்போதும் capital letter-ல எழுதணும் (எ.கா. I work in IT).",
    "Tense": "கடந்த காலத்தில் தொடங்கி இப்பவும் நடக்கும் செயலுக்கு 'have been + verb-ing' (since / for) பயன்படுத்தணும்.",
    "Uncountable nouns": "'information', 'advice', 'furniture' uncountable nouns — கடைசியில '-s' சேர்க்கக் கூடாது.",
    "Articles": "Vowel sound (a, e, i, o, u sound) முன்னாடி 'a' இல்ல, 'an' வரும் (an hour, an honest, an interview).",
    "Translation": "உங்க கருத்தை இயல்பான English-ல மேலே மாத்தியிருக்கேன். இதை இரண்டு தடவை சத்தமா சொல்லிப் பாருங்க!",
  },
  ml: {
    "Verb use": "ഇവിടെ verb ഉപയോഗം ശരിയാക്കണം — 'I agree' / 'I have' / 'I can' എന്ന് നേരിട്ട് പറയുക.",
    "Agreement": "He / She / It-ന് ശേഷം '-s' / 'doesn't' / 'has' ഉപയോഗിക്കണം.",
    "Past tense": "'didn't' കഴിഞ്ഞാൽ എപ്പോഴും verb-ന്റെ base form ഉപയോഗിക്കുക (go, get, see, eat, come).",
    "Prepositions": "ഇവിടെ preposition ശരിയാക്കണം — മുകളിലെ ശരിയായ വാക്യം ശ്രദ്ധിക്കുക.",
    "Word choice": "കൂടുതൽ സ്വാഭാവികമായ English വാക്ക് ഉപയോഗിക്കുക.",
    "Comparatives": "'more better' പോലെ രണ്ട് comparative-കൾ ഒരുമിച്ച് ഉപയോഗിക്കരുത്.",
    "Plurals": "'one of my' / 'one of the' കഴിഞ്ഞാൽ plural noun ഉപയോഗിക്കുക.",
    "Introductions": "'Myself ___' എന്നതിന് പകരം 'I am ___' അല്ലെങ്കിൽ 'My name is ___' എന്ന് പറയുക.",
    "Natural phrasing": "ഇത് കുറച്ചുകൂടി natural English-ൽ ഇങ്ങനെ പറയാം.",
    "Time phrases": "'this morning', 'tonight', 'last night', 'years ago' പോലുള്ള ശരിയായ phrases ഉപയോഗിക്കുക.",
    "Spacing": "'I' എപ്പോഴും capital ആയി 'I am' എന്ന് എഴുതുക.",
    "Capitalization": "'I' എപ്പോഴും capital letter ആയിരിക്കണം.",
    "Tense": "മുമ്പ് തുടങ്ങി ഇപ്പോഴും തുടരുന്ന കാര്യത്തിന് 'have been + verb-ing' ഉപയോഗിക്കുക.",
    "Uncountable nouns": "'information', 'advice', 'furniture' എന്നിവയ്ക്ക് '-s' ചേർക്കരുത്.",
    "Articles": "Vowel sound-ന് മുമ്പ് 'an' ഉപയോഗിക്കുക (an hour, an interview).",
    "Translation": "നിങ്ങളുടെ വാക്യം സ്വാഭാവിക English-ലേക്ക് മാറ്റിയിട്ടുണ്ട്. ഉറക്കെ രണ്ടുതവണ പറഞ്ഞ് പരിശീലിക്കൂ!",
  },
  te: {
    "Verb use": "ఇక్కడ verb ఉపయోగం సరిచేయాలి — 'I agree' / 'I have' / 'I can' అని నేరుగా చెప్పండి.",
    "Agreement": "He / She / It తర్వాత '-s' / 'doesn't' / 'has' వాడాలి.",
    "Past tense": "'didn't' తర్వాత ఎప్పుడూ verb మూల రూపమే (go, get, see, eat, come) వస్తుంది.",
    "Prepositions": "ఇక్కడ preposition మార్చాలి — పైన ఉన్న సరైన వాక్యాన్ని చూడండి.",
    "Word choice": "మరింత సహజమైన English పదాన్ని వాడండి.",
    "Comparatives": "'more better' లాగా రెండు comparatives కలిపి వాడకూడదు.",
    "Plurals": "'one of my' / 'one of the' తర్వాత plural noun రావాలి.",
    "Introductions": "'Myself ___' బదులు 'I am ___' లేదా 'My name is ___' అని చెప్పండి.",
    "Natural phrasing": "దీన్ని natural English లో ఇలా చెబితే చాలా బాగుంటుంది.",
    "Time phrases": "'this morning', 'tonight', 'last night', 'years ago' వంటి సరైన phrases వాడండి.",
    "Spacing": "'I' ఎప్పుడూ capital లో 'I am' అని విడదీసి రాయాలి.",
    "Capitalization": "'I' ఎప్పుడూ capital letter లో ఉండాలి.",
    "Tense": "గతంలో మొదలై ఇంకా కొనసాగుతున్న పనికి 'have been + verb-ing' వాడాలి.",
    "Uncountable nouns": "'information', 'advice', 'furniture' చివర '-s' పెట్టకూడదు.",
    "Articles": "Vowel sound ముందు 'an' వాడాలి (an hour, an interview).",
    "Translation": "మీ వాక్యాన్ని సహజమైన English లోకి మార్చాను. దీన్ని రెండుసార్లు గట్టిగా చెప్పండి!",
  },
  hi: {
    "Verb use": "यहाँ verb का सही रूप इस्तेमाल करें — सीधे 'I agree' / 'I have' / 'I can' बोलें।",
    "Agreement": "He / She / It के साथ '-s' / 'doesn't' / 'has' लगता है। 'people' के साथ 'are' आता है।",
    "Past tense": "'didn't' के बाद हमेशा verb का base form आता है (go, get, see, eat, come)।",
    "Prepositions": "यहाँ preposition सही करें — ऊपर दिया गया सही वाक्य देखें।",
    "Word choice": "अधिक स्वाभाविक English शब्द का प्रयोग करें।",
    "Comparatives": "'more better' की तरह दो comparative एक साथ न लगाएँ।",
    "Plurals": "'one of my' / 'one of the' के बाद plural noun आता है (friends, movies)।",
    "Introductions": "'Myself ___' की जगह 'I am ___' या 'My name is ___' कहें।",
    "Natural phrasing": "इसे natural English में इस तरह कहना ज़्यादा अच्छा लगता है।",
    "Time phrases": "'this morning', 'tonight', 'last night', 'years ago' जैसे सही phrases इस्तेमाल करें।",
    "Spacing": "'I' को हमेशा capital लिखें और 'I am' को अलग-अलग लिखें।",
    "Capitalization": "'I' हमेशा capital letter में लिखा जाता है।",
    "Tense": "जो काम पहले शुरू होकर अभी भी चल रहा है, उसके लिए 'have been + verb-ing' लगाएँ।",
    "Uncountable nouns": "'information', 'advice', 'furniture' के साथ '-s' नहीं लगता।",
    "Articles": "Vowel sound से पहले 'a' नहीं बल्कि 'an' आता है (an hour, an interview)।",
    "Translation": "मैंने आपकी बात को natural English में बदल दिया है। इसे दो बार ज़ोर से बोलकर अभ्यास करें!",
  },
  mr: {
    "Verb use": "इथे verb चा योग्य वापर करा — थेट 'I agree' / 'I have' / 'I can' म्हणा.",
    "Agreement": "He / She / It सोबत '-s' / 'doesn't' / 'has' वापरतात.",
    "Past tense": "'didn't' नंतर नेहमी क्रियापदाचे मूळ रूप (go, get, see, eat, come) येते.",
    "Prepositions": "इथे preposition सुधारा — वरचे बरोबर वाक्य पहा.",
    "Word choice": "अधिक नैसर्गिक English शब्द वापरा.",
    "Comparatives": "'more better' सारखे दोन comparatives एकत्र वापरू नका.",
    "Plurals": "'one of my' / 'one of the' नंतर plural noun येते.",
    "Introductions": "'Myself ___' ऐवजी 'I am ___' किंवा 'My name is ___' असे म्हणा.",
    "Natural phrasing": "हे नैसर्गिक English मध्ये असे बोलणे अधिक योग्य ठरते.",
    "Time phrases": "'this morning', 'tonight', 'last night', 'years ago' असे योग्य phrases वापरा.",
    "Spacing": "'I' नेहमी capital लिहा आणि 'I am' वेगळे लिहा.",
    "Capitalization": "'I' नेहमी capital letter मध्ये लिहावे.",
    "Tense": "पूर्वी सुरू होऊन अजून चालू असलेल्या क्रियेसाठी 'have been + verb-ing' वापरा.",
    "Uncountable nouns": "'information', 'advice', 'furniture' ला '-s' लावू नका.",
    "Articles": "Vowel sound आधी 'an' वापरा (an hour, an interview).",
    "Translation": "तुमचे वाक्य मी नैसर्गिक English मध्ये बदलले आहे. हे दोनदा मोठ्याने बोलून सराव करा!",
  },
};

const GRAMMAR_RULES = [
  [/\bi am agree\b/i, "I agree", "Verb use", "'Agree' is already a verb, so skip 'am'."],
  [/\bi am not agree\b/i, "I don't agree", "Verb use", "Use 'don't agree' instead of 'am not agree'."],
  [/\bi am having\s+(a\s+)?(doubt|question|problem|car|bike|phone|brother|sister|friend|idea|headache|fever|job)/i, "I have $1$2", "Verb use", "Use 'I have' instead of 'I am having'."],
  [/\b(he|she|it) don't\b/i, "$1 doesn't", "Agreement", "With he, she, or it, always use 'doesn't'."],
  [/\b(he|she|it) go\b(?!\s*ing)/i, "$1 goes", "Agreement", "Add '-es' to the verb with he, she, or it."],
  [/\b(he|she|it) come\b(?!\s*ing)/i, "$1 comes", "Agreement", "Add '-s' to the verb with he, she, or it."],
  [/\b(he|she|it) have\b/i, "$1 has", "Agreement", "With he, she, or it, use 'has' instead of 'have'."],
  [/\bdidn't went\b/i, "didn't go", "Past tense", "After 'didn't', always use the base verb: 'go'."],
  [/\bdidn't got\b/i, "didn't get", "Past tense", "After 'didn't', use 'get', not 'got'."],
  [/\bdidn't saw\b/i, "didn't see", "Past tense", "After 'didn't', use 'see', not 'saw'."],
  [/\bdidn't ate\b/i, "didn't eat", "Past tense", "After 'didn't', use 'eat', not 'ate'."],
  [/\bdidn't came\b/i, "didn't come", "Past tense", "After 'didn't', use 'come', not 'came'."],
  [/\bdidn't took\b/i, "didn't take", "Past tense", "After 'didn't', use 'take', not 'took'."],
  [/\bdidn't knew\b/i, "didn't know", "Past tense", "After 'didn't', use 'know', not 'knew'."],
  [/\bdidn't did\b/i, "didn't do", "Past tense", "After 'didn't', use 'do', not 'did'."],
  [/\bdiscuss about\b/i, "discuss", "Prepositions", "'Discuss' already means 'talk about' — drop 'about'."],
  [/\breturn back\b/i, "return", "Word choice", "Drop 'back' after 'return'."],
  [/\brevert back\b/i, "reply", "Word choice", "Prefer natural English 'reply' instead of 'revert back'."],
  [/\breply back\b/i, "reply", "Word choice", "Drop 'back' after 'reply'."],
  [/\bexplain me\b/i, "explain to me", "Prepositions", "Say 'explain to me'."],
  [/\btell to me\b/i, "tell me", "Prepositions", "Don't add 'to' after 'tell'."],
  [/\blisten me\b/i, "listen to me", "Prepositions", "Always pair 'listen' with 'to'."],
  [/\bmarry with\b/i, "marry", "Prepositions", "Say 'marry someone' without 'with'."],
  [/\border for\s+(food|coffee|tea|lunch|dinner|breakfast|pizza|a\b|the\b)/i, "order $1", "Prepositions", "Drop 'for' after 'order' when it's a verb."],
  [/\breach to\s+(office|home|school|college|there|the\b)/i, "reach $1", "Prepositions", "No 'to' after 'reach'."],
  [/\bcope up with\b/i, "cope with", "Prepositions", "Say 'cope with' (no 'up')."],
  [/\bmore better\b/i, "much better", "Comparatives", "Say 'better' or 'much better'."],
  [/\bmore easier\b/i, "easier", "Comparatives", "Say 'easier', not 'more easier'."],
  [/\bone of my friend\b/i, "one of my friends", "Plurals", "Use the plural noun 'friends' after 'one of my'."],
  [/\bone of the best movie\b/i, "one of the best movies", "Plurals", "Use a plural noun after 'one of the'."],
  [/\bmy self\s+([A-Z][a-z]+|\w+)/i, "I am $1", "Introductions", "Say 'I am ___' instead of 'Myself ___'."],
  [/\bmyself\s+([A-Z][a-z]+|\w+)/i, "I am $1", "Introductions", "Say 'I am ___' instead of 'Myself ___'."],
  [/\bwhat is your good name\b/i, "May I know your name?", "Natural phrasing", "Say 'May I know your name?'."],
  [/\btoday morning\b/i, "this morning", "Time phrases", "Say 'this morning' instead of 'today morning'."],
  [/\btoday night\b/i, "tonight", "Time phrases", "Say 'tonight' instead of 'today night'."],
  [/\byesterday night\b/i, "last night", "Time phrases", "Say 'last night' instead of 'yesterday night'."],
  [/\bpassed out from\b/i, "graduated from", "Word choice", "Say 'graduated from' for college/school."],
  [/\bpass out in\b/i, "graduate in", "Word choice", "Say 'graduate in'."],
  [/\bprepone\b/i, "move earlier", "Word choice", "Say 'move earlier' instead of 'prepone'."],
  [/\bdo one thing\b/i, "Here's an idea:", "Natural phrasing", "Try 'Here's an idea:'."],
  [/\bi am going to home\b/i, "I am going home", "Prepositions", "No 'to' before 'home'."],
  [/\bi went to home\b/i, "I went home", "Prepositions", "No 'to' before 'home'."],
  [/\biam\b/g, "I am", "Spacing", "Separate 'I' and 'am' and capitalize 'I'."],
  [/\bi\s+([a-z]+)/, "I $1", "Capitalization", "Always capitalize 'I'."],
  [/\bi\s+work\s+in\s+it\b/i, "I work in IT", "Capitalization", "Capitalize acronyms like 'IT'."],
  [/\bfor\s+since\b/i, "since", "Prepositions", "Use 'since' for a start time and 'for' for duration."],
  [/\bi am working here since\b/i, "I have been working here since", "Tense", "Use 'have been working here since'."],
  [/\bi am living here since\b/i, "I have been living here since", "Tense", "Use 'have been living here since'."],
  [/\bpeople is\b/i, "people are", "Agreement", "'People' is plural — use 'are'."],
  [/\binformations\b/i, "information", "Uncountable nouns", "'Information' has no plural '-s'."],
  [/\badvices\b/i, "advice", "Uncountable nouns", "'Advice' has no plural '-s'."],
  [/\bfurnitures\b/i, "furniture", "Uncountable nouns", "'Furniture' has no plural '-s'."],
  [/\bvery much tired\b/i, "very tired", "Natural phrasing", "Say 'very tired' or 'exhausted'."],
  [/\bi can able to\b/i, "I can", "Verb use", "Use 'I can' or 'I am able to', not both."],
  [/\bcan able to\b/i, "can", "Verb use", "Use either 'can' or 'is able to'."],
  [/\bplease\s+do the needful\b/i, "please take care of this", "Natural phrasing", "Say 'please take care of this'."],
  [/\byears back\b/i, "years ago", "Time phrases", "Say 'years ago'."],
  [/\bfrom last\b/i, "for the past", "Prepositions", "Say 'for the past week/month'."],
  [/\ba apple\b/i, "an apple", "Articles", "Use 'an' before vowel sounds."],
  [/\ba orange\b/i, "an orange", "Articles", "Use 'an' before vowel sounds."],
  [/\ba hour\b/i, "an hour", "Articles", "Say 'an hour' (silent 'h')."],
  [/\ba honest\b/i, "an honest", "Articles", "Say 'an honest' (silent 'h')."],
  [/\ba umbrella\b/i, "an umbrella", "Articles", "Use 'an' before vowel sounds."],
  [/\ba email\b/i, "an email", "Articles", "Use 'an' before vowel sounds."],
  [/\ba interview\b/i, "an interview", "Articles", "Use 'an' before vowel sounds."],
  [/\ba idea\b/i, "an idea", "Articles", "Use 'an' before vowel sounds."],
  [/\bhe told that\b/i, "he said that", "Word choice", "Use 'said that' or 'told me that'."],
  [/\bshe told that\b/i, "she said that", "Word choice", "Use 'said that' or 'told me that'."],
];

const LESSONS = [
  {
    english: "Hi, I am [your name]. I am currently learning to speak English confidently.",
    reply: "Lesson 1 — Self Introduction! Replace [your name] with your real name and say this sentence aloud once.",
    notes: {
      ta: "பாடம் 1 (அறிமுகம்): உங்களை அறிமுகப்படுத்த 'Myself ___' வேண்டாம். எப்போதும் 'I am ___' என்று தொடங்குங்கள்.",
      ml: "പാഠം 1 (പരിചയപ്പെടുത്തൽ): 'Myself ___' വേണ്ട, എപ്പോഴും 'I am ___' എന്ന് തുടങ്ങുക.",
      te: "పాఠం 1 (పరిచయం): 'Myself ___' వద్దు, ఎప్పుడూ 'I am ___' అని మొదలుపెట్టండి.",
      hi: "पाठ 1 (परिचय): 'Myself ___' नहीं, हमेशा 'I am ___' से शुरू करें।",
      mr: "धडा 1 (ओळख): 'Myself ___' नको, नेहमी 'I am ___' असे सुरू करा.",
    },
  },
  {
    english: "Yesterday, I woke up early, had my breakfast, and practised English.",
    reply: "Lesson 2 — Past Tense! Use past verbs (woke up, had, practised) for yesterday. Now tell me one thing YOU did yesterday.",
    notes: {
      ta: "பாடம் 2 (Past Tense): நேற்று நடந்ததைச் சொல்ல 'woke up, had, went, saw' மாதிரி past tense verb பயன்படுத்தணும்.",
      ml: "പാഠം 2 (Past Tense): ഇന്നലെ നടന്നതിന് 'woke up, had, went' പോലുള്ള past tense verb ഉപയോഗിക്കാം.",
      te: "పాఠం 2 (Past Tense): నిన్న జరిగినదానికి 'woke up, had, went' వంటి past tense verbs వాడండి.",
      hi: "पाठ 2 (Past Tense): कल की बात बताने के लिए 'woke up, had, went' जैसे past verbs लगाएँ।",
      mr: "धडा 2 (Past Tense): कालच्या गोष्टींसाठी 'woke up, had, went' असे past verbs वापरा.",
    },
  },
  {
    english: "Could you please explain that again a little more slowly?",
    reply: "Lesson 3 — Polite English! Use 'Could you please...' at office or interviews. Try saying it politely now.",
    notes: {
      ta: "பாடம் 3 (மரியாதையான பேச்சு): ஆபீஸ் அல்லது interview-ல கேட்கும்போது 'Could you please...' சேர்த்தா ரொம்ப professional-ஆ இருக்கும்.",
      ml: "പാഠം 3 (മര്യാദയുള്ള സംസാരം): 'Could you please...' ഉപയോഗിക്കുന്നത് കൂടുതൽ professional ആണ്.",
      te: "పాఠం 3 (మర్యాదగా మాట్లాడటం): ఆఫీసులో లేదా ఇంటర్వ్యూలో 'Could you please...' వాడటం చాలా professional గా ఉంటుంది.",
      hi: "पाठ 3 (विनम्र अंग्रेज़ी): ऑफिस या इंटरव्यू में 'Could you please...' का उपयोग बहुत professional लगता है।",
      mr: "धडा 3 (नम्र इंग्रजी): ऑफिस किंवा मुलाखतीत 'Could you please...' वापरणे खूप professional वाटते.",
    },
  },
  {
    english: "I didn't go to the office yesterday because I was feeling unwell.",
    reply: "Lesson 4 — 'didn't' Rule! Always use the base verb after 'didn't' (didn't go, NOT didn't went). Try your own 'I didn't...' sentence!",
    notes: {
      ta: "பாடம் 4 ('didn't' விதி): 'didn't went' தவறு! 'didn't' பிறகு எப்போதும் 'go', 'eat', 'see', 'get' மாதிரி base verb தான் வரும்.",
      ml: "പാഠം 4 ('didn't' നിയമം): 'didn't went' തെറ്റാണ്! 'didn't' കഴിഞ്ഞാൽ 'go', 'eat', 'see' പോലുള്ള base form വരണം.",
      te: "పాఠం 4 ('didn't' నియమం): 'didn't went' తప్పు! 'didn't' తర్వాత ఎప్పుడూ 'go', 'eat', 'see' రావాలి.",
      hi: "पाठ 4 ('didn't' नियम): 'didn't went' गलत है! 'didn't' के बाद हमेशा 'go', 'eat', 'see' (base form) आता है।",
      mr: "धडा 4 ('didn't' नियम): 'didn't went' चूक आहे! 'didn't' नंतर नेहमी 'go', 'eat', 'see' वापरावे.",
    },
  },
];

const TANGLISH_MAP = [
  [/interview/i, "I went for an interview yesterday, and I felt a little nervous.", { ta: "நேர்காணல் பற்றிச் சொல்லும்போது 'I felt a little nervous' என்பது இயல்பான வாக்கியம்." }],
  [/sap(t|d)|sapt/i, "I just had my meal.", { ta: "சாப்பிட்டேன் என்பதை 'I just had my meal' அல்லது 'I ate lunch' என்று சொல்லலாம்." }],
  [/bayam|bhayam/i, "I feel a little nervous about it.", { ta: "பயமாக இருக்கிறது என்பதை 'I feel a little nervous' என்று சொல்லலாம்." }],
  [/nalla\s*iruk|romba\s*nalla/i, "It is really good.", { ta: "'romba nalla irukku' → 'It is really good' அல்லது 'That went very well'." }],
  [/sandhosham|happy/i, "I am really happy today.", { ta: "சந்தோஷமாக இருக்கிறேன் என்பதை 'I am really happy today' என்று சொல்லலாம்." }],
  [/office|velai|job/i, "I am busy with my work at the office today.", { ta: "வேலை பற்றிப் பேசும்போது 'I am busy with my work today' என்று தொடங்குங்க." }],
  [/college|padik|exam|class/i, "I am studying for my college exams right now.", { ta: "படிப்பு பற்றிச் சொல்ல 'I am studying for...' பயன்படுத்தலாம்." }],
  [/pesanum|english.*pes/i, "I want to practise speaking English fluently.", { ta: "உங்க ஆசையை 'I want to practise speaking English fluently' என்று சொல்லிப் பாருங்க." }],
  [/kathuk|learn/i, "I want to learn something new today.", { ta: "கற்றுக்கொள்ள விரும்புகிறேன் → 'I want to learn...'." }],
  [/theriyala|puriyala/i, "I don't understand that yet. Could you explain it again?", { ta: "புரியவில்லை என்பதை 'I don't understand that yet. Could you explain it again?' என்று மரியாதையாகக் கேட்கலாம்." }],
  [/poren|pogiren/i, "I am heading out now.", { ta: "கிளம்புகிறேன் → 'I am heading out now'." }],
  [/vandh(en|an)|vanth(en|an)/i, "I just arrived.", { ta: "வந்துவிட்டேன் → 'I just arrived'." }],
  [/venum|vendum/i, "I need some help with this.", { ta: "வேண்டும் என்பதை 'I need...' அல்லது 'Could I have...' என்று சொல்லலாம்." }],
  [/romba|naraya/i, "I really appreciate it. That helps a lot.", { ta: "'romba' → 'really' அல்லது 'a lot' என்று இயல்பாகப் பயன்படுத்தலாம்." }],
];

const LESSON_INTENT = /teach\s*(me)?\s*english|learn\s*english|english\s*solli|solli\s*(kodu|tha|thara)|kathu\s*k|lesson|start\s*learning|help\s*me\s*speak|english\s*pes|sikh|shik|nerchuk|padik/i;
const NON_LATIN_OR_MIX = /naan|romba|irundh|poren|pogiren|vandhen|vanthan|sapten|theriyala|puriyala|venum|bayam|sandhosham|pesanum|kathuk|nalla|solli|mujhe|bahut|nenu|njan|\bmala\b|[^\u0000-\u024F\u2000-\u206F]/i;

let lessonIdx = 0;

const tonesFor = (s) => {
  const clean = s.replace(/[.!?]+$/, "").trim();
  const cap = clean.charAt(0).toUpperCase() + clean.slice(1);
  const mid = /^I(\s|'|$)/.test(cap) ? cap : cap.charAt(0).toLowerCase() + cap.slice(1);
  return [`${cap}.`, `Actually, ${mid}.`, `I'd like to share that ${mid}.`];
};

function cleanSentence(s) {
  let out = s.trim().replace(/\s+/g, " ");
  if (!out) return out;
  out = out.charAt(0).toUpperCase() + out.slice(1);
  if (!/[.!?]$/.test(out)) out += ".";
  return out;
}

function noteInLang(lang, category, englishFallback) {
  return LOCAL_NOTES[lang]?.[category] || englishFallback;
}

function buildTopicReply(input) {
  const lower = input.toLowerCase();
  const words = lower.split(/\s+/).filter(Boolean);

  if (/^(hi|hello|hey|good morning|good afternoon|good evening)\b/.test(lower)) {
    return "Hello! How is your day going? Reply in one full English sentence starting with 'Today, I...'";
  }
  if (/how are you|how r u|how do you do/.test(lower)) {
    return "I am doing great! What did you do this morning? Try starting with 'This morning, I...'";
  }
  if (/\b(name is|i am [a-z]+|i'm [a-z]+)\b/.test(lower) && words.length <= 6) {
    return "Nice to meet you! Now add one sentence about your study or work, starting with 'Currently, I...'";
  }
  if (/\b(interview|resume|hr|job|salary|career|company|manager)\b/.test(lower)) {
    return "Good interview practice! Try answering: 'What is one strength you bring to this role?' in 2 short sentences.";
  }
  if (/\b(college|school|exam|study|project|professor|class|viva)\b/.test(lower)) {
    return "Nice! Tell me one thing you worked on this week. Start with 'This week, I worked on...'";
  }
  if (/\b(office|work|meeting|team|client|deadline|boss)\b/.test(lower)) {
    return "Good workplace sentence! Now practise a polite line: 'Could we review this update together?'";
  }
  if (/\b(food|eat|ate|breakfast|lunch|dinner|coffee|tea|biryani|dosa|idli)\b/.test(lower)) {
    return "Sounds delicious! Describe it using one adjective (tasty, spicy, homemade): 'It was freshly made and tasty.'";
  }
  if (/\b(movie|film|music|song|cricket|game|sport|weekend|trip|travel)\b/.test(lower)) {
    return "Fun topic! Explain WHY you liked it using 'because'.";
  }
  if (/\b(tired|stressed|nervous|scared|sad|bored|busy)\b/.test(lower)) {
    return "That is completely understandable. Try saying what you'll do next: 'To relax, I plan to...'";
  }
  if (/\b(happy|excited|good|great|awesome|proud|confident)\b/.test(lower)) {
    return "Great energy! Try a stronger word like 'thrilled' or 'grateful' next. What made today good?";
  }
  if (/\?$/.test(input.trim()) || /^(what|why|how|when|where|can you|could you|should i)\b/.test(lower)) {
    return "Good question! To sound more polite, start with 'Could you tell me...' or 'May I ask...'";
  }
  if (words.length <= 2) {
    return `You said "${input.trim()}". Expand it into a full sentence with a subject and verb, like "I think ${input.trim().toLowerCase()} is important because..."`;
  }
  if (words.length >= 12) {
    return "Detailed sentence! Now try saying the same idea in one shorter, clearer sentence aloud.";
  }
  return `Clear sentence! Next, add a reason using 'because' or a time phrase like 'yesterday' or 'usually'.`;
}

export function coachLocally(input, mode, lang, codeSwitch) {
  const L = getLang(lang);
  const text = (input || "").trim();

  if (mode === "help") {
    const t = text.toLowerCase();
    if (/interview|job/.test(t)) {
      return {
        demo: true,
        lines: [
          "Thank you for this opportunity. I am excited to share my experience.",
          "Could you please repeat that question so I can answer clearly?",
          "In my previous project, I focused on solving real user problems.",
        ],
      };
    }
    if (/leave|holiday|sick|absent/.test(t)) {
      return {
        demo: true,
        lines: [
          "I am feeling unwell today, so I would like to request sick leave.",
          "Could I take leave tomorrow? I will finish my pending tasks today.",
          "Thank you for understanding. I will be back on schedule.",
        ],
      };
    }
    return {
      demo: true,
      lines: [
        "Could you please give me a moment to think about that?",
        "Sorry, could you explain that a little more slowly?",
        "Let me put that in simpler words so it is clear.",
      ],
    };
  }

  // Direct "teach me English" / lesson intent — gives a real mini-lesson in the user's own language
  if (LESSON_INTENT.test(text)) {
    const lesson = LESSONS[lessonIdx % LESSONS.length];
    lessonIdx++;
    return {
      demo: true,
      fix: lesson.english,
      category: "Lesson",
      note: lesson.notes[lang] || lesson.reply,
      tones: tonesFor(lesson.english),
      reply: lesson.reply,
    };
  }

  // Mother-tongue / Tanglish phrase coaching with explanation in user's own language
  if (codeSwitch && NON_LATIN_OR_MIX.test(text)) {
    const match = TANGLISH_MAP.find(([re]) => re.test(text));
    if (match) {
      const [, english, customNotes] = match;
      return {
        demo: true,
        fix: english,
        category: "Translation",
        note: customNotes[lang] || noteInLang(lang, "Translation", `Natural English: "${english}"`),
        tones: tonesFor(english),
        reply: `Repeat that clearly once: "${english}"`,
      };
    }
    return {
      demo: true,
      fix: null,
      category: "Translation",
      note: L.follow?.[0] || noteInLang(lang, "Translation", "Try expressing your idea in simple English."),
      tones: null,
      reply: `Try starting with "I want to..." or "Today, I..." and say your sentence in English.`,
    };
  }

  // Grammar / Indian-English / phrasing rules with explanation strictly in the user's own language
  let fixed = text;
  let firstCategory = null;
  const engNotes = [];
  const cats = [];
  for (const [pattern, replacement, category, engNote] of GRAMMAR_RULES) {
    if (pattern.test(fixed)) {
      fixed = fixed.replace(pattern, replacement);
      if (!firstCategory) firstCategory = category;
      if (!cats.includes(category)) cats.push(category);
      if (engNotes.length < 2 && !engNotes.includes(engNote)) engNotes.push(engNote);
    }
  }

  const changed = fixed.toLowerCase() !== text.toLowerCase();
  if (changed) {
    const polished = cleanSentence(fixed);
    const localized = cats
      .slice(0, 2)
      .map((c, idx) => noteInLang(lang, c, engNotes[idx] || engNotes[0]))
      .join(" ");
    return {
      demo: true,
      fix: polished,
      category: firstCategory || "Grammar",
      note: localized,
      tones: tonesFor(polished),
      reply: `Good try! Say "${polished}" aloud twice clearly.`,
    };
  }

  const polished = cleanSentence(text);
  return {
    demo: true,
    fix: null,
    category: null,
    note: null,
    tones: tonesFor(polished),
    reply: buildTopicReply(text),
  };
}
