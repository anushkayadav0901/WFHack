export const INTENTS = Object.freeze([
  "CHECK_PRICE", "CREATE_LOT", "FIND_RECYCLERS", "VIEW_BIDS",
  "ACCEPT_BID", "CHECK_EARNINGS", "CHECK_PAYMENT", "SAFETY_GUIDANCE"
]);

const quantityWords = new Map([
  ["ek", 1], ["one", 1], ["एक", 1], ["१", 1],
  ["do", 2], ["two", 2], ["दो", 2], ["दोन", 2], ["२", 2],
  ["teen", 3], ["three", 3], ["तीन", 3], ["३", 3],
  ["char", 4], ["chaar", 4], ["four", 4], ["चार", 4], ["४", 4],
  ["paanch", 5], ["panch", 5], ["five", 5], ["पांच", 5], ["पाँच", 5], ["पाच", 5], ["५", 5],
  ["chhe", 6], ["six", 6], ["छह", 6], ["सहा", 6], ["६", 6],
  ["saat", 7], ["seven", 7], ["सात", 7], ["७", 7],
  ["aath", 8], ["eight", 8], ["आठ", 8], ["८", 8],
  ["nau", 9], ["nine", 9], ["नौ", 9], ["नऊ", 9], ["९", 9],
  ["das", 10], ["ten", 10], ["दस", 10], ["दहा", 10], ["१०", 10]
]);

// Speech engines occasionally attach a short filler syllable to a Romanized
// number (for example, "pospanch kilo"). Only apply this conservative suffix
// recovery immediately before a weight unit; it must never affect offer
// numbers or arbitrary words elsewhere in the command.
const romanQuantitySuffixes = [...quantityWords.entries()]
  .filter(([word]) => /^[a-z]+$/.test(word))
  .sort(([left], [right]) => right.length - left.length);

const spokenQuantity = (word) => {
  const exact = quantityWords.get(word);
  if (exact) return exact;
  const recovered = romanQuantitySuffixes.find(([candidate]) => word.endsWith(candidate) && word.length - candidate.length <= 3);
  return recovered?.[1] || null;
};

const materialPatterns = [
  // Speech engines write English scrap words in Devanagari ("कॉपर", "वायर") or
  // mishear them in Latin script ("kopur"), so those spellings are listed too.
  { category: "copper", pattern: /copper|kop[ae]r|kopur|kapar|tamba|taamba|तांबा|तांबे|तांब्य|तांबं|ताम्बा|ताँबा|कॉपर|कापर|कोपर|कॉपर/i },
  { category: "cables", pattern: /cable|wire|तार|केबल|वायर|वाइयर|कैबल/i },
  { category: "batteries", pattern: /batter|बैटरी|बॅटरी/i },
  { category: "PCB", pattern: /pcb|circuit|सर्किट|पीसीबी/i },
  { category: "LCD", pattern: /lcd|led|screen|display|स्क्रीन|एलसीडी/i },
  { category: "CRT", pattern: /crt|सीआरटी/i },
  { category: "motors", pattern: /motor|मोटर/i },
  { category: "aluminum", pattern: /alumini|alumin|एल्युमिनियम|अॅल्युमिनियम/i },
  { category: "brass", pattern: /brass|peetal|pital|पीतल|पितळ/i },
  { category: "steel", pattern: /steel|iron|loha|लोहा|लोखंड|स्टील/i },
  { category: "mixed_plastic", pattern: /plastic|प्लास्टिक/i }
];

const digitize = (value) => value.replace(/[०-९]/g, (digit) => String("०१२३४५६७८९".indexOf(digit)));

// Speech-to-text output varies in diacritics: Devanagari nukta ("ऑफ़र" vs "ऑफर")
// and Latin accents ("KÓPUR"). Dropping them lets one pattern match every form.
const normalizeSpeech = (value) => String(value || "").normalize("NFD").replace(/[̀-़ͯ]/g, "").normalize("NFC");

export const extractQuantity = (text) => {
  const input = digitize(String(text).toLowerCase());
  const numeric = input.match(/(?:^|\s)(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilograms?|kilo|किलो|किलोग्राम)(?=\s|$|[,.!?])/i);
  if (numeric) return Number(numeric[1]);
  const words = input.match(/[\p{L}\p{M}\p{N}]+/gu) || [];
  for (let index = 0; index < words.length; index += 1) {
    const number = spokenQuantity(words[index]);
    if (number && /^(kg|kgs|kilograms?|kilo|किलो|किलोग्राम)$/.test(words[index + 1] || "")) return number;
  }
  return null;
};

export const extractMaterial = (text) => {
  const input = normalizeSpeech(text);
  return materialPatterns.find(({ pattern }) => pattern.test(input))?.category || null;
};

export const extractOfferIndex = (text) => {
  const input = digitize(normalizeSpeech(text).toLowerCase());
  if (/\b(second|doosra|dusra|dusri|2nd)\b|दूसरा|दुसरा|दुसरी|दुसरे/.test(input)) return 1;
  if (/\b(third|teesra|tisra|3rd)\b|तीसरा|तिसरा/.test(input)) return 2;
  if (/\b(first|pehla|pahla|1st)\b|पहला|पहिली/.test(input)) return 0;
  const numeric = input.match(/\b(\d+)\s*(?:st|nd|rd|th)?\s*(?:offer|bid|ऑफर|बोली)/);
  return numeric ? Math.max(0, Number(numeric[1]) - 1) : null;
};

export const isConfirmation = (text) => /\b(yes|haan|han|confirm|sure|okay|ok|ho)\b|हाँ|हां|हो|पुष्टि|कन्फर्म|कंफर्म|कॉन्फर्म|कॉनफर्म/i.test(normalizeSpeech(text));
export const isCancellation = (text) => /\b(no|nahin|nahi|cancel|stop)\b|नहीं|नाही|रद्द|कैंसल|कैन्सल/i.test(normalizeSpeech(text));

export const parseVoiceIntent = (text) => {
  const input = normalizeSpeech(String(text || "").trim().toLowerCase());
  const entities = {
    material: extractMaterial(input),
    quantityKg: extractQuantity(input),
    offerIndex: extractOfferIndex(input),
    pincode: digitize(input).match(/\b\d{6}\b/)?.[0] || null,
    pickup: /pickup|pick-up|पिकअप|उचल|घर से|घरून/.test(input)
  };
  let intent = null;
  if (/safely|safety|safe|hazard|सुरक्ष|सुरक्षित|सावधान|काळजी|धोक/.test(input)) intent = "SAFETY_GUIDANCE";
  else if (/payment|paid|payout|पेमेंट|भुगतान|पैसा आया|पैसे आले|रक्कम/.test(input)) intent = "CHECK_PAYMENT";
  else if (/earnings|income|kamai|कमाई|कमाव|आज किती मिळाले/.test(input)) intent = "CHECK_EARNINGS";
  else if (/accept|स्वीकार|मंजूर|ले लो|लेलू/.test(input) && /offer|bid|बोली|ऑफर/.test(input)) intent = "ACCEPT_BID";
  else if (/offer|bid|kaun kitna|कौन कितना|कोण किती|बोली|ऑफर/.test(input)) intent = "VIEW_BIDS";
  else if (/bech|sell|sale|lot|बेच|बेचना|विक|मुझे बेचना|मला विकाय/.test(input)) intent = "CREATE_LOT";
  else if (/recycler|buyer|depot|kabadi|रीसाइक्ल|रिसाइक|रीसाइक|रिसायक|रीसायक|खरीदार|खरेदीदार|धुंड|ढूंढ|शोध|nearest/.test(input)) intent = "FIND_RECYCLERS";
  else if (/price|rate|bhaav|bhav|daam|दाम|भाव|कीमत|किंमत|काय भाव|रेट|प्राइस/.test(input)) intent = "CHECK_PRICE";
  return { intent, entities, languageHint: /[\u0900-\u097f]/.test(input) ? "hi-or-mr" : "roman" };
};
