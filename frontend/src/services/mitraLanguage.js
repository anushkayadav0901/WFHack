const locale = { en: "en-IN", hi: "hi-IN", mr: "mr-IN" };
export const speechLocale = (language) => locale[language] || locale.en;
export const rupees = (value) => `₹${Math.round(Number(value) || 0).toLocaleString("en-IN")}`;
const sourceDate = (value, language) => value ? new Date(value).toLocaleDateString(speechLocale(language), { day: "numeric", month: "short", year: "numeric" }) : "";

export const copy = {
  en: {
    greeting: "Namaste", headline: "Your business, one conversation away.", subhead: "Ask a price, find a buyer or check your earnings. Just speak.",
    tap: "Tap to speak", listening: "I’m listening…", processing: "Checking your request…", speaking: "Speaking back…", confirm: "Your decision is needed", ready: "Ready when you are",
    online: "Connected", offline: "Offline · live actions paused", demo: "Demonstration data", real: "Connected records", voice: "Voice", text: "Dictate with Wispr Flow or type here", send: "Send", retry: "Retry request", stop: "Stop listening", replay: "Listen again", mute: "Turn sound off", unmute: "Turn sound on",
    history: "Conversation", start: "Start with a question", startHint: "Try “Mere paas paanch kilo copper wire hai. Aaj kya bhaav milega?”", confirmation: "Confirm this action", cancel: "Cancel", confirmAction: "Yes, confirm", dashboard: "Business dashboard", scanner: "Scan material", prices: "Rate board", earnings: "Earnings", recyclers: "Recyclers", support: "WhatsApp & telephone", supportOff: "Not connected in this demo", status: "Service status", micOff: "Speech recognition is unavailable here. Use Wispr Flow dictation or type your request.", ttsOff: "Spoken replies are unavailable on this device; replies remain on screen.", permission: "Microphone access was denied. Allow microphone permission in your browser settings, or use dictation/text below.", noSpeech: "I didn’t hear a clear request. Try again or use the command field.", micNetwork: "Speech recognition could not connect. Try again or use dictation/text below.", micError: "Microphone stopped. Try again or use the command field.", sendError: "The request could not reach Kabadi Mitra. Retry safely with the same request ID.", integrationOff: "Cloud AI is optional; common commands work with the keyless engine.", sample: "Simulated examples · not live market data", pickup: "Pickup available", noPickup: "No pickup", paid: "Paid in records", pending: "Payment pending", offer: "Offer", source: "Source", approximate: "Indicative value", lotReady: "Lot created", matched: "Offer accepted", simulated: "Simulated offer", limited: "Speech recognition may require internet even when this app is installed."
  },
  hi: {
    greeting: "नमस्ते", headline: "आपका कारोबार, आपकी आवाज़ में।", subhead: "भाव पूछिए, खरीदार ढूँढिए या कमाई जानिए। बस बोलिए।",
    tap: "बोलने के लिए दबाएँ", listening: "मैं सुन रहा हूँ…", processing: "आपकी बात देख रहा हूँ…", speaking: "जवाब सुना रहा हूँ…", confirm: "आपकी पुष्टि चाहिए", ready: "मैं तैयार हूँ", online: "कनेक्टेड", offline: "ऑफ़लाइन · लाइव काम रुके हैं", demo: "डेमो डेटा", real: "दर्ज जानकारी", voice: "आवाज़", text: "Wispr Flow से बोलें या यहाँ लिखें", send: "भेजें", retry: "फिर कोशिश करें", stop: "सुनना बंद करें", replay: "फिर सुनें", mute: "आवाज़ बंद करें", unmute: "आवाज़ चालू करें", history: "बातचीत", start: "अपनी बात बताइए", startHint: "जैसे: “मेरे पास पाँच किलो कॉपर वायर है, आज क्या भाव मिलेगा?”", confirmation: "इस काम की पुष्टि करें", cancel: "रद्द करें", confirmAction: "हाँ, पुष्टि करें", dashboard: "कारोबार डैशबोर्ड", scanner: "सामान स्कैन करें", prices: "भाव देखें", earnings: "कमाई", recyclers: "रीसाइक्लर", support: "व्हाट्सऐप और फ़ोन", supportOff: "डेमो में कनेक्ट नहीं", status: "सेवा की स्थिति", micOff: "इस ब्राउज़र में आवाज़ पहचान उपलब्ध नहीं है। Wispr Flow या नीचे लिखने का विकल्प चुनें।", ttsOff: "इस डिवाइस पर बोला हुआ जवाब उपलब्ध नहीं है; जवाब स्क्रीन पर दिखेगा।", permission: "माइक्रोफ़ोन की अनुमति नहीं मिली। ब्राउज़र में अनुमति दें या नीचे लिखें।", noSpeech: "बात साफ़ नहीं सुनाई दी। फिर बोलें या नीचे लिखें।", micNetwork: "आवाज़ पहचान कनेक्ट नहीं हो पाई। फिर कोशिश करें या नीचे लिखें।", micError: "माइक्रोफ़ोन बंद हो गया। फिर कोशिश करें।", sendError: "बात कबाड़ी मित्र तक नहीं पहुँची। उसी अनुरोध को सुरक्षित रूप से फिर भेजें।", integrationOff: "क्लाउड AI वैकल्पिक है; आम काम बिना कुंजी के चलते हैं।", sample: "डेमो उदाहरण · असली बाज़ार भाव नहीं", pickup: "पिकअप उपलब्ध", noPickup: "पिकअप नहीं", paid: "दर्ज भुगतान", pending: "भुगतान बाकी", offer: "ऑफ़र", source: "स्रोत", approximate: "अनुमानित मूल्य", lotReady: "लॉट बन गया", matched: "ऑफ़र स्वीकार", simulated: "डेमो ऑफ़र", limited: "ऐप इंस्टॉल हो तब भी आवाज़ पहचान के लिए इंटरनेट लग सकता है।"
  },
  mr: {
    greeting: "नमस्कार", headline: "तुमचा व्यवसाय, तुमच्या आवाजात।", subhead: "भाव विचारा, खरेदीदार शोधा किंवा कमाई तपासा. फक्त बोला.",
    tap: "बोलण्यासाठी दाबा", listening: "मी ऐकत आहे…", processing: "तुमची विनंती तपासत आहे…", speaking: "उत्तर सांगत आहे…", confirm: "तुमची पुष्टी हवी", ready: "मी तयार आहे", online: "जोडलेले", offline: "ऑफ़लाइन · थेट कामे थांबली", demo: "डेमो माहिती", real: "नोंदवलेली माहिती", voice: "आवाज", text: "Wispr Flow ने बोला किंवा येथे लिहा", send: "पाठवा", retry: "पुन्हा प्रयत्न", stop: "ऐकणे थांबवा", replay: "पुन्हा ऐका", mute: "आवाज बंद करा", unmute: "आवाज सुरू करा", history: "संभाषण", start: "तुमचा प्रश्न विचारा", startHint: "उदा.: “माझ्याकडे पाच किलो तांबे आहे, काय भाव?”", confirmation: "या कामाची पुष्टी करा", cancel: "रद्द करा", confirmAction: "हो, पुष्टी करा", dashboard: "व्यवसाय डॅशबोर्ड", scanner: "सामान स्कॅन करा", prices: "भाव पाहा", earnings: "कमाई", recyclers: "रीसायकलर", support: "व्हॉट्सअॅप आणि फोन", supportOff: "डेमोमध्ये जोडलेले नाही", status: "सेवेची स्थिती", micOff: "या ब्राउझरमध्ये आवाज ओळख उपलब्ध नाही. Wispr Flow किंवा खाली लिहिण्याचा पर्याय वापरा.", ttsOff: "या डिव्हाइसवर बोललेले उत्तर उपलब्ध नाही; उत्तर स्क्रीनवर दिसेल.", permission: "मायक्रोफोनची परवानगी मिळाली नाही. ब्राउझरमध्ये परवानगी द्या किंवा खाली लिहा.", noSpeech: "विनंती स्पष्ट ऐकू आली नाही. पुन्हा बोला किंवा खाली लिहा.", micNetwork: "आवाज ओळख जोडता आली नाही. पुन्हा प्रयत्न करा किंवा खाली लिहा.", micError: "मायक्रोफोन थांबला. पुन्हा प्रयत्न करा.", sendError: "विनंती कबाडी मित्रापर्यंत पोहोचली नाही. तीच विनंती सुरक्षितपणे पुन्हा पाठवा.", integrationOff: "क्लाउड AI ऐच्छिक आहे; सामान्य कामे कुंजीशिवाय चालतात.", sample: "डेमो उदाहरणे · थेट बाजारभाव नाही", pickup: "पिकअप उपलब्ध", noPickup: "पिकअप नाही", paid: "नोंदवलेले पैसे", pending: "पैसे बाकी", offer: "ऑफर", source: "स्रोत", approximate: "अंदाजे मूल्य", lotReady: "लॉट तयार", matched: "ऑफर स्वीकारली", simulated: "डेमो ऑफर", limited: "अॅप इंस्टॉल असले तरी आवाज ओळखण्यासाठी इंटरनेट लागू शकते."
  }
};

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
  if (result.status === "unavailable") return hi ? "यह जानकारी अभी उपलब्ध नहीं है। दूसरा सामान या लॉट पूछें।" : "ही माहिती सध्या उपलब्ध नाही. दुसरे भंगार किंवा लॉट विचारा.";
  if (result.status === "error") return hi ? "यह काम पूरा नहीं हुआ। स्थिति जाँचकर फिर कोशिश करें।" : "हे काम पूर्ण झाले नाही. स्थिती तपासून पुन्हा प्रयत्न करा.";
  return result.reply || result.text || "";
}
