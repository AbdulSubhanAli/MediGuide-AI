# MediGuide AI · 4.3.0

An appointment planner for adults and parents or legal guardians by **Syed Abdul Subhan Ali**. Organize what changed, prepare questions for a clinician and keep a personal timeline. This is not a diagnosis, triage service or substitute for a licensed clinician. In an emergency, call local emergency services immediately.

## Choose a deployment

| Target | Start here |
| --- | --- |
| Windows or macOS/Linux | Node 24, then `npm start` in the project root |
| Docker | `docker compose up --build -d` from this directory |
| Vercel | Import the repository root as Other / static. Keep vercel.json, build with `node build.mjs`, publish `dist`. No environment keys. Use an eligible commercial plan for business use. |
| GitHub | Follow [the deployment steps](docs/DEPLOY.md). Image publishing is manual. Keep distribution private unless you intend to share the source. |

Start with your own trusted installation. A web page can expose user-entered keys to compromised scripts or browser extensions. This is not an account system, billing system, or regulatory certification. Read [SECURITY.md](SECURITY.md) and [the launch checklist](docs/RELEASE.md) before sharing.

## Start on Windows

1. Extract the ZIP. Open the **MediGuide-AI** folder in VS Code. Use Node.js 24.
2. In PowerShell, run the two commands below, or double-click **Start_MediGuide.bat** to start the server.

~~~powershell
npm run check
npm start
~~~

3. Visit **http://127.0.0.1:8787/** directly in a modern browser. Keep the terminal open. Ctrl+C stops the server. Do not open the HTML file directly: it needs the same-origin worker.
4. Choose the model and verify your own restricted, temporary OpenAI project key. No key goes in a command, settings file, Docker image or hosting environment. There are no shared credits, fallback or guest mode. The access check is billable; it sends no visit information.

The project has no third-party npm dependencies and no Python runtime. The local tests use simulated responses. They never need an API key. The bundled interface uses a local font and CSS artwork. The application needs internet access to OpenAI to verify a key and produce new plans and briefs.

## Patient details and family visits

- Each new visit requires a first name, nickname or initials (use initials for children) and a whole-number age. For infants, enter 0 years and supply completed months, 0–11. The operator must be an adult. The parent/guardian declaration is not identity verification.
- Adults can prepare their own visit with the selected OpenAI model. A visit marked under 18 takes a separate path: an adult parent/guardian confirms responsibility and creates an English summary from the supplied fields on the device. Child intakes do not use the AI worker, the share toggle or the AI brief. The adult's initial key verification is still required and billed. Never paste a child's details into the adult flow.
- **Home care for mild symptoms** uses fixed general information, not model-generated remedies. It is in English, regardless of the selected AI language. The card, sources and safety notices are derived from the recorded input each time a plan is opened or exported. A saved plan may therefore reflect newer reference wording. Home care cannot diagnose, tell you it is safe to wait or replace clinical assessment.
- **Breathing difficulty, chest pain and some other warning signs** can pause submission and replace the tips with help-seeking instructions. The precaution list can miss critical symptoms and misunderstand free text. Do not remove a real symptom to proceed. Never use the absence of a warning to decide whether to seek care.
- New entries require age. Older journal entries without a recorded age remain available for export but cannot produce a new AI brief. Use a new entry to provide the required details.

### Public reference material

Home-care text is locally authored, not downloaded at runtime. Sources include the [CDC cold guidance](https://www.cdc.gov/common-cold/treatment/index.html) and NHS guidance on [breathing problems](https://www.nhs.uk/symptoms/shortness-of-breath/), [chest pain](https://www.nhs.uk/symptoms/chest-pain/), [fever in children](https://www.nhs.uk/conditions/fever-in-children/) and [sore throat](https://www.nhs.uk/symptoms/sore-throat/). The complete link list is in src/care.js. Have a qualified clinician review the wording and local escalation pathways before offering it to others.

## Using the workspace

- **Intake** retains a draft while switching pages. Choose symptom chips, discomfort and timing. Add optional notes and your questions. Use Reset form to clear the draft. Use initials rather than names. Do not enter identifiable records.
- **Review AI request** for adult patients displays the exact fields before submitting. The default is symptom labels, duration, discomfort and answer language. Extra details require explicit opt-in. The date, change log and appointment questions are excluded. If you only enter free text, choose whether to include it before requesting a plan. A short emergency phrase list may pause submission; it is incomplete and cannot determine medical urgency.
- **Visit plan** includes the selected intake details, personal agenda and generated summary. For adult AI visits the plan is streamed from OpenAI and shown only after the full response is validated. A separate confirmation requests a streamed first-person brief. Review everything with a clinician. Use **Download PDF** on a visit plan or in Journal to download an A4 report directly. **Print** opens the system print dialog; **Download TXT** exports UTF-8 text. No extra OpenAI requests are made. The timeline export is a separate text file. Notes and completed briefs appear in exports, which are not encrypted.
- **Journal** keeps entries in this tab unless you opt into encrypted device history with a separate passphrase. Reopen, export, follow up or delete records. Identical adult AI entries from the last 24 hours reopen a timestamped plan at no new cost. Select **Request a fresh plan** and review it to make a new billable call.
- **Timeline** filters by alias and period and exports a text history. Use different aliases for different people. There is no account sync.
- **End session** clears the workspace, stops the worker and locks any encrypted journal. Refresh, 15 minutes of inactivity or one hour total requires another verification. Deleting stored history requires unlocking the journal or clearing the site's storage. Protect downloads separately.

The interface and fixed notices are English. AI output supports English, Urdu, Arabic, Hindi, Spanish, French and German. Choose a model before connecting. The default is GPT-5.4 nano, which costs less per token than GPT-5.4 mini. The four GPT-4 choices are GPT-4o mini, GPT-4o, GPT-4.1 mini and GPT-4.1. To change models, save your work, end the session and verify another model with your own key.

**Availability:** As of December 26, 2026, the [OpenAI schedule](https://developers.openai.com/api/docs/deprecations) lists shutdowns on January 14, 2027 for the four GPT-4 options and April 1, 2027 for GPT-5.4 nano. The picker disables those choices on the corresponding UTC dates using the device clock. New sessions then default to GPT-5.4 mini once nano retires. Recheck dates in src/gate.js and [pricing](https://developers.openai.com/api/docs/pricing) before launching. Access depends on the visitor’s OpenAI project. No automatic retries or model changes occur when a request fails.

## Token use

- Chat Completions requests set reasoning_effort to none for [GPT-5.4 nano](https://developers.openai.com/api/docs/models/gpt-5.4-nano) and [GPT-5.4 mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini). The GPT-4 models omit that parameter.
- Output limits: 16 tokens for verification, 640 for the plan and 320 for an optional brief. The plan targets at most 90 words and the brief at most 50. The extra token margin allows for JSON and different scripts. Incomplete answers are rejected, never silently retried.
- These are limits, not estimates of actual usage. The review screen shows the output limit before each generation. Input is billed separately. The brief reuses only the reviewed intake and two questions at most, never the full plan. Output length and total cost vary with the model, language and submitted notes.
- The connected label shows verification usage when available. Each completed plan or brief shows its original input/output counts if returned by the provider. Reopening or caching an existing report does not repeat that cost. Failed or cancelled calls may still be billable; this is not a billing ledger. Use your OpenAI project dashboard for billing.

## Trust and deployment

This is a browser-enforced workflow, **not account authentication or a server-side paywall**. The unmodified app sends the key directly to OpenAI rather than the website server. The site controls the code visitors receive. A worker cannot protect keys against compromised pages or devices. OpenAI recommends backend custody of API credentials. Prefer a trusted user-controlled installation; evaluate this risk before offering public access. See [SECURITY.md](SECURITY.md).

- [Privacy and data handling](docs/PRIVACY.md)
- [Checks and remaining launch decisions](docs/RELEASE.md)
- [Windows, GitHub, Vercel, Docker and GHCR](docs/DEPLOY.md)

## Project map

| Location | Responsibility |
| --- | --- |
| src/page.html, src/*.css | Connection screen, inert workspace, responsive UI and print styles |
| src/gate.js, src/session.js, src/connector.js | Verification, expiry, worker lifecycle and cleanup |
| src/app.js, src/care.js, src/visit.js, src/pdf.js, src/vault.js | Intake, exports, sharing boundary, encrypted journal |
| src/shared.js, src/core.js, src/worker.js | Supported options, provider requests, structured responses and streaming |
| build.mjs, assets/ | Local bundle generation, fonts and content policy hashes |
| server/, vercel.json | Local/container HTTP server and static deployment headers |
| tests/, scripts/, .github/workflows/ | Regression tests, release scans and manual container publishing |

Generated dist/ files are included for inspection and rebuilt by the start, check and deployment commands. Do not edit them directly. PDFs use selectable Latin text and locally drawn, high-resolution lines for complex scripts; not all PDF readers can search or copy every script. DM Sans, Noto Naskh Arabic and Noto Sans Devanagari ship under the SIL Open Font License (see assets/DM-Sans-OFL.txt and assets/Noto-OFL.txt). No public source license is selected for the application code.
