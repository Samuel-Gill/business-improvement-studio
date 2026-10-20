/** Public application settings. Do not place private API keys here. All user-facing components read from this object. */
export const appConfig = {
  branding: {
    appName: 'Transcend Solution Group', appShortName: 'TSG',
    appDescription: 'Business Assessment and Improvement Platform',
    appLogo: '/assets/tsg-logo.png', appMark: '/assets/tsg-mark.png',
    appFavicon: '/favicon.png', appThumbnail: '/assets/thumbnail.svg'
  },
  consultant: {
    companyName: 'Transcend Solution Group', email: 'admin@example.com',
    supportEmail: 'support@example.com'
  },
  assessment: {
    enableQuickAssessment: false, enableDetailedAssessment: true,
    allowComments: true, allowSaveDraft: true, showProgressBar: true,
    domainWeights: { legal: 1, finance: 1, operations: 1, hr: 1, technology: 1 },
    scoreThresholds: [1.8, 2.6, 3.4, 4.2]
  },
  reports: {
    allowClientDownload: true, allowAdminDownload: true, includeCharts: true,
    includeRecommendations: true, includeDetailedAnswers: true, autoEmailAdmin: true
  },
  // Destination fixed server-side from this file. Secrets live only in server environment variables.
  email: { provider: 'resend', adminEmail: 'admin@example.com', endpoint: '/api/send-report' },
  appearance: { defaultTheme: 'light' as const, allowThemeToggle: true },
  // Client presentation only. This changes what is shown; it is NOT authentication.
  // Disable before production use. Do not enter genuine confidential client data in previews.
  presentation: { enabled: true, disableEmailDelivery: true },
  privacy: {
    retentionNotice: 'Drafts and submitted assessments are stored in this browser until deleted or browser data is cleared. A submitted assessment report is emailed to the consulting firm when delivery succeeds.',
    limitationsNotice: 'This is an indicative, self-reported assessment, not a legal, financial, security or compliance audit. Findings require consultant validation.'
  }
} as const;


/** Central presentation flags shared by the UI and submission flow. */
export const isPresentationMode = appConfig.presentation.enabled;
export const shouldSendReportEmail = appConfig.reports.autoEmailAdmin &&
  !(isPresentationMode && appConfig.presentation.disableEmailDelivery);
export const currentRetentionNotice = isPresentationMode
  ? 'Assessment data is stored in this browser only and is not synchronized across devices. Email delivery is not enabled. Do not enter confidential information.'
  : appConfig.privacy.retentionNotice;
