export type LocaleCode = 'en' | 'hi';

export interface LandingCopy {
  nav: {
    howItWorks: string;
    clinicalSafety: string;
    hospitals: string;
    patientLogin: string;
    clinicianConsole: string;
  };
  hero: {
    eyebrow: string;
    headline: string;
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
    assurance: string;
    cardTitle: string;
    cardDay: string;
    cardSub: string;
    cardBadge: string;
    taskOne: string;
    taskTwo: string;
    progressLabel: string;
    medSafetyTitle: string;
    medSafetySub: string;
    principles: readonly [string, string, string];
  };
  journey: {
    eyebrow: string;
    headline: string;
    subtitle: string;
    steps: readonly {
      num: string;
      title: string;
      desc: string;
      linkText: string;
    }[];
  };
  features: {
    eyebrow: string;
    headline: string;
    subtitle: string;
    reconciledEyebrow: string;
    reconciledTitle: string;
    reconciledDesc: string;
    buckets: readonly { title: string; count: string; caption: string; highlighted?: boolean }[];
    caregiverEyebrow: string;
    caregiverTitle: string;
    caregiverDesc: string;
    caregiverSampleName: string;
    caregiverSampleScope: string;
    caregiverSampleExpiry: string;
    historyEyebrow: string;
    historyTitle: string;
    historyDesc: string;
    privacyEyebrow: string;
    privacyTitle: string;
    privacyDesc: string;
    privacyPushTitle: string;
    privacyPushSub: string;
  };
  trust: {
    eyebrow: string;
    headline: string;
    disclaimer: string;
    boundaryTitleLine1: string;
    boundaryTitleLine2: string;
    boundaryBody: string;
  };
  pilot: {
    eyebrow: string;
    headlineLine1: string;
    headlineLine2: string;
    body: string;
    cta: string;
    meta: string;
  };
  footer: {
    tagline1: string;
    tagline2: string;
    subline: string;
    copyright: string;
  };
}

export const LANDING_COPY: Record<LocaleCode, LandingCopy> = {
  en: {
    nav: {
      howItWorks: 'How It Works',
      clinicalSafety: 'Clinical Safety',
      hospitals: 'Hospitals',
      patientLogin: 'Patient Login',
      clinicianConsole: 'Clinician Console',
    },
    hero: {
      eyebrow: 'A SAFER WAY HOME',
      headline: 'Bridge the gap from hospital discharge to safe recovery at home.',
      subtitle:
        'Clinician-approved plans. Verified medicines. Caregivers you choose. One connected path to recovery, with you in control.',
      primaryCta: 'Explore your care journey',
      secondaryCta: 'Partner with Wellnest',
      assurance: 'Human care. Never AI diagnosis.',
      cardTitle: 'Your recovery plan',
      cardDay: 'DAY 03',
      cardSub: 'A little better, every day.',
      cardBadge: '✓  Confirmed by Dr. Rao',
      taskOne: 'Morning medicines',
      taskTwo: '10-minute gentle walk',
      progressLabel: '2 of 3 tasks complete',
      medSafetyTitle: 'Med Safety',
      medSafetySub: 'Reviewed. Reconciled. Ready.',
      principles: [
        'Built around patients',
        'Connected to clinical teams',
        'Shared only with permission',
      ],
    },
    journey: {
      eyebrow: 'FROM DISCHARGE TO EVERYDAY',
      headline: 'One plan. A connected circle of care.',
      subtitle: 'A clear handoff, shared responsibility, and a safer next step at every stage.',
      steps: [
        {
          num: '01',
          title: 'Clinician publishes a verified plan',
          desc: 'Your discharge instructions, medicines, and follow-ups — reviewed and released by your clinical team.',
          linkText: '↗  Verified at the source',
        },
        {
          num: '02',
          title: 'Patient & scoped caregiver coordinate',
          desc: 'Invite the people you trust. Choose exactly what they can see and for how long.',
          linkText: '↗  You set the permissions',
        },
        {
          num: '03',
          title: 'Track tasks & escalate safely',
          desc: 'Stay on top of daily care. Know when and how to reach your care team for help.',
          linkText: '↗  A clear path to support',
        },
      ],
    },
    features: {
      eyebrow: 'DESIGNED FOR THE REAL WORLD',
      headline: 'Complex care. Beautifully coordinated.',
      subtitle: 'The details that protect your recovery, without adding to your day.',
      reconciledEyebrow: 'MEDICINE CLARITY',
      reconciledTitle: 'Three lists. One safe picture.',
      reconciledDesc:
        'Home, discharge, and reconciled medicines, side by side. Only your clinician approves changes.',
      buckets: [
        { title: 'Home', count: '3 medicines', caption: 'Before admission' },
        { title: 'Discharge', count: '4 medicines', caption: 'Hospital plan' },
        { title: 'Reconciled', count: '4 verified', caption: 'Clinician approved', highlighted: true },
      ],
      caregiverEyebrow: 'PERMISSION, NOT PASSWORDS',
      caregiverTitle: 'Your circle. Your control.',
      caregiverDesc:
        'Share tasks, not your entire health record. Set a scope and an expiry — revoke access anytime.',
      caregiverSampleName: 'Ananya · Daughter',
      caregiverSampleScope: 'Tasks + appointments only',
      caregiverSampleExpiry: 'Access ends 24 Oct · 6:00 PM',
      historyEyebrow: 'A TRUSTED RECORD',
      historyTitle: 'Every plan has a history.',
      historyDesc:
        'A read-only snapshot preserves what was approved, by whom, and when. No silent edits.',
      privacyEyebrow: 'PRIVACY BY DEFAULT',
      privacyTitle: 'Useful alerts. Zero PHI.',
      privacyDesc:
        'Lock-screen notifications never expose diagnoses, medicines, or personal health details.',
      privacyPushTitle: 'You have a care update.',
      privacyPushSub: 'Open Wellnest to view securely.',
    },
    trust: {
      eyebrow: 'GLOBAL BY DESIGN. HUMAN AT HEART.',
      headline: 'Built for trust, across borders.',
      disclaimer:
        'Alignment describes design principles, not certification. Deployment-specific legal and security review is required.',
      boundaryTitleLine1: 'Care coordination.',
      boundaryTitleLine2: 'Not clinical judgment.',
      boundaryBody:
        'Wellnest does not diagnose, prescribe, or replace a clinician. Plans and medicine changes require clinician approval. For emergencies, contact local emergency services.',
    },
    pilot: {
      eyebrow: 'FOR FORWARD-THINKING HOSPITALS',
      headlineLine1: 'A better discharge is',
      headlineLine2: 'a better beginning.',
      body: 'Bring your teams, patients, and caregivers onto one trusted path home. Start with a focused hospital pilot.',
      cta: 'Let’s plan your pilot  ↗',
      meta: 'Clinician-led workflows · Patient-controlled access',
    },
    footer: {
      tagline1: 'A connected circle of care.',
      tagline2: 'A more confident journey home.',
      subline: 'Global care. Personal control.',
      copyright: '© 2026 Wellnest. All rights reserved.',
    },
  },
  hi: {
    nav: {
      howItWorks: 'कैसे काम करता है',
      clinicalSafety: 'क्लिनिकल सुरक्षा',
      hospitals: 'अस्पताल',
      patientLogin: 'मरीज़ लॉगिन',
      clinicianConsole: 'क्लिनिशियन कंसोल',
    },
    hero: {
      eyebrow: 'घर लौटने का सुरक्षित रास्ता',
      headline: 'अस्पताल से छुट्टी और घर पर सुरक्षित देखभाल के बीच की दूरी मिटाएँ।',
      subtitle:
        'डॉक्टर द्वारा अनुमोदित योजना। सत्यापित दवाइयाँ। आपकी पसंद के देखभालकर्ता। पूर्ण नियंत्रण आपके हाथ में।',
      primaryCta: 'अपनी देखभाल यात्रा शुरू करें',
      secondaryCta: 'Wellnest से जुड़ें',
      assurance: 'मानव देखभाल। कोई AI निदान नहीं।',
      cardTitle: 'आपकी रिकवरी योजना',
      cardDay: 'दिन 03',
      cardSub: 'हर दिन थोड़ा बेहतर।',
      cardBadge: '✓  डॉ. राव द्वारा सत्यापित',
      taskOne: 'सुबह की दवाइयाँ',
      taskTwo: '10 मिनट हल्की चहलकदमी',
      progressLabel: '3 में से 2 कार्य पूरे',
      medSafetyTitle: 'दवा सुरक्षा',
      medSafetySub: 'समीक्षित। मिलान किया गया।',
      principles: [
        'मरीज़ को केंद्र में रखकर बनाया गया',
        'क्लिनिकल टीम से जुड़ा हुआ',
        'केवल आपकी अनुमति से साझा',
      ],
    },
    journey: {
      eyebrow: 'डिस्चार्ज से रोज़मर्रा की देखभाल तक',
      headline: 'एक योजना। जुड़ा हुआ देखभाल चक्र।',
      subtitle: 'स्पष्ट हैंडऑफ़, साझा ज़िम्मेदारी और हर कदम पर सुरक्षित मार्गदर्शन।',
      steps: [
        {
          num: '01',
          title: 'क्लिनिशियन सत्यापित योजना जारी करते हैं',
          desc: 'आपके डिस्चार्ज निर्देश, दवाइयाँ और फॉलो-अप आपकी मेडिकल टीम द्वारा जाँचे और जारी किए जाते हैं।',
          linkText: '↗  स्रोत से सत्यापित',
        },
        {
          num: '02',
          title: 'मरीज़ और सीमित देखभालकर्ता समन्वय करते हैं',
          desc: 'जिन पर आप भरोसा करते हैं उन्हें आमंत्रित करें। तय करें कि वे क्या और कब तक देख सकते हैं।',
          linkText: '↗  अनुमतियाँ आप तय करते हैं',
        },
        {
          num: '03',
          title: 'दैनिक कार्य ट्रैक करें और सुरक्षित संपर्क करें',
          desc: 'रोज़ की देखभाल पर नज़र रखें और ज़रूरत पड़ने पर अपनी टीम से समय पर संपर्क करें।',
          linkText: '↗  सहायता का स्पष्ट मार्ग',
        },
      ],
    },
    features: {
      eyebrow: 'वास्तविक देखभाल के लिए डिज़ाइन किया गया',
      headline: 'जटिल देखभाल। सरल और सुरक्षित समन्वय।',
      subtitle: 'वे सावधानियाँ जो बिना बोझ बढ़ाए आपकी रिकवरी को सुरक्षित रखती हैं।',
      reconciledEyebrow: 'दवाइयों की स्पष्टता',
      reconciledTitle: 'तीन सूचियाँ। एक सुरक्षित तस्वीर।',
      reconciledDesc:
        'घर की दवाइयाँ, डिस्चार्ज दवाइयाँ और अंतिम मिलान सूची एक साथ। बदलाव केवल डॉक्टर ही अनुमोदित करते हैं।',
      buckets: [
        { title: 'घर की दवाइयाँ', count: '3 दवाइयाँ', caption: 'भर्ती से पहले' },
        { title: 'डिस्चार्ज', count: '4 दवाइयाँ', caption: 'अस्पताल योजना' },
        { title: 'सत्यापित', count: '4 सत्यापित', caption: 'क्लिनिशियन अनुमोदित', highlighted: true },
      ],
      caregiverEyebrow: 'पासवर्ड नहीं, अनुमति',
      caregiverTitle: 'आपका परिवार। आपका नियंत्रण।',
      caregiverDesc:
        'पूरा मेडिकल रिकॉर्ड नहीं, केवल तय कार्य साझा करें। समय सीमा सेट करें और कभी भी एक्सेस रोकें।',
      caregiverSampleName: 'अनन्या · बेटी',
      caregiverSampleScope: 'केवल कार्य और अपॉइंटमेंट',
      caregiverSampleExpiry: 'एक्सेस समाप्त: 24 अक्टूबर · 6:00 PM',
      historyEyebrow: 'विश्वसनीय रिकॉर्ड',
      historyTitle: 'हर योजना का स्पष्ट इतिहास।',
      historyDesc: 'हर स्वीकृत संस्करण अपरिवर्तनीय रूप से सुरक्षित रहता है — कोई चुपचाप बदलाव नहीं।',
      privacyEyebrow: 'डिफ़ॉल्ट रूप से गोपनीयता',
      privacyTitle: 'उपयोगी अलर्ट। शून्य निजी डेटा लीक।',
      privacyDesc: 'लॉक-स्क्रीन नोटिफिकेशन में कभी भी बीमारी या दवाई का नाम नहीं दिखता।',
      privacyPushTitle: 'आपके लिए देखभाल अपडेट है।',
      privacyPushSub: 'सुरक्षित रूप से देखने के लिए Wellnest खोलें।',
    },
    trust: {
      eyebrow: 'वैश्विक मानक। मानवीय संवेदना।',
      headline: 'विश्वास और सुरक्षा के लिए निर्मित।',
      disclaimer: 'यह डिज़ाइन सिद्धांतों को दर्शाता है, कानूनी प्रमाणन को नहीं। हर परिनियोजन से पहले स्वतंत्र समीक्षा आवश्यक है।',
      boundaryTitleLine1: 'देखभाल समन्वय।',
      boundaryTitleLine2: 'चिकित्सीय निर्णय नहीं।',
      boundaryBody:
        'Wellnest न निदान करता है और न ही डॉक्टर की जगह लेता है। सभी योजनाओं और दवाइयों के बदलाव के लिए डॉक्टर की स्वीकृति आवश्यक है। आपात स्थिति में स्थानीय आपातकालीन सेवाओं से संपर्क करें।',
    },
    pilot: {
      eyebrow: 'अग्रणी अस्पतालों के लिए',
      headlineLine1: 'बेहतर डिस्चार्ज ही',
      headlineLine2: 'सुरक्षित रिकवरी की शुरुआत है।',
      body: 'अपनी क्लिनिकल टीम, मरीज़ और परिवार को एक सुरक्षित मार्ग पर जोड़ें। छोटे पायलट के साथ शुरू करें।',
      cta: 'अस्पताल पायलट शुरू करें  ↗',
      meta: 'क्लिनिशियन-निर्देशित कार्यप्रवाह · मरीज़-नियंत्रित एक्सेस',
    },
    footer: {
      tagline1: 'जुड़ा हुआ देखभाल चक्र।',
      tagline2: 'घर की ओर अधिक सुरक्षित यात्रा।',
      subline: 'वैश्विक मानक। व्यक्तिगत नियंत्रण।',
      copyright: '© 2026 Wellnest. सर्वाधिकार सुरक्षित।',
    },
  },
};
