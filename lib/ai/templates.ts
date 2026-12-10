import {
  LANGS,
  ReasonCode,
  type CashflowProfile,
  type Explanation,
  type ExplanationReason,
  type Lang,
  type NextStep,
  type ScoreBand,
} from "@/lib/contracts";

export interface ReasonTemplateEntry {
  plain_text: string;
  step: NextStep;
}

export type ReasonTemplateMatrix = Record<
  ReasonCode,
  Record<Lang, ReasonTemplateEntry>
>;

export const DISCLAIMERS: Record<Lang, string> = {
  en: "Indicative cash-flow readiness summary only (synthetic demo data). This is not a credit bureau score, loan offer, or approval promise. Final credit decisions are made by a bank or NBFC officer.",
  hi: "यह केवल नकदी प्रवाह की स्थिति का एक अनुमानित सारांश है (सिंथेटिक डेमो डेटा)। यह कोई क्रेडिट ब्यूरो स्कोर या लोन देने का वादा नहीं है। अंतिम निर्णय बैंक या एनबीएफसी अधिकारी लेते हैं।",
  or: "ଏହା କେବଳ ନଗଦ ପ୍ରବାହ ପ୍ରସ୍ତୁତିର ଏକ ସୂଚନାମୂଳକ ସାରାଂଶ (ସିନ୍ଥେଟିକ୍ ଡେମୋ ଡାଟା)। ଏହା କୌଣସି କ୍ରେଡିଟ୍ ବ୍ୟୁରୋ ସ୍କୋର କିମ୍ବା ଋଣ ପ୍ରତିଶ୍ରୁତି ନୁହେଁ। ଅନ୍ତିମ ନିଷ୍ପତ୍ତି ବ୍ୟାଙ୍କ କିମ୍ବା ଏନବିଏଫସି ଅଧିକାରୀ ନିଅନ୍ତି।",
};

const BAND_LABELS: Record<ScoreBand, Record<Lang, string>> = {
  EARLY: {
    en: "Early Stage",
    hi: "शुरुआती स्तर",
    or: "ପ୍ରାରମ୍ଭିକ ସ୍ତର",
  },
  BUILDING: {
    en: "Building",
    hi: "सुधार की ओर",
    or: "ଗଠନ ସ୍ତର",
  },
  READY: {
    en: "Ready",
    hi: "तैयार",
    or: "ପ୍ରସ୍ତୁତ",
  },
  STRONG: {
    en: "Strong",
    hi: "मजबूत",
    or: "ଦୃଢ଼",
  },
};

export const REASON_TEMPLATES: ReasonTemplateMatrix = {
  [ReasonCode.NO_CREDIT_HISTORY]: {
    en: {
      plain_text:
        "You do not have a past bank loan record yet. Regular UPI and bill records help show how you manage money.",
      step: {
        id: "step_no_credit_history",
        title: "Keep daily shop payments on UPI",
        why: "Digital payment records build proof of regular income even without a past loan.",
        effort: "low",
      },
    },
    hi: {
      plain_text:
        "आपके पास अभी पिछले बैंक लोन का रिकॉर्ड नहीं है। नियमित यूपीआई और बिल भुगतान से आपकी आय का प्रमाण बनता है।",
      step: {
        id: "step_no_credit_history",
        title: "दैनिक लेनदेन यूपीआई से करें",
        why: "डिजिटल लेनदेन का रिकॉर्ड बिना पुराने लोन के भी आपकी नियमित कमाई दिखाता है।",
        effort: "low",
      },
    },
    or: {
      plain_text:
        "ଆପଣଙ୍କର ପୂର୍ବ ବ୍ୟାଙ୍କ ଋଣ ରେକର୍ଡ ଏପର୍ଯ୍ୟନ୍ତ ନାହିଁ। ନିୟମିତ ୟୁପିଆଇ ଏବଂ ବିଲ୍ ପୈଠ ଆପଣଙ୍କ ଆୟ ପରିଚାଳନା ଦେଖାଇଥାଏ।",
      step: {
        id: "step_no_credit_history",
        title: "ଦୈନିକ କାରବାର ୟୁପିଆଇରେ କରନ୍ତୁ",
        why: "ଡିଜିଟାଲ୍ ପୈଠ ରେକର୍ଡ ପୁରୁଣା ଋଣ ନଥିଲେ ମଧ୍ୟ ନିୟମିତ ଆୟର ପ୍ରମାଣ ଦିଏ।",
        effort: "low",
      },
    },
  },

  [ReasonCode.THIN_FILE]: {
    en: {
      plain_text:
        "Only a short money history is available so far. A few more months of steady entries will make your profile clearer.",
      step: {
        id: "step_thin_file",
        title: "Share 3 to 6 months of bank or UPI records",
        why: "More months of real inflows help officers understand your business rhythm.",
        effort: "medium",
      },
    },
    hi: {
      plain_text:
        "अभी आपके खाते का केवल छोटा इतिहास उपलब्ध है। कुछ और महीनों के नियमित लेनदेन से आपकी प्रोफाइल मजबूत दिखेगी।",
      step: {
        id: "step_thin_file",
        title: "3 से 6 महीने का बैंक या यूपीआई रिकॉर्ड जोड़ें",
        why: "अधिक महीनों का डेटा अधिकारी को आपकी नियमित कमाई समझने में मदद करता है।",
        effort: "medium",
      },
    },
    or: {
      plain_text:
        "ବର୍ତ୍ତମାନ କେବଳ ଅଳ୍ପ ସମୟର ଆର୍ଥିକ ତଥ୍ୟ ଉପଲବ୍ଧ ଅଛି। ଆଉ କିଛି ମାସର ନିୟମିତ କାରବାର ଆପଣଙ୍କ ପ୍ରୋଫାଇଲକୁ ସ୍ପଷ୍ଟ କରିବ।",
      step: {
        id: "step_thin_file",
        title: "୩ ରୁ ୬ ମାସର ବ୍ୟାଙ୍କ ବା ୟୁପିଆଇ ତଥ୍ୟ ଦିଅନ୍ତୁ",
        why: "ଅଧିକ ମାସର ତଥ୍ୟ ଅଧିକାରୀଙ୍କୁ ଆପଣଙ୍କ ବ୍ୟବସାୟର ଧାରା ବୁଝିବାରେ ସାହାଯ୍ୟ କରେ।",
        effort: "medium",
      },
    },
  },

  [ReasonCode.LOW_INCOME_STABILITY]: {
    en: {
      plain_text:
        "Your monthly money coming in goes up and down a lot. Receiving payments in one main account helps show steady earnings.",
      step: {
        id: "step_low_income_stability",
        title: "Collect customer payments in one main account",
        why: "Putting all sales in one place makes weekly and monthly income easier to verify.",
        effort: "low",
      },
    },
    hi: {
      plain_text:
        "आपकी मासिक कमाई में काफी उतार-चढ़ाव दिखता है। सभी ग्राहकों से पैसा एक ही मुख्य खाते में लेने से स्थिरता दिखती है।",
      step: {
        id: "step_low_income_stability",
        title: "सभी कमाई एक मुख्य खाते में लें",
        why: "एक ही खाते में बिक्री आने से आपकी नियमित आमदनी साफ दिखती है।",
        effort: "low",
      },
    },
    or: {
      plain_text:
        "ଆପଣଙ୍କ ମାସିକ ଆୟରେ ବହୁତ ଉତ୍ଥାନ-ପତନ ଦେଖାଯାଉଛି। ଗୋଟିଏ ମୁଖ୍ୟ ଖାତାରେ ପୈଠ ନେଲେ ସ୍ଥିର ଆୟ ଦେଖାଯିବ।",
      step: {
        id: "step_low_income_stability",
        title: "ସମସ୍ତ ବିକ୍ରି ଟଙ୍କା ଗୋଟିଏ ଖାତାରେ ନିଅନ୍ତୁ",
        why: "ଗୋଟିଏ ଖାତାରେ ଆୟ ରହିଲେ ସାପ୍ତାହିକ ଓ ମାସିକ ରୋଜଗାର ସହଜରେ ଯାଞ୍ଚ ହୁଏ।",
        effort: "low",
      },
    },
  },

  [ReasonCode.HIGH_OUTFLOW_RATIO]: {
    en: {
      plain_text:
        "Most of the money coming in is spent quickly. Keeping a small buffer at month-end shows you can handle repayments comfortably.",
      step: {
        id: "step_high_outflow_ratio",
        title: "Keep 10% of weekly sales as balance",
        why: "Leaving a small cushion in the account shows room to pay monthly instalments.",
        effort: "medium",
      },
    },
    hi: {
      plain_text:
        "खाते में आने वाला ज्यादातर पैसा जल्दी खर्च हो जाता है। महीने के अंत में थोड़ा पैसा बचाने से किस्त चुकाने की क्षमता दिखती है।",
      step: {
        id: "step_high_outflow_ratio",
        title: "साप्ताहिक कमाई का छोटा हिस्सा खाते में बचाएं",
        why: "खाते में कुछ शेष रहने से यह भरोसा बनता है कि आप समय पर किस्त भर सकते हैं।",
        effort: "medium",
      },
    },
    or: {
      plain_text:
        "ଖାତାକୁ ଆସୁଥିବା ଅଧିକାଂଶ ଟଙ୍କା ଶୀଘ୍ର ଖର୍ଚ୍ଚ ହୋଇଯାଉଛି। ମାସ ଶେଷରେ ଅଳ୍ପ ବଳକା ରଖିଲେ କିସ୍ତି ଦେବା କ୍ଷମତା ଦେଖାଯାଏ।",
      step: {
        id: "step_high_outflow_ratio",
        title: "ସାପ୍ତାହିକ ଆୟର ଅଳ୍ପ ଅଂଶ ଖାତାରେ ରଖନ୍ତୁ",
        why: "ଖାତାରେ କିଛି ବଳକା ଟଙ୍କା ରହିଲେ ମାସିକ କିସ୍ତି ପରିଶୋଧ ସହଜ ହେବ ବୋଲି ଜଣାପଡ଼େ।",
        effort: "medium",
      },
    },
  },

  [ReasonCode.IRREGULAR_SAVINGS]: {
    en: {
      plain_text:
        "Savings deposits happen only some months. Even putting aside a small fixed amount every week builds strong trust.",
      step: {
        id: "step_irregular_savings",
        title: "Set aside a small fixed weekly saving",
        why: "Consistent small savings matter more than occasional large deposits.",
        effort: "medium",
      },
    },
    hi: {
      plain_text:
        "बचत हर महीने नियमित नहीं हो पा रही है। हर हफ्ते थोड़ा-थोड़ा पैसा अलग रखने से भी अच्छा भरोसा बनता है।",
      step: {
        id: "step_irregular_savings",
        title: "हर हफ्ते थोड़ी निश्चित बचत अलग रखें",
        why: "कभी-कभार बड़ी रकम से ज्यादा नियमित छोटी बचत भरोसेमंद मानी जाती है।",
        effort: "medium",
      },
    },
    or: {
      plain_text:
        "ସଞ୍ଚୟ ପ୍ରତି ମାସରେ ନିୟମିତ ହେଉନାହିଁ। ପ୍ରତି ସପ୍ତାହରେ ଅଳ୍ପ ନିର୍ଦ୍ଦିଷ୍ଟ ଟଙ୍କା ସଞ୍ଚୟ କଲେ ମଧ୍ୟ ଭଲ ବିଶ୍ୱାସ ଗଠନ ହୁଏ।",
      step: {
        id: "step_irregular_savings",
        title: "ପ୍ରତି ସପ୍ତାହରେ ଅଳ୍ପ ନିୟମିତ ସଞ୍ଚୟ କରନ୍ତୁ",
        why: "ମଝିରେ ମଝିରେ ବଡ଼ ଜମା ଅପେକ୍ଷା ନିୟମିତ ଛୋଟ ସଞ୍ଚୟ ଅଧିକ ଭରସାଯୋଗ୍ୟ।",
        effort: "medium",
      },
    },
  },

  [ReasonCode.MISSED_BILL_PAYMENTS]: {
    en: {
      plain_text:
        "Some electricity, phone, or supplier bills were paid late. Paying utility bills before the due date improves your readiness quickly.",
      step: {
        id: "step_missed_bill_payments",
        title: "Pay electricity and phone bills on time",
        why: "Three months of on-time utility bills show reliable repayment habits.",
        effort: "low",
      },
    },
    hi: {
      plain_text:
        "बिजली, फोन या दुकान के कुछ बिल समय से देर से चुकाए गए हैं। समय पर बिल भरने से आपकी तैयारी जल्दी बेहतर होती है।",
      step: {
        id: "step_missed_bill_payments",
        title: "बिजली और फोन का बिल समय पर भरें",
        why: "लगातार 3 महीने समय पर बिल भरने से नियमित भुगतान की अच्छी आदत दिखती है।",
        effort: "low",
      },
    },
    or: {
      plain_text:
        "କିଛି ବିଜୁଳି, ଫୋନ୍ କିମ୍ବା ଦୋକାନ ବିଲ୍ ବିଳମ୍ବରେ ପୈଠ ହୋଇଛି। ନିର୍ଦ୍ଦିଷ୍ଟ ତାରିଖ ପୂର୍ବରୁ ବିଲ୍ ଦେଲେ ପ୍ରସ୍ତୁତି ଶୀଘ୍ର ଉନ୍ନତ ହୁଏ।",
      step: {
        id: "step_missed_bill_payments",
        title: "ବିଜୁଳି ଓ ଫୋନ୍ ବିଲ୍ ସମୟସୀମା ଭିତରେ ଦିଅନ୍ତୁ",
        why: "ଲଗାତାର ୩ ମାସ ସମୟରେ ବିଲ୍ ଦେଲେ ନିୟମିତ ପରିଶୋଧ ଅଭ୍ୟାସ ଦେଖାଯାଏ।",
        effort: "low",
      },
    },
  },

  [ReasonCode.LOW_TXN_DIVERSITY]: {
    en: {
      plain_text:
        "Your records show very few regular customers or bill types. Accepting digital payments from more daily buyers strengthens your cash-flow picture.",
      step: {
        id: "step_low_txn_diversity",
        title: "Use one QR code for daily customer sales",
        why: "Frequent small payments from many customers show an active, healthy business.",
        effort: "low",
      },
    },
    hi: {
      plain_text:
        "आपके खाते में बहुत कम प्रकार के लेनदेन या ग्राहक दिख रहे हैं। रोजाना अधिक ग्राहकों से क्यूआर पर भुगतान लेने से रिकॉर्ड मजबूत होता है।",
      step: {
        id: "step_low_txn_diversity",
        title: "दुकान पर रोजाना बिक्री के लिए क्यूआर कोड रखें",
        why: "अलग-अलग ग्राहकों से छोटे-छोटे नियमित भुगतान चलते हुए व्यवसाय का प्रमाण देते हैं।",
        effort: "low",
      },
    },
    or: {
      plain_text:
        "ଆପଣଙ୍କ ଖାତାରେ ବହୁତ କମ୍ ପ୍ରକାରର କାରବାର ଦେଖାଯାଉଛି। ଅଧିକ ଗ୍ରାହକଙ୍କଠାରୁ ଡିଜିଟାଲ୍ ପୈଠ ନେଲେ ବ୍ୟବସାୟିକ ସ୍ଥିତି ଦୃଢ଼ ଦେଖାଯିବ।",
      step: {
        id: "step_low_txn_diversity",
        title: "ଦୋକାନ ବିକ୍ରି ପାଇଁ ଗୋଟିଏ କ୍ୟୁଆର କୋଡ୍ ବ୍ୟବହାର କରନ୍ତୁ",
        why: "ଅନେକ ଗ୍ରାହକଙ୍କଠାରୁ ଛୋଟ ନିୟମିତ ପୈଠ ସକ୍ରିୟ ବ୍ୟବସାୟର ପ୍ରମାଣ ଦିଏ।",
        effort: "low",
      },
    },
  },

  [ReasonCode.INSUFFICIENT_DATA]: {
    en: {
      plain_text:
        "We do not have enough verified records yet to make a full reading. Please connect more sources or ask a field officer to review your papers.",
      step: {
        id: "step_insufficient_data",
        title: "Connect bill or ledger records, or talk to an officer",
        why: "Adding one more data source or paper register helps complete your review.",
        effort: "medium",
      },
    },
    hi: {
      plain_text:
        "पूरी जांच करने के लिए अभी पर्याप्त डेटा उपलब्ध नहीं है। कृपया अधिक रिकॉर्ड जोड़ें या सहायता अधिकारी से बात करें।",
      step: {
        id: "step_insufficient_data",
        title: "बिल या खाता बही जोड़ें या अधिकारी से मिलें",
        why: "एक अतिरिक्त रिकॉर्ड या बहीखाता जोड़ने से आपकी जांच पूरी हो सकती है।",
        effort: "medium",
      },
    },
    or: {
      plain_text:
        "ସମ୍ପୂର୍ଣ୍ଣ ଯାଞ୍ଚ ପାଇଁ ଏପର୍ଯ୍ୟନ୍ତ ଯଥେଷ୍ଟ ତଥ୍ୟ ନାହିଁ। ଦୟାକରି ଅଧିକ ତଥ୍ୟ ଯୋଡ଼ନ୍ତୁ କିମ୍ବା ଅଧିକାରୀଙ୍କ ସହ ଯୋଗାଯୋଗ କରନ୍ତୁ।",
      step: {
        id: "step_insufficient_data",
        title: "ବିଲ୍ ବା ଖାତା ତଥ୍ୟ ଯୋଡ଼ନ୍ତୁ ବା ଅଧିକାରୀଙ୍କୁ ଦେଖାନ୍ତୁ",
        why: "ଆଉ ଗୋଟିଏ ତଥ୍ୟ ଉତ୍ସ ଯୋଡ଼ିଲେ ଆପଣଙ୍କ ସମୀକ୍ଷା ସମ୍ପୂର୍ଣ୍ଣ ହୋଇପାରିବ।",
        effort: "medium",
      },
    },
  },

  [ReasonCode.HIGH_UTILISATION]: {
    en: {
      plain_text:
        "Existing credit limits or supplier dues are heavily used right now. Paying down part of what you owe lowers monthly pressure.",
      step: {
        id: "step_high_utilisation",
        title: "Reduce current credit or supplier dues step by step",
        why: "Keeping borrowed money below half of your limit makes future applications stronger.",
        effort: "high",
      },
    },
    hi: {
      plain_text:
        "मौजूदा उधार या सप्लायर बकाया आपकी क्षमता के मुकाबले काफी ज्यादा है। पुराना बकाया थोड़ा कम करने से मासिक बोझ घटता है।",
      step: {
        id: "step_high_utilisation",
        title: "मौजूदा उधार या बकाया धीरे-धीरे कम करें",
        why: "बकाया कम रखने से आगे नए ऋण के लिए आपकी स्थिति बेहतर होती है।",
        effort: "high",
      },
    },
    or: {
      plain_text:
        "ବର୍ତ୍ତମାନର ଋଣ ସୀମା କିମ୍ବା ଯୋଗାଣକାରୀ ବାକି ବହୁତ ଅଧିକ ବ୍ୟବହାର ହେଉଛି। କିଛି ବାକି ପରିଶୋଧ କଲେ ମାସିକ ଚାପ କମିବ।",
      step: {
        id: "step_high_utilisation",
        title: "ବର୍ତ୍ତମାନର ବାକି ଧୀରେ ଧୀରେ କମାନ୍ତୁ",
        why: "ବ୍ୟବହୃତ ଋଣ ସୀମା କମ୍ ରଖିଲେ ଆଗାମୀ ଆବେଦନ ଅଧିକ ଦୃଢ଼ ହୁଏ।",
        effort: "high",
      },
    },
  },

  [ReasonCode.MANY_ENQUIRIES]: {
    en: {
      plain_text:
        "Several loan checks were made recently in a short time. Waiting a little before applying at many places keeps your record calm.",
      step: {
        id: "step_many_enquiries",
        title: "Apply through one trusted lender at a time",
        why: "Spacing out applications avoids looking urgent to lenders.",
        effort: "low",
      },
    },
    hi: {
      plain_text:
        "हाल ही में कम समय में कई बार लोन की जांच की गई है। एक बार में एक ही जगह आवेदन करने से रिकॉर्ड बेहतर रहता है।",
      step: {
        id: "step_many_enquiries",
        title: "एक समय में एक ही विश्वसनीय संस्था में आवेदन करें",
        why: "कम समय में कई आवेदन करने से बचने पर आपकी प्रोफाइल संतुलित दिखती है।",
        effort: "low",
      },
    },
    or: {
      plain_text:
        "ନିକଟରେ ଅଳ୍ପ ସମୟ ମଧ୍ୟରେ ଅନେକ ଋଣ ଯାଞ୍ଚ କରାଯାଇଛି। ଏକାବେଳେ ଗୋଟିଏ ସ୍ଥାନରେ ଆବେଦନ କଲେ ରେକର୍ଡ ଭଲ ରହେ।",
      step: {
        id: "step_many_enquiries",
        title: "ଏକ ସମୟରେ ଗୋଟିଏ ବିଶ୍ୱସ୍ତ ସଂସ୍ଥାରେ ଆବେଦନ କରନ୍ତୁ",
        why: "ବାରମ୍ବାର ଆବେଦନ କମାଇଲେ ଋଣଦାତାଙ୍କ ନିକଟରେ ଭଲ ଧାରଣା ରହେ।",
        effort: "low",
      },
    },
  },
};

function buildIntroSentence(profile: CashflowProfile, lang: Lang): string {
  const bandLabel = profile.band ? BAND_LABELS[profile.band][lang] : null;
  const scorePart =
    profile.score !== null && profile.dataSufficient ? `${profile.score}/100` : null;

  if (lang === "hi") {
    if (!profile.dataSufficient || !bandLabel || !scorePart) {
      return "आपकी नकदी प्रवाह जानकारी अभी अधूरी है, इसलिए एक अधिकारी आपकी मदद कर सकता है।";
    }
    return `आपका नकदी प्रवाह तैयारी स्तर "${bandLabel}" (${scorePart}) है। नीचे इसके मुख्य कारण आसान भाषा में दिए गए हैं।`;
  }

  if (lang === "or") {
    if (!profile.dataSufficient || !bandLabel || !scorePart) {
      return "ଆପଣଙ୍କ ନଗଦ ପ୍ରବାହ ତଥ୍ୟ ଏପର୍ଯ୍ୟନ୍ତ ସମ୍ପୂର୍ଣ୍ଣ ନୁହେଁ, ତେଣୁ ଜଣେ ଅଧିକାରୀ ଆପଣଙ୍କୁ ସାହାଯ୍ୟ କରିପାରିବେ।";
    }
    return `ଆପଣଙ୍କ ନଗଦ ପ୍ରବାହ ପ୍ରସ୍ତୁତି ସ୍ତର "${bandLabel}" (${scorePart}) ଅଟେ। ଏହାର ମୁଖ୍ୟ କାରଣଗୁଡ଼ିକ ତଳେ ସରଳ ଭାଷାରେ ଦିଆଯାଇଛି।`;
  }

  if (!profile.dataSufficient || !bandLabel || !scorePart) {
    return "Your cash-flow records are not complete yet, so a human officer can review your details with you.";
  }
  return `Your cash-flow readiness is in the "${bandLabel}" band (${scorePart}). Here is what shaped this reading in simple terms.`;
}

function buildQueryNote(lang: Lang, userQuery?: string): string {
  if (!userQuery || !userQuery.trim()) return "";
  if (lang === "hi") {
    return " आपके सवाल के अनुसार ऊपर दिए गए कदम आपके लिए सबसे उपयोगी हैं।";
  }
  if (lang === "or") {
    return " ଆପଣଙ୍କ ପ୍ରଶ୍ନ ଅନୁଯାୟୀ ଉପରେ ଦିଆଯାଇଥିବା ପଦକ୍ଷେପଗୁଡ଼ିକ ସବୁଠାରୁ ଉପଯୋଗୀ ହେବ।";
  }
  return " The steps below address what you can focus on next based on your question.";
}

function buildSmsSummary(
  profile: CashflowProfile,
  lang: Lang,
  reasons: ExplanationReason[],
  steps: NextStep[]
): string {
  const band = profile.band ? BAND_LABELS[profile.band][lang] : "";
  const scoreTxt =
    profile.score !== null && profile.dataSufficient ? `${profile.score}/100` : "";
  const firstReason = reasons[0]?.plain_text ?? "";
  const firstStep = steps[0]?.title ?? "";

  let raw: string;
  if (lang === "hi") {
    raw = `CreditSetu${band ? ` (${band}${scoreTxt ? ` ${scoreTxt}` : ""})` : ""}: ${firstReason} अगला कदम: ${firstStep}`;
  } else if (lang === "or") {
    raw = `CreditSetu${band ? ` (${band}${scoreTxt ? ` ${scoreTxt}` : ""})` : ""}: ${firstReason} ପରବର୍ତ୍ତୀ ପଦକ୍ଷେପ: ${firstStep}`;
  } else {
    raw = `CreditSetu${band ? ` (${band}${scoreTxt ? ` ${scoreTxt}` : ""})` : ""}: ${firstReason} Next: ${firstStep}`;
  }

  if (raw.length <= 300) return raw;
  return `${raw.slice(0, 297).trimEnd()}...`;
}

/**
 * Builds a deterministic, Class-6 plain-language Explanation from the
 * CashflowProfile using the verified multilingual template matrix.
 */
export function buildTemplateExplanation(
  profile: CashflowProfile,
  lang: Lang,
  userQuery?: string
): Explanation {
  const safeLang: Lang = LANGS.includes(lang) ? lang : "en";
  const reasonCodes =
    profile.reasons.length > 0
      ? profile.reasons.map((r) => r.code).slice(0, 8)
      : [
          profile.dataSufficient
            ? ReasonCode.NO_CREDIT_HISTORY
            : ReasonCode.INSUFFICIENT_DATA,
        ];

  const reasons: ExplanationReason[] = [];
  const nextSteps: NextStep[] = [];
  const seenStepIds = new Set<string>();

  for (const code of reasonCodes) {
    const entry =
      REASON_TEMPLATES[code]?.[safeLang] ??
      REASON_TEMPLATES[ReasonCode.INSUFFICIENT_DATA][safeLang];

    reasons.push({
      code,
      plain_text: entry.plain_text,
    });

    if (!seenStepIds.has(entry.step.id) && nextSteps.length < 6) {
      seenStepIds.add(entry.step.id);
      nextSteps.push(entry.step);
    }
  }

  const intro = buildIntroSentence(profile, safeLang);
  const topDetail = reasons
    .slice(0, 2)
    .map((r) => r.plain_text)
    .join(" ");
  const queryNote = buildQueryNote(safeLang, userQuery);
  const fullExplanation = `${intro} ${topDetail}${queryNote}`.slice(0, 1600);

  const confidence = !profile.dataSufficient
    ? 0.55
    : profile.degraded
      ? 0.65
      : 0.82;
  const needsHuman = !profile.dataSufficient || confidence < 0.7;

  return {
    explanation: fullExplanation,
    reasons,
    next_steps: nextSteps,
    confidence,
    needs_human: needsHuman,
    language: safeLang,
    tier: "template",
    smsSummary: buildSmsSummary(profile, safeLang, reasons, nextSteps),
    disclaimer: DISCLAIMERS[safeLang],
    synthetic: true,
  };
}
