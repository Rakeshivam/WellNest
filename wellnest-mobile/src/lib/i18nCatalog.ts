export type MobileLanguage = 'en' | 'hi';

export interface MobileTranslationCatalog {
  readonly common: {
    readonly profile: string;
    readonly back: string;
    readonly cancel: string;
    readonly done: string;
    readonly save: string;
    readonly saving: string;
    readonly sending: string;
    readonly listen: string;
    readonly stopAudio: string;
    readonly dayPrefix: string;
    readonly urgentHelpCompact: string;
    readonly clinicDefault: string;
    readonly emergencyTitle: string;
    readonly emergencyBodyPrefix: string;
    readonly callNowSuffix: string;
    readonly switchLanguageLabel: string;
    readonly toggleToLangText: string;
  };
  readonly tabs: {
    readonly home: string;
    readonly meds: string;
    readonly tasks: string;
    readonly care: string;
  };
  readonly periods: {
    readonly morning: string;
    readonly afternoon: string;
    readonly evening: string;
    readonly night: string;
  };
  readonly meals: {
    readonly BEFORE_FOOD: string;
    readonly AFTER_FOOD: string;
    readonly WITH_FOOD: string;
    readonly ANYTIME: string;
  };
  readonly verification: {
    readonly CLINICIAN_CONFIRMED: string;
    readonly STAFF_REVIEWED: string;
    readonly IMPORTED_UNVERIFIED: string;
    readonly DISCREPANCY_FLAGGED: string;
    readonly PATIENT_ACKNOWLEDGED: string;
    readonly SELF_ENTERED: string;
    readonly confirmedByPharmacist: string;
  };
  readonly onboarding: {
    readonly stepOfTotal: string;
    readonly heroTitle: string;
    readonly heroSubtitle: string;
    readonly chooseCareTypeTitle: string;
    readonly hospitalOptionTitle: string;
    readonly hospitalOptionSub: string;
    readonly personalOptionTitle: string;
    readonly personalOptionSub: string;
    readonly nextBtn: string;
    readonly backBtn: string;
    readonly hospitalCodeTitle: string;
    readonly hospitalCodeVerified: string;
    readonly hospitalCodeHint: string;
    readonly hospitalCodePlaceholder: string;
    readonly hospitalCodeNotFound: string;
    readonly verifyAccountTitle: string;
    readonly phoneTab: string;
    readonly emailTab: string;
    readonly namePlaceholder: string;
    readonly phoneLabel: string;
    readonly phoneHint: string;
    readonly emailPlaceholder: string;
    readonly sendOtpBtn: string;
    readonly otpSentNotePrefix: string;
    readonly otpPlaceholder: string;
    readonly verifyOtpBtn: string;
    readonly resendOtpBtn: string;
    readonly dobTitle: string;
    readonly dobHint: string;
    readonly dobDayPlaceholder: string;
    readonly dobMonthPlaceholder: string;
    readonly dobYearPlaceholder: string;
    readonly consentTitle: string;
    readonly consentSubtitle: string;
    readonly storePlanTitle: string;
    readonly storePlanSub: string;
    readonly shareClinicTitle: string;
    readonly shareClinicSub: string;
    readonly researchTitle: string;
    readonly researchSub: string;
    readonly notEmergencyNotice: string;
    readonly readPrivacyNotice: string;
    readonly finishBtn: string;
    readonly continueDashboardLink: string;
    readonly modalNoticeTitle: string;
    readonly modalNoticeSub: string;
    readonly modalNoticeBullets: string;
    readonly invalidPhoneError: string;
    readonly invalidEmailError: string;
    readonly invalidDobError: string;
    readonly invalidOtpError: string;
  };
  readonly home: {
    readonly offlineTitle: string;
    readonly offlineSub: string;
    readonly greetingPrefix: string;
    readonly caregiverTag: string;
    readonly nextDoseEyebrow: string;
    readonly nextDoseEmptyTitle: string;
    readonly nextDoseEmptySub: string;
    readonly markTaken: string;
    readonly markMissed: string;
    readonly viewAllMeds: string;
    readonly progressEyebrow: string;
    readonly progressNoTasks: string;
    readonly progressSteady: string;
    readonly progressStarted: string;
    readonly progressSummaryPrefix: string;
    readonly dailyTasksTitle: string;
    readonly noTasksYet: string;
    readonly medsTitle: string;
    readonly visitsTitle: string;
    readonly scheduleFollowUp: string;
    readonly healthTrackerTitle: string;
    readonly journalTitle: string;
    readonly upcomingSurgeryTitle: string;
    readonly upcomingSurgerySub: string;
    readonly dischargePlanTitle: string;
    readonly noPublishedPlanYet: string;
    readonly awaitingClinicPlan: string;
    readonly lastUpdatedPrefix: string;
    readonly onLatestConfirmation: string;
    readonly whatChangedPrefix: string;
    readonly woundHeading: string;
    readonly activityHeading: string;
    readonly dietHeading: string;
    readonly noWoundYet: string;
    readonly noActivityYet: string;
    readonly noDietYet: string;
    readonly receiptAcked: string;
    readonly acknowledging: string;
    readonly ackReceipt: string;
    readonly askQuestion: string;
    readonly preparingPdf: string;
    readonly downloadPdf: string;
    readonly ackSavedFeedback: string;
    readonly caregiverModeTitle: string;
    readonly caregiverModeBodyPrefix: string;
    readonly personalModeTitle: string;
    readonly personalModeBody: string;
    readonly linkHospitalBtn: string;
    readonly quickToolsTitle: string;
  };
  readonly meds: {
    readonly eyebrowClinic: string;
    readonly eyebrowPersonal: string;
    readonly title: string;
    readonly subtitle: string;
    readonly safetyTitle: string;
    readonly safetyBody: string;
    readonly doseLogSuffix: string;
    readonly dosesRecordedSuffix: string;
    readonly noScheduleYet: string;
    readonly addFirstHint: string;
    readonly lockScreenPrivacyTitle: string;
    readonly lockScreenPrivacyOn: string;
    readonly lockScreenPrivacyOff: string;
    readonly hiddenByPatientTitle: string;
    readonly hiddenByPatientBody: string;
    readonly discrepancyBannerPrefix: string;
    readonly discrepancyBannerBody: string;
    readonly hospitalMedsHeading: string;
    readonly reportWrongBtn: string;
    readonly personalSectionTitle: string;
    readonly personalSectionSub: string;
    readonly addPersonalBtn: string;
    readonly emptyPersonalHint: string;
    readonly reportModalPrefix: string;
    readonly reportModalSub: string;
    readonly reportModalSubmit: string;
    readonly reportPlaceholder: string;
    readonly addModalTitle: string;
    readonly addModalSub: string;
    readonly addModalSubmit: string;
    readonly medNamePlaceholder: string;
    readonly medDosePlaceholder: string;
    readonly medTimeLabel: string;
    readonly hideOnLockScreenLabel: string;
    readonly feedbackTaken: string;
    readonly feedbackMissed: string;
    readonly feedbackAdded: string;
    readonly feedbackConcernSent: string;
  };
  readonly tasks: {
    readonly eyebrow: string;
    readonly title: string;
    readonly clinicChecklistTitle: string;
    readonly addPersonalTaskLink: string;
    readonly tasksHiddenByPatient: string;
    readonly noClinicTasks: string;
    readonly personalChecklistDivider: string;
    readonly noPersonalTasks: string;
    readonly addedByYou: string;
    readonly askTeamTitle: string;
    readonly linkCodeToAskHint: string;
    readonly startedPlaceholder: string;
    readonly messagePlaceholder: string;
    readonly notEmergencyTitle: string;
    readonly notEmergencySubPrefix: string;
    readonly sendQuestionBtn: string;
    readonly questionSentFeedback: string;
    readonly submittedQuestionsPrefix: string;
    readonly replyLabel: string;
    readonly addTaskModalTitle: string;
    readonly addTaskModalSub: string;
    readonly addTaskSubmit: string;
    readonly addTaskPlaceholder: string;
    readonly categories: {
      readonly INSTRUCTION_CLARIFICATION: string;
      readonly MEDICATION_CONCERN: string;
      readonly APPOINTMENT_SCHEDULING: string;
      readonly WRONG_INFO_REPORT: string;
      readonly GENERAL: string;
    };
  };
  readonly caregivers: {
    readonly eyebrow: string;
    readonly title: string;
    readonly subtitle: string;
    readonly noClinicYetTitle: string;
    readonly noClinicYetBody: string;
    readonly leadClinicianLabel: string;
    readonly contactClinicBtn: string;
    readonly emergencyTitle: string;
    readonly emergencySubPrefix: string;
    readonly inviteBtn: string;
    readonly revokeImmediateNote: string;
    readonly emptyGrantsTitle: string;
    readonly emptyGrantsBody: string;
    readonly activeAccessLabel: string;
    readonly viewPlanTitle: string;
    readonly viewPlanSub: string;
    readonly tasksTitle: string;
    readonly tasksSub: string;
    readonly hideMedsTitle: string;
    readonly hideMedsSub: string;
    readonly accessExpiresLabel: string;
    readonly extend14d: string;
    readonly revokeBtn: string;
    readonly sharedWithYouTitle: string;
    readonly dialogTitle: string;
    readonly dialogSub: string;
    readonly dialogSubmit: string;
    readonly caregiverNamePlaceholder: string;
    readonly caregiverContactPlaceholder: string;
    readonly allowPlanLabel: string;
    readonly allowTasksLabel: string;
    readonly hideMedsInviteLabel: string;
    readonly expiresInLabel: string;
    readonly revokedFeedback: string;
  };
  readonly secondary: {
    readonly profileEyebrow: string;
    readonly profileTitle: string;
    readonly profileSub: string;
    readonly personalAccountKind: string;
    readonly hospitalAccountKind: string;
    readonly personalWorkspaceLabel: string;
    readonly patientProfileTitle: string;
    readonly patientProfileSub: string;
    readonly careRemindersTitle: string;
    readonly careRemindersSub: string;
    readonly privacyOfflineTitle: string;
    readonly privacyOfflineSub: string;
    readonly caregiversTitle: string;
    readonly caregiversSub: string;
    readonly trackerTitle: string;
    readonly trackerSub: string;
    readonly languageLabel: string;
    readonly languageEnglish: string;
    readonly languageHindi: string;
    readonly signOutBtn: string;
    readonly privacyEyebrow: string;
    readonly privacyTitle: string;
    readonly privacyCachedActive: string;
    readonly privacyNoCache: string;
    readonly privacyNoCacheSub: string;
    readonly savedPlanHeading: string;
    readonly savedPlanNoneBody: string;
    readonly openCachedPlan: string;
    readonly backToHome: string;
    readonly wipeCacheBtn: string;
    readonly wipedFeedback: string;
    readonly trackerEyebrow: string;
    readonly trackerScreenTitle: string;
    readonly trackerScreenSub: string;
    readonly trackerNoDataTitle: string;
    readonly trackerNoDataBody: string;
    readonly trackerLocalNotice: string;
    readonly logReadingBtn: string;
    readonly bpLabel: string;
    readonly tempLabel: string;
    readonly painLabel: string;
    readonly sleepLabel: string;
    readonly waterLabel: string;
    readonly moodLabel: string;
    readonly notRecordedYet: string;
    readonly journalEyebrow: string;
    readonly journalScreenTitle: string;
    readonly journalScreenSub: string;
    readonly journalEmptyTitle: string;
    readonly journalEmptyBody: string;
    readonly addJournalBtn: string;
    readonly timelineEyebrow: string;
    readonly timelineScreenTitle: string;
    readonly timelineScreenSub: string;
    readonly timelineNoClinicTitle: string;
    readonly timelineNoClinicBody: string;
    readonly surgeryEyebrow: string;
    readonly surgeryScreenTitle: string;
    readonly surgeryScreenSub: string;
    readonly surgeryNoClinicTitle: string;
    readonly surgeryNoClinicBody: string;
    readonly appointmentsEyebrow: string;
    readonly appointmentsScreenTitle: string;
    readonly appointmentsScreenSub: string;
    readonly appointmentsNoClinicTitle: string;
    readonly appointmentsNoClinicBody: string;
    readonly bookPersonalReminderTitle: string;
  };
}

const EN_CATALOG: MobileTranslationCatalog = {
  common: {
    profile: 'Profile',
    back: 'Go back',
    cancel: 'Cancel',
    done: 'Done',
    save: 'Save',
    saving: 'Saving...',
    sending: 'Sending...',
    listen: 'Listen',
    stopAudio: 'Stop audio',
    dayPrefix: 'DAY',
    urgentHelpCompact: 'Urgent help',
    clinicDefault: 'Hospital Clinic',
    emergencyTitle: 'For emergencies, do not send an app message.',
    emergencyBodyPrefix: 'Call',
    callNowSuffix: 'now',
    switchLanguageLabel: 'Switch language to Hindi',
    toggleToLangText: 'हिन्दी',
  },
  tabs: {
    home: 'Home',
    meds: 'Meds',
    tasks: 'Tasks',
    care: 'Family',
  },
  periods: {
    morning: 'Morning',
    afternoon: 'Afternoon',
    evening: 'Evening',
    night: 'Night',
  },
  meals: {
    BEFORE_FOOD: 'Before food',
    AFTER_FOOD: 'After food',
    WITH_FOOD: 'With food',
    ANYTIME: 'Any time',
  },
  verification: {
    CLINICIAN_CONFIRMED: 'Verified by Doctor',
    STAFF_REVIEWED: 'Reviewed by Care Staff',
    IMPORTED_UNVERIFIED: 'Needs Doctor Review',
    DISCREPANCY_FLAGGED: 'Needs Checking',
    PATIENT_ACKNOWLEDGED: 'Read by You',
    SELF_ENTERED: 'Added by You',
    confirmedByPharmacist: 'Verified by Pharmacist',
  },
  onboarding: {
    stepOfTotal: 'STEP',
    heroTitle: 'Care that stays with you',
    heroSubtitle: 'Follow your daily medicines and recovery steps with clarity.',
    chooseCareTypeTitle: 'How would you like to use Wellnest?',
    hospitalOptionTitle: 'I have a Hospital Code',
    hospitalOptionSub: 'Link your doctor-approved discharge plan and clinic care team.',
    personalOptionTitle: 'Personal Routine Only',
    personalOptionSub: 'Track your daily medicines, simple tasks, and reminders at home.',
    nextBtn: 'Continue',
    backBtn: 'Back',
    hospitalCodeTitle: 'Enter your hospital code',
    hospitalCodeVerified: 'Hospital invitation verified',
    hospitalCodeHint: 'Find the code printed on your discharge folder (for example: WN-PILOT-1002).',
    hospitalCodePlaceholder: 'Enter code (e.g. WN-PILOT-1002)',
    hospitalCodeNotFound: 'Hospital code not found or already used. Check the letters and try again.',
    verifyAccountTitle: 'Sign in with your phone or email',
    phoneTab: 'Mobile Number',
    emailTab: 'Email Address',
    namePlaceholder: 'Your full name (e.g. Asha Devi)',
    phoneLabel: '10-digit mobile number',
    phoneHint: 'We add +91 automatically for Indian mobile numbers.',
    emailPlaceholder: 'name@example.com',
    sendOtpBtn: 'Send 6-digit code',
    otpSentNotePrefix: 'Test verification code:',
    otpPlaceholder: 'Enter 6-digit code',
    verifyOtpBtn: 'Verify & continue',
    resendOtpBtn: 'Resend',
    dobTitle: 'Verify patient date of birth',
    dobHint: 'Matches your hospital record so only you can unlock the plan.',
    dobDayPlaceholder: 'DD',
    dobMonthPlaceholder: 'MM',
    dobYearPlaceholder: 'YYYY',
    consentTitle: 'Your privacy controls',
    consentSubtitle: 'Choose how your information is stored and shared.',
    storePlanTitle: 'Save my care plan securely',
    storePlanSub: 'Required to view reminders and plans on your phone',
    shareClinicTitle: 'Share daily check-ins with clinic',
    shareClinicSub: 'Optional · You can change this anytime',
    researchTitle: 'Anonymous safety improvement',
    researchSub: 'Optional · Turned off by default',
    notEmergencyNotice: 'Not for medical emergencies. Always call emergency help for urgent symptoms.',
    readPrivacyNotice: 'Read privacy summary',
    finishBtn: 'Agree & open Wellnest',
    continueDashboardLink: 'Go straight to Home',
    modalNoticeTitle: 'Your Data & Privacy Controls',
    modalNoticeSub: 'You stay in charge of your health records at every step.',
    modalNoticeBullets:
      '• Doctor-confirmed hospital plans can stay saved privately on your phone for offline viewing.\n• Family members only see the sections you allow, and removing access stops them immediately.\n• Lock-screen alerts hide medicine names by default.',
    invalidPhoneError: 'Please enter a valid 10-digit mobile number (e.g. 9876543210).',
    invalidEmailError: 'Please enter a valid email address (e.g. name@example.com).',
    invalidDobError: 'Please enter a valid date of birth using Day, Month, and 4-digit Year.',
    invalidOtpError: 'Enter the 6-digit verification code sent to you.',
  },
  home: {
    offlineTitle: 'Offline mode · Showing saved care plan',
    offlineSub: 'Verified plan stored safely on this phone. Tap for privacy settings.',
    greetingPrefix: 'Hello,',
    caregiverTag: 'Family Caregiver',
    nextDoseEyebrow: 'NEXT MEDICINE DUE',
    nextDoseEmptyTitle: 'No medicine reminders set yet',
    nextDoseEmptySub: 'Add a medicine to get clear morning, afternoon, and night reminders.',
    markTaken: 'Mark Taken',
    markMissed: 'Missed',
    viewAllMeds: 'View all medicines',
    progressEyebrow: 'TODAY PROGRESS',
    progressNoTasks: 'No daily items yet',
    progressSteady: 'Great progress today',
    progressStarted: 'Taking it step by step',
    progressSummaryPrefix: 'Completed',
    dailyTasksTitle: 'Daily tasks',
    noTasksYet: 'No tasks yet',
    medsTitle: 'Medicines',
    visitsTitle: 'Doctor visits',
    scheduleFollowUp: 'View schedule',
    healthTrackerTitle: 'Vitals log',
    journalTitle: 'Notes journal',
    upcomingSurgeryTitle: 'Surgery checklist',
    upcomingSurgerySub: 'Pre-visit preparation guide',
    dischargePlanTitle: 'Your hospital care plan',
    noPublishedPlanYet: 'No published care plan yet',
    awaitingClinicPlan: 'Your care team has not published the final discharge plan yet.',
    lastUpdatedPrefix: 'Updated',
    onLatestConfirmation: 'Latest doctor confirmation',
    whatChangedPrefix: 'What changed in Version',
    woundHeading: 'Wound care',
    activityHeading: 'Movement & rest',
    dietHeading: 'Food & water',
    noWoundYet: 'No wound care instructions listed.',
    noActivityYet: 'No activity limits listed.',
    noDietYet: 'No special diet instructions listed.',
    receiptAcked: 'Plan Received & Confirmed',
    acknowledging: 'Saving confirmation...',
    ackReceipt: 'Confirm I Read This Plan',
    askQuestion: 'Ask Care Team a Question',
    preparingPdf: 'Preparing PDF...',
    downloadPdf: 'Download Printable PDF',
    ackSavedFeedback: 'Confirmation recorded in your care log.',
    caregiverModeTitle: 'Viewing as Family Caregiver',
    caregiverModeBodyPrefix: 'Only sections shared with you are visible for',
    personalModeTitle: 'Personal Care Account Active',
    personalModeBody:
      'Add your daily medicines and health checks right here. If a hospital gives you a code later, link it anytime.',
    linkHospitalBtn: 'Link a Hospital Code',
    quickToolsTitle: 'More care tools',
  },
  meds: {
    eyebrowClinic: 'YOUR PRESCRIBED PLAN',
    eyebrowPersonal: 'YOUR DAILY MEDICINES',
    title: 'Medicine schedule',
    subtitle: 'Simple daily timings and reminders.',
    safetyTitle: 'Do not change prescribed medicines on your own',
    safetyBody: 'Always check with your doctor or pharmacist before stopping or changing a dose.',
    doseLogSuffix: 'TODAY DOSE LOG',
    dosesRecordedSuffix: 'medicines taken today',
    noScheduleYet: 'No medicines added yet',
    addFirstHint: 'Tap "Add medicine" below to create your daily schedule.',
    lockScreenPrivacyTitle: 'Private lock-screen alerts',
    lockScreenPrivacyOn: 'On · Medicine names stay hidden on your lock screen',
    lockScreenPrivacyOff: 'Off · Shows medicine names on lock screen',
    hiddenByPatientTitle: 'Medicines hidden for privacy',
    hiddenByPatientBody: 'The patient turned on "Hide Medicines" for family access.',
    discrepancyBannerPrefix: 'medicine item(s) under review by pharmacist',
    discrepancyBannerBody: 'Your care team is double-checking differences with your home list.',
    hospitalMedsHeading: 'Hospital verified medicines',
    reportWrongBtn: 'This looks wrong',
    personalSectionTitle: 'My personal medicines',
    personalSectionSub: 'Added by you for home reminders',
    addPersonalBtn: 'Add medicine',
    emptyPersonalHint: 'Tap above to add tablets, syrups, or vitamins you take daily.',
    reportModalPrefix: 'Report a correction:',
    reportModalSub: 'Tell your clinic if the name, strength, or timing looks different.',
    reportModalSubmit: 'Send note to clinic',
    reportPlaceholder: 'Example: Doctor told me to stop the night dose...',
    addModalTitle: 'Add a medicine reminder',
    addModalSub: 'Personal reminders help you stay on time and do not replace doctor orders.',
    addModalSubmit: 'Save medicine',
    medNamePlaceholder: 'Medicine name (e.g. Metformin 500 mg)',
    medDosePlaceholder: 'How much (e.g. 1 tablet after food)',
    medTimeLabel: 'Choose daily time of day',
    hideOnLockScreenLabel: 'Hide medicine name on lock screen',
    feedbackTaken: 'Saved as taken.',
    feedbackMissed: 'Saved as missed.',
    feedbackAdded: 'Medicine reminder saved.',
    feedbackConcernSent: 'Note sent to your clinic team.',
  },
  tasks: {
    eyebrow: 'STEP BY STEP EVERY DAY',
    title: 'Daily tasks & questions',
    clinicChecklistTitle: 'Your daily checklist',
    addPersonalTaskLink: '+ Add task',
    tasksHiddenByPatient: 'Checklist tasks were hidden by the patient.',
    noClinicTasks: 'No hospital tasks assigned yet.',
    personalChecklistDivider: 'Added by you',
    noPersonalTasks: 'No personal tasks added yet.',
    addedByYou: 'Personal task',
    askTeamTitle: 'Ask your care team',
    linkCodeToAskHint: 'Link a hospital invitation code to message your clinic team.',
    startedPlaceholder: 'When did this start? (e.g. Today morning)',
    messagePlaceholder: 'Write your non-urgent question here...',
    notEmergencyTitle: 'I confirm this is not an emergency',
    notEmergencySubPrefix: 'For severe pain, bleeding, or breathing trouble, I will call',
    sendQuestionBtn: 'Send question',
    questionSentFeedback: 'Your question was sent to the care team.',
    submittedQuestionsPrefix: 'Your questions',
    replyLabel: 'Care team reply:',
    addTaskModalTitle: 'Add a daily task',
    addTaskModalSub: 'Small daily reminders shared only with family members you allow.',
    addTaskSubmit: 'Save task',
    addTaskPlaceholder: 'Task (e.g. Walk 10 minutes after breakfast)',
    categories: {
      INSTRUCTION_CLARIFICATION: 'Instructions',
      MEDICATION_CONCERN: 'Medicines',
      APPOINTMENT_SCHEDULING: 'Visits',
      WRONG_INFO_REPORT: 'Correction',
      GENERAL: 'General',
    },
  },
  caregivers: {
    eyebrow: 'FAMILY CIRCLE',
    title: 'Family sharing',
    subtitle: 'Decide clearly what your family can view.',
    noClinicYetTitle: 'No hospital team linked yet',
    noClinicYetBody:
      'You are currently using Personal Routine mode. You can still invite trusted family members below.',
    leadClinicianLabel: 'Lead clinician',
    contactClinicBtn: 'Call clinic',
    emergencyTitle: 'Emergency helpline',
    emergencySubPrefix: 'Call',
    inviteBtn: 'Invite a family member',
    revokeImmediateNote: 'Removing access stops family viewing immediately.',
    emptyGrantsTitle: 'No family members added yet',
    emptyGrantsBody:
      'Invite a spouse, child, or caregiver and choose whether they can see your medicines.',
    activeAccessLabel: 'Access active',
    viewPlanTitle: 'View care instructions',
    viewPlanSub: 'Read doctor instructions and diet notes',
    tasksTitle: 'Daily tasks',
    tasksSub: 'View and help check off daily tasks',
    hideMedsTitle: 'Hide medicines',
    hideMedsSub: 'Keep your medicine list private from this person',
    accessExpiresLabel: 'Access ends on',
    extend14d: 'Extend 14 days',
    revokeBtn: 'Remove access',
    sharedWithYouTitle: 'Family plans shared with you',
    dialogTitle: 'Invite a family member',
    dialogSub: 'They sign in with their own phone or email and see only what you turn on.',
    dialogSubmit: 'Send access invite',
    caregiverNamePlaceholder: 'Family member name (e.g. Rajesh Kumar)',
    caregiverContactPlaceholder: 'Phone number or email',
    allowPlanLabel: 'Allow viewing care instructions',
    allowTasksLabel: 'Allow helping with daily tasks',
    hideMedsInviteLabel: 'Hide medicine names (Keep Private)',
    expiresInLabel: 'Access duration',
    revokedFeedback: 'Family access removed immediately.',
  },
  secondary: {
    profileEyebrow: 'ACCOUNT & PREFERENCES',
    profileTitle: 'Profile & settings',
    profileSub: 'Manage language, privacy, and account settings.',
    personalAccountKind: 'Personal Care Account',
    hospitalAccountKind: 'Hospital Linked Account',
    personalWorkspaceLabel: 'Personal Home Routine',
    patientProfileTitle: 'Hospital code & consent',
    patientProfileSub: 'Link a clinic code or review your privacy permissions',
    careRemindersTitle: 'Private reminder alerts',
    careRemindersSub: 'Hide medicine names on your phone lock screen',
    privacyOfflineTitle: 'Offline plan & security',
    privacyOfflineSub: 'View saved phone copy or clear local health data',
    caregiversTitle: 'Family sharing',
    caregiversSub: 'Control which family members can see your plan',
    trackerTitle: 'Vitals log',
    trackerSub: 'View or add daily readings',
    languageLabel: 'App language',
    languageEnglish: 'English',
    languageHindi: 'हिन्दी',
    signOutBtn: 'Sign out',
    privacyEyebrow: 'PRIVATE BY DEFAULT',
    privacyTitle: 'Offline plan & security',
    privacyCachedActive: 'Offline plan saved safely on this phone',
    privacyNoCache: 'No hospital plan saved offline yet',
    privacyNoCacheSub: 'Doctor-confirmed plans save automatically when opened online.',
    savedPlanHeading: 'Saved hospital plan',
    savedPlanNoneBody: 'Only doctor-confirmed hospital plans are saved for offline viewing.',
    openCachedPlan: 'Open saved plan',
    backToHome: 'Back to Home',
    wipeCacheBtn: 'Remove saved data from phone',
    wipedFeedback: 'Saved offline plans and local readings removed from this phone.',
    trackerEyebrow: 'DAILY READINGS',
    trackerScreenTitle: 'Vitals log',
    trackerScreenSub: 'Stored privately on this phone for your doctor visits.',
    trackerNoDataTitle: 'No readings recorded yet',
    trackerNoDataBody: 'Tap "Record today reading" below when you want to note BP, temperature, sleep, or water.',
    trackerLocalNotice: 'Note: Values here are entered manually by you and stay saved on this phone.',
    logReadingBtn: 'Record reading',
    bpLabel: 'Blood pressure',
    tempLabel: 'Temperature',
    painLabel: 'Pain level',
    sleepLabel: 'Sleep hours',
    waterLabel: 'Water intake',
    moodLabel: 'How you feel',
    notRecordedYet: 'Not recorded',
    journalEyebrow: 'PERSONAL NOTES',
    journalScreenTitle: 'Notes journal',
    journalScreenSub: 'Private notes stored only on your phone.',
    journalEmptyTitle: 'No notes written yet',
    journalEmptyBody: 'Keep short notes about how you feel or questions for your next clinic visit.',
    addJournalBtn: 'Write a new note',
    timelineEyebrow: 'RECOVERY STEPS',
    timelineScreenTitle: 'Recovery timeline',
    timelineScreenSub: 'Follow key milestones after hospital discharge.',
    timelineNoClinicTitle: 'No hospital milestones yet',
    timelineNoClinicBody: 'Link a hospital invitation code or complete personal tasks to track recovery milestones here.',
    surgeryEyebrow: 'PREPARATION',
    surgeryScreenTitle: 'Upcoming procedure',
    surgeryScreenSub: 'Review instructions given by your hospital team.',
    surgeryNoClinicTitle: 'No procedure scheduled here',
    surgeryNoClinicBody: 'Hospital surgery dates and fasting rules appear once your clinic links a surgical care plan.',
    appointmentsEyebrow: 'CLINIC FOLLOW-UPS',
    appointmentsScreenTitle: 'Doctor visits',
    appointmentsScreenSub: 'View scheduled clinic visits and set visit reminders.',
    appointmentsNoClinicTitle: 'No hospital visit scheduled yet',
    appointmentsNoClinicBody: 'When your clinic publishes a follow-up visit, it appears here automatically.',
    bookPersonalReminderTitle: 'Save a visit reminder',
  },
};

const HI_CATALOG: MobileTranslationCatalog = {
  common: {
    profile: 'प्रोफ़ाइल',
    back: 'पीछे जाएँ',
    cancel: 'रद्द करें',
    done: 'ठीक है',
    save: 'सहेजें',
    saving: 'सहेजा जा रहा है...',
    sending: 'भेजा जा रहा है...',
    listen: 'सुनें',
    stopAudio: 'रोकें',
    dayPrefix: 'दिन',
    urgentHelpCompact: 'आपात मदद',
    clinicDefault: 'अस्पताल क्लिनिक',
    emergencyTitle: 'आपात स्थिति में ऐप पर संदेश न भेजें।',
    emergencyBodyPrefix: 'तुरंत कॉल करें:',
    callNowSuffix: 'कॉल करें',
    switchLanguageLabel: 'भाषा अंग्रेजी में बदलें',
    toggleToLangText: 'English',
  },
  tabs: {
    home: 'होम',
    meds: 'दवाइयाँ',
    tasks: 'काम',
    care: 'परिवार',
  },
  periods: {
    morning: 'सुबह',
    afternoon: 'दोपहर',
    evening: 'शाम',
    night: 'रात',
  },
  meals: {
    BEFORE_FOOD: 'खाने से पहले',
    AFTER_FOOD: 'खाने के बाद',
    WITH_FOOD: 'खाने के साथ',
    ANYTIME: 'किसी भी समय',
  },
  verification: {
    CLINICIAN_CONFIRMED: 'डॉक्टर द्वारा जाँचा गया',
    STAFF_REVIEWED: 'स्वास्थ्य कर्मी द्वारा जाँचा गया',
    IMPORTED_UNVERIFIED: 'डॉक्टर की जाँच बाकी',
    DISCREPANCY_FLAGGED: 'जाँच आवश्यक है',
    PATIENT_ACKNOWLEDGED: 'आपने पढ़ लिया है',
    SELF_ENTERED: 'आपने जोड़ा है',
    confirmedByPharmacist: 'फार्मासिस्ट द्वारा जाँचा गया',
  },
  onboarding: {
    stepOfTotal: 'चरण',
    heroTitle: 'आपकी देखभाल हमेशा साथ',
    heroSubtitle: 'अपनी रोज़ की दवाइयाँ और डॉक्टर के निर्देश आसानी से याद रखें।',
    chooseCareTypeTitle: 'आप वेलनेस्ट कैसे इस्तेमाल करना चाहते हैं?',
    hospitalOptionTitle: 'मेरे पास अस्पताल का कोड है',
    hospitalOptionSub: 'अस्पताल से मिली छुट्टी की पट्टी और डॉक्टर का प्लान जोड़ें।',
    personalOptionTitle: 'केवल अपनी दवाई याद रखें',
    personalOptionSub: 'घर पर रोज़ की दवाइयाँ, काम और समय याद रखें।',
    nextBtn: 'आगे बढ़ें',
    backBtn: 'पीछे',
    hospitalCodeTitle: 'अस्पताल का कोड लिखें',
    hospitalCodeVerified: 'अस्पताल का कोड सही पाया गया',
    hospitalCodeHint: 'अस्पताल के कागज़ पर लिखा कोड डालें (उदाहरण: WN-PILOT-1002)।',
    hospitalCodePlaceholder: 'कोड लिखें (जैसे WN-PILOT-1002)',
    hospitalCodeNotFound: 'यह कोड गलत है या पहले ही उपयोग हो चुका है।',
    verifyAccountTitle: 'फ़ोन नंबर या ईमेल से लॉगिन करें',
    phoneTab: 'मोबाइल नंबर',
    emailTab: 'ईमेल पता',
    namePlaceholder: 'आपका पूरा नाम (जैसे आशा देवी)',
    phoneLabel: '10 अंकों का मोबाइल नंबर',
    phoneHint: 'भारतीय नंबर के लिए +91 अपने आप जुड़ जाएगा।',
    emailPlaceholder: 'name@example.com',
    sendOtpBtn: '6 अंकों का कोड भेजें',
    otpSentNotePrefix: 'टेस्ट कोड:',
    otpPlaceholder: '6 अंकों का कोड लिखें',
    verifyOtpBtn: 'कोड जाँचें और आगे बढ़ें',
    resendOtpBtn: 'दोबारा भेजें',
    dobTitle: 'मरीज़ की जन्म तिथि लिखें',
    dobHint: 'यह आपके अस्पताल रिकॉर्ड से मिलान करने के लिए है।',
    dobDayPlaceholder: 'दिन',
    dobMonthPlaceholder: 'माह',
    dobYearPlaceholder: 'वर्ष (जैसे 1958)',
    consentTitle: 'आपकी गोपनीयता सेटिंग',
    consentSubtitle: 'चुनें कि आपकी जानकारी कैसे सुरक्षित रहे।',
    storePlanTitle: 'मेरा देखभाल प्लान सुरक्षित रखें',
    storePlanSub: 'फ़ोन पर दवा और निर्देश देखने के लिए ज़रूरी है',
    shareClinicTitle: 'क्लिनिक को रोज़ की जानकारी भेजें',
    shareClinicSub: 'वैकल्पिक · कभी भी बदल सकते हैं',
    researchTitle: 'नाम बिना सुरक्षा सुधार डेटा',
    researchSub: 'वैकल्पिक · पहले से बंद है',
    notEmergencyNotice: 'यह आपात सेवा नहीं है। गंभीर तकलीफ़ में तुरंत हेल्पलाइन पर कॉल करें।',
    readPrivacyNotice: 'गोपनीयता जानकारी पढ़ें',
    finishBtn: 'सहमत हूँ और शुरू करें',
    continueDashboardLink: 'सीधे होम स्क्रीन पर जाएँ',
    modalNoticeTitle: 'आपका डेटा और सुरक्षा नियंत्रण',
    modalNoticeSub: 'आपकी जानकारी हमेशा आपके नियंत्रण में रहती है।',
    modalNoticeBullets:
      '• डॉक्टर द्वारा जाँचा प्लान बिना इंटरनेट के भी आपके फ़ोन में सुरक्षित रहता है।\n• परिवार के सदस्य केवल वही हिस्सा देख सकते हैं जिसकी आप अनुमति देते हैं।\n• लॉक स्क्रीन पर दवाई का नाम और बीमारी छुपी रहती है।',
    invalidPhoneError: 'कृपया 10 अंकों का सही मोबाइल नंबर लिखें (जैसे 9876543210)।',
    invalidEmailError: 'कृपया सही ईमेल पता लिखें।',
    invalidDobError: 'कृपया सही दिन, माह और 4 अंकों का वर्ष लिखें।',
    invalidOtpError: 'कृपया सही 6 अंकों का कोड डालें।',
  },
  home: {
    offlineTitle: 'बिना इंटरनेट · सुरक्षित किया हुआ प्लान',
    offlineSub: 'आपका पक्का प्लान फ़ोन में सुरक्षित है। सेटिंग देखने के लिए छुएँ।',
    greetingPrefix: 'नमस्ते,',
    caregiverTag: 'परिवार देखभालकर्ता',
    nextDoseEyebrow: 'अगली दवाई का समय',
    nextDoseEmptyTitle: 'अभी कोई दवाई नहीं जुड़ी है',
    nextDoseEmptySub: 'सुबह, दोपहर और रात की याद दिलाने के लिए दवाई जोड़ें।',
    markTaken: 'दवाई ले ली',
    markMissed: 'छूट गई',
    viewAllMeds: 'सभी दवाइयाँ देखें',
    progressEyebrow: 'आज की प्रगति',
    progressNoTasks: 'आज का कोई काम नहीं है',
    progressSteady: 'आज बहुत अच्छा चल रहा है',
    progressStarted: 'धीरे-धीरे आगे बढ़ रहे हैं',
    progressSummaryPrefix: 'पूरे हुए',
    dailyTasksTitle: 'आज के काम',
    noTasksYet: 'अभी कोई काम नहीं',
    medsTitle: 'दवाइयाँ',
    visitsTitle: 'डॉक्टर से भेंट',
    scheduleFollowUp: 'समय देखें',
    healthTrackerTitle: 'स्वास्थ्य माप',
    journalTitle: 'निजी डायरी',
    upcomingSurgeryTitle: 'ऑपरेशन की तैयारी',
    upcomingSurgerySub: 'अस्पताल जाने से पहले की सूची',
    dischargePlanTitle: 'अस्पताल से मिला देखभाल प्लान',
    noPublishedPlanYet: 'अभी प्लान तैयार नहीं है',
    awaitingClinicPlan: 'डॉक्टर ने अभी अंतिम देखभाल निर्देश जारी नहीं किए हैं।',
    lastUpdatedPrefix: 'अपडेट',
    onLatestConfirmation: 'डॉक्टर द्वारा अंतिम पुष्टि',
    whatChangedPrefix: 'नया क्या बदला · संस्करण',
    woundHeading: 'घाव की देखभाल',
    activityHeading: 'चलना और आराम',
    dietHeading: 'खान-पान और पानी',
    noWoundYet: 'घाव संबंधी कोई विशेष निर्देश नहीं हैं।',
    noActivityYet: 'गतिविधि संबंधी कोई विशेष रोक नहीं है।',
    noDietYet: 'खान-पान संबंधी कोई विशेष रोक नहीं है।',
    receiptAcked: 'मैंने निर्देश पढ़ लिए हैं',
    acknowledging: 'सहेजा जा रहा है...',
    ackReceipt: 'पुष्टि करें कि मैंने प्लान पढ़ लिया',
    askQuestion: 'डॉक्टर टीम से सवाल पूछें',
    preparingPdf: 'पीडीएफ बन रहा है...',
    downloadPdf: 'प्रिंट करने के लिए पीडीएफ डाउनलोड करें',
    ackSavedFeedback: 'आपकी पुष्टि सुरक्षित कर ली गई है।',
    caregiverModeTitle: 'परिवार देखभालकर्ता मोड',
    caregiverModeBodyPrefix: 'आपको केवल वही जानकारी दिख रही है जिसकी अनुमति दी गई है:',
    personalModeTitle: 'व्यक्तिगत देखभाल खाता सक्रिय',
    personalModeBody:
      'यहाँ अपनी रोज़ की दवाइयाँ और काम जोड़ें। अस्पताल का कोड मिलने पर उसे कभी भी जोड़ सकते हैं।',
    linkHospitalBtn: 'अस्पताल का कोड जोड़ें',
    quickToolsTitle: 'अन्य उपयोगी विकल्प',
  },
  meds: {
    eyebrowClinic: 'डॉक्टर की लिखी दवाइयाँ',
    eyebrowPersonal: 'आपकी रोज़ की दवाइयाँ',
    title: 'दवाइयों की सूची',
    subtitle: 'सही समय और आसान याद।',
    safetyTitle: 'अपनी मर्ज़ी से कोई दवाई बंद या शुरू न करें',
    safetyBody: 'किसी भी बदलाव से पहले अपने डॉक्टर या फ़ार्मासिस्ट से सलाह अवश्य लें।',
    doseLogSuffix: 'आज की खुराक',
    dosesRecordedSuffix: 'दवाइयाँ आज ली गईं',
    noScheduleYet: 'अभी कोई दवाई नहीं जुड़ी है',
    addFirstHint: 'नीचे "दवाई जोड़ें" दबाकर अपनी रोज़ की दवाई लिखें।',
    lockScreenPrivacyTitle: 'लॉक स्क्रीन गोपनीयता',
    lockScreenPrivacyOn: 'चालू · लॉक स्क्रीन पर दवाई का नाम छुपा रहेगा',
    lockScreenPrivacyOff: 'बंद · लॉक स्क्रीन पर दवाई का नाम दिखेगा',
    hiddenByPatientTitle: 'गोपनीयता के कारण दवाइयाँ छुपी हैं',
    hiddenByPatientBody: 'मरीज़ ने परिवार के लिए दवाइयों की जानकारी छुपा रखी है।',
    discrepancyBannerPrefix: 'दवाई में अंतर की जाँच चल रही है',
    discrepancyBannerBody: 'अस्पताल टीम आपकी घर की सूची से मिलान कर रही है।',
    hospitalMedsHeading: 'अस्पताल द्वारा जाँची गई दवाइयाँ',
    reportWrongBtn: 'जानकारी सही नहीं लगती',
    personalSectionTitle: 'मेरी व्यक्तिगत दवाइयाँ',
    personalSectionSub: 'घर की याद के लिए आपने जोड़ी हैं',
    addPersonalBtn: 'नई दवाई जोड़ें',
    emptyPersonalHint: 'नीचे बटन दबाकर रोज़ ली जाने वाली गोली या टॉनिक जोड़ें।',
    reportModalPrefix: 'सुधार भेजें:',
    reportModalSub: 'यदि नाम, मात्रा या समय अलग हो तो क्लिनिक को बताएँ।',
    reportModalSubmit: 'क्लिनिक को भेजें',
    reportPlaceholder: 'उदाहरण: डॉक्टर ने रात की गोली बंद करने को कहा था...',
    addModalTitle: 'दवाई की याद जोड़ें',
    addModalSub: 'यह केवल आपको याद दिलाने के लिए है। डॉक्टर की सलाह का पालन करें।',
    addModalSubmit: 'दवाई सहेजें',
    medNamePlaceholder: 'दवाई का नाम (जैसे मेटफॉर्मिन 500 मिग्रा)',
    medDosePlaceholder: 'मात्रा (जैसे खाने के बाद 1 गोली)',
    medTimeLabel: 'दवाई लेने का समय चुनें',
    hideOnLockScreenLabel: 'लॉक स्क्रीन पर दवाई का नाम छुपाएँ',
    feedbackTaken: 'दवाई लेने की जानकारी दर्ज हुई।',
    feedbackMissed: 'छूटने की जानकारी दर्ज हुई।',
    feedbackAdded: 'दवाई की याद सहेज ली गई।',
    feedbackConcernSent: 'सुधार संदेश क्लिनिक को भेज दिया गया।',
  },
  tasks: {
    eyebrow: 'हर दिन छोटा कदम',
    title: 'रोज़ के काम और सवाल',
    clinicChecklistTitle: 'आज करने योग्य काम',
    addPersonalTaskLink: '+ काम जोड़ें',
    tasksHiddenByPatient: 'मरीज़ ने कामों की सूची छुपा रखी है।',
    noClinicTasks: 'अस्पताल द्वारा कोई काम नहीं दिया गया है।',
    personalChecklistDivider: 'आपने जोड़े काम',
    noPersonalTasks: 'अभी कोई व्यक्तिगत काम नहीं जुड़ा है।',
    addedByYou: 'व्यक्तिगत काम',
    askTeamTitle: 'अपनी डॉक्टर टीम से पूछें',
    linkCodeToAskHint: 'सवाल पूछने के लिए पहले अस्पताल का कोड जोड़ें।',
    startedPlaceholder: 'तकलीफ़ कब शुरू हुई? (जैसे आज सुबह)',
    messagePlaceholder: 'अपना सामान्य सवाल यहाँ लिखें...',
    notEmergencyTitle: 'यह कोई आपात स्थिति नहीं है',
    notEmergencySubPrefix: 'तेज़ दर्द, खून या साँस की तकलीफ़ होने पर तुरंत कॉल करें:',
    sendQuestionBtn: 'सवाल भेजें',
    questionSentFeedback: 'आपका सवाल देखभाल टीम को भेज दिया गया।',
    submittedQuestionsPrefix: 'आपके पूछे गए सवाल',
    replyLabel: 'टीम का जवाब:',
    addTaskModalTitle: 'नया दैनिक काम जोड़ें',
    addTaskModalSub: 'केवल चुने गए परिवारजन इसे देख सकते हैं।',
    addTaskSubmit: 'काम सहेजें',
    addTaskPlaceholder: 'काम लिखें (जैसे नाश्ते के बाद 10 मिनट टहलना)',
    categories: {
      INSTRUCTION_CLARIFICATION: 'निर्देश समझें',
      MEDICATION_CONCERN: 'दवाई संबंधी',
      APPOINTMENT_SCHEDULING: 'मिलने का समय',
      WRONG_INFO_REPORT: 'जानकारी सुधार',
      GENERAL: 'सामान्य सवाल',
    },
  },
  caregivers: {
    eyebrow: 'परिवार और देखभाल',
    title: 'परिवार के साथ साझा करें',
    subtitle: 'तय करें कि परिवार का कौन सदस्य क्या देख सकता है।',
    noClinicYetTitle: 'अभी कोई अस्पताल जुड़ा नहीं है',
    noClinicYetBody:
      'आप अभी व्यक्तिगत देखभाल उपयोग कर रहे हैं। आप फिर भी परिवार को नीचे से आमंत्रित कर सकते हैं।',
    leadClinicianLabel: 'मुख्य डॉक्टर',
    contactClinicBtn: 'क्लिनिक को कॉल करें',
    emergencyTitle: 'आपातकालीन मदद',
    emergencySubPrefix: 'कॉल करें:',
    inviteBtn: 'परिवार के सदस्य को जोड़ें',
    revokeImmediateNote: 'अनुमति बंद करते ही परिवार तुरंत देखना बंद कर देगा।',
    emptyGrantsTitle: 'अभी कोई परिवार सदस्य नहीं जुड़ा है',
    emptyGrantsBody:
      'किसी भरोसेमंद परिजन को जोड़ें और चुनें कि उन्हें दवाइयाँ दिखें या नहीं।',
    activeAccessLabel: 'अनुमति चालू है',
    viewPlanTitle: 'देखभाल निर्देश देखें',
    viewPlanSub: 'डॉक्टर के निर्देश और खान-पान पढ़ें',
    tasksTitle: 'दैनिक काम',
    tasksSub: 'दैनिक काम देखने और पूरा करने में मदद',
    hideMedsTitle: 'दवाइयाँ छुपाएँ',
    hideMedsSub: 'इस व्यक्ति को दवाइयों की सूची न दिखे',
    accessExpiresLabel: 'अनुमति समाप्त होगी',
    extend14d: '14 दिन बढ़ाएँ',
    revokeBtn: 'अनुमति हटाएँ',
    sharedWithYouTitle: 'परिवार की देखभाल जो आपसे साझा है',
    dialogTitle: 'परिवार के सदस्य को आमंत्रित करें',
    dialogSub: 'वे अपने फ़ोन या ईमेल से लॉगिन करेंगे और केवल आपकी अनुमति वाली चीज़ें देखेंगे।',
    dialogSubmit: 'अनुमति भेजें',
    caregiverNamePlaceholder: 'नाम (जैसे राजेश कुमार)',
    caregiverContactPlaceholder: 'फ़ोन नंबर या ईमेल पता',
    allowPlanLabel: 'निर्देश देखने की अनुमति दें',
    allowTasksLabel: 'रोज़ के कामों में मदद की अनुमति दें',
    hideMedsInviteLabel: 'दवाइयाँ छुपाएँ (निजी रखें)',
    expiresInLabel: 'कितने दिनों के लिए',
    revokedFeedback: 'परिवार की अनुमति तुरंत हटा दी गई।',
  },
  secondary: {
    profileEyebrow: 'खाता और सेटिंग',
    profileTitle: 'प्रोफ़ाइल और सेटिंग',
    profileSub: 'भाषा, गोपनीयता और खाता नियंत्रण।',
    personalAccountKind: 'व्यक्तिगत देखभाल खाता',
    hospitalAccountKind: 'अस्पताल से जुड़ा खाता',
    personalWorkspaceLabel: 'व्यक्तिगत घरेलू देखभाल',
    patientProfileTitle: 'अस्पताल कोड और सहमति',
    patientProfileSub: 'अस्पताल कोड जोड़ें या अपनी गोपनीयता बदलें',
    careRemindersTitle: 'निजी रिमाइंडर सूचना',
    careRemindersSub: 'लॉक स्क्रीन पर दवाई का नाम छुपाकर रखें',
    privacyOfflineTitle: 'ऑफ़लाइन प्लान और सुरक्षा',
    privacyOfflineSub: 'फ़ोन में सुरक्षित प्लान देखें या डेटा हटाएँ',
    caregiversTitle: 'परिवार के साथ साझा करें',
    caregiversSub: 'तय करें कि कौन क्या देख सकता है',
    trackerTitle: 'स्वास्थ्य माप',
    trackerSub: 'ब्लड प्रेशर, नींद और तापमान दर्ज करें',
    languageLabel: 'ऐप की भाषा',
    languageEnglish: 'English',
    languageHindi: 'हिन्दी',
    signOutBtn: 'लॉग आउट करें',
    privacyEyebrow: 'सुरक्षित और निजी',
    privacyTitle: 'ऑफ़लाइन प्लान और सुरक्षा',
    privacyCachedActive: 'ऑफ़लाइन प्लान फ़ोन में सुरक्षित है',
    privacyNoCache: 'अभी कोई प्लान फ़ोन में ऑफ़लाइन सेव नहीं है',
    privacyNoCacheSub: 'ऑनलाइन होने पर डॉक्टर द्वारा जाँचा गया प्लान अपने आप सहेजा जाता है।',
    savedPlanHeading: 'आपका सुरक्षित अस्पताल प्लान',
    savedPlanNoneBody: 'केवल डॉक्टर द्वारा पक्का किया गया प्लान ही ऑफ़लाइन सहेजा जाता है।',
    openCachedPlan: 'सहेजा गया प्लान खोलें',
    backToHome: 'होम पर वापस जाएँ',
    wipeCacheBtn: 'फ़ोन से सहेजा डेटा हटाएँ',
    wipedFeedback: 'सहेजा गया सारा स्वास्थ्य डेटा फ़ोन से हटा दिया गया।',
    trackerEyebrow: 'दैनिक स्वास्थ्य माप',
    trackerScreenTitle: 'स्वास्थ्य माप लॉग',
    trackerScreenSub: 'डॉक्टर को दिखाने के लिए आपके फ़ोन में निजी रूप से सुरक्षित।',
    trackerNoDataTitle: 'अभी कोई माप दर्ज नहीं है',
    trackerNoDataBody: 'बीपी, तापमान, नींद या पानी का माप जोड़ने के लिए नीचे "नया माप जोड़ें" दबाएँ।',
    trackerLocalNotice: 'सूचना: यह जानकारी आप स्वयं भरते हैं और यह केवल आपके फ़ोन में सहेजी जाती है।',
    logReadingBtn: 'नया माप जोड़ें',
    bpLabel: 'ब्लड प्रेशर',
    tempLabel: 'बुखार / तापमान',
    painLabel: 'दर्द स्तर',
    sleepLabel: 'नींद',
    waterLabel: 'पानी',
    moodLabel: 'मन कैसा है',
    notRecordedYet: 'दर्ज नहीं',
    journalEyebrow: 'निजी विचार',
    journalScreenTitle: 'निजी डायरी',
    journalScreenSub: 'केवल आपके फ़ोन में सुरक्षित रहने वाले नोट्स।',
    journalEmptyTitle: 'अभी कोई नोट नहीं लिखा गया',
    journalEmptyBody: 'आज कैसा महसूस हुआ या डॉक्टर से क्या पूछना है, यहाँ लिखकर रखें।',
    addJournalBtn: 'नया नोट लिखें',
    timelineEyebrow: 'स्वस्थ होने का सफर',
    timelineScreenTitle: 'रिकवरी समयरेखा',
    timelineScreenSub: 'अस्पताल से छुट्टी के बाद के मुख्य पड़ाव।',
    timelineNoClinicTitle: 'अभी कोई अस्पताल पड़ाव नहीं जुड़ा है',
    timelineNoClinicBody: 'जब आपका अस्पताल जुड़ता है या आप दैनिक काम पूरे करते हैं, तो प्रगति यहाँ दिखेगी।',
    surgeryEyebrow: 'ऑपरेशन तैयारी',
    surgeryScreenTitle: 'आगामी प्रक्रिया',
    surgeryScreenSub: 'अस्पताल द्वारा बताए गए तैयारी नियम।',
    surgeryNoClinicTitle: 'कोई आगामी प्रक्रिया दर्ज नहीं है',
    surgeryNoClinicBody: 'अस्पताल से ऑपरेशन का निर्देश जुड़ने पर विवरण यहाँ दिखाई देगा।',
    appointmentsEyebrow: 'डॉक्टर से भेंट',
    appointmentsScreenTitle: 'डॉक्टर अपॉइंटमेंट',
    appointmentsScreenSub: 'आने वाली भेंट देखें और याद जोड़ें।',
    appointmentsNoClinicTitle: 'कोई अस्पताल भेंट अभी तय नहीं है',
    appointmentsNoClinicBody: 'डॉक्टर द्वारा अगली तारीख देने पर विवरण यहाँ दिखाई देगा।',
    bookPersonalReminderTitle: 'भेंट का रिमाइंडर सहेजें',
  },
};

export const MOBILE_CATALOG: Record<MobileLanguage, MobileTranslationCatalog> = {
  en: EN_CATALOG,
  hi: HI_CATALOG,
};

export function getLocaleTag(lang: MobileLanguage): string {
  return lang === 'hi' ? 'hi-IN' : 'en-IN';
}

export type DayPart = 'morning' | 'afternoon' | 'evening' | 'night';

export function getDayPartInfo(
  hhmm: string,
  lang: MobileLanguage,
): { period: DayPart; label: string; timeText: string } {
  const [hourRaw, minRaw] = hhmm.split(':');
  const hour = Number(hourRaw);
  const minute = Number(minRaw);
  const safeHour = Number.isNaN(hour) ? 8 : Math.max(0, Math.min(23, hour));
  const safeMin = Number.isNaN(minute) ? 0 : Math.max(0, Math.min(59, minute));

  let period: DayPart = 'morning';
  if (safeHour >= 12 && safeHour < 16) period = 'afternoon';
  else if (safeHour >= 16 && safeHour < 20) period = 'evening';
  else if (safeHour >= 20 || safeHour < 5) period = 'night';

  const hour12 = safeHour % 12 === 0 ? 12 : safeHour % 12;
  const suffix = lang === 'hi' ? '' : safeHour < 12 ? ' AM' : ' PM';
  const timeText = `${hour12}:${String(safeMin).padStart(2, '0')}${suffix}`;

  return {
    period,
    label: MOBILE_CATALOG[lang].periods[period],
    timeText,
  };
}

export function getMealTimingLabel(timing: string | null | undefined, lang: MobileLanguage): string {
  const map = MOBILE_CATALOG[lang].meals;
  if (timing === 'BEFORE_FOOD') return map.BEFORE_FOOD;
  if (timing === 'AFTER_FOOD') return map.AFTER_FOOD;
  if (timing === 'WITH_FOOD') return map.WITH_FOOD;
  return map.ANYTIME;
}

export function getVerificationBadgeLabel(
  state: string,
  lang: MobileLanguage,
  verifierRole?: string | null,
): string {
  const dict = MOBILE_CATALOG[lang].verification;
  if (state === 'CLINICIAN_CONFIRMED' || state === 'VERIFIED') {
    if (verifierRole === 'PHARMACIST') return dict.confirmedByPharmacist;
    return dict.CLINICIAN_CONFIRMED;
  }
  if (state === 'STAFF_REVIEWED') return dict.STAFF_REVIEWED;
  if (state === 'DISCREPANCY_FLAGGED') return dict.DISCREPANCY_FLAGGED;
  if (state === 'PATIENT_ACKNOWLEDGED') return dict.PATIENT_ACKNOWLEDGED;
  if (state === 'SELF_ENTERED') return dict.SELF_ENTERED;
  return dict.IMPORTED_UNVERIFIED;
}
