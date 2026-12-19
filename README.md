# Fielddesk

Follow a laptop from a new starter’s request to a verified software update. Service desk staff can see open findings on the device record. Security analysts can see who holds the device while reviewing the evidence.

![Fielddesk home](docs/0.png)

## Run locally

With Docker Compose, Node.js 22, npm and Python 3.12 with uv or venv available, run `./start.sh` from this folder. Open [Fielddesk](http://localhost:3300). The first run installs dependencies, creates the databases, migrates both services and builds the security UI. Stop with Ctrl+C and run `docker compose stop` to stop PostgreSQL.

## Try the handover

The [recruiter walkthrough](http://localhost:3300/#about) links directly to the example request and finding. The Three.js laptop displays the demo case status. Browsers without WebGL use an SVG illustration.

1. Open **Staff access** for Ava Nguyen. Choose **Assign laptop**, reserve SB-LT-014 and record the handover.
2. Open EG-1042. Check that Ava now appears on the device custody strip.
3. Select **Start work**. Record a simulated update to Papertrail Reader 4.9.1 and choose the fresh sample for verification.
4. Check evidence, verify and close. Return through **Device custody** to see the verified status.

[Service desk](docs/1.png) · [Request](docs/2.png) · [Security queue](docs/3.png) · [Device](docs/4.png) · [Finding](docs/5.png)

## How the modules connect

The Next.js service desk in `operations` serves the home page and proxies the Vite interface and FastAPI endpoints in `security` through the same origin. Devices in Saltbush Studio share an asset tag across the modules. Each module reads the other’s current record and links back to its source. The modules keep separate PostgreSQL databases, demo sessions and role controls. Resetting one module does not reset the other. Start a new browser context for a clean walkthrough.

All records are fictional. Microsoft services and inventory evidence are simulated. Recording work does not patch a real device. This is a local development setup with trust authentication on loopback PostgreSQL. Do not expose it publicly.

With the app running, run `cd operations && npx playwright test tests/fielddesk.spec.ts` to replay the handover in Chromium with Playwright browsers installed.

## Hosted demo

The root Dockerfile runs the standalone Next.js server, an internal FastAPI service and a loopback-only PostgreSQL instance. The hosted sandbox starts with empty databases and runs the migrations on each boot. Sessions and demo records disappear on restart. Use fictional data only. The private Microsoft lab is disabled.

To reproduce the hosted setup locally, build with `docker build -t fielddesk .` and run `docker run --rm -p 127.0.0.1:10000:10000 -e APP_ORIGIN=http://localhost:10000 fielddesk`. On Render the public origin comes from RENDER_EXTERNAL_URL.

## File tools

![Reviewing duplicate device IDs in File tools](docs/file-tools.png)

Open [Tools](http://localhost:3300/tools), then drop one UTF-8 file anywhere on that page or choose a sample. Files up to 512 KB are read in the browser. No file or result is sent to the API. Clear removes the current selection. A download only happens on request.

- An inventory JSON file with an asset ID and software list offers a local age check. This cannot authorise case closure. Use the security queue to verify evidence.
- CSV and TSV tables can be converted to JSON. An asset tag, serial number or device ID column also enables duplicate and missing ID checks.
- TXT and LOG files offer warning and error extraction or masking of common email and IPv4 patterns. Review results manually before sharing. This is not full anonymisation.

The file handoff design and selected CSV and file-size helpers are adapted from [JellyKit](https://github.com/jellykitsite/jellykitsite.github.io/tree/2aa3a31579cb915a38b25407e04c4645cd5ce879/clean-app/src) by Vishal Arora under the [MIT licence](operations/public/jellykit-license.txt). Fielddesk uses Papa Parse and its own rules for recommending actions. No external tool service is called.
