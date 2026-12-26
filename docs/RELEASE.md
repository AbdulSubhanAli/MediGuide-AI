# Verification and launch checklist · v4.3.0

## Repeatable checks

Run **npm run check** from the extracted root. This regenerates the two static assets, runs Node's test runner with simulated provider responses, then checks filenames and common secret patterns. Run **npm audit** to review the dependency lock. After staging, run **npm run check:staged** and review every filename and diff; the scanner does not inspect old commits.

Tests cover the access gate before verification, missing and malformed keys, rejected verification, late messages, simultaneous visitors, session deadlines, aborted streams, provider errors, schema and language options, field minimization, encrypted history, stale writes, cache boundaries, export contents, local HTTP routes and security policies. The networked server test uses only an ephemeral loopback port. No provider simulations are shipped in the public browser bundles.

## Economy model and budget tests

The suite checks the model dropdown against the allowlist, scheduled retirement dates, per-call output budgets, filtering of the prior plan for briefs, no silent fallback, and both GPT-5.4 options through the compiled worker with simulated usage data. Verify access, real token use and language quality with your own restricted project key before relying on live behavior.

## Live acceptance check

1. From a trusted installation, run `npm run verify:site -- http://127.0.0.1:8787` in a second terminal while the local server runs. For your own public deployment, replace the origin with its direct HTTPS URL. This checks the site, not OpenAI access.
2. Use a private browser profile without extensions. Supply a fresh, restricted OpenAI key with permission for Chat Completions and API billing. Enter it only in the app. Click **Verify and continue**. This is a small paid call. If it fails, check the selected model, permissions, network and API billing. Do not share keys, request traces or personal information.
3. Using fictional entries only, create a plan and request an optional brief. Check the request details before each call. Confirm there are provider usage records in your OpenAI project. Repeating the identical intake should reopen the saved plan; a fresh plan requires a new confirmation.
4. Test the journal and exports. End the session; confirm it locks again. Revoke the temporary key. A successful local test alone does not validate the hosted site.

## Family and home guidance checks

- Using fictional data, check the adult case at 18 years. Verify that minimal sharing does not include the required initials or age. Confirm the general home-care section appears on the form and in PDF, print and text reports.
- Test ages 17 and 0, including age in months. Check guardian confirmation, absence of AI controls and absence of provider calls after the adult's initial verification. Check that a follow-up asks again for guardian confirmation.
- Check that an entry containing shortness of breath shows help-seeking instructions and no home-care suggestions. Do not test with real emergencies.
- Arrange clinical review of sources, advice, language coverage and age-specific warnings, and an independent review of handling family health information. These tests establish behavior, not medical safety or regulatory clearance.

## Owner checks still required before public use

- [ ] Test the extracted build and a restricted temporary key on a trusted installation with invented content only. Live provider access, pricing, CORS, model permissions, key rejection and language quality cannot be established by simulations. Use a new disposable browser profile and revoke the test key after use. Never share access tokens, browser traces or identifying information.
- [ ] Test a real mobile browser, keyboard navigation and screen readers. Verify direct PDF downloads from Visit plan and Journal, separate Print and TXT actions, long reports and fonts for Urdu, Arabic and Hindi on the target devices. Use text if the printer or font fallback is unsuitable. Check encrypted save, refresh, wrong passphrase, reopening, deletion, filters and exports in the target browser.
- [ ] Build and scan the Docker image and test Compose on your machine. Verify the hosted HTTP headers, HTTPS domain and worker before inviting anyone. Check that only the intended files are public. Review CI and registry permissions.
- [ ] Review browser-key exposure with a security professional. Decide if end-user-controlled local installations are preferable. Confirm the chosen hosting plan permits your intended use. Decide distribution terms before publishing code or images.
- [ ] Supply accurate operator contact, support, privacy and retention information for your deployment. Have security, privacy and medical/regulatory specialists review the intended audience and functionality. No medical, compliance or independent security certification has been performed. Do not treat a warning phrase list as triage or assume all generated text is safe or correct.

No site, repository or container is published by opening or checking this package.
