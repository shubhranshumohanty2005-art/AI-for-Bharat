import type { Lang } from "@/lib/contracts";
import type { BorrowerCategory } from "@/lib/api/borrowerSession";

export interface RedesignCopy {
  nav: {
    brand: string;
    tagline: string;
    home: string;
    howItWorks: string;
    features: string;
    about: string;
    login: string;
    getStarted: string;
    officerLogin: string;
    borrowerSignIn: string;
    createAccount: string;
    goToDashboard: string;
    officerDashboard: string;
    adminDashboard: string;
    signOut: string;
  };
  theme: {
    label: string;
    light: string;
    dark: string;
    system: string;
    toggleTooltip: string;
  };
  portals: {
    heading: string;
    subheading: string;
    borrowerTitle: string;
    officerTitle: string;
    officerDesc: string;
    officerCta: string;
    adminTitle: string;
    adminDesc: string;
    adminCta: string;
  };
  offlineSw: {
    newVersionAvailable: string;
    refreshNow: string;
  };
  hero: {
    badge: string;
    title: string;
    subtitle: string;
    getStarted: string;
    exploreHow: string;
    voiceBtn: string;
    noCibilCta: string;
    trustBadges: [string, string, string];
    previewLabel: string;
    previewScoreTitle: string;
    previewScoreNote: string;
    previewGrowth: string;
    previewAi: string;
  };
  problem: {
    heading: string;
    subheading: string;
    cards: Array<{ title: string; desc: string }>;
  };
  howItWorks: {
    heading: string;
    subheading: string;
    steps: Array<{ title: string; desc: string }>;
  };
  features: {
    heading: string;
    subheading: string;
    cards: Array<{ title: string; desc: string }>;
  };
  whoCanUse: {
    heading: string;
    subheading: string;
    items: string[];
  };
  privacy: {
    heading: string;
    subheading: string;
    points: string[];
  };
  finalCta: {
    heading: string;
    subtitle: string;
    button: string;
  };
  footer: {
    about: string;
    howItWorks: string;
    privacy: string;
    terms: string;
    contact: string;
    support: string;
    officerPortal: string;
    disclaimer: string;
  };
  auth: {
    leftHeading: string;
    leftSubtitle: string;
    trustItems: string[];
    loginHeading: string;
    loginSubtitle: string;
    mobileTab: string;
    countryCode: string;
    mobileLabel: string;
    mobilePlaceholder: string;
    sendOtp: string;
    otpLabel: string;
    otpHint: string;
    verifyContinue: string;
    assistedPrompt: string;
    assistedBtn: string;
    registerLinkPrompt: string;
    registerLinkText: string;
    officerSeparateNote: string;
    officerLinkText: string;
    registerHeading: string;
    registerSubtitle: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    preferredLangLabel: string;
    categoryLabel: string;
    categories: Record<BorrowerCategory, string>;
    createAccountBtn: string;
    alreadyAccountPrompt: string;
    loginHereText: string;
    continueWithGoogle: string;
    signUpWithGoogle: string;
    signingInWithGoogle: string;
    orDivider: string;
    linkGoogleBanner: string;
    completeProfileTitle: string;
    completeProfileSubtitle: string;
    completeProfileSelectCategory: string;
    completeProfileCategoryError: string;
    completeProfileSaveBtn: string;
    completeProfileSaving: string;
  };
  dashboard: {
    sidebar: {
      overview: string;
      creditProfile: string;
      aiExplainer: string;
      assessment: string;
      recommendations: string;
      schemes: string;
      applications: string;
      consent: string;
      voiceAssistant: string;
      settings: string;
      logout: string;
    };
    topbar: {
      welcomePrefix: string;
      welcomeSuffix: string;
      notifications: string;
      noNotifications: string;
      testOffline: string;
      goOnline: string;
    };
    overview: {
      cards: {
        creditProfile: string;
        cashflowReadiness: string;
        profileStatus: string;
        referralStatus: string;
      };
      completed: string;
      pending: string;
      notSubmitted: string;
      underReview: string;
      quickActionsTitle: string;
      ctaConsent: string;
      ctaAssessment: string;
      ctaExplainer: string;
      ctaReferral: string;
      notCibilWarning: string;
    };
    creditProfile: {
      heading: string;
      historyLabel: string;
      categoryLabel: string;
      explanationTitle: string;
      reasonsTitle: string;
      behaviourTitle: string;
      buildNowBtn: string;
      thinFileDesc: string;
    };
    aiExplainer: {
      heading: string;
      subtitle: string;
      voiceTitle: string;
      textTitle: string;
      sampleQuestions: string[];
      askPlaceholder: string;
      askBtn: string;
      tierUsed: string;
      confidence: string;
      humanEscalation: string;
    };
    assessment: {
      heading: string;
      consentRequiredTitle: string;
      consentRequiredDesc: string;
      goConsentBtn: string;
      runAssessmentBtn: string;
      rerunBtn: string;
      sourcesUsed: string;
      degradedWarning: string;
      insufficientTitle: string;
      insufficientDesc: string;
      factorsTitle: string;
      factorNames: {
        income_stability: string;
        inflow_outflow_ratio: string;
        savings_regularity: string;
        bill_consistency: string;
        txn_diversity: string;
      };
      smsTitle: string;
      copySms: string;
      copied: string;
    };
    recommendations: {
      heading: string;
      subtitle: string;
      whyMatters: string;
      difficulty: string;
      actionLabel: string;
      learnMore: string;
      noGuaranteeNote: string;
      staticTips: Array<{
        id: string;
        title: string;
        why: string;
        effort: "low" | "medium" | "high";
        action: string;
      }>;
    };
    schemes: {
      heading: string;
      subtitle: string;
      allCategories: string;
      disclaimer: string;
      eligibilityCriteria: string;
      missingCriteria: string;
      requiredDocs: string;
      applyProcess: string;
    };
    applications: {
      heading: string;
      subtitle: string;
      submitCardTitle: string;
      chooseLender: string;
      submitBtn: string;
      queuedOfflineNote: string;
      stages: [string, string, string, string];
      refLabel: string;
      submittedOn: string;
      officerRemarks: string;
      lastUpdated: string;
      emptyTitle: string;
    };
    consentCenter: {
      heading: string;
      subtitle: string;
      activeCardTitle: string;
      noActiveConsent: string;
      giveConsentBtn: string;
      updateConsentBtn: string;
      withdrawBtn: string;
      historyTitle: string;
      accessedLabel: string;
      whyLabel: string;
      retentionLabel: string;
      whoLabel: string;
    };
    settings: {
      heading: string;
      personalInfo: string;
      personaSwitch: string;
      accessibility: string;
      speechSpeed: string;
      highContrast: string;
      notifications: string;
      assistedTitle: string;
      devFailSim: string;
      resetAccount: string;
      logoutBtn: string;
    };
  };
}

const EN: RedesignCopy = {
  nav: {
    brand: "CreditSetu Lite",
    tagline: "Building Financial Opportunities.",
    home: "Home",
    howItWorks: "How It Works",
    features: "Features",
    about: "About Us",
    login: "Login",
    getStarted: "Get Started",
    officerLogin: "Officer Portal",
    borrowerSignIn: "Borrower Sign In",
    createAccount: "Create Account",
    goToDashboard: "Go to my dashboard",
    officerDashboard: "Officer dashboard",
    adminDashboard: "Admin dashboard",
    signOut: "Sign out",
  },
  theme: {
    label: "Theme",
    light: "Light",
    dark: "Dark",
    system: "System",
    toggleTooltip: "Switch theme (Light / Dark / System)",
  },
  portals: {
    heading: "Staff & Compliance Portals",
    subheading: "Authorized credit officers and compliance admins sign in separately with organization credentials.",
    borrowerTitle: "Borrower Access",
    officerTitle: "Officer Portal — Sign In",
    officerDesc: "Review escalated thin-file referrals, verify eligibility, and manage 24h SLA queues.",
    officerCta: "Officer Sign In",
    adminTitle: "Admin Portal — Sign In",
    adminDesc: "Monitor system health, officer SLA metrics, user rosters, and append-only masked audit logs.",
    adminCta: "Admin Sign In",
  },
  offlineSw: {
    newVersionAvailable: "A new version of CreditSetu Lite is available.",
    refreshNow: "Refresh",
  },
  hero: {
    badge: "AI for Bharat · Cash-Flow Readiness Platform",
    title: "Your Financial Future Starts Here.",
    subtitle:
      "Don't have a CIBIL score? Don't worry. Understand your credit profile, build your financial readiness and discover better borrowing opportunities with AI assistance.",
    getStarted: "Get Started",
    exploreHow: "Explore How It Works",
    voiceBtn: "Voice Assistant",
    noCibilCta: "No CIBIL History? Start Here.",
    trustBadges: ["Privacy First", "Free Assessment", "Human Verified Referrals"],
    previewLabel: "Illustrative Readiness (Not CIBIL)",
    previewScoreTitle: "Cash-Flow Readiness",
    previewScoreNote: "Synthetic data · Human-reviewed referrals",
    previewGrowth: "6–12m Cash-Flow Trend",
    previewAi: "AI Explainer (Odia · Hindi · English)",
  },
  problem: {
    heading: "No Credit History Shouldn't Mean No Financial Opportunities.",
    subheading:
      "Millions of working Indians earn daily yet stay invisible to traditional credit bureaus.",
    cards: [
      {
        title: "1. No CIBIL History",
        desc: "First-time borrowers struggle to access formal loans because no past loan file exists.",
      },
      {
        title: "2. Low Credit Score",
        desc: "People receive rejections without knowing why their score dropped or what to fix.",
      },
      {
        title: "3. Financial Exclusion",
        desc: "Small vendors, farmers, and gig workers struggle to prove daily income to banks.",
      },
      {
        title: "4. Moneylender Dependency",
        desc: "Without formal credit, families are forced into high-interest informal borrowing.",
      },
    ],
  },
  howItWorks: {
    heading: "How CreditSetu Works in 5 Simple Steps",
    subheading: "Built for low-literacy, voice-first users and local CSC helpers.",
    steps: [
      { title: "1. Choose Language", desc: "Select Odia, Hindi, or English on any screen." },
      { title: "2. Give Consent", desc: "Decide exactly which synthetic data sources to share." },
      { title: "3. AI Analysis", desc: "AI explains your credit situation in plain language." },
      { title: "4. Readiness Assessment", desc: "Get an illustrative cash-flow readiness score (0–100)." },
      { title: "5. Human Verification", desc: "A human financial officer reviews every lender referral." },
    ],
  },
  features: {
    heading: "Key Platform Features",
    subheading: "Designed around privacy, inclusion, low-bandwidth mobile, and human oversight.",
    cards: [
      { title: "AI Credit Score Explainer", desc: "Plain Class-6 explanations powered by Groq Llama with NVIDIA & template fallbacks." },
      { title: "Voice-Based Interaction", desc: "Speak your question and listen to results at adjustable playback speeds." },
      { title: "Odia, Hindi & English Support", desc: "Switch languages seamlessly across every screen and voice response." },
      { title: "Alternative Cash-Flow Profiling", desc: "Deterministic 5-factor assessment from UPI, ledger, and bill-payment history." },
      { title: "Personalized Recommendations", desc: "Actionable 90-day steps: secured loans, credit-builder cards, utility reporting." },
      { title: "Secure Consent Management", desc: "Account Aggregator-style granular toggles with one-tap withdrawal & deletion." },
      { title: "Human Officer Verification", desc: "Every lender referral requires written officer review—nothing irreversible happens automatically." },
      { title: "Offline Support", desc: "PWA app shell and IndexedDB queue sync safely when mobile network returns." },
    ],
  },
  whoCanUse: {
    heading: "Who Can Use CreditSetu?",
    subheading: "Built for every first-time borrower and everyday earner across India.",
    items: [
      "Farmers",
      "Street Vendors",
      "Gig Workers",
      "College Students",
      "Self-Help Group Members",
      "Domestic Workers",
      "Small Shopkeepers",
      "First-Time Borrowers",
    ],
  },
  privacy: {
    heading: "Your Financial Data. Your Control.",
    subheading: "Privacy and consent are enforced before a single profile calculation runs.",
    points: [
      "Granular consent before accessing any data source.",
      "No real bank credentials or netbanking passwords required.",
      "No Aadhaar, PAN, card number, or bank OTP collection.",
      "Withdraw consent anytime to delete derived profiles immediately.",
      "PII-masked identifiers in AI prompts and append-only audit logs.",
      "Mandatory human officer oversight on every lender referral.",
    ],
  },
  finalCta: {
    heading: "Start Building Your Financial Future Today.",
    subtitle: "Complete your consent-driven cash-flow readiness assessment in under 2 minutes.",
    button: "Get Started for Free",
  },
  footer: {
    about: "About CreditSetu",
    howItWorks: "How It Works",
    privacy: "Privacy Policy",
    terms: "Terms & Conditions",
    contact: "Contact",
    support: "Support",
    officerPortal: "Officer Login",
    disclaimer: "Illustrative Cash-Flow Readiness (Synthetic Data Only) — Not a real CIBIL score.",
  },
  auth: {
    leftHeading: "Welcome to a Better Financial Future.",
    leftSubtitle:
      "Voice-first credit readiness guidance in Odia, Hindi, and English — with full consent control and human officer review.",
    trustItems: [
      "No real CIBIL pull or hard inquiry",
      "Zero Aadhaar, PAN, or bank password required",
      "One-tap consent withdrawal anytime",
    ],
    loginHeading: "Welcome Back!",
    loginSubtitle: "Access your financial readiness dashboard.",
    mobileTab: "Mobile OTP Login",
    countryCode: "+91",
    mobileLabel: "Mobile Number",
    mobilePlaceholder: "9876543210",
    sendOtp: "Send OTP",
    otpLabel: "Enter 6-digit OTP",
    otpHint: "Sign in using your registered Firebase email & password",
    verifyContinue: "Verify & Continue",
    assistedPrompt: "Need Help? Continue with an Assistant.",
    assistedBtn: "Enter Assisted Mode (CSC / Family)",
    registerLinkPrompt: "New to CreditSetu Lite?",
    registerLinkText: "Create Account",
    officerSeparateNote: "Are you a bank/NBFC credit officer or compliance admin?",
    officerLinkText: "Go to Separate Officer Login",
    registerHeading: "Start Your Financial Journey.",
    registerSubtitle: "Create your borrower profile in 30 seconds.",
    fullNameLabel: "Full Name",
    fullNamePlaceholder: "e.g., Abhishek Mohanty",
    preferredLangLabel: "Preferred Language",
    categoryLabel: "User Category",
    categories: {
      farmer: "Farmer",
      student: "Student",
      vendor: "Vendor",
      gig_worker: "Gig Worker",
      shg_member: "SHG Member",
      other: "Other",
    },
    createAccountBtn: "Create Account",
    alreadyAccountPrompt: "Already registered?",
    loginHereText: "Sign in here",
    continueWithGoogle: "Continue with Google",
    signUpWithGoogle: "Sign up with Google",
    signingInWithGoogle: "Connecting to Google...",
    orDivider: "or",
    linkGoogleBanner:
      "Sign in with your email and password below to finish linking your Google account.",
    completeProfileTitle: "Complete your borrower profile",
    completeProfileSubtitle:
      "Add your 10-digit mobile number, language, and livelihood category once to unlock your dashboard.",
    completeProfileSelectCategory: "Select your category...",
    completeProfileCategoryError: "Please select your user category.",
    completeProfileSaveBtn: "Save & Continue to Dashboard",
    completeProfileSaving: "Saving profile...",
  },
  dashboard: {
    sidebar: {
      overview: "Overview",
      creditProfile: "My Credit Profile",
      aiExplainer: "AI Credit Explainer",
      assessment: "Cash-Flow Assessment",
      recommendations: "Financial Recommendations",
      schemes: "Loan & Scheme Finder",
      applications: "My Applications",
      consent: "Consent & Privacy",
      voiceAssistant: "Voice Assistant",
      settings: "Settings",
      logout: "Logout",
    },
    topbar: {
      welcomePrefix: "Hello,",
      welcomeSuffix: "! Welcome to CreditSetu.",
      notifications: "Notifications",
      noNotifications: "No new alerts right now.",
      testOffline: "Test Offline",
      goOnline: "Go Online",
    },
    overview: {
      cards: {
        creditProfile: "Credit Profile",
        cashflowReadiness: "Cash-Flow Readiness",
        profileStatus: "Profile Status",
        referralStatus: "Referral Status",
      },
      completed: "Completed",
      pending: "Pending",
      notSubmitted: "Not Submitted",
      underReview: "Under Review",
      quickActionsTitle: "Next Recommended Actions",
      ctaConsent: "Manage Consent",
      ctaAssessment: "Run Cash-Flow Assessment",
      ctaExplainer: "Ask AI Credit Explainer",
      ctaReferral: "Track / Submit Referral",
      notCibilWarning: "Illustrative Cash-Flow Readiness – Based on Synthetic Data. Never presented as a real CIBIL score.",
    },
    creditProfile: {
      heading: "My Credit Profile",
      historyLabel: "Credit History Availability",
      categoryLabel: "Credit Profile Category",
      explanationTitle: "Plain-Language Profile Explanation",
      reasonsTitle: "Key Reasons Identified",
      behaviourTitle: "Financial Behaviour Overview",
      buildNowBtn: "Run Cash-Flow Assessment",
      thinFileDesc: "You have limited borrowing history. This means lenders have insufficient information to understand your repayment behaviour.",
    },
    aiExplainer: {
      heading: "AI Credit Explainer & Voice Assistant",
      subtitle: "Ask in Odia, Hindi, or English by voice or text. Simple Class-6 language, zero jargon.",
      voiceTitle: "Voice Interaction",
      textTitle: "Ask by Text or Pick a Question",
      sampleQuestions: [
        "Why don't I have a CIBIL score?",
        "Why was my loan rejected?",
        "How can I improve my credit profile?",
        "What is a secured loan?",
      ],
      askPlaceholder: "Type your credit question here...",
      askBtn: "Ask AI Explainer",
      tierUsed: "AI Tier Used",
      confidence: "Confidence",
      humanEscalation: "AI confidence is low or data is incomplete — a human officer will review this case.",
    },
    assessment: {
      heading: "Cash-Flow Readiness Assessment",
      consentRequiredTitle: "Consent Required Before Assessment",
      consentRequiredDesc: "Grant consent for at least one synthetic data source before CreditSetu Lite computes your Cash-Flow Readiness.",
      goConsentBtn: "Go to Consent & Privacy",
      runAssessmentBtn: "Generate Illustrative Assessment",
      rerunBtn: "Recompute with Active Consent",
      sourcesUsed: "Consented Data Sources Used",
      degradedWarning: "Based on fewer than 3 sources — result is partially degraded.",
      insufficientTitle: "Not Enough Data to Estimate",
      insufficientDesc: "Fewer than 3 months of records or fewer than 2 consented sources were found. No artificial score was invented — routed for human officer review.",
      factorsTitle: "5-Factor Deterministic Breakdown",
      factorNames: {
        income_stability: "Income Stability",
        inflow_outflow_ratio: "Inflow / Outflow Ratio",
        savings_regularity: "Savings Regularity",
        bill_consistency: "Bill Payment Consistency",
        txn_diversity: "Transaction Diversity",
      },
      smsTitle: "SMS-Style Summary (< 300 chars)",
      copySms: "Copy SMS Summary",
      copied: "Copied!",
    },
    recommendations: {
      heading: "Personalized Financial Recommendations",
      subtitle: "Practical next steps to build formal credit readiness. Never guarantees loan approval.",
      whyMatters: "Why it matters",
      difficulty: "Effort / Difficulty",
      actionLabel: "Suggested Action",
      learnMore: "Learn More",
      noGuaranteeNote: "Educational guidance only — no loan approval or interest rate is guaranteed.",
      staticTips: [
        {
          id: "rec-secured",
          title: "1. Small Secured Loan",
          why: "A small FD-backed or gold-backed loan creates formal repayment entries reported to credit bureaus.",
          effort: "medium",
          action: "Ask a partner bank or cooperative about a starter ₹5,000–₹15,000 secured facility.",
        },
        {
          id: "rec-builder-card",
          title: "2. Credit-Builder Card",
          why: "Keeping card usage under 30% and paying in full builds positive monthly credit history.",
          effort: "low",
          action: "Compare FD-backed starter cards with zero annual fee and auto-debit alerts.",
        },
        {
          id: "rec-utility",
          title: "3. Utility & Rent Payment Reporting",
          why: "Paying electricity, gas, and mobile bills on time via UPI proves repayment discipline.",
          effort: "low",
          action: "Pay recurring bills via one consistent UPI ID before the due date every month.",
        },
        {
          id: "rec-svanidhi",
          title: "4. PM SVANidhi-Style Micro-Credit",
          why: "Street vendors and micro-earners may be eligible for collateral-free working capital.",
          effort: "medium",
          action: "Check your municipal vending certificate or SHG passbook in the Scheme Finder.",
        },
        {
          id: "rec-90day",
          title: "5. 90-Day Improvement Plan",
          why: "Three consecutive months of positive net savings lift thin-file cash-flow readiness.",
          effort: "high",
          action: "Save at least 10% of weekly receipts in a separate savings account for 90 days.",
        },
      ],
    },
    schemes: {
      heading: "Loan & Government Scheme Finder",
      subtitle: "Explore PM SVANidhi-style, Mudra-style, SHG-linkage, small business, and farmer assistance rules.",
      allCategories: "All Categories",
      disclaimer: "Eligibility rules indicate 'may be eligible' only — official sanction depends on partner bank & government verification.",
      eligibilityCriteria: "Criteria Met",
      missingCriteria: "Criteria Still Needed",
      requiredDocs: "Typical Information Needed",
      applyProcess: "Next Step via Human Officer",
    },
    applications: {
      heading: "My Applications & Referral Tracking",
      subtitle: "Every lender referral is reviewed and approved or rejected by a human officer.",
      submitCardTitle: "Prepare New Lender Referral",
      chooseLender: "Select Partner Lender Desk",
      submitBtn: "Submit Referral for Human Officer Review",
      queuedOfflineNote: "Offline mode active — referral is saved on this device and will sync automatically when online.",
      stages: [
        "1. Referral Created",
        "2. Submitted to Officer",
        "3. Under Human Review",
        "4. Officer Decision",
      ],
      refLabel: "Reference ID",
      submittedOn: "Submitted",
      officerRemarks: "Officer Remarks",
      lastUpdated: "Last Updated",
      emptyTitle: "No referrals submitted yet. Complete your Cash-Flow Assessment to submit one.",
    },
    consentCenter: {
      heading: "Consent & Privacy Center",
      subtitle: "Account Aggregator-style granular control. Withdraw anytime to delete derived data.",
      activeCardTitle: "Active Consent Artefact",
      noActiveConsent: "No active consent record yet. Toggle your data sources below and grant consent.",
      giveConsentBtn: "Give Consent",
      updateConsentBtn: "Update Consent",
      withdrawBtn: "Withdraw Consent",
      historyTitle: "Consent & Withdrawal History",
      accessedLabel: "Accessed",
      whyLabel: "Why needed",
      retentionLabel: "Retention",
      whoLabel: "Who sees it",
    },
    settings: {
      heading: "Settings & Accessibility",
      personalInfo: "Borrower Profile",
      personaSwitch: "Select Cash-Flow Reference Profile",
      accessibility: "Accessibility & Voice",
      speechSpeed: "Default Speech Speed",
      highContrast: "Extra High-Contrast Text",
      notifications: "Enable Application Status Alerts",
      assistedTitle: "Assisted Mode (CSC / Family Helper)",
      devFailSim: "AI Fallback Simulation Mode",
      resetAccount: "Reset Local Preferences",
      logoutBtn: "Logout",
    },
  },
};

const HI: RedesignCopy = {
  ...EN,
  nav: {
    brand: "क्रेडिटसेतु लाइट",
    tagline: "आर्थिक अवसरों का निर्माण।",
    home: "होम",
    howItWorks: "कैसे काम करता है",
    features: "मुख्य सुविधाएँ",
    about: "हमारे बारे में",
    login: "लॉगिन",
    getStarted: "शुरू करें",
    officerLogin: "अधिकारी पोर्टल",
    borrowerSignIn: "उधारकर्ता साइन इन",
    createAccount: "खाता बनाएँ",
    goToDashboard: "मेरे डैशबोर्ड पर जाएँ",
    officerDashboard: "अधिकारी डैशबोर्ड",
    adminDashboard: "एडमिन डैशबोर्ड",
    signOut: "साइन आउट",
  },
  theme: {
    label: "थीम",
    light: "लाइट",
    dark: "डार्क",
    system: "सिस्टम",
    toggleTooltip: "थीम बदलें (लाइट / डार्क / सिस्टम)",
  },
  portals: {
    heading: "अधिकारी एवं अनुपालन पोर्टल",
    subheading: "अधिकृत क्रेडिट अधिकारी और अनुपालन एडमिन संगठन क्रेडेंशियल से अलग साइन इन करें।",
    borrowerTitle: "उधारकर्ता प्रवेश",
    officerTitle: "अधिकारी पोर्टल — साइन इन",
    officerDesc: "रेफरल की समीक्षा करें, पात्रता जाँचें और 24 घंटे की SLA कतार प्रबंधित करें।",
    officerCta: "अधिकारी साइन इन",
    adminTitle: "एडमिन पोर्टल — साइन इन",
    adminDesc: "सिस्टम स्वास्थ्य, अधिकारी SLA, उपयोगकर्ता सूची और मास्क किए गए ऑडिट लॉग देखें।",
    adminCta: "एडमिन साइन इन",
  },
  offlineSw: {
    newVersionAvailable: "CreditSetu Lite का नया संस्करण उपलब्ध है।",
    refreshNow: "रीफ़्रेश करें",
  },
  hero: {
    badge: "AI फॉर भारत · कैश-फ़्लो तैयारी प्लेटफ़ॉर्म",
    title: "आपका आर्थिक भविष्य यहीं से शुरू होता है।",
    subtitle:
      "CIBIL स्कोर नहीं है? चिंता न करें। अपनी सहमति से अपना क्रेडिट प्रोफ़ाइल समझें, वित्तीय तैयारी बढ़ाएँ और AI सहायता से बेहतर ऋण विकल्प खोजें।",
    getStarted: "शुरू करें",
    exploreHow: "कैसे काम करता है देखें",
    voiceBtn: "वॉइस असिस्टेंट",
    noCibilCta: "CIBIL इतिहास नहीं है? यहाँ से शुरू करें।",
    trustBadges: ["गोपनीयता सर्वोपरि", "मुफ़्त मूल्यांकन", "मानव अधिकारी द्वारा सत्यापित"],
    previewLabel: "सांकेतिक तैयारी (CIBIL नहीं)",
    previewScoreTitle: "कैश-फ़्लो तैयारी",
    previewScoreNote: "सिंथेटिक डेटा · अधिकारी द्वारा जाँचा गया",
    previewGrowth: "6–12 महीने का कैश-फ़्लो रुझान",
    previewAi: "AI व्याख्याकार (ଓଡ଼ିଆ · हिन्दी · English)",
  },
  problem: {
    heading: "क्रेडिट इतिहास न होने का मतलब अवसरों की कमी नहीं होना चाहिए।",
    subheading: "करोड़ों मेहनती भारतीय रोज़ कमाते हैं, पर पारंपरिक ब्यूरो में दिखाई नहीं देते।",
    cards: [
      { title: "1. कोई CIBIL इतिहास नहीं", desc: "पहली बार उधार लेने वालों को बिना पुराने रिकॉर्ड के बैंक ऋण नहीं मिलता।" },
      { title: "2. कम क्रेडिट स्कोर", desc: "लोगों को पता ही नहीं चलता कि उनका स्कोर कम क्यों है या क्या सुधारें।" },
      { title: "3. वित्तीय बहिष्कार", desc: "छोटे विक्रेता, किसान और गिग कामगार अपनी दैनिक आय साबित नहीं कर पाते।" },
      { title: "4. साहूकारों पर निर्भरता", desc: "औपचारिक ऋण न मिलने पर महँगे अनौपचारिक ब्याज पर निर्भर होना पड़ता है।" },
    ],
  },
  howItWorks: {
    heading: "CreditSetu 5 आसान चरणों में कैसे काम करता है",
    subheading: "कम डिजिटल साक्षरता, आवाज़-प्रथम उपयोगकर्ताओं और CSC सहायकों के लिए निर्मित।",
    steps: [
      { title: "1. भाषा चुनें", desc: "किसी भी स्क्रीन पर उड़िया, हिंदी या अंग्रेज़ी चुनें।" },
      { title: "2. सहमति दें", desc: "तय करें कि कौन-से डेटा स्रोत उपयोग किए जाएँ।" },
      { title: "3. AI विश्लेषण", desc: "AI सरल शब्दों में आपकी क्रेडिट स्थिति समझाता है।" },
      { title: "4. तैयारी मूल्यांकन", desc: "सांकेतिक कैश-फ़्लो तैयारी स्कोर (0–100) प्राप्त करें।" },
      { title: "5. मानव सत्यापन", desc: "हर ऋण रेफरल की समीक्षा एक मानव अधिकारी करता है।" },
    ],
  },
  whoCanUse: {
    heading: "CreditSetu का उपयोग कौन कर सकता है?",
    subheading: "हर नए उधारकर्ता और मेहनती कामगार के लिए बनाया गया।",
    items: [
      "किसान",
      "रेहड़ी-पटरी विक्रेता",
      "गिग कामगार",
      "कॉलेज छात्र",
      "स्वयं सहायता समूह सदस्य",
      "घरेलू कामगार",
      "छोटे दुकानदार",
      "पहली बार उधार लेने वाले",
    ],
  },
  privacy: {
    heading: "आपका वित्तीय डेटा। आपका नियंत्रण।",
    subheading: "डेटा प्रोसेस होने से पहले स्पष्ट सहमति अनिवार्य है।",
    points: [
      "डेटा एक्सेस से पहले स्पष्ट और अलग-अलग सहमति।",
      "कोई वास्तविक बैंक पासवर्ड या क्रेडेंशियल नहीं माँगा जाता।",
      "कोई आधार, पैन या बैंक OTP संग्रह नहीं।",
      "किसी भी समय एक टैप से सहमति वापस लें और डेटा हटाएँ।",
      "AI और ऑडिट लॉग में सभी व्यक्तिगत पहचान चिह्न छिपाए जाते हैं।",
      "हर ऋण रेफरल के लिए मानव अधिकारी की स्वीकृति अनिवार्य।",
    ],
  },
  finalCta: {
    heading: "आज ही अपना आर्थिक भविष्य बनाना शुरू करें।",
    subtitle: "सहमति-आधारित कैश-फ़्लो मूल्यांकन 2 मिनट से कम समय में पूरा करें।",
    button: "मुफ़्त में शुरू करें",
  },
  auth: {
    ...EN.auth,
    leftHeading: "बेहतर आर्थिक भविष्य में आपका स्वागत है।",
    leftSubtitle: "उड़िया, हिंदी और अंग्रेज़ी में आवाज़-आधारित क्रेडिट सहायता — पूर्ण सहमति नियंत्रण के साथ।",
    loginHeading: "वापसी पर स्वागत है!",
    loginSubtitle: "अपने वित्तीय तैयारी डैशबोर्ड तक पहुँचें।",
    mobileTab: "मोबाइल OTP लॉगिन",
    mobileLabel: "मोबाइल नंबर",
    sendOtp: "OTP भेजें",
    verifyContinue: "सत्यापित करें और आगे बढ़ें",
    assistedPrompt: "मदद चाहिए? सहायक के साथ जारी रखें।",
    assistedBtn: "सहायक मोड खोलें (CSC / परिवार)",
    registerLinkText: "नया खाता बनाएँ",
    officerLinkText: "अधिकारी लॉगिन पर जाएँ",
    registerHeading: "अपनी वित्तीय यात्रा शुरू करें।",
    fullNameLabel: "पूरा नाम",
    preferredLangLabel: "पसंदीदा भाषा",
    categoryLabel: "उपयोगकर्ता श्रेणी",
    createAccountBtn: "खाता बनाएँ",
    continueWithGoogle: "Google से जारी रखें",
    signUpWithGoogle: "Google से साइन अप करें",
    signingInWithGoogle: "Google से जुड़ रहा है...",
    orDivider: "या",
    linkGoogleBanner:
      "अपने Google खाते को लिंक करने के लिए नीचे अपने ईमेल और पासवर्ड से साइन इन करें।",
    completeProfileTitle: "अपना उधारकर्ता प्रोफ़ाइल पूरा करें",
    completeProfileSubtitle:
      "डैशबोर्ड खोलने के लिए अपना 10 अंकों का मोबाइल नंबर, भाषा और श्रेणी जोड़ें।",
    completeProfileSelectCategory: "अपनी श्रेणी चुनें...",
    completeProfileCategoryError: "कृपया अपनी उपयोगकर्ता श्रेणी चुनें।",
    completeProfileSaveBtn: "सहेजें और डैशबोर्ड पर जाएं",
    completeProfileSaving: "प्रोफ़ाइल सहेजा जा रहा है...",
  },
  dashboard: {
    ...EN.dashboard,
    sidebar: {
      overview: "सारांश",
      creditProfile: "मेरा क्रेडिट प्रोफ़ाइल",
      aiExplainer: "AI क्रेडिट व्याख्याकार",
      assessment: "कैश-फ़्लो मूल्यांकन",
      recommendations: "वित्तीय सुझाव",
      schemes: "ऋण और योजना खोजक",
      applications: "मेरे आवेदन",
      consent: "सहमति और गोपनीयता",
      voiceAssistant: "वॉइस असिस्टेंट",
      settings: "सेटिंग्स",
      logout: "लॉगआउट",
    },
    topbar: {
      ...EN.dashboard.topbar,
      welcomePrefix: "नमस्ते,",
      welcomeSuffix: "! CreditSetu में आपका स्वागत है।",
      testOffline: "ऑफ़लाइन टेस्ट",
      goOnline: "ऑनलाइन जाएँ",
    },
  },
};

const OR: RedesignCopy = {
  ...EN,
  nav: {
    brand: "କ୍ରେଡିଟ୍‌ସେତୁ ଲାଇଟ୍",
    tagline: "ଆର୍ଥିକ ସୁଯୋଗ ନିର୍ମାଣ।",
    home: "ହୋମ୍",
    howItWorks: "କିପରି କାମ କରେ",
    features: "ମୁଖ୍ୟ ବିଶେଷତା",
    about: "ଆମ ବିଷୟରେ",
    login: "ଲଗଇନ୍",
    getStarted: "ଆରମ୍ଭ କରନ୍ତୁ",
    officerLogin: "ଅଧିକାରୀ ପୋର୍ଟାଲ୍",
    borrowerSignIn: "ଋଣଗ୍ରହୀତା ସାଇନ୍ ଇନ୍",
    createAccount: "ଆକାଉଣ୍ଟ ଖୋଲନ୍ତୁ",
    goToDashboard: "ମୋ ଡ୍ୟାଶବୋର୍ଡକୁ ଯାଆନ୍ତୁ",
    officerDashboard: "ଅଧିକାରୀ ଡ୍ୟାଶବୋର୍ଡ",
    adminDashboard: "ଆଡମିନ୍ ଡ୍ୟାଶବୋର୍ଡ",
    signOut: "ସାଇନ୍ ଆଉଟ୍",
  },
  theme: {
    label: "ଥିମ୍",
    light: "ଲାଇଟ୍",
    dark: "ଡାର୍କ",
    system: "ସିଷ୍ଟମ୍",
    toggleTooltip: "ଥିମ୍ ବଦଳାନ୍ତୁ (ଲାଇଟ୍ / ଡାର୍କ / ସିଷ୍ଟମ୍)",
  },
  portals: {
    heading: "ଅଧିକାରୀ ଓ ଅନୁପାଳନ ପୋର୍ଟାଲ୍",
    subheading: "ଅଧିକୃତ କ୍ରେଡିଟ୍ ଅଧିକାରୀ ଏବଂ ଅନୁପାଳନ ଆଡମିନ୍ ସଂସ୍ଥା ପରିଚୟପତ୍ର ସହିତ ଅଲଗା ସାଇନ୍ ଇନ୍ କରନ୍ତୁ।",
    borrowerTitle: "ଋଣଗ୍ରହୀତା ପ୍ରବେଶ",
    officerTitle: "ଅଧିକାରୀ ପୋର୍ଟାଲ୍ — ସାଇନ୍ ଇନ୍",
    officerDesc: "ରେଫରାଲ୍ ସମୀକ୍ଷା କରନ୍ତୁ, ଯୋଗ୍ୟତା ଯାଞ୍ଚ କରନ୍ତୁ ଏବଂ ୨୪ ଘଣ୍ଟା SLA ଧାଡ଼ି ପରିଚାଳନା କରନ୍ତୁ।",
    officerCta: "ଅଧିକାରୀ ସାଇନ୍ ଇନ୍",
    adminTitle: "ଆଡମିନ୍ ପୋର୍ଟାଲ୍ — ସାଇନ୍ ଇନ୍",
    adminDesc: "ସିଷ୍ଟମ୍ ସ୍ୱାସ୍ଥ୍ୟ, ଅଧିକାରୀ SLA, ବ୍ୟବହାରକାରୀ ତାଲିକା ଏବଂ ମାସ୍କ ଅଡିଟ୍ ଲଗ୍ ଦେଖନ୍ତୁ।",
    adminCta: "ଆଡମିନ୍ ସାଇନ୍ ଇନ୍",
  },
  offlineSw: {
    newVersionAvailable: "CreditSetu Lite ର ନୂଆ ସଂସ୍କରଣ ଉପଲବ୍ଧ।",
    refreshNow: "ରିଫ୍ରେସ୍ କରନ୍ତୁ",
  },
  hero: {
    badge: "AI ଫର୍ ଭାରତ · କ୍ୟାସ୍-ଫ୍ଲୋ ପ୍ରସ୍ତୁତି ପ୍ଲାଟଫର୍ମ",
    title: "ଆପଣଙ୍କ ଆର୍ଥିକ ଭବିଷ୍ୟତ ଏଠାରୁ ଆରମ୍ଭ ହୁଏ।",
    subtitle:
      "CIBIL ସ୍କୋର ନାହିଁ କି? ଚିନ୍ତା କରନ୍ତୁ ନାହିଁ। ଆପଣଙ୍କ ସମ୍ମତି ସହିତ କ୍ରେଡିଟ୍ ପ୍ରୋଫାଇଲ୍ ବୁଝନ୍ତୁ, ଆର୍ଥିକ ପ୍ରସ୍ତୁତି ଗଢ଼ନ୍ତୁ ଏବଂ AI ସହାୟତାରେ ଉତ୍ତମ ଋଣ ସୁଯୋଗ ଖୋଜନ୍ତୁ।",
    getStarted: "ଆରମ୍ଭ କରନ୍ତୁ",
    exploreHow: "କିପରି କାମ କରେ ଦେଖନ୍ତୁ",
    voiceBtn: "ଭଏସ୍ ଆସିଷ୍ଟାଣ୍ଟ",
    noCibilCta: "CIBIL ଇତିହାସ ନାହିଁ କି? ଏଠାରୁ ଆରମ୍ଭ କରନ୍ତୁ।",
    trustBadges: ["ଗୋପନୀୟତା ପ୍ରଥମେ", "ମାଗଣା ମୂଲ୍ୟାଙ୍କନ", "ମାନବ ଅଧିକାରୀଙ୍କ ଯାଞ୍ଚ"],
    previewLabel: "ସୂଚନାମୂଳକ ପ୍ରସ୍ତୁତି (CIBIL ନୁହେଁ)",
    previewScoreTitle: "କ୍ୟାସ୍-ଫ୍ଲୋ ପ୍ରସ୍ତୁତି",
    previewScoreNote: "ସିନ୍ଥେଟିକ୍ ତଥ୍ୟ · ଅଧିକାରୀଙ୍କ ସମୀକ୍ଷା",
    previewGrowth: "6–12 ମାସର କ୍ୟାସ୍-ଫ୍ଲୋ ଧାରା",
    previewAi: "AI ବ୍ୟାଖ୍ୟାକାରୀ (ଓଡ଼ିଆ · हिन्दी · English)",
  },
  problem: {
    heading: "କ୍ରେଡିଟ୍ ଇତିହାସ ନଥିବାରୁ ଆର୍ଥିକ ସୁଯୋଗ ବନ୍ଦ ହେବା ଉଚିତ ନୁହେଁ।",
    subheading: "ଲକ୍ଷ ଲକ୍ଷ ଶ୍ରମଜୀବୀ ପ୍ରତିଦିନ ଆୟ କରନ୍ତି, କିନ୍ତୁ ବ୍ୟାଙ୍କ ରେକର୍ଡରେ ଦେଖାଯାଆନ୍ତି ନାହିଁ।",
    cards: [
      { title: "1. CIBIL ଇତିହାସ ନାହିଁ", desc: "ପ୍ରଥମ ଥର ଋଣ ନେଉଥିବା ବ୍ୟକ୍ତିଙ୍କ ପାଖରେ ପୁରୁଣା ଋଣ ରେକର୍ଡ ନଥାଏ।" },
      { title: "2. କମ୍ କ୍ରେଡିଟ୍ ସ୍କୋର", desc: "ସ୍କୋର କାହିଁକି କମ୍ ଅଛି ବା କଣ ସୁଧାରିବେ ଲୋକେ ବୁଝିପାରନ୍ତି ନାହିଁ।" },
      { title: "3. ଆର୍ଥିକ ବହିଷ୍କାର", desc: "ଛୋଟ ବିକ୍ରେତା, ଚାଷୀ ଓ ଗିଗ୍ କର୍ମଚାରୀ ଦୈନିକ ଆୟ ପ୍ରମାଣ କରିପାରନ୍ତି ନାହିଁ।" },
      { title: "4. ସାହୁକାର ନିର୍ଭରତା", desc: "ବ୍ୟାଙ୍କ ଋଣ ନ ମିଳିବାରୁ ଅଧିକ ସୁଧରେ ସାହୁକାରଙ୍କ ଉପରେ ନିର୍ଭର କରିବାକୁ ପଡ଼େ।" },
    ],
  },
  howItWorks: {
    heading: "5ଟି ସହଜ ପଦକ୍ଷେପରେ CreditSetu କିପରି କାମ କରେ",
    subheading: "କମ୍ ଡିଜିଟାଲ୍ ଜ୍ଞାନ, ଭଏସ୍-ପ୍ରଥମ ବ୍ୟବହାରକାରୀ ଓ CSC ସହାୟକଙ୍କ ପାଇଁ।",
    steps: [
      { title: "1. ଭାଷା ବାଛନ୍ତୁ", desc: "ଯେକୌଣସି ସ୍କ୍ରିନରେ ଓଡ଼ିଆ, ହିନ୍ଦୀ କିମ୍ବା ଇଂରାଜୀ ବାଛନ୍ତୁ।" },
      { title: "2. ସମ୍ମତି ଦିଅନ୍ତୁ", desc: "କେଉଁ ତଥ୍ୟ ବ୍ୟବହାର ହେବ ଆପଣ ନିଜେ ବାଛନ୍ତୁ।" },
      { title: "3. AI ବିଶ୍ଳେଷଣ", desc: "AI ସହଜ ଭାଷାରେ ଆପଣଙ୍କ କ୍ରେଡିଟ୍ ସ୍ଥିତି ବୁଝାଏ।" },
      { title: "4. ପ୍ରସ୍ତୁତି ମୂଲ୍ୟାଙ୍କନ", desc: "ସୂଚନାମୂଳକ କ୍ୟାସ୍-ଫ୍ଲୋ ପ୍ରସ୍ତୁତି ସ୍କୋର (0–100) ପାଆନ୍ତୁ।" },
      { title: "5. ମାନବ ଯାଞ୍ଚ", desc: "ପ୍ରତିଟି ଋଣ ସୁପାରିଶକୁ ଜଣେ ମାନବ ଅଧିକାରୀ ଯାଞ୍ଚ କରନ୍ତି।" },
    ],
  },
  whoCanUse: {
    heading: "CreditSetu କିଏ ବ୍ୟବହାର କରିପାରିବେ?",
    subheading: "ପ୍ରତିଟି ନୂଆ ଋଣଗ୍ରହୀତା ଏବଂ କର୍ମଜୀବୀଙ୍କ ପାଇଁ ନିର୍ମିତ।",
    items: [
      "ଚାଷୀ",
      "ରାସ୍ତାକଡ଼ ବିକ୍ରେତା",
      "ଗିଗ୍ କର୍ମଚାରୀ",
      "କଲେଜ ଛାତ୍ରଛାତ୍ରୀ",
      "ସ୍ୱୟଂ ସହାୟକ ଗୋଷ୍ଠୀ ସଦସ୍ୟ",
      "ଘରୋଇ କର୍ମଚାରୀ",
      "ଛୋଟ ଦୋକାନୀ",
      "ପ୍ରଥମ ଥର ଋଣଗ୍ରହୀତା",
    ],
  },
  privacy: {
    heading: "ଆପଣଙ୍କ ଆର୍ଥିକ ତଥ୍ୟ। ଆପଣଙ୍କ ନିୟନ୍ତ୍ରଣ।",
    subheading: "କୌଣସି ତଥ୍ୟ ପଢ଼ିବା ପୂର୍ବରୁ ସ୍ପଷ୍ଟ ସମ୍ମତି ବାଧ୍ୟତାମୂଳକ।",
    points: [
      "ତଥ୍ୟ ପ୍ରବେଶ ପୂର୍ବରୁ ପୃଥକ ସମ୍ମତି।",
      "କୌଣସି ଅସଲି ବ୍ୟାଙ୍କ ପାସୱାର୍ଡ ଦରକାର ନାହିଁ।",
      "ଆଧାର, ପ୍ୟାନ୍ କିମ୍ବା ବ୍ୟାଙ୍କ OTP ସଂଗ୍ରହ କରାଯାଏ ନାହିଁ।",
      "ଯେକୌଣସି ସମୟରେ ସମ୍ମତି ପ୍ରତ୍ୟାହାର କରି ତଥ୍ୟ ବିଲୋପ କରନ୍ତୁ।",
      "AI ଏବଂ ଅଡିଟ୍ ଲଗ୍‌ରେ ବ୍ୟକ୍ତିଗତ ପରିଚୟ ଲୁଚାଯାଏ।",
      "ପ୍ରତିଟି ଋଣ ସୁପାରିଶରେ ମାନବ ଅଧିକାରୀଙ୍କ ଅନୁମୋଦନ ବାଧ୍ୟତାମୂଳକ।",
    ],
  },
  finalCta: {
    heading: "ଆଜିହିଁ ଆପଣଙ୍କ ଆର୍ଥିକ ଭବିଷ୍ୟତ ଗଢ଼ିବା ଆରମ୍ଭ କରନ୍ତୁ।",
    subtitle: "ସମ୍ମତି-ଆଧାରିତ କ୍ୟାସ୍-ଫ୍ଲୋ ମୂଲ୍ୟାଙ୍କନ 2 ମିନିଟରୁ କମ୍ ସମୟରେ ସମ୍ପୂର୍ଣ୍ଣ କରନ୍ତୁ।",
    button: "ମାଗଣାରେ ଆରମ୍ଭ କରନ୍ତୁ",
  },
  auth: {
    ...EN.auth,
    leftHeading: "ଉତ୍ତମ ଆର୍ଥିକ ଭବିଷ୍ୟତକୁ ସ୍ୱାଗତ।",
    leftSubtitle: "ଓଡ଼ିଆ, ହିନ୍ଦୀ ଓ ଇଂରାଜୀରେ ଭଏସ୍-ଆଧାରିତ କ୍ରେଡିଟ୍ ସହାୟତା — ସମ୍ପୂର୍ଣ୍ଣ ସମ୍ମତି ନିୟନ୍ତ୍ରଣ ସହିତ।",
    loginHeading: "ସ୍ୱାଗତ!",
    loginSubtitle: "ଆପଣଙ୍କ ଆର୍ଥିକ ପ୍ରସ୍ତୁତି ଡ୍ୟାସବୋର୍ଡ ଖୋଲନ୍ତୁ।",
    mobileTab: "ମୋବାଇଲ୍ OTP ଲଗଇନ୍",
    mobileLabel: "ମୋବାଇଲ୍ ନମ୍ବର",
    sendOtp: "OTP ପଠାନ୍ତୁ",
    verifyContinue: "ଯାଞ୍ଚ କରନ୍ତୁ ଓ ଆଗକୁ ବଢ଼ନ୍ତୁ",
    assistedPrompt: "ସାହାଯ୍ୟ ଦରକାର କି? ସହାୟକଙ୍କ ସହିତ ଜାରି ରଖନ୍ତୁ।",
    assistedBtn: "ସହାୟକ ମୋଡ୍ (CSC / ପରିବାର)",
    registerLinkText: "ନୂଆ ଖାତା ଖୋଲନ୍ତୁ",
    officerLinkText: "ଅଧିକାରୀ ଲଗଇନ୍‌କୁ ଯାଆନ୍ତୁ",
    registerHeading: "ଆପଣଙ୍କ ଆର୍ଥିକ ଯାତ୍ରା ଆରମ୍ଭ କରନ୍ତୁ।",
    fullNameLabel: "ସମ୍ପୂର୍ଣ୍ଣ ନାମ",
    preferredLangLabel: "ପସନ୍ଦର ଭାଷା",
    categoryLabel: "ବ୍ୟବହାରକାରୀ ବର୍ଗ",
    createAccountBtn: "ଖାତା ତିଆରି କରନ୍ତୁ",
    continueWithGoogle: "Google ସହିତ ଜାରି ରଖନ୍ତୁ",
    signUpWithGoogle: "Google ସହିତ ସାଇନ୍ ଅପ୍ କରନ୍ତୁ",
    signingInWithGoogle: "Google ସହିତ ଯୋଡ଼ାଯାଉଛି...",
    orDivider: "କିମ୍ବା",
    linkGoogleBanner:
      "ଆପଣଙ୍କ Google ଖାତା ଲିଙ୍କ୍ କରିବାକୁ ତଳେ ଆପଣଙ୍କ ଇମେଲ୍ ଓ ପାସୱାର୍ଡ ସହିତ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ।",
    completeProfileTitle: "ଆପଣଙ୍କ ଋଣଗ୍ରହୀତା ପ୍ରୋଫାଇଲ୍ ସମ୍ପୂର୍ଣ୍ଣ କରନ୍ତୁ",
    completeProfileSubtitle:
      "ଡ୍ୟାସବୋର୍ଡ ଖୋଲିବା ପାଇଁ ଆପଣଙ୍କ ୧୦ ଅଙ୍କ ମୋବାଇଲ୍ ନମ୍ବର, ଭାଷା ଓ ବର୍ଗ ଦିଅନ୍ତୁ।",
    completeProfileSelectCategory: "ଆପଣଙ୍କ ବର୍ଗ ବାଛନ୍ତୁ...",
    completeProfileCategoryError: "ଦୟାକରି ଆପଣଙ୍କ ବ୍ୟବହାରକାରୀ ବର୍ଗ ବାଛନ୍ତୁ।",
    completeProfileSaveBtn: "ସେଭ୍ କରି ଡ୍ୟାସବୋର୍ଡକୁ ଯାଆନ୍ତୁ",
    completeProfileSaving: "ପ୍ରୋଫାଇଲ୍ ସେଭ୍ ହେଉଛି...",
  },
  dashboard: {
    ...EN.dashboard,
    sidebar: {
      overview: "ସାରାଂଶ",
      creditProfile: "ମୋ କ୍ରେଡିଟ୍ ପ୍ରୋଫାଇଲ୍",
      aiExplainer: "AI କ୍ରେଡିଟ୍ ବ୍ୟାଖ୍ୟାକାରୀ",
      assessment: "କ୍ୟାସ୍-ଫ୍ଲୋ ମୂଲ୍ୟାଙ୍କନ",
      recommendations: "ଆର୍ଥିକ ପରାମର୍ଶ",
      schemes: "ଋଣ ଓ ଯୋଜନା ଖୋଜନ୍ତୁ",
      applications: "ମୋ ଆବେଦନ",
      consent: "ସମ୍ମତି ଓ ଗୋପନୀୟତା",
      voiceAssistant: "ଭଏସ୍ ଆସିଷ୍ଟାଣ୍ଟ",
      settings: "ସେଟିଂସ୍",
      logout: "ଲଗଆଉଟ୍",
    },
    topbar: {
      ...EN.dashboard.topbar,
      welcomePrefix: "ନମସ୍କାର,",
      welcomeSuffix: "! CreditSetu କୁ ସ୍ୱାଗତ।",
      testOffline: "ଅଫଲାଇନ୍ ଟେଷ୍ଟ",
      goOnline: "ଅନଲାଇନ୍ ଯାଆନ୍ତୁ",
    },
  },
};

export const REDESIGN_COPY: Record<Lang, RedesignCopy> = {
  en: EN,
  hi: HI,
  or: OR,
};

export function getRedesignCopy(lang: Lang): RedesignCopy {
  return REDESIGN_COPY[lang] ?? EN;
}
