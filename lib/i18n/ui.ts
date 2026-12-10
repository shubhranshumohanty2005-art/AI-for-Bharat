import type { Lang, SimulateFailureMode } from "@/lib/contracts";
import {
  formatSmsSummary,
  getBandLabel,
  getReasonLabel,
  getStatusLabel,
  getSyncLabel,
  t,
} from "@/lib/i18n";

export interface UiLocaleExtras {
  syntheticBadge: string;
  syntheticDisclaimer: string;
  navTimeline: string;
  navBackToJourney: string;
  navWithdrawConsent: string;
  languageButtons: Record<Lang, string>;
  stepLabel: string;
  syncRetry: string;
  syncSimulateOffline: string;
  syncGoOnline: string;
  assisted: {
    bannerPrefix: string;
    centrePrefix: string;
    entryTitle: string;
    entryDesc: string;
    openButton: string;
    helperIdPlaceholder: string;
    centreCodePlaceholder: string;
    startButton: string;
    cancelButton: string;
    validationError: string;
  };
  welcome: {
    choosePersona: string;
    f5DrillTag: string;
    simulateAiLabel: string;
    simulateOptions: Record<SimulateFailureMode, string>;
    phoneLoginTitle: string;
    phoneLabel: string;
    phonePlaceholder: string;
    sendOtp: string;
    otpLabel: string;
    otpHint: string;
    verifyAndContinue: string;
    quickDemoLogin: string;
    loggedInAs: string;
    continueToConsent: string;
    invalidPhone: string;
    invalidOtp: string;
  };
  consent: {
    retentionAuditSuffix: string;
    validityTitle: string;
    validityRange: string;
    scopesTitle: string;
  };
  sayIt: {
    micIdleHint: string;
    simulateSpeechFail: string;
    examplesTitle: string;
    examples: string[];
    submitButton: string;
    emptyQueryError: string;
    loadingProfile: string;
    recording: string;
    stopAndTranscribe: string;
  };
  checkIt: {
    title: string;
    subtitle: string;
    humanReviewTitle: string;
    humanReviewBody: string;
    tierLabel: string;
    confidenceLabel: string;
    seeResultButton: string;
    backToSayIt: string;
  };
  result: {
    title: string;
    readinessTitle: string;
    scoreUnavailable: string;
    outOf100: string;
    partialConsentNotice: string;
    reasonsTitle: string;
    schemesTitle: string;
    mayBeEligible: string;
    notYetEligible: string;
    criteriaMet: string;
    criteriaMissing: string;
    checklistTitle: string;
    effortLabels: { low: string; medium: string; high: string };
    smsTitle: string;
    smsCharsLabel: string;
    copySms: string;
    copiedSms: string;
    sendToOfficerTitle: string;
    lenderLabel: string;
    sendItButton: string;
  };
  timeline: {
    title: string;
    subtitle: string;
    emptyTitle: string;
    emptyBody: string;
    startJourney: string;
    officerReasonTitle: string;
    officerIdLabel: string;
    decidedAtLabel: string;
    stageLabels: {
      submitted: string;
      consentRecorded: string;
      profileBuilt: string;
      explained: string;
      sentToOfficer: string;
      decision: string;
    };
  };
  withdraw: {
    buttonLabel: string;
    startFreshButton: string;
  };
  errors: {
    genericTitle: string;
    retryButton: string;
  };
}

const UI_EXTRAS: Record<Lang, UiLocaleExtras> = {
  en: {
    syntheticBadge: "SYNTHETIC DATA",
    syntheticDisclaimer: "Illustrative Cash-Flow Readiness — NOT a real CIBIL score",
    navTimeline: "Status Timeline",
    navBackToJourney: "Back to Guided Journey",
    navWithdrawConsent: "Withdraw Consent",
    languageButtons: { en: "English", hi: "हिन्दी", or: "ଓଡ଼ିଆ" },
    stepLabel: "Step",
    syncRetry: "Retry",
    syncSimulateOffline: "Test Offline",
    syncGoOnline: "Go Online",
    assisted: {
      bannerPrefix: "Assisted by",
      centrePrefix: "Centre",
      entryTitle: "CSC / Family Helper Mode",
      entryDesc:
        "Helping someone check their readiness? Enter your Helper ID and confirm their permission.",
      openButton: "CSC / Family Helper",
      helperIdPlaceholder: "e.g. CSC-OD-104",
      centreCodePlaceholder: "e.g. OD-CTC-104",
      startButton: "Start Assisted Session",
      cancelButton: "Cancel",
      validationError:
        "Please enter a Helper ID (min 3 characters), centre code, and tick the consent box.",
    },
    welcome: {
      choosePersona: "2. Choose a synthetic borrower profile (8 personas)",
      f5DrillTag: "F5 Drill: Insufficient / contradictory data",
      simulateAiLabel: "Dev Failure Drill (AI Fallback Simulation)",
      simulateOptions: {
        none: "Normal (Groq -> NVIDIA -> Template)",
        groq_fail: "Simulate Groq Fail (groq_fail -> NVIDIA)",
        nvidia_fail: "Simulate NVIDIA Fail (nvidia_fail)",
        both_fail: "Simulate Both AI Fail (both_fail -> Template)",
      },
      phoneLoginTitle: "3. Phone & OTP Sign-In (Demo Mode)",
      phoneLabel: "10-digit Mobile Number",
      phonePlaceholder: "9876543210",
      sendOtp: "Send OTP",
      otpLabel: "Enter 6-digit OTP",
      otpHint: "Sign in with your Firebase Email & Password",
      verifyAndContinue: "Verify & Continue",
      quickDemoLogin: "Quick Demo Sign-In (Skip OTP)",
      loggedInAs: "Signed in",
      continueToConsent: "Continue to Data Consent",
      invalidPhone: "Please enter a valid 10-digit mobile number.",
      invalidOtp: "Please enter a valid email and password (min 6 characters).",
    },
    consent: {
      retentionAuditSuffix: "Masked safety audit record kept for 1 year.",
      validityTitle: "Consent Validity Window",
      validityRange: "Valid for 90 days",
      scopesTitle: "Choose what to share",
    },
    sayIt: {
      micIdleHint: "Tap mic to speak (English, Hindi, or Odia)",
      simulateSpeechFail: "Test voice fallback",
      examplesTitle: "Tap a sample question",
      examples: [
        "Why was my loan rejected?",
        "How can I improve my cash-flow readiness?",
        "Which government schemes may fit me?",
      ],
      submitButton: "Check my readiness",
      emptyQueryError: "Please speak, type, or tap a sample question first.",
      loadingProfile: "Reading approved sources and preparing simple explanation...",
      recording: "Recording audio...",
      stopAndTranscribe: "Stop & Transcribe",
    },
    checkIt: {
      title: "Check it — Simple Explanation",
      subtitle: "Written in everyday words. Tap Listen to hear it read aloud.",
      humanReviewTitle: "A human officer will review this",
      humanReviewBody:
        "Some information is missing or our confidence is low. We will not guess — a trained loan officer will check your case carefully.",
      tierLabel: "Explanation source",
      confidenceLabel: "Confidence",
      seeResultButton: "See Readiness & Next Steps",
      backToSayIt: "Ask another question",
    },
    result: {
      title: "Your Cash-Flow Readiness & Plan",
      readinessTitle: "Cash-Flow Readiness",
      scoreUnavailable: "Insufficient Data",
      outOf100: "out of 100",
      partialConsentNotice:
        "Based on fewer sources — turning on more sources can give a fuller view.",
      reasonsTitle: "Key signals found",
      schemesTitle: "Government & Micro-Credit Schemes",
      mayBeEligible: "May be eligible",
      notYetEligible: "Criteria not yet met",
      criteriaMet: "Criteria met",
      criteriaMissing: "Criteria needed",
      checklistTitle: "Your 90-Day Next-Step Checklist",
      effortLabels: { low: "Easy", medium: "Medium", high: "Takes effort" },
      smsTitle: "SMS-ready summary (<300 chars)",
      smsCharsLabel: "chars",
      copySms: "Copy SMS summary",
      copiedSms: "Copied!",
      sendToOfficerTitle: "Send it — Request Officer & Lender Review",
      lenderLabel: "Choose partner lender desk",
      sendItButton: "Send for Officer Review",
    },
    timeline: {
      title: "Application Status Timeline",
      subtitle: "Track each step from consent to officer decision.",
      emptyTitle: "No active referral yet",
      emptyBody: "Complete the 3 simple steps first to send a referral.",
      startJourney: "Start Guided Journey",
      officerReasonTitle: "Officer Written Reason",
      officerIdLabel: "Officer",
      decidedAtLabel: "Decided on",
      stageLabels: {
        submitted: "Submitted",
        consentRecorded: "Consent recorded",
        profileBuilt: "Cash-flow profile built",
        explained: "Simple explanation ready",
        sentToOfficer: "Sent to loan officer",
        decision: "Officer decision",
      },
    },
    withdraw: {
      buttonLabel: "Withdraw Consent",
      startFreshButton: "Start New Check",
    },
    errors: {
      genericTitle: "Something went wrong",
      retryButton: "Try Again",
    },
  },
  hi: {
    syntheticBadge: "सिंथेटिक डेटा",
    syntheticDisclaimer: "उदाहरणात्मक नकदी-प्रवाह तैयारी — असली CIBIL स्कोर नहीं",
    navTimeline: "स्थिति समयरेखा",
    navBackToJourney: "मार्गदर्शित यात्रा पर लौटें",
    navWithdrawConsent: "सहमति वापस लें",
    languageButtons: { en: "English", hi: "हिन्दी", or: "ଓଡ଼ିଆ" },
    stepLabel: "चरण",
    syncRetry: "फिर प्रयास करें",
    syncSimulateOffline: "ऑफ़लाइन जाँचें",
    syncGoOnline: "ऑनलाइन आएं",
    assisted: {
      bannerPrefix: "सहायक",
      centrePrefix: "केंद्र",
      entryTitle: "CSC / पारिवारिक सहायक मोड",
      entryDesc:
        "किसी की मदद कर रहे हैं? अपनी सहायक आईडी दर्ज करें और उनकी अनुमति की पुष्टि करें।",
      openButton: "CSC / सहायक मोड",
      helperIdPlaceholder: "जैसे CSC-OD-104",
      centreCodePlaceholder: "जैसे OD-CTC-104",
      startButton: "सहायक सत्र शुरू करें",
      cancelButton: "रद्द करें",
      validationError:
        "कृपया सहायक आईडी (कम से कम 3 अक्षर), केंद्र कोड दर्ज करें और सहमति बॉक्स चुनें।",
    },
    welcome: {
      choosePersona: "2. सिंथेटिक प्रोफ़ाइल चुनें (8 डेमो प्रोफ़ाइल)",
      f5DrillTag: "F5 परीक्षण: अधूरा / विरोधाभासी डेटा",
      simulateAiLabel: "डेव विफलता परीक्षण (AI फ़ॉलबैक)",
      simulateOptions: {
        none: "सामान्य (Groq -> NVIDIA -> टेम्पलेट)",
        groq_fail: "Groq विफलता (groq_fail -> NVIDIA)",
        nvidia_fail: "NVIDIA विफलता (nvidia_fail)",
        both_fail: "दोनों AI विफल (both_fail -> टेम्पलेट)",
      },
      phoneLoginTitle: "3. फ़ोन और OTP साइन-इन (डेमो मोड)",
      phoneLabel: "10 अंकों का मोबाइल नंबर",
      phonePlaceholder: "9876543210",
      sendOtp: "OTP भेजें",
      otpLabel: "6 अंकों का OTP दर्ज करें",
      otpHint: "अपने Firebase ईमेल और पासवर्ड से साइन इन करें",
      verifyAndContinue: "सत्यापित करें और आगे बढ़ें",
      quickDemoLogin: "त्वरित डेमो साइन-इन (OTP छोड़ें)",
      loggedInAs: "साइन इन",
      continueToConsent: "डेटा सहमति पर जाएं",
      invalidPhone: "कृपया सही 10 अंकों का मोबाइल नंबर दर्ज करें।",
      invalidOtp: "कृपया सही ईमेल और पासवर्ड (कम से कम 6 अक्षर) दर्ज करें।",
    },
    consent: {
      retentionAuditSuffix: "सुरक्षा ऑडिट रिकॉर्ड (मास्क किया हुआ) 1 वर्ष तक रहता है।",
      validityTitle: "सहमति वैधता अवधि",
      validityRange: "90 दिनों के लिए मान्य",
      scopesTitle: "चुनें कि आप क्या साझा करना चाहते हैं",
    },
    sayIt: {
      micIdleHint: "बोलने के लिए माइक टैप करें (English, हिन्दी, या ଓଡ଼ିଆ)",
      simulateSpeechFail: "आवाज़ फ़ॉलबैक जाँचें",
      examplesTitle: "एक उदाहरण सवाल चुनें",
      examples: [
        "मेरा लोन क्यों अस्वीकार हुआ?",
        "मैं अपनी नकदी-प्रवाह तैयारी कैसे सुधारूं?",
        "मेरे लिए कौन सी सरकारी योजना ठीक रहेगी?",
      ],
      submitButton: "मेरी तैयारी जाँचें",
      emptyQueryError: "कृपया पहले बोलें, लिखें या कोई उदाहरण सवाल चुनें।",
      loadingProfile: "स्वीकृत स्रोत पढ़कर सरल व्याख्या तैयार की जा रही है...",
      recording: "ऑडियो रिकॉर्ड हो रहा है...",
      stopAndTranscribe: "रोकें और लिखवाएं",
    },
    checkIt: {
      title: "जाँचें — सरल भाषा में विवरण",
      subtitle: "सरल शब्दों में। सुनने के लिए 'सुनें' दबाएं।",
      humanReviewTitle: "एक अधिकारी इसकी समीक्षा करेंगे",
      humanReviewBody:
        "कुछ जानकारी अधूरी है या विश्वास स्तर कम है। हम अनुमान नहीं लगाएंगे — एक प्रशिक्षित अधिकारी जांच करेंगे।",
      tierLabel: "स्रोत",
      confidenceLabel: "विश्वास स्तर",
      seeResultButton: "तैयारी और अगले कदम देखें",
      backToSayIt: "दूसरा सवाल पूछें",
    },
    result: {
      title: "आपकी नकदी-प्रवाह तैयारी और योजना",
      readinessTitle: "नकदी-प्रवाह तैयारी",
      scoreUnavailable: "अधूरा डेटा",
      outOf100: "100 में से",
      partialConsentNotice:
        "कम स्रोतों पर आधारित — अधिक स्रोत चालू करने से पूरा दृश्य मिलता है।",
      reasonsTitle: "मुख्य संकेत",
      schemesTitle: "सरकारी और सूक्ष्म-ऋण योजनाएं",
      mayBeEligible: "पात्र हो सकते हैं",
      notYetEligible: "शर्तें अभी पूरी नहीं",
      criteriaMet: "पूरी शर्तें",
      criteriaMissing: "ज़रूरी शर्तें",
      checklistTitle: "90 दिनों के अगले कदम",
      effortLabels: { low: "आसान", medium: "मध्यम", high: "अधिक प्रयास" },
      smsTitle: "SMS सारांश (<300 अक्षर)",
      smsCharsLabel: "अक्षर",
      copySms: "SMS सारांश कॉपी करें",
      copiedSms: "कॉपी हो गया!",
      sendToOfficerTitle: "भेजें — अधिकारी समीक्षा के लिए अनुरोध करें",
      lenderLabel: "साझेदार ऋण डेस्क चुनें",
      sendItButton: "अधिकारी समीक्षा के लिए भेजें",
    },
    timeline: {
      title: "आवेदन स्थिति समयरेखा",
      subtitle: "सहमति से अधिकारी के निर्णय तक हर चरण देखें।",
      emptyTitle: "अभी कोई सक्रिय रेफ़रल नहीं है",
      emptyBody: "रेफ़रल भेजने के लिए पहले 3 आसान चरण पूरे करें।",
      startJourney: "मार्गदर्शित यात्रा शुरू करें",
      officerReasonTitle: "अधिकारी का लिखित कारण",
      officerIdLabel: "अधिकारी",
      decidedAtLabel: "निर्णय तिथि",
      stageLabels: {
        submitted: "प्रस्तुत",
        consentRecorded: "सहमति दर्ज",
        profileBuilt: "नकदी-प्रवाह प्रोफ़ाइल तैयार",
        explained: "सरल विवरण तैयार",
        sentToOfficer: "ऋण अधिकारी को भेजा गया",
        decision: "अधिकारी का निर्णय",
      },
    },
    withdraw: {
      buttonLabel: "सहमति वापस लें",
      startFreshButton: "नई जाँच शुरू करें",
    },
    errors: {
      genericTitle: "कुछ समस्या आ गई",
      retryButton: "फिर प्रयास करें",
    },
  },
  or: {
    syntheticBadge: "କୃତ୍ରିମ ତଥ୍ୟ",
    syntheticDisclaimer: "ଦୃଷ୍ଟାନ୍ତମୂଳକ ନଗଦ-ପ୍ରବାହ ପ୍ରସ୍ତୁତି — ଅସଲି CIBIL ସ୍କୋର ନୁହେଁ",
    navTimeline: "ସ୍ଥିତି ସମୟରେଖା",
    navBackToJourney: "ଯାତ୍ରାକୁ ଫେରନ୍ତୁ",
    navWithdrawConsent: "ସମ୍ମତି ପ୍ରତ୍ୟାହାର",
    languageButtons: { en: "English", hi: "हिन्दी", or: "ଓଡ଼ିଆ" },
    stepLabel: "ସୋପାନ",
    syncRetry: "ପୁଣି ଚେଷ୍ଟା",
    syncSimulateOffline: "ଅଫଲାଇନ୍ ପରୀକ୍ଷା",
    syncGoOnline: "ଅନଲାଇନ୍ ହୁଅନ୍ତୁ",
    assisted: {
      bannerPrefix: "ସହାୟକ",
      centrePrefix: "କେନ୍ଦ୍ର",
      entryTitle: "CSC / ପରିବାର ସହାୟକ ମୋଡ୍",
      entryDesc:
        "ଅନ୍ୟ କାହାକୁ ସାହାଯ୍ୟ କରୁଛନ୍ତି କି? ଆପଣଙ୍କ ସହାୟକ ଆଇଡି ଦିଅନ୍ତୁ ଏବଂ ତାଙ୍କ ଅନୁମତି ନିଶ୍ଚିତ କରନ୍ତୁ।",
      openButton: "CSC / ସହାୟକ ମୋଡ୍",
      helperIdPlaceholder: "ଯଥା CSC-OD-104",
      centreCodePlaceholder: "ଯଥା OD-CTC-104",
      startButton: "ସହାୟକ ସେସନ୍ ଆରମ୍ଭ କରନ୍ତୁ",
      cancelButton: "ବାତିଲ୍",
      validationError:
        "ଦୟାକରି ସହାୟକ ଆଇଡି (ଅତିକମରେ ୩ ଅକ୍ଷର), କେନ୍ଦ୍ର କୋଡ୍ ଦିଅନ୍ତୁ ଏବଂ ସମ୍ମତି ବାକ୍ସ ଟିକ୍ କରନ୍ତୁ।",
    },
    welcome: {
      choosePersona: "୨. କୃତ୍ରିମ ପ୍ରୋଫାଇଲ୍ ବାଛନ୍ତୁ (୮ ଡେମୋ ପ୍ରୋଫାଇଲ୍)",
      f5DrillTag: "F5 ପରୀକ୍ଷା: ଅପର୍ଯ୍ୟାପ୍ତ / ବିରୋଧାଭାସୀ ତଥ୍ୟ",
      simulateAiLabel: "ଡେଭ୍ ବିଫଳତା ପରୀକ୍ଷା (AI ଫଲବ୍ୟାକ୍)",
      simulateOptions: {
        none: "ସାଧାରଣ (Groq -> NVIDIA -> ଟେମ୍ପଲେଟ୍)",
        groq_fail: "Groq ବିଫଳ (groq_fail -> NVIDIA)",
        nvidia_fail: "NVIDIA ବିଫଳ (nvidia_fail)",
        both_fail: "ଉଭୟ AI ବିଫଳ (both_fail -> ଟେମ୍ପଲେଟ୍)",
      },
      phoneLoginTitle: "୩. ଫୋନ୍ ଓ OTP ସାଇନ୍-ଇନ୍ (ଡେମୋ ମୋଡ୍)",
      phoneLabel: "୧୦ ଅଙ୍କ ବିଶିଷ୍ଟ ମୋବାଇଲ୍ ନମ୍ବର",
      phonePlaceholder: "9876543210",
      sendOtp: "OTP ପଠାନ୍ତୁ",
      otpLabel: "୬ ଅଙ୍କ ବିଶିଷ୍ଟ OTP ଦିଅନ୍ତୁ",
      otpHint: "ଆପଣଙ୍କ Firebase ଇମେଲ୍ ଓ ପାସୱାର୍ଡ ସହିତ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ",
      verifyAndContinue: "ଯାଞ୍ଚ କରି ଆଗକୁ ବଢ଼ନ୍ତୁ",
      quickDemoLogin: "ତ୍ୱରିତ ଡେମୋ ସାଇନ୍-ଇନ୍ (OTP ଛାଡ଼ନ୍ତୁ)",
      loggedInAs: "ସାଇନ୍ ଇନ୍",
      continueToConsent: "ତଥ୍ୟ ସମ୍ମତିକୁ ଯାଆନ୍ତୁ",
      invalidPhone: "ଦୟାକରି ସଠିକ୍ ୧୦ ଅଙ୍କ ମୋବାଇଲ୍ ନମ୍ବର ଦିଅନ୍ତୁ।",
      invalidOtp: "ଦୟାକରି ସଠିକ୍ ଇମେଲ୍ ଓ ପାସୱାର୍ଡ (ସର୍ବନିମ୍ନ ୬ ଅକ୍ଷର) ଦିଅନ୍ତୁ।",
    },
    consent: {
      retentionAuditSuffix: "ମାସ୍କ କରାଯାଇଥିବା ଅଡିଟ୍ ରେକର୍ଡ ୧ ବର୍ଷ ପର୍ଯ୍ୟନ୍ତ ରହେ।",
      validityTitle: "ସମ୍ମତି ଅବଧି",
      validityRange: "୯୦ ଦିନ ପାଇଁ ବୈଧ",
      scopesTitle: "ଆପଣ କଣ ସେୟାର କରିବାକୁ ଚାହୁଁଛନ୍ତି ବାଛନ୍ତୁ",
    },
    sayIt: {
      micIdleHint: "କହିବା ପାଇଁ ମାଇକ୍ ଟ୍ୟାପ୍ କରନ୍ତୁ (English, हिन्दी, କିମ୍ବା ଓଡ଼ିଆ)",
      simulateSpeechFail: "ଭଏସ୍ ଫଲବ୍ୟାକ୍ ପରୀକ୍ଷା",
      examplesTitle: "ଏକ ଉଦାହରଣ ପ୍ରଶ୍ନ ବାଛନ୍ତୁ",
      examples: [
        "ମୋତେ ଲୋନ୍ କାହିଁକି ମିଳିଲା ନାହିଁ?",
        "ମୁଁ ମୋ କ୍ୟାସ୍-ଫ୍ଲୋ ପ୍ରସ୍ତୁତି କିପରି ବଢ଼ାଇବି?",
        "ମୋ ପାଇଁ କେଉଁ ସରକାରୀ ଯୋଜନା ଉପଯୁକ୍ତ?",
      ],
      submitButton: "ମୋ ପ୍ରସ୍ତୁତି ଯାଞ୍ଚ କରନ୍ତୁ",
      emptyQueryError: "ଦୟାକରି ପ୍ରଥମେ କୁହନ୍ତୁ, ଲେଖନ୍ତୁ କିମ୍ବା ଏକ ପ୍ରଶ୍ନ ବାଛନ୍ତୁ।",
      loadingProfile: "ଅନୁମୋଦିତ ଉତ୍ସ ପଢ଼ି ସରଳ ବ୍ୟାଖ୍ୟା ପ୍ରସ୍ତୁତ ହେଉଛି...",
      recording: "ଅଡିଓ ରେକର୍ଡ ହେଉଛି...",
      stopAndTranscribe: "ବନ୍ଦ କରି ଲେଖନ୍ତୁ",
    },
    checkIt: {
      title: "ଯାଞ୍ଚ କରନ୍ତୁ — ସରଳ ବ୍ୟାଖ୍ୟା",
      subtitle: "ସରଳ ଶବ୍ଦରେ। ଶୁଣିବା ପାଇଁ 'ଶୁଣନ୍ତୁ' ଦବାନ୍ତୁ।",
      humanReviewTitle: "ଜଣେ ଅଧିକାରୀ ଏହାକୁ ସମୀକ୍ଷା କରିବେ",
      humanReviewBody:
        "କିଛି ତଥ୍ୟ କମ୍ ଅଛି କିମ୍ବା ବିଶ୍ୱାସ ସ୍ତର କମ୍। ଆମେ ଅନୁମାନ କରିବୁ ନାହିଁ — ଜଣେ ଅଧିକାରୀ ଯାଞ୍ଚ କରିବେ।",
      tierLabel: "ଉତ୍ସ",
      confidenceLabel: "ବିଶ୍ୱାସ ସ୍ତର",
      seeResultButton: "ପ୍ରସ୍ତୁତି ଓ ପରବର୍ତ୍ତୀ ପଦକ୍ଷେପ ଦେଖନ୍ତୁ",
      backToSayIt: "ଆଉ ଏକ ପ୍ରଶ୍ନ ପଚାରନ୍ତୁ",
    },
    result: {
      title: "ଆପଣଙ୍କ ନଗଦ-ପ୍ରବାହ ପ୍ରସ୍ତୁତି ଓ ଯୋଜନା",
      readinessTitle: "ନଗଦ-ପ୍ରବାହ ପ୍ରସ୍ତୁତି",
      scoreUnavailable: "ଅପର୍ଯ୍ୟାପ୍ତ ତଥ୍ୟ",
      outOf100: "୧୦୦ ରୁ",
      partialConsentNotice:
        "କମ୍ ଉତ୍ସ ଉପରେ ଆଧାରିତ — ଅଧିକ ଉତ୍ସ ଚାଲୁ କଲେ ସମ୍ପୂର୍ଣ୍ଣ ଚିତ୍ର ମିଳେ।",
      reasonsTitle: "ମୁଖ୍ୟ ସଙ୍କେତ",
      schemesTitle: "ସରକାରୀ ଓ କ୍ଷୁଦ୍ର-ଋଣ ଯୋଜନା",
      mayBeEligible: "ଯୋଗ୍ୟ ହୋଇପାରନ୍ତି",
      notYetEligible: "ସର୍ତ୍ତ ପୂରଣ ହୋଇନାହିଁ",
      criteriaMet: "ପୂରଣ ହୋଇଥିବା ସର୍ତ୍ତ",
      criteriaMissing: "ଆବଶ୍ୟକ ସର୍ତ୍ତ",
      checklistTitle: "୯୦ ଦିନିଆ ପରବର୍ତ୍ତୀ ପଦକ୍ଷେପ",
      effortLabels: { low: "ସହଜ", medium: "ମଧ୍ୟମ", high: "ଅଧିକ ପରିଶ୍ରମ" },
      smsTitle: "SMS ସାରାଂଶ (<୩୦୦ ଅକ୍ଷର)",
      smsCharsLabel: "ଅକ୍ଷର",
      copySms: "SMS ସାରାଂଶ କପି କରନ୍ତୁ",
      copiedSms: "କପି ହୋଇଗଲା!",
      sendToOfficerTitle: "ପଠାନ୍ତୁ — ଅଧିକାରୀ ସମୀକ୍ଷା ଅନୁରୋଧ",
      lenderLabel: "ସହଯୋଗୀ ଋଣଦାତା ଡେସ୍କ ବାଛନ୍ତୁ",
      sendItButton: "ଅଧିକାରୀ ସମୀକ୍ଷା ପାଇଁ ପଠାନ୍ତୁ",
    },
    timeline: {
      title: "ଆବେଦନ ସ୍ଥିତି ସମୟରେଖା",
      subtitle: "ସମ୍ମତିରୁ ଅଧିକାରୀଙ୍କ ନିଷ୍ପତ୍ତି ପର୍ଯ୍ୟନ୍ତ ପ୍ରତି ସୋପାନ ଦେଖନ୍ତୁ।",
      emptyTitle: "ଏପର୍ଯ୍ୟନ୍ତ କୌଣସି ସକ୍ରିୟ ରେଫରାଲ୍ ନାହିଁ",
      emptyBody: "ରେଫରାଲ୍ ପଠାଇବାକୁ ପ୍ରଥମେ ୩ଟି ସହଜ ସୋପାନ ପୂରଣ କରନ୍ତୁ।",
      startJourney: "ଯାତ୍ରା ଆରମ୍ଭ କରନ୍ତୁ",
      officerReasonTitle: "ଅଧିକାରୀଙ୍କ ଲିଖିତ କାରଣ",
      officerIdLabel: "ଅଧିକାରୀ",
      decidedAtLabel: "ନିଷ୍ପତ୍ତି ତାରିଖ",
      stageLabels: {
        submitted: "ଦାଖଲ",
        consentRecorded: "ସମ୍ମତି ପଞ୍ଜୀକୃତ",
        profileBuilt: "ନଗଦ-ପ୍ରବାହ ପ୍ରୋଫାଇଲ୍ ପ୍ରସ୍ତୁତ",
        explained: "ସରଳ ବ୍ୟାଖ୍ୟା ପ୍ରସ୍ତୁତ",
        sentToOfficer: "ଋଣ ଅଧିକାରୀଙ୍କୁ ପଠାଗଲା",
        decision: "ଅଧିକାରୀଙ୍କ ନିଷ୍ପତ୍ତି",
      },
    },
    withdraw: {
      buttonLabel: "ସମ୍ମତି ପ୍ରତ୍ୟାହାର",
      startFreshButton: "ନୂଆ ଯାଞ୍ଚ ଆରମ୍ଭ କରନ୍ତୁ",
    },
    errors: {
      genericTitle: "କିଛି ତ୍ରୁଟି ଘଟିଲା",
      retryButton: "ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ",
    },
  },
};

export function getUiExtras(lang: Lang): UiLocaleExtras {
  return UI_EXTRAS[lang] ?? UI_EXTRAS.en;
}

export {
  t,
  getReasonLabel,
  getStatusLabel,
  getBandLabel,
  getSyncLabel,
  formatSmsSummary,
};
