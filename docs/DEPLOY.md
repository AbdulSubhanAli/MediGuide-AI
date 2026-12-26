# Owner’s deployment guide · Windows + VS Code

You are in control. No service is published by the supplied ZIP. Never paste an API key into commands, GitHub, Vercel, a Docker build or chat. Visitors use their own key inside the page. Keys do not belong in deployment configuration.

## 1. Verify your copy

Use a fresh extracted folder, not an older MediAI project or an existing Git repository. Open that folder in VS Code and choose **Terminal → New Terminal** (PowerShell). You should see package.json and Dockerfile when you type dir.

~~~powershell
node --version
git --version
npm run check
npm start
~~~

Use Node 24. Open http://127.0.0.1:8787/ and confirm you cannot access the workspace without verification. Review SECURITY.md. Test a fictional entry with a temporary restricted, funded key only if you accept the risks and provider charges. End session. Stop the server with Ctrl+C before using Docker on that port.

## 2. Public GitHub repository

Review SECURITY.md and RELEASE.md first. Anything public can be copied, even after deletion. If commercial exclusivity matters, keep the repository private until you have decided the license and distribution terms. To keep your commit email private, use GitHub’s account-provided no-reply email, not a made-up address.

1. Go to https://github.com/new. Select owner **AbdulSubhanAli** and name **MediGuide-AI** if available. Choose Public only when ready. Leave README off, .gitignore set to None and license unset. Click Create repository. The remote must actually exist before git push. If the name is already taken, choose a fresh name and substitute it everywhere.
2. In the freshly extracted project root:

~~~powershell
git init -b main
git add .
git status --short
git diff --cached --stat
npm run check:staged
~~~

Read every listed filename. Do not push an .env, credentials, report, private database, PDF, archive, screenshot, .openai directory or personal files. The scanner checks the Git index, not previous commits. If a secret was committed, stop and revoke it before any push. Use git rm --cached -- FILE to unstage a newly added file without deleting your working copy. Repeat the staged check after changes.

3. Only after review and a successful check:

~~~powershell
git commit -m "Release MediGuide AI visit planner"
git remote add origin https://github.com/AbdulSubhanAli/MediGuide-AI.git
git remote -v
git push -u origin main
~~~

If origin already exists, first confirm this is your intended repository, then use git remote set-url origin followed by the correct HTTPS URL in place of git remote add origin. Git Credential Manager may open browser sign-in. Do not put tokens in remotes. No GitHub CLI is required. Verify the Actions test job. Enable GitHub secret scanning, push protection and private vulnerability reporting where available. Protect main and require review before hosting changes.

## 3. Vercel website

**Vercel Hobby is for personal or non-commercial use only.** A commercial product, a lead-generating business website or a paid service should not be assumed eligible. Use a plan or host permitting your intended use. Supplying a visitor’s API key does not change the hosting terms. Check https://vercel.com/legal/terms before launching. Any OpenAI calls are separate paid usage.

1. On https://vercel.com/new import the repository. Project name suggestion: mediguide-ai, subject to availability. Root: ./ (the folder with package.json).
2. Use Other / static, not Container or Python. The root vercel.json declares framework null, Node build command node build.mjs and output directory dist. If locked by that file, keep the configuration. Select Node 24 in settings where available. Do not add any OpenAI key or import .env. Do not add analytics or third-party injected scripts.
3. Check access settings before deploying; production might be public immediately. Use a private preview first where available. Do not hand credentials to unreviewed preview builds. Your web URL is the production domain shown in the dashboard; it is not guaranteed to match the project name.
4. After deployment, open the actual HTTPS site in a top-level browser tab. Both paths below must return 200. Replace YOUR-URL with your actual hostname, without a trailing slash:

~~~powershell
$base = "https://YOUR-URL"
curl.exe -I "$base/"
curl.exe -I "$base/ai-worker.js"
npm run verify:site -- $base
~~~

The last command compares both deployed assets with this local build and checks key headers. It sends no OpenAI key or health data, follows no redirects, and requires a direct, publicly readable HTTPS origin. Use it only for an installation you own. A mismatch can indicate stale assets, injected scripts or modified headers. Resolve it before entering a key. Confirm the worker returns JavaScript, not an HTML error page. The page must prohibit framing. The worker must receive the policy for the OpenAI chat/completions endpoint. Do not add a site-wide connect-src 'none' policy to the worker or a broad SPA rewrite. If a deployment preview requires sign-in, an anonymous curl can instead show a login redirect. Test a fictional entry and the actual key flow yourself in an ordinary browser.

## 4. Build the image locally

With Docker Desktop running Linux containers, from this folder:

~~~powershell
docker info
docker compose config
docker compose up --build -d
docker compose ps
curl.exe http://127.0.0.1:8787/healthz
~~~

Open http://127.0.0.1:8787/. The health endpoint is Docker/Node only, not Vercel. Check the key gate, worker, verified planning and exports using fictional data. Stop with:

~~~powershell
docker compose down
~~~

Or run without Compose:

~~~powershell
docker build --pull -t mediguide-ai:local .
docker run --rm --name mediguide-ai -p 127.0.0.1:8787:8787 --read-only --cap-drop ALL --security-opt no-new-privileges:true mediguide-ai:local
~~~

For public hosting use HTTPS with a trusted reverse proxy, a dedicated origin, resource limits and rate limits. Do not publicly expose the plain HTTP port. Rebuild when the base image changes; scan for known vulnerabilities before publishing.

## 5. Publish an image only when ready

The workflow checks pushes and pull requests. A normal push **does not** publish a container. No OpenAI token, personal token or Docker Hub password is needed by the included workflow.

1. In GitHub Actions choose **Check release and optionally publish image**. Select **Run workflow**, branch main, tick the publish checkbox, then run. GitHub’s temporary workflow token must have permission to write packages. The publishing job uses the image tested by the verify job.
2. Inspect the run and your account’s Packages page. The expected path if the names above are used is ghcr.io/abdulsubhanali/mediguide-ai:latest. A SHA tag is also published. Review package visibility separately; it need not match repository visibility. Only set Public after reviewing the contents and terms.
3. Once the image exists and is public, verify from another machine without login:

~~~powershell
docker pull ghcr.io/abdulsubhanali/mediguide-ai:latest
docker run --rm -p 127.0.0.1:8787:8787 --read-only --cap-drop ALL --security-opt no-new-privileges:true ghcr.io/abdulsubhanali/mediguide-ai:latest
~~~

If you prefer Docker Hub, build and test locally, create the intended Hub repository, then use docker login, docker tag mediguide-ai:local YOURHUBNAME/mediguide-ai:4.3.0 and docker push YOURHUBNAME/mediguide-ai:4.3.0. Publication to either registry distributes software; it does not itself run a website.

## Roll back

Restore the last reviewed deployment from your host or deploy a known-good Git commit. Re-run Docker using the last reviewed image digest. If tampering is suspected, disable the website and image distribution, warn visitors to revoke at-risk credentials and investigate before reopening. Never ask users to send keys or medical records.
