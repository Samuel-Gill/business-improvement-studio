/**
 * TSG Business Improvement Studio - Gmail notification gateway.
 * Paste into a standalone Google Apps Script project and deploy as a Web App.
 * Script Properties (do NOT paste values into this file):
 *   TSG_SHARED_TOKEN    = 64+ random hexadecimal characters
 *   TSG_ADMIN_EMAIL     = the fixed administrator Gmail address
 *   TSG_APP_LOGIN_URL   = public HTTPS URL of your studio login page
 * Execute as: Me; Who has access: Anyone. Only the Supabase Edge Function
 * knows the high-entropy shared token. Never call this from the browser.
 */
// Run this once from the editor to grant MailApp permission before deploying.
function verifyMailPermission() {
  Logger.log('Gmail recipients remaining today: ' + MailApp.getRemainingDailyQuota());
}

function doGet() {
  return output_({ready: true, service: 'TSG notification gateway'});
}

function doPost(e) {
  try {
    var props = PropertiesService.getScriptProperties();
    var expected = props.getProperty('TSG_SHARED_TOKEN') || '';
    var admin = (props.getProperty('TSG_ADMIN_EMAIL') || '').trim().toLowerCase();
    var appUrl = (props.getProperty('TSG_APP_LOGIN_URL') || '').trim();
    if (expected.length < 48 || !validEmail_(admin) || !/^https:\/\//i.test(appUrl))
      return output_({accepted: false, error: 'Gateway not configured'});
    var data = JSON.parse(e && e.postData && e.postData.contents || '{}');
    // Never echo credentials or request data back in an error response.
    if (typeof data.token !== 'string' || !constantTimeEqual_(data.token, expected))
      return output_({accepted: false, error: 'Unauthorized'});
    var kind = String(data.kind || '');
    if (['client_receipt','admin_submission','client_findings_ready'].indexOf(kind) === -1)
      return output_({accepted: false, error: 'Invalid notification'});
    var id = String(data.assessmentId || '');
    if (!/^[a-f\d-]{36}$/i.test(id)) return output_({accepted: false, error: 'Invalid assessment'});
    var recipient = kind === 'admin_submission' ? admin : String(data.recipient || '').trim().toLowerCase();
    if (!validEmail_(recipient)) return output_({accepted: false, error: 'Invalid recipient'});
    var organization = clean_(data.organization, 120) || 'Client organization';
    var firstName = clean_(data.firstName, 80) || 'there';
    var assessment = clean_(data.assessmentType, 40) || 'Business';
    var eventId = kind + ':' + id;

    var lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      // Prevent duplicates when an Edge Function times out after a successful send.
      // Script Properties offer persistent best-effort deduplication for demo volumes.
      if (props.getProperty('sent_' + eventId) === '1')
        return output_({accepted: true, alreadySent: true});
      if (MailApp.getRemainingDailyQuota() < 1)
        return output_({accepted: false, error: 'Gmail daily sending quota reached'});
      var mail = compose_(kind, firstName, organization, assessment, appUrl);
      MailApp.sendEmail(recipient, mail.subject, mail.text, {
        name: 'Transcend Solution Group',
        replyTo: admin,
        htmlBody: mail.html
      });
      props.setProperty('sent_' + eventId, '1');
      return output_({accepted: true});
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    // Details are available in Apps Script Executions, not to anonymous callers.
    console.error('TSG email gateway failure:', String(err && err.message || err));
    return output_({accepted: false, error: 'Email delivery could not be accepted'});
  }
}

function compose_(kind, firstName, organization, assessment, loginUrl) {
  var heading, tag, intro, highlight, body, action;
  if (kind === 'client_receipt') {
    heading = 'Assessment received'; tag = 'SUBMISSION CONFIRMED';
    intro = 'Hello ' + firstName + ',';
    highlight = 'Expected review: within 5 business days';
    body = 'Thank you for submitting your ' + assessment.toLowerCase() + ' assessment for ' + organization + '. Your responses have been securely recorded. Our consulting team will now review your submission and aims to complete its initial review within five business days. We will email you when your findings are available.';
    action = 'Open client workspace';
  } else if (kind === 'admin_submission') {
    heading = 'New assessment submitted'; tag = 'ADMINISTRATOR NOTIFICATION';
    intro = 'A new client assessment is ready for your review.';
    highlight = organization;
    body = 'Assessment type: ' + assessment + '. Sign in to the TSG administrator workspace to review the submission and prepare findings. No assessment answers or report files are included in this notification.';
    action = 'Open administrator workspace';
  } else {
    heading = 'Your findings are ready'; tag = 'CONSULTANT REVIEW COMPLETE';
    intro = 'Hello ' + firstName + ',';
    highlight = 'Your report is available';
    body = 'Our consulting team has completed its review of the ' + assessment.toLowerCase() + ' assessment for ' + organization + '. Sign in to your secure client workspace and select My Findings to review your analysis, recommendations, or download the report. For your privacy, we do not attach reports or provide direct download links by email.';
    action = 'Sign in to view findings';
  }
  var text = intro + '\n\n' + body + '\n\n' + highlight + '\n\nSign in: ' + loginUrl + '\n\nKind regards,\nTranscend Solution Group\nBusiness Improvement Studio';
  var html = '<!doctype html><html><body style="margin:0;padding:28px 10px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#18344d">' +
    '<table role="presentation" cellspacing="0" cellpadding="0" width="100%" style="max-width:600px;margin:0 auto;border-collapse:collapse;background:white;border:1px solid #dbe5ee;border-radius:14px">' +
    '<tr><td style="background:#0b2032;padding:34px 36px">' +
    '<p style="color:#74dfdb;font-size:12px;font-weight:bold;letter-spacing:2px;margin:0 0 10px">TSG / BUSINESS IMPROVEMENT STUDIO</p>' +
    '<h1 style="color:white;margin:0;font-size:27px;line-height:1.25">' + escape_(heading) + '</h1>' +
    '<p style="color:#bdd3e1;font-size:13px;margin:12px 0 0">Transcend Solution Group</p></td></tr>' +
    '<tr><td style="padding:34px 36px">' +
    '<p style="color:#148780;font-size:11px;letter-spacing:1.5px;font-weight:bold;margin:0 0 18px">' + escape_(tag) + '</p>' +
    '<p style="font-size:16px;font-weight:600;margin:0 0 18px">' + escape_(intro) + '</p>' +
    '<p style="font-size:15px;line-height:1.8;color:#425569;margin:0 0 24px">' + escape_(body) + '</p>' +
    '<div style="border-left:4px solid #1da79e;background:#effaf9;padding:17px 20px;border-radius:4px;font-size:15px;color:#123747;font-weight:bold">' + escape_(highlight) + '</div>' +
    '<p style="margin:30px 0 18px"><a href="' + escape_(loginUrl) + '" style="background:#1769b8;color:white;text-decoration:none;display:inline-block;padding:15px 25px;border-radius:8px;font-size:14px;font-weight:bold">' + escape_(action) + ' &rarr;</a></p>' +
    '<p style="color:#637487;font-size:12px;line-height:1.7">For your security, please sign in using your registered account. This email contains no reports, attachments, or direct file-download links.</p>' +
    '</td></tr><tr><td style="border-top:1px solid #e7edf4;padding:19px 36px;color:#718096;font-size:12px">Transcend Solution Group &bull; Practical assessment &amp; business improvement</td></tr></table></body></html>';
  var subject = kind === 'client_receipt' ? 'Assessment received | Transcend Solution Group' :
                kind === 'admin_submission' ? 'New assessment submitted: ' + organization + ' | TSG Studio' :
                'Your assessment findings are ready | Transcend Solution Group';
  return {subject: subject, text: text, html: html};
}

function output_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
function clean_(value, limit) {
  return String(value == null ? '' : value).replace(/[\x00-\x1f\x7f]/g, ' ').trim().slice(0, limit);
}
function validEmail_(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}
function escape_(text) {
  return String(text).replace(/[&<>"']/g, function (char) {
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char];
  });
}
function constantTimeEqual_(a,b) {
  var mismatch = a.length ^ b.length;
  for (var i=0;i<Math.max(a.length,b.length);i++)
    mismatch |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return mismatch === 0;
}
