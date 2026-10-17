/**
 * Read-only deployment check; no Supabase credentials or client records needed.
 * Run: node scripts/check-dispatcher-deployment.mjs https://YOUR_REF.supabase.co
 */
const expected = '2026-10-17-findings-no-pdf-v2';
const input = process.argv[2];
if (!input) {
  console.error('Usage: node scripts/check-dispatcher-deployment.mjs https://YOUR_REF.supabase.co');
  process.exitCode = 2;
} else {
  try {
    const project = new URL(input);
    if (project.protocol !== 'https:' || !project.hostname.endsWith('.supabase.co') ||
        project.pathname !== '/' || project.search || project.hash) {
      throw new Error('Provide only the HTTPS Supabase project origin, without any path or query.');
    }
    const endpoint = new URL('/functions/v1/dispatch-assessment-notifications', project);
    const response = await fetch(endpoint, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(12000)
    });
    const result = await response.json().catch(() => null);
    const version = result?.dispatcherVersion;
    if (!response.ok || version !== expected || result?.findingsReadyRequiresStoredPdf !== false) {
      console.error(`Dispatcher not updated (HTTP ${response.status}; version: ${version || 'unavailable'}).`);
      console.error('Deploy the Edge Function to the correct Supabase project, then run this check again.');
      process.exitCode = 1;
    } else {
      console.log(`Verified deployed dispatcher: ${version}`);
      console.log('Findings-ready notifications do not require a stored PDF.');
    }
  } catch (error) {
    console.error(`Could not verify the deployed Edge Function: ${error instanceof Error ? error.message : 'Unknown error'}`);
    process.exitCode = 1;
  }
}
