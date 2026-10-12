/** Public application settings. Do not place private API keys here. All user-facing components read from this object. */
export const appConfig = {
  branding: {
    appName: 'Business Improvement Studio', appShortName: 'BIS',
    appDescription: 'Business Assessment and Improvement Platform',
    appLogo: '/assets/logo.svg', appFavicon: '/favicon.svg', appThumbnail: '/assets/thumbnail.svg'
  },
  consultant: {
    companyName: 'Business Consulting Firm', email: 'admin@example.com',
    supportEmail: 'support@example.com'
  },
  assessment: {
    enableQuickAssessment: true, enableDetailedAssessment: true,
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
  privacy: {
    retentionNotice: 'Drafts and submitted assessments are stored in this browser until deleted or browser data is cleared. A submitted assessment report is emailed to the consulting firm when delivery succeeds.',
    limitationsNotice: 'This is an indicative, self-reported assessment, not a legal, financial, security or compliance audit. Findings require consultant validation.'
  }
} as const;
