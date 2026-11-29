// Bilingual (Hindi/English) reply text for the WhatsApp bot. Mirrors the
// t(hi, en) helper pattern already used in ivrPrompts.js so the two channels
// stay consistent in how they store translated strings.

const t = (hi, en) => ({ hi, en });

// Spoken/typed labels for material categories, used when we already know the
// category key (from a price lookup or text match). Classifier-detected item
// names (e.g. "cracked LCD monitor") come from Gemini in English and are left
// as-is rather than machine-translated, since mistranslating a specific
// detected item is worse than showing it in English.
const CATEGORY_LABELS_HI = {
  PCB: "पीसीबी",
  copper: "तांबा",
  cables: "केबल",
  batteries: "बैटरी",
  LCD: "एलसीडी",
  CRT: "सीआरटी",
  motors: "मोटर",
  metal: "धातु",
  e_waste: "ई-वेस्ट",
  mixed_plastic: "प्लास्टिक"
};

export const categoryLabel = (lang, category) =>
  lang === "hi" ? CATEGORY_LABELS_HI[category] || category : category;

export const LANGUAGE_SWITCH_WORDS = {
  hi: ["hindi", "हिंदी", "हिन्दी"],
  en: ["english", "इंग्लिश", "अंग्रेजी", "अंग्रेज़ी"]
};

// Returns "hi" or "en" if the text is a language-switch command, else null.
export const detectLanguageSwitch = (text = "") => {
  const lower = String(text).trim().toLowerCase();
  if (LANGUAGE_SWITCH_WORDS.hi.some((w) => lower === w.toLowerCase())) return "hi";
  if (LANGUAGE_SWITCH_WORDS.en.some((w) => lower === w.toLowerCase())) return "en";
  return null;
};

export const languageSwitchedLine = (lang) =>
  ({
    hi: "भाषा हिंदी में सेट कर दी गई। वॉइस नोट, फोटो या टेक्स्ट भेजें, या मदद के लिए HELP लिखें।",
    en: "Language set to English. Send a voice note, photo or text, or type HELP for help."
  }[lang]);

export const safetyLine = (lang) =>
  ({
    hi: "सुरक्षा: केबल न जलाएं, स्क्रीन न तोड़ें, और बैटरी न खोलें। बैटरी को सूखा रखें और फूली हुई बैटरी को अलग रखें। शुरू करने के लिए स्क्रैप की फोटो भेजें।",
    en: "Safety: do not burn cables, break screens, or open batteries. Keep batteries dry and isolate swollen cells. Send a scrap photo to begin."
  }[lang]);

export const invalidWeightLine = (lang) =>
  ({
    hi: "कृपया वज़न किलोग्राम में बताएं, उदाहरण के लिए: 5 या 5 किलो।",
    en: "Please reply with the weight in kg, for example: 5 or 5 kilo."
  }[lang]);

export const priceNotFoundLine = (lang, category) =>
  ({
    hi: `${category} के लिए आज का भाव नहीं मिला। पीसीबी, तांबा, बैटरी, एलसीडी, या धातु आज़माएं।`,
    en: `I could not find today's price for ${category}. Try PCB, copper, battery, LCD, or metal.`
  }[lang]);

export const priceOnlyLine = (lang, category, range, sourceDate) =>
  ({
    hi: `${category} का दर्ज भाव${sourceDate ? ` (${sourceDate})` : ""}: ${range}। फोटो भेजें या किसी और सामान का भाव पूछें।`,
    en: `Recorded price for ${category}${sourceDate ? ` dated ${sourceDate}` : ""}: ${range}. Send a photo or ask another material's rate.`
  }[lang]);

export const priceWithWeightLine = (lang, weight, category, range, amount) =>
  ({
    hi: `${weight} किलो ${category} की कीमत दर्ज भाव (${range}) पर लगभग ${amount} है।`,
    en: `${weight}kg ${category} is approximately ${amount} at the recorded range (${range}).`
  }[lang]);

export const recyclerFoundLine = (lang, name, rating) =>
  ({
    hi: `सबसे नज़दीकी अधिकृत रीसाइक्लर: ${name} (${rating}/5 भरोसा रेटिंग)।`,
    en: `Nearest authorized recycler: ${name} (${rating}/5 trust rating).`
  }[lang]);

export const recyclerNotFoundLine = (lang) =>
  ({
    hi: "इस सामान के लिए अभी कोई अधिकृत रीसाइक्लर सूचीबद्ध नहीं है।",
    en: "No authorized recycler is currently listed for this material."
  }[lang]);

export const confirmLotPrompt = (lang) =>
  ({
    hi: "लॉट बनाने के लिए YES लिखें, या केवल भाव जानने के लिए SKIP लिखें।",
    en: "Reply YES to create a lot, or SKIP to only check the price."
  }[lang]);

export const lotCancelledLine = (lang) =>
  ({
    hi: "ठीक है, कोई लॉट नहीं बनाया गया। कभी भी दूसरे सामान की फोटो भेजें या भाव पूछें।",
    en: "Okay, no lot was created. Send another material photo or ask a price anytime."
  }[lang]);

export const invalidConfirmationLine = (lang) =>
  ({
    hi: "इस लॉट को बनाने के लिए YES लिखें, या रद्द करने के लिए SKIP लिखें।",
    en: "Reply YES to create this lot, or SKIP to cancel."
  }[lang]);

export const lotCreatedLine = (lang, reference) =>
  ({
    hi: `लॉट बन गया! रेफरेंस: ${reference}\nयह कोड रीसाइक्लर को दिखाएं।\nसुरक्षा: केबल न जलाएं या बैटरी का एसिड न बहने दें। जानकारी के लिए SAFETY लिखें।`,
    en: `Lot created! Reference: ${reference}\nShow this code to the recycler.\nSafety: don't burn cables or leak battery acid. Reply SAFETY for details.`
  }[lang]);

export const geminiNotConfiguredLine = (lang) =>
  ({
    hi: "फोटो से पहचान अभी उपलब्ध नहीं है। कृपया सामान का नाम लिखकर भेजें, जैसे 'copper ka bhaav'।",
    en: "Photo identification isn't available right now. Please type the material name, for example 'copper price'."
  }[lang]);

export const audioTranscribeFailedLine = (lang) =>
  ({
    hi: "आपका वॉइस नोट मिला लेकिन उसे समझा नहीं जा सका। कृपया छोटा वॉइस नोट भेजें या टाइप करके पूछें।",
    en: "I received your voice note but could not transcribe it. Please try a shorter voice note or type your query."
  }[lang]);

export const audioUnclearLine = (lang) =>
  ({
    hi: "वॉइस नोट साफ़ सुनाई नहीं दिया। कृपया दोबारा कोशिश करें या टाइप करें।",
    en: "I could not hear the voice note clearly. Please try again or type your query."
  }[lang]);

export const materialNotIdentifiedLine = (lang) =>
  ({
    hi: "मैं उस सामान को पहचान नहीं सका। कृपया साफ फोटो भेजें या टेक्स्ट में भाव पूछें।",
    en: "I could not identify that material. Please send a clearer photo or ask its price by text."
  }[lang]);

export const invalidImageLine = (lang) =>
  ({
    hi: "अमान्य फोटो: कृपया इनमें से किसी एक सामान की साफ फोटो भेजें: पीसीबी, केबल, बैटरी, एलसीडी पैनल, सीआरटी, मोटर/मैग्नेट असेंबली, या मिला-जुला प्लास्टिक।",
    en: "Invalid image: please send a clear photo of one supported e-waste material: PCB, cable, battery, LCD panel, CRT, motor/magnet assembly, or mixed plastic."
  }[lang]);

export const materialIdentifiedLine = (lang, name, confidence, priceText, uncertain = false) =>
  ({
    hi: `यह ${name} जैसा लग रहा है (${confidence}% विश्वास)।${uncertain ? " पक्का नहीं है, कृपया जाँच लें।" : ""}\n${priceText}\nबेचना है तो वज़न किलो में भेजें, जैसे 5।`,
    en: `This looks like ${name} (${confidence}% confidence).${uncertain ? " I am not fully sure, so please check." : ""}\n${priceText}\nTo sell it, reply with the weight in kg, for example 5.`
  }[lang]);

const INVALID_PHOTO_HI = {
  person: "यह फोटो किसी व्यक्ति की है, कबाड़ की नहीं। कृपया रीसाइकिल होने वाले सामान या कबाड़ की फोटो भेजें।",
  animal: "यह फोटो किसी जानवर की है, कबाड़ की नहीं। कृपया कबाड़ या रीसाइकिल होने वाले सामान की फोटो भेजें।",
  food: "यह फोटो खाने की है, कबाड़ की नहीं। कृपया कबाड़ या रीसाइकिल होने वाले सामान की फोटो भेजें।",
  scenery: "इस फोटो में पूरा दृश्य है, कबाड़ नहीं। कृपया सामान के पास जाकर उसकी फोटो भेजें।",
  document_or_screen: "यह फोटो कागज़ या स्क्रीन की है, कबाड़ की नहीं। कृपया कबाड़ या रीसाइकिल होने वाले सामान की फोटो भेजें।",
  blurry_or_unclear: "फोटो धुंधली या अस्पष्ट है। कृपया सामान के पास जाकर अच्छी रोशनी में दोबारा फोटो भेजें।",
  other_object: "यह रीसाइकिल होने वाला कबाड़ नहीं लग रहा। कृपया कबाड़ या रीसाइकिल होने वाले सामान की फोटो भेजें।"
};

// A specific reason for a rejected photo (person, animal, blurry, ...) so the
// sender knows what to fix. English comes from the identifier itself.
export const invalidPhotoLine = (lang, result = {}) =>
  lang === "hi" ? (INVALID_PHOTO_HI[result.imageType] || INVALID_PHOTO_HI.other_object) : (result.message || invalidImageLine("en"));

export const materialUnpricedLine = (lang, name, category) =>
  ({
    hi: `यह ${name} लग रहा है${category ? ` (${category})` : ""}। इसका भाव अभी हमारी सूची में नहीं है। किसी और सामान की फोटो भेजें या नाम लिखकर भाव पूछें।`,
    en: `This looks like ${name}${category ? ` (${category})` : ""}. It is not in our price list yet. Send another photo, or type a material name to check its price.`
  }[lang]);

export const defaultHelpLine = (lang) =>
  ({
    hi: "नमस्ते, मैं कबाड़ी मित्र हूँ। वॉइस नोट भेजें या लिखें, जैसे:\n• 'Paanch kilo copper ka bhaav?'\n• 'Mujhe 5 kilo copper bechna hai'\n• 'Kaun kitna de raha hai?'\n• 'Doosra offer accept karo'\n• 'Mera payment aaya kya?'\nस्क्रैप की फोटो भेजकर पहचान कराएँ। सुरक्षा के लिए SAFETY, भाषा बदलने के लिए ENGLISH लिखें।",
    en: "Hi, I'm Kabadi Mitra. Send a voice note or type, for example:\n• 'Price of 5 kg copper?'\n• 'I want to sell 5 kg copper'\n• 'Who is offering how much?'\n• 'Accept the second offer'\n• 'Has my payment come?'\nSend a scrap photo to identify it. Reply SAFETY for handling guidance, or HINDI to switch language."
  }[lang]);

export const heardLine = (lang, transcript) =>
  ({
    hi: `🎙️ सुना: "${transcript}"`,
    en: `🎙️ Heard: "${transcript}"`
  }[lang]);

export const voiceNotConfiguredLine = (lang) =>
  ({
    hi: "वॉइस नोट अभी उपलब्ध नहीं हैं। कृपया अपनी बात लिखकर भेजें।",
    en: "Voice notes aren't available right now. Please type your request."
  }[lang]);

export const audioTooLongLine = (lang) =>
  ({
    hi: "वॉइस नोट 20 सेकंड से छोटा रखें, एक बार में एक ही बात बोलें।",
    en: "Please keep voice notes under 20 seconds, with one request at a time."
  }[lang]);

export const messageTooLongLine = (lang) =>
  ({
    hi: "संदेश बहुत लंबा है। एक बार में एक छोटा सवाल भेजें।",
    en: "That message is too long. Please send one short request at a time."
  }[lang]);
