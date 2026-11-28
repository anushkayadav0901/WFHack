// Server-side copy of formatAssistantResult from frontend/src/services/mitraLanguage.js.
// The backend Docker image is built from ./backend only, so the Hindi/Marathi
// wording is duplicated here for WhatsApp and telephone replies. Keep the two
// in sync when one changes.
const locale = { en: "en-IN", hi: "hi-IN", mr: "mr-IN" };
export const speechLocale = (language) => locale[language] || locale.en;
export const rupees = (value) => `₹${Math.round(Number(value) || 0).toLocaleString("en-IN")}`;
const sourceDate = (value, language) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(speechLocale(language), { day: "numeric", month: "short", year: "numeric" });
};

const safety = {
  hi: { batteries: "बैटरियाँ सूखी और अलग रखें। उन्हें तोड़ें, दबाएँ या जलाएँ नहीं। खराब बैटरी प्रशिक्षित रीसाइक्लर को दें।", CRT: "सीआरटी ट्यूब न तोड़ें। इसे सीधा रखें और प्रशिक्षित रीसाइक्लर से मदद लें।", cables: "तारों की परत न जलाएँ। दस्ताने पहनें और तार अलग रखें।", default: "दस्ताने पहनें। इलेक्ट्रॉनिक सामान न जलाएँ और खतरनाक हिस्से बच्चों से दूर रखें।" },
  mr: { batteries: "बॅटरी कोरड्या आणि वेगळ्या ठेवा. त्या फोडू, दाबू किंवा जाळू नका. खराब बॅटरी प्रशिक्षित रीसायकलरकडे द्या.", CRT: "सीआरटी ट्यूब फोडू नका. ती सरळ ठेवा आणि प्रशिक्षित रीसायकलरची मदत घ्या.", cables: "तारांचे आवरण जाळू नका. हातमोजे वापरा आणि तारा वेगळ्या ठेवा.", default: "हातमोजे वापरा. इलेक्ट्रॉनिक वस्तू जाळू नका आणि धोकादायक भाग मुलांपासून दूर ठेवा." }
};

const MATERIALS_HI = { copper: "कॉपर", cables: "तार", batteries: "बैटरी", PCB: "पीसीबी", LCD: "एलसीडी", CRT: "सीआरटी", motors: "मोटर", aluminum: "एल्युमिनियम", brass: "पीतल", steel: "लोहा", mixed_plastic: "प्लास्टिक", e_waste: "ई-वेस्ट" };
const MATERIALS_MR = { copper: "तांबे", cables: "तारा", batteries: "बॅटरी", PCB: "पीसीबी", LCD: "एलसीडी", CRT: "सीआरटी", motors: "मोटर", aluminum: "अॅल्युमिनियम", brass: "पितळ", steel: "लोखंड", mixed_plastic: "प्लास्टिक", e_waste: "ई-कचरा" };

export function formatAssistantResult(result, language = "en") {
  if (language === "en" || !result?.intent && !result?.status) return result?.reply || result?.text || "";
  const data = result.data || {};
  const cards = result.cards || [];
  const bid = cards.find((card) => card.type === "bid");
  const lot = cards.find((card) => card.type === "lot_preview");
  const hi = language === "hi";
  const mat = (material) => (hi ? MATERIALS_HI : MATERIALS_MR)[material] || material;
  if (result.status === "cancelled") return hi ? "ठीक है, कोई लेन-देन नहीं बदला।" : "ठीक आहे, कोणताही व्यवहार बदलला नाही.";
  if (result.status === "expired") return hi ? "पुष्टि का समय समाप्त हो गया। कृपया फिर से शुरू करें।" : "पुष्टीची वेळ संपली. कृपया पुन्हा सुरुवात करा.";
  if (result.status === "processing") return hi ? "यह अनुरोध पहले से चल रहा है। थोड़ा इंतज़ार करें।" : "ही विनंती आधीच सुरू आहे. थोडी वाट पाहा.";
  if (result.status === "confirmation_required" && result.intent === "CREATE_LOT" && lot) return hi
    ? `${lot.quantityKg} किलो ${mat(lot.material)} बेचना है? लगभग ${rupees(lot.indicativeTotal)} मिलेंगे। 15 मिनट तक बोली लगेगी। पुष्टि के लिए “हाँ, कन्फर्म करो” बोलें, या “रद्द” बोलें।`
    : `${lot.quantityKg} किलो ${mat(lot.material)} विकायचे आहे? सुमारे ${rupees(lot.indicativeTotal)} मिळतील. 15 मिनिटे बोली चालेल. पुष्टीसाठी “हो, कन्फर्म करा” म्हणा, किंवा “रद्द” म्हणा.`;
  if (result.status === "confirmation_required" && result.intent === "ACCEPT_BID" && bid) return hi
    ? `${bid.index} नंबर का ऑफ़र: ${bid.recyclerName}, ${rupees(bid.amount)}। ${bid.pickupAvailable ? "पिकअप उपलब्ध है।" : "पिकअप नहीं है।"} स्वीकार करने के लिए “हाँ, कन्फर्म करो” बोलें।`
    : `${bid.index} क्रमांकाची ऑफर: ${bid.recyclerName}, ${rupees(bid.amount)}. ${bid.pickupAvailable ? "पिकअप उपलब्ध आहे." : "पिकअप नाही."} स्वीकारण्यासाठी “हो, कन्फर्म करा” म्हणा.`;
  if (result.status === "confirmation_required") return hi ? "तैयार काम की पुष्टि करें या रद्द बोलें।" : "तयार कामाची पुष्टी करा किंवा रद्द म्हणा.";
  if (result.status === "clarification") {
    const prompts = hi ? { material: "कौन-सा सामान है?", quantity: `${data.material ? mat(data.material) : "सामान"} कितने किलो है?`, pincode: "रीसाइक्लर ढूँढने के लिए अपना छह अंकों का पिन कोड बताइए।", offer: "पहला या दूसरा, कौन-सा ऑफ़र चुनना है?", lot: "आपकी चालू बोली नहीं मिली। पहले लॉट बनाइए।" } : { material: "कोणते भंगार आहे?", quantity: `${data.material ? mat(data.material) : "भंगार"} किती किलो आहे?`, pincode: "रीसायकलर शोधण्यासाठी सहा अंकी पिन कोड सांगा.", offer: "पहिली की दुसरी, कोणती ऑफर निवडायची?", lot: "तुमची चालू बोली सापडली नाही. आधी लॉट तयार करा." };
    return prompts[data.missingField] || (hi ? "मैं भाव, खरीदार, बोली, कमाई और सुरक्षा में मदद कर सकता हूँ। आप क्या करना चाहते हैं?" : "मी भाव, खरेदीदार, बोली, कमाई आणि सुरक्षिततेबाबत मदत करू शकतो. तुम्हाला काय करायचे आहे?");
  }
  if (result.intent === "CHECK_PRICE" && result.status === "answered") {
    const dated = sourceDate(data.sourceDate, language);
    return hi
      ? `${dated ? `${dated} को दर्ज ` : "दर्ज संदर्भ "}${mat(data.material)} का भाव ${rupees(data.minPerKg)} से ${rupees(data.maxPerKg)} प्रति किलो है।${data.quantityKg ? ` ${data.quantityKg} किलो के लगभग ${rupees(data.indicativeTotal)} मिलेंगे।` : ""}`
      : `${dated ? `${dated} रोजी नोंदवलेला ` : "नोंदवलेला संदर्भ "}${mat(data.material)} चा भाव ${rupees(data.minPerKg)} ते ${rupees(data.maxPerKg)} प्रति किलो आहे.${data.quantityKg ? ` ${data.quantityKg} किलोचे सुमारे ${rupees(data.indicativeTotal)} मिळतील.` : ""}`;
  }
  if (result.intent === "CREATE_LOT" && result.status === "completed") return hi
    ? `लॉट ${data.reference} बन गया। 15 मिनट की बोली शुरू है। ऑफ़र सुनने के लिए पूछें “कौन कितना दे रहा है?”`
    : `लॉट ${data.reference} तयार झाला. 15 मिनिटांची बोली सुरू आहे. ऑफर ऐकण्यासाठी “कोण किती देत आहे?” विचारा.`;
  if (result.intent === "FIND_RECYCLERS" && data.recyclers?.length) return hi
    ? `रीसाइक्लर: ${data.recyclers.map((r, i) => `${i + 1}, ${r.name}, ${r.pickupAvailable ? "पिकअप उपलब्ध" : "पिकअप नहीं"}`).join("; ")}।`
    : `रीसायकलर: ${data.recyclers.map((r, i) => `${i + 1}, ${r.name}, ${r.pickupAvailable ? "पिकअप उपलब्ध" : "पिकअप नाही"}`).join("; ")}.`;
  if (result.intent === "VIEW_BIDS" && data.bids?.length) return hi
    ? `ऑफ़र: ${data.bids.map((b) => `${b.index}, ${b.recyclerName}, ${rupees(b.amount)}, ${b.pickupAvailable ? "पिकअप उपलब्ध" : "पिकअप नहीं"}`).join("; ")}।`
    : `ऑफर: ${data.bids.map((b) => `${b.index}, ${b.recyclerName}, ${rupees(b.amount)}, ${b.pickupAvailable ? "पिकअप उपलब्ध" : "पिकअप नाही"}`).join("; ")}.`;
  if (result.intent === "ACCEPT_BID" && result.status === "completed") return hi
    ? `${cards[0]?.recyclerName || "रीसाइक्लर"} का ${rupees(data.amount)} का ऑफ़र स्वीकार हो गया। भुगतान अभी बाकी है।`
    : `${cards[0]?.recyclerName || "रीसायकलर"} ची ${rupees(data.amount)} ची ऑफर स्वीकारली. पैसे अजून बाकी आहेत.`;
  if (result.intent === "CHECK_EARNINGS" && result.status === "answered") return hi
    ? `आपकी कुल कमाई ${rupees(data.totalEarnings)} है, आज ${rupees(data.todayEarnings)}। ${data.pendingCount} भुगतान बाकी हैं।`
    : `तुमची एकूण कमाई ${rupees(data.totalEarnings)} आहे, आज ${rupees(data.todayEarnings)}. ${data.pendingCount} देयके बाकी आहेत.`;
  if (result.intent === "CHECK_PAYMENT" && data.reference) return hi
    ? `${data.reference} का भुगतान ${data.paymentStatus === "paid" ? "मिल गया है" : "अभी बाकी है"}।`
    : `${data.reference} चे पैसे ${data.paymentStatus === "paid" ? "मिळाले आहेत" : "अजून बाकी आहेत"}.`;
  if (result.intent === "SAFETY_GUIDANCE") return (safety[language] || safety.hi)[data.material] || safety[language].default;
  if (result.status === "waiting") return hi ? "अभी कोई बोली दर्ज नहीं हुई है।" : "अजून कोणतीही बोली नोंदवली नाही.";
  if (result.status === "restricted" && data.channel === "whatsapp") return hi
    ? "इस व्हॉट्सऐप नंबर को मौजूदा कबाड़ी मित्र खाते से सुरक्षित रूप से जोड़ा नहीं गया है। लॉट, बोली, कमाई और भुगतान के लिए साइन-इन किया हुआ ऐप इस्तेमाल करें।"
    : "हा व्हॉट्सअॅप क्रमांक विद्यमान कबाडी मित्र खात्याशी सुरक्षितपणे जोडलेला नाही. लॉट, बोली, कमाई आणि पैशांसाठी साइन-इन केलेले अॅप वापरा.";
  if (result.status === "restricted") return hi ? "आपकी सुरक्षा के लिए फ़ोन कॉल पर ऑफ़र स्वीकार करना, कमाई और भुगतान की जानकारी उपलब्ध नहीं है, क्योंकि कॉलर आईडी नकली हो सकती है। यह काम कबाड़ी मित्र ऐप या सत्यापित व्हॉट्सऐप पर करें।" : "तुमच्या सुरक्षिततेसाठी फोन कॉलवर ऑफर स्वीकारणे, कमाई आणि पैशांची माहिती उपलब्ध नाही, कारण कॉलर आयडी बनावट असू शकतो. हे काम कबाडी मित्र अॅप किंवा सत्यापित व्हॉट्सअॅपवर करा.";
  if (result.status === "unavailable") return hi ? "यह जानकारी अभी उपलब्ध नहीं है। दूसरा सामान या लॉट पूछें।" : "ही माहिती सध्या उपलब्ध नाही. दुसरे भंगार किंवा लॉट विचारा.";
  if (result.status === "error") return hi ? "यह काम पूरा नहीं हुआ। स्थिति जाँचकर फिर कोशिश करें।" : "हे काम पूर्ण झाले नाही. स्थिती तपासून पुन्हा प्रयत्न करा.";
  return result.reply || result.text || "";
}
