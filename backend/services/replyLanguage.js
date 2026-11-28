// Server-side copy of formatAssistantResult from frontend/src/services/mitraLanguage.js.
// The backend Docker image is built from ./backend only, so the Hindi/Marathi
// wording is duplicated here for WhatsApp and telephone replies. Keep the two
// in sync when one changes.
const locale = { en: "en-IN", hi: "hi-IN", mr: "mr-IN" };
export const speechLocale = (language) => locale[language] || locale.en;
export const rupees = (value) => `₹${Math.round(Number(value) || 0).toLocaleString("en-IN")}`;
const sourceDate = (value, language) => value ? new Date(value).toLocaleDateString(speechLocale(language), { day: "numeric", month: "short", year: "numeric" }) : "";

const safety = {
  hi: { batteries: "बैटरियाँ सूखी और अलग रखें। उन्हें तोड़ें, दबाएँ या जलाएँ नहीं। खराब बैटरी प्रशिक्षित रीसाइक्लर को दें।", CRT: "सीआरटी ट्यूब न तोड़ें। इसे सीधा रखें और प्रशिक्षित रीसाइक्लर से मदद लें।", cables: "तारों की परत न जलाएँ। दस्ताने पहनें और तार अलग रखें।", default: "दस्ताने पहनें। इलेक्ट्रॉनिक सामान न जलाएँ और खतरनाक हिस्से बच्चों से दूर रखें।" },
  mr: { batteries: "बॅटरी कोरड्या आणि वेगळ्या ठेवा. त्या फोडू, दाबू किंवा जाळू नका. खराब बॅटरी प्रशिक्षित रीसायकलरकडे द्या.", CRT: "सीआरटी ट्यूब फोडू नका. ती सरळ ठेवा आणि प्रशिक्षित रीसायकलरची मदत घ्या.", cables: "तारांचे आवरण जाळू नका. हातमोजे वापरा आणि तारा वेगळ्या ठेवा.", default: "हातमोजे वापरा. इलेक्ट्रॉनिक वस्तू जाळू नका आणि धोकादायक भाग मुलांपासून दूर ठेवा." }
};

export function formatAssistantResult(result, language = "en") {
  if (language === "en" || !result?.intent && !result?.status) return result?.reply || result?.text || "";
  const data = result.data || {};
  const cards = result.cards || [];
  const bid = cards.find((card) => card.type === "bid");
  const lot = cards.find((card) => card.type === "lot_preview");
  const hi = language === "hi";
  if (result.status === "cancelled") return hi ? "ठीक है, कोई लेन-देन नहीं बदला।" : "ठीक आहे, कोणताही व्यवहार बदलला नाही.";
  if (result.status === "expired") return hi ? "पुष्टि का समय समाप्त हो गया। कृपया फिर से शुरू करें।" : "पुष्टीची वेळ संपली. कृपया पुन्हा सुरुवात करा.";
  if (result.status === "processing") return hi ? "यह अनुरोध पहले से चल रहा है। थोड़ा इंतज़ार करें।" : "ही विनंती आधीच सुरू आहे. थोडी वाट पाहा.";
  if (result.status === "confirmation_required" && result.intent === "CREATE_LOT" && lot) return hi
    ? `${lot.quantityKg} किलो ${lot.material} का लॉट बनाऊँ? अनुमानित मूल्य ${rupees(lot.indicativeTotal)} है। 15 मिनट की बोली शुरू होगी। ${lot.simulated ? "डेमो खरीदार और ऑफ़र नकली हैं। " : ""}जारी रखने के लिए “हाँ, कन्फर्म करो” बोलें; रोकने के लिए “रद्द” बोलें।`
    : `${lot.quantityKg} किलो ${lot.material} चा लॉट तयार करू? अंदाजे मूल्य ${rupees(lot.indicativeTotal)} आहे. 15 मिनिटांची बोली सुरू होईल. ${lot.simulated ? "डेमो खरेदीदार आणि ऑफर काल्पनिक आहेत. " : ""}पुढे जाण्यासाठी “हो, कन्फर्म करा” म्हणा; थांबण्यासाठी “रद्द” म्हणा.`;
  if (result.status === "confirmation_required" && result.intent === "ACCEPT_BID" && bid) return hi
    ? `${bid.index} नंबर का ऑफ़र: ${bid.recyclerName}, ${rupees(bid.amount)}। ${bid.pickupAvailable ? "पिकअप उपलब्ध है।" : "पिकअप नहीं है।"} ${bid.simulated ? "यह डेमो ऑफ़र है। " : ""}स्वीकार करने के लिए “हाँ, कन्फर्म करो” बोलें।`
    : `${bid.index} क्रमांकाची ऑफर: ${bid.recyclerName}, ${rupees(bid.amount)}. ${bid.pickupAvailable ? "पिकअप उपलब्ध आहे." : "पिकअप नाही."} ${bid.simulated ? "ही डेमो ऑफर आहे. " : ""}स्वीकारण्यासाठी “हो, कन्फर्म करा” म्हणा.`;
  if (result.status === "confirmation_required") return hi ? "तैयार काम की पुष्टि करें या रद्द बोलें।" : "तयार कामाची पुष्टी करा किंवा रद्द म्हणा.";
  if (result.status === "clarification") {
    const prompts = hi ? { material: "कौन-सा सामान है?", quantity: `${data.material || "सामान"} कितने किलो है?`, pincode: "रीसाइक्लर ढूँढने के लिए अपना छह अंकों का पिन कोड बताइए।", offer: "पहला या दूसरा, कौन-सा ऑफ़र चुनना है?", lot: "आपकी चालू बोली नहीं मिली। पहले लॉट बनाइए।" } : { material: "कोणते भंगार आहे?", quantity: `${data.material || "भंगार"} किती किलो आहे?`, pincode: "रीसायकलर शोधण्यासाठी सहा अंकी पिन कोड सांगा.", offer: "पहिली की दुसरी, कोणती ऑफर निवडायची?", lot: "तुमची चालू बोली सापडली नाही. आधी लॉट तयार करा." };
    return prompts[data.missingField] || (hi ? "मैं भाव, खरीदार, बोली, कमाई और सुरक्षा में मदद कर सकता हूँ। आप क्या करना चाहते हैं?" : "मी भाव, खरेदीदार, बोली, कमाई आणि सुरक्षिततेबाबत मदत करू शकतो. तुम्हाला काय करायचे आहे?");
  }
  if (result.intent === "CHECK_PRICE" && result.status === "answered") return hi
    ? `${data.material} का संदर्भ भाव ${rupees(data.minPerKg)} से ${rupees(data.maxPerKg)} प्रति किलो है। ${data.quantityKg ? `${data.quantityKg} किलो का अनुमान ${rupees(data.indicativeTotal)} है। ` : ""}${data.simulated ? "यह डेमो भाव है। " : ""}स्रोत तारीख ${sourceDate(data.sourceDate, language)}।`
    : `${data.material} चा संदर्भ भाव ${rupees(data.minPerKg)} ते ${rupees(data.maxPerKg)} प्रति किलो आहे. ${data.quantityKg ? `${data.quantityKg} किलोचा अंदाज ${rupees(data.indicativeTotal)} आहे. ` : ""}${data.simulated ? "हा डेमो भाव आहे. " : ""}स्रोत तारीख ${sourceDate(data.sourceDate, language)}.`;
  if (result.intent === "CREATE_LOT" && result.status === "completed") return hi
    ? `लॉट ${data.reference} बन गया। 15 मिनट की बोली शुरू है। ${result.demonstration ? "ऑफ़र डेमो हैं। " : ""}ऑफ़र सुनने के लिए पूछें “कौन कितना दे रहा है?”`
    : `लॉट ${data.reference} तयार झाला. 15 मिनिटांची बोली सुरू आहे. ${result.demonstration ? "ऑफर डेमो आहेत. " : ""}ऑफर ऐकण्यासाठी “कोण किती देत आहे?” विचारा.`;
  if (result.intent === "FIND_RECYCLERS" && data.recyclers?.length) return hi
    ? `${data.simulated ? "ये डेमो रीसाइक्लर हैं; अनुमति जाँची नहीं गई है। " : "रीसाइक्लर रिकॉर्ड: "}${data.recyclers.map((r, i) => `${i + 1}, ${r.name}, ${r.pickupAvailable ? "पिकअप उपलब्ध" : "पिकअप नहीं"}`).join("; ")}।`
    : `${data.simulated ? "हे डेमो रीसायकलर आहेत; परवानगी तपासलेली नाही. " : "रीसायकलर नोंदी: "}${data.recyclers.map((r, i) => `${i + 1}, ${r.name}, ${r.pickupAvailable ? "पिकअप उपलब्ध" : "पिकअप नाही"}`).join("; ")}.`;
  if (result.intent === "VIEW_BIDS" && data.bids?.length) return hi
    ? `${data.bids.some((b) => b.simulated) ? "डेमो ऑफ़र: " : "ऑफ़र: "}${data.bids.map((b) => `${b.index}, ${b.recyclerName}, ${rupees(b.amount)}, ${b.pickupAvailable ? "पिकअप उपलब्ध" : "पिकअप नहीं"}`).join("; ")}।`
    : `${data.bids.some((b) => b.simulated) ? "डेमो ऑफर: " : "ऑफर: "}${data.bids.map((b) => `${b.index}, ${b.recyclerName}, ${rupees(b.amount)}, ${b.pickupAvailable ? "पिकअप उपलब्ध" : "पिकअप नाही"}`).join("; ")}.`;
  if (result.intent === "ACCEPT_BID" && result.status === "completed") return hi
    ? `${cards[0]?.recyclerName || "रीसाइक्लर"} का ${rupees(data.amount)} का ऑफ़र स्वीकार हो गया। लॉट मैच हो गया है; भुगतान अभी बाकी है।`
    : `${cards[0]?.recyclerName || "रीसायकलर"} ची ${rupees(data.amount)} ची ऑफर स्वीकारली. लॉट जुळला आहे; पैसे अजून बाकी आहेत.`;
  if (result.intent === "CHECK_EARNINGS" && result.status === "answered") return hi
    ? `${data.simulated ? "डेमो रिकॉर्ड: " : ""}दर्ज की गई भुगतान वाली कमाई ${rupees(data.totalEarnings)} है। आज ${rupees(data.todayEarnings)}। ${data.pendingCount} भुगतान बाकी हैं।`
    : `${data.simulated ? "डेमो नोंद: " : ""}नोंदवलेली मिळालेली कमाई ${rupees(data.totalEarnings)} आहे. आज ${rupees(data.todayEarnings)}. ${data.pendingCount} देयके बाकी आहेत.`;
  if (result.intent === "CHECK_PAYMENT" && data.reference) return hi
    ? `${data.simulated ? "डेमो रिकॉर्ड: " : ""}${data.reference} का भुगतान ${data.paymentStatus === "paid" ? "दर्ज हो चुका है; यह बैंक पुष्टि नहीं है" : "बाकी है; कोई भुगतान पुष्टि दर्ज नहीं है"}।`
    : `${data.simulated ? "डेमो नोंद: " : ""}${data.reference} चे पैसे ${data.paymentStatus === "paid" ? "मिळाल्याची नोंद आहे; ही बँक पुष्टी नाही" : "बाकी आहेत; पैसे मिळाल्याची पुष्टी नाही"}.`;
  if (result.intent === "SAFETY_GUIDANCE") return (safety[language] || safety.hi)[data.material] || safety[language].default;
  if (result.status === "waiting") return hi ? "अभी कोई बोली दर्ज नहीं हुई है।" : "अजून कोणतीही बोली नोंदवली नाही.";
  if (result.status === "restricted") return hi ? "आपकी सुरक्षा के लिए फ़ोन कॉल पर ऑफ़र स्वीकार करना, कमाई और भुगतान की जानकारी उपलब्ध नहीं है, क्योंकि कॉलर आईडी नकली हो सकती है। यह काम कबाड़ी मित्र ऐप या व्हाट्सऐप पर करें।" : "तुमच्या सुरक्षिततेसाठी फोन कॉलवर ऑफर स्वीकारणे, कमाई आणि पैशांची माहिती उपलब्ध नाही, कारण कॉलर आयडी बनावट असू शकतो. हे काम कबाडी मित्र अॅप किंवा व्हॉट्सअॅपवर करा.";
  if (result.status === "unavailable") return hi ? "यह जानकारी अभी उपलब्ध नहीं है। दूसरा सामान या लॉट पूछें।" : "ही माहिती सध्या उपलब्ध नाही. दुसरे भंगार किंवा लॉट विचारा.";
  if (result.status === "error") return hi ? "यह काम पूरा नहीं हुआ। स्थिति जाँचकर फिर कोशिश करें।" : "हे काम पूर्ण झाले नाही. स्थिती तपासून पुन्हा प्रयत्न करा.";
  return result.reply || result.text || "";
}
