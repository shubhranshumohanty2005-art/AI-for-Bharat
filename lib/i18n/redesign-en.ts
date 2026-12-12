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
    officerLoginSubtitle: string;
    adminLoginSubtitle: string;
    staffBadge: string;
    workCredentialsHeading: string;
    adminPortalBadge: string;
    officerPortalBadge: string;
    workEmailLabel: string;
    workEmailPlaceholderAdmin: string;
    workEmailPlaceholderOfficer: string;
    backToBorrowerHome: string;
    needOfficerPortal: string;
    needAdminPortal: string;
    staffRoutingNote: string;
    firebaseNote: string;
    loadingOfficer: string;
    loadingAdmin: string;
    loadingStaff: string;
    activeSessionPrefix: string;
    roleAdmin: string;
    roleOfficer: string;
    continueToAdminDashboard: string;
    continueToOfficerDashboard: string;
    signOut: string;
    accessDeniedRole: string;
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
    backToHome: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    passwordWithMinLabel: string;
    forgotPassword: string;
    sendingReset: string;
    signInBtn: string;
    signingInBtn: string;
    hideBtn: string;
    helperIdLabel: string;
    helperIdPlaceholder: string;
    centreCodeLabel: string;
    centreCodePlaceholder: string;
    assistedConsentText: string;
    validationEmail: string;
    validationPasswordMin: string;
    validationAssisted: string;
    validationEmailForReset: string;
    resetSentTemplate: string;
    signInFailed: string;
    resetFailed: string;
    assistedValidationFailed: string;
    googleSignInFailed: string;
    validationFullName: string;
    validationMobile: string;
    registrationFailed: string;
    googleSignUpFailed: string;
    googleAccountLabel: string;
    validationSignInAgain: string;
    saveProfileFailed: string;
    languageSelectorLabel: string;
    illustrationAlt: string;
    svgNoCibil: string;
    svgAiExplainer: string;
    svgCashFlowReady: string;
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

export const EN: RedesignCopy = {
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
    officerLoginSubtitle:
      "Separate Officer & Compliance Admin login. Officers are routed to the Officer Overview (/officer/dashboard) and Compliance Admins to the Admin Dashboard (/admin/dashboard).",
    adminLoginSubtitle:
      "Compliance Admin sign-in. Inspect system health, user/officer rosters, SLA queues, and masked append-only audit logs.",
    staffBadge: "CreditSetu Lite · Separate Staff & Compliance Portal",
    workCredentialsHeading: "Sign in with Work Credentials",
    adminPortalBadge: "Admin Portal",
    officerPortalBadge: "Officer Portal",
    workEmailLabel: "Work Email",
    workEmailPlaceholderAdmin: "admin@your-organization.org",
    workEmailPlaceholderOfficer: "officer@your-organization.org",
    backToBorrowerHome: "Back to Borrower Home",
    needOfficerPortal: "Need the Credit Officer review portal?",
    needAdminPortal: "Are you a Compliance Admin?",
    staffRoutingNote:
      "Separate from the Borrower Home (/) experience. Officers route to /officer/dashboard and Admins route to /admin/dashboard.",
    firebaseNote:
      "Authenticated via Firebase Auth custom claims (officer / admin) with Authorization: Bearer <token>. Staff accounts are provisioned by an administrator; self-service staff signup is disabled.",
    loadingOfficer: "Loading Officer Login...",
    loadingAdmin: "Loading Admin Login...",
    loadingStaff: "Loading Staff Portal Login...",
    activeSessionPrefix: "Active session:",
    roleAdmin: "Admin",
    roleOfficer: "Officer",
    continueToAdminDashboard: "Continue to Admin Dashboard",
    continueToOfficerDashboard: "Continue to Officer Dashboard",
    signOut: "Sign Out",
    accessDeniedRole:
      "Access denied: this account does not have an officer or admin role claim.",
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
    backToHome: "Back to Home",
    emailLabel: "Email Address",
    emailPlaceholder: "name@example.com",
    passwordLabel: "Password",
    passwordPlaceholder: "Enter your password",
    passwordWithMinLabel: "Password (min 6 characters)",
    forgotPassword: "Forgot Password?",
    sendingReset: "Sending reset...",
    signInBtn: "Sign In",
    signingInBtn: "Signing in...",
    hideBtn: "Hide",
    helperIdLabel: "Helper ID",
    helperIdPlaceholder: "Helper ID (CSC-OD-104)",
    centreCodeLabel: "Centre Code",
    centreCodePlaceholder: "Centre Code (CUTTACK-09)",
    assistedConsentText:
      "User consents to Assisted Mode. Helper gets zero wider data access than the user.",
    validationEmail: "Please enter a valid email address.",
    validationPasswordMin: "Password must be at least 6 characters.",
    validationAssisted:
      "Please enter Helper ID, Centre Code, and confirm user consent for Assisted Mode.",
    validationEmailForReset:
      "Please enter your email address above first to reset your password.",
    resetSentTemplate:
      "Password reset email sent to {{email}}. Please check your inbox.",
    signInFailed: "Sign-in failed.",
    resetFailed: "Unable to send password reset email.",
    assistedValidationFailed: "Assisted mode validation failed.",
    googleSignInFailed: "Google sign-in failed.",
    validationFullName: "Please enter your full name (at least 2 characters).",
    validationMobile: "Please enter a valid 10-digit mobile number.",
    registrationFailed: "Registration failed.",
    googleSignUpFailed: "Google sign-up failed.",
    googleAccountLabel: "Google account:",
    validationSignInAgain: "Please sign in again before saving your profile.",
    saveProfileFailed: "Failed to save profile.",
    languageSelectorLabel: "Language selector",
    illustrationAlt:
      "Illustration of a borrower interacting with an AI voice financial assistant",
    svgNoCibil: "No CIBIL score?",
    svgAiExplainer: "AI Explainer",
    svgCashFlowReady: "₹ Cash-Flow Ready",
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
