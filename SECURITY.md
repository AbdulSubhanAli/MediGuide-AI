# Security boundary and reporting

This is an adult visit organizer, not a healthcare record service. The application intentionally has no shared API credential, account system, operator-owned AI endpoint or central patient database. It is distributed for review, not certified for regulated health data.

## What happens to a key?

- Entered at runtime into an unsubmitted password input. On verification the field clears and the key is sent to a dedicated same-origin Web Worker belonging to this tab. It is not written to localStorage, cookies, logs, URLs, Git, Docker or the journal by this application.
- The worker uses a fixed HTTPS OpenAI Chat Completions endpoint. It uses bearer authorization, rejects redirects, omits cookies and requests no response storage. Response errors use fixed text, not upstream error bodies. Verification sends only a short test and the model. A failure cannot fall back to owner credits.
- The key remains in worker memory after verification, until a session ends, a page exits, a worker terminates, a credential rejection occurs or the idle timeout runs. Stopping verification terminates its worker; cancelling generation aborts just that request. A 401 or 403 on the next provider request, or a worker failure, clears the session. No periodic billable calls are made to poll revocation; a previously verified session can use local functions until rejection or expiry. An idle session ends at 15 minutes, with a 60-minute absolute limit. Browser tab suspension can delay timers. End session before leaving a device; do not rely on timers for physical security.
- The normal page has no fetch permission. The worker’s HTTP content-security policy allows the provider path. Page scripts and styles use hash-based policies. Text is rendered as text, not trusted HTML. The included static server exposes no directory listing and accepts only GET and HEAD on a short allowlist. OpenAI CORS availability and model permissions must be checked on the real domain.

## Scope of access control

The workspace is instantiated after a successful model response, not a key-format check alone. It is removed on lock. In a static app a visitor controls their own browser and can edit client code; this gate does not provide server-side authentication, payment enforcement or a verified identity. There is no operator API to protect or cross-user server storage. If you add hosted data or paid accounts, enforce authorization, isolation, rate limits, retention and audit controls on a trusted server before enabling those features.

## Limitations

**Do not promise that nobody can ever obtain a visitor’s key.** A worker is not a hardware security boundary. During entry an extension, malicious update, injected code, compromised host, clipboard manager, password manager, debugging tool or device owner may access the secret. The operator controls what code visitors receive. No JavaScript app can guarantee secure memory erasure. A site compromise could also misuse an already active worker. OpenAI recommends keeping production API credentials on a trusted backend: https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety . Never ship the operator's API key. Consider private, user-controlled installations or an independently reviewed credential architecture before commercial release.

Only use a temporary restricted project key on a trusted device. Enable usage alerts and review charges. Revoke keys promptly after testing. Never send credentials to a person, a repository or an issue. Use separate browser profiles on shared devices. Two people taking turns in the same open tab do not have separate accounts. History is a local passphrase journal, not user authentication.

## Adult operator and family records

The application accepts self-declared age and adult guardian confirmation; it cannot verify either. The child path avoids AI generation entirely and uses local templates. Do not put a child's records into adult fields, shared computers, support messages, repository issues or shared cloud storage. Home-care content is a fixed reference, not individualized treatment. Source links are external and only opened by a visitor. A qualified clinical reviewer and privacy specialist should assess this deployment before public use.

## Operating controls

- Serve the app at the root of an isolated HTTPS origin. Do not install untrusted scripts, third-party analytics, session replay, service workers or changes from untrusted pull requests. Enforce MFA and protect deployment permissions.
- Review every staged file. npm run check:staged is a heuristic, not a complete scan or history audit. Enable private vulnerability reporting under GitHub security settings. Use a dedicated reporting address or private GitHub report, never a public issue with keys or visit content.
- Docker is non-root, with read-only and capability restrictions in Compose. The image uses a moving Node 24 Alpine base tag; check its provenance and digest, pin a tested digest and scan before a broad release. Keep CI actions updated and review the pinned revisions.
- No independent penetration test, medical validation or compliance certification is included. For suspected key exposure revoke immediately, review usage, preserve only sanitized technical evidence and investigate. No report needs to include health details or credentials.
