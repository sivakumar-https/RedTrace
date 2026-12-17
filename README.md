# RedTrace

**Zero-to-Mastery Red Team Operator Training Command Center & Daily Progress Hub**

RedTrace is an open-source training workstation designed for Ubuntu/Debian Linux operators. It pairs an 8-phase MITRE ATT&CK-mapped Red Team curriculum with hands-on Debian lab checklists, daily streak and study-hour telemetry, a searchable Linux tool/payload reference, and server-side Gemini AI (`gemini-4-hydrogen`) coaching for daily study leads and technical writeup quizzes.

Available as a **Web App**, an installable **Desktop PWA** on Ubuntu/Debian, and packaged **Electron** installers (`.deb`, `AppImage`, and `.exe`).

> **Authorized & Educational Use Only**  
> All curriculum tracks, CLI examples, and AI-generated drills are intended strictly for authorized training labs (local VMs, TryHackMe, HackTheBox, and approved security ranges).

---

## Screenshots

### 1. Daily Command & AI Study Leads
Track your daily streak, weekly lab cadence, active MITRE ATT&CK phase, and generate prioritized daily training leads tailored to your current skill gaps.

![RedTrace Daily Command & AI Study Leads](docs/screenshots/daily-command.jpg)

### 2. MITRE ATT&CK Roadmap & Hands-On Lab Checklists
Progress through 8 structured Red Team phases with per-topic mastery status, operator confidence (1–5), Debian lab checklists, and cloud-synced notes.

![RedTrace MITRE ATT&CK Roadmap & Labs](docs/screenshots/mitre-roadmap.jpg)

### 3. Study Material & Writeup Analyzer with Quizzes
Paste technical notes, terminal outputs, or public `https://` writeup URLs to extract attack-chain summaries, MITRE technique tags, Debian CLI takeaways, OpSec notes, and a 4-question retention quiz.

![RedTrace Study Material & Writeup Analyzer](docs/screenshots/study-analyzer.jpg)

### 4. Built for Debian & Ubuntu Operator Workstations
Designed around dark graphite ergonomics and Linux CLI workflows, with native `.deb` and `.exe` Electron packaging support.

![RedTrace Operator Workstation](docs/screenshots/workstation.jpg)

---

## Curriculum Coverage (8 Phases)

| Phase | Domain | MITRE ATT&CK Alignment | Key Focus |
| :--- | :--- | :--- | :--- |
| **01** | Foundations & Debian Operator Craft | `PRE-ATT&CK` | Bash/tmux workflows, TCP/IP & `tcpdump`, Python & Go tooling |
| **02** | Reconnaissance & Attack Surface Mapping | `TA0043` | Passive OSINT, two-stage Nmap scanning, `ffuf` VHost & API fuzzing |
| **03** | Initial Access & Web Exploitation | `TA0001` | Auth/JWT flaws, SQLi/SSRF/SSTI, phishing infrastructure foundations |
| **04** | Execution & Post-Exploitation Shells | `TA0002` | Interactive PTY upgrades, Evil-WinRM, LOLBAS & GTFOBins |
| **05** | Privilege Escalation & Lateral Movement | `TA0004` / `TA0008` | Linux SUID/capabilities, Windows token/service abuse, Ligolo-ng pivoting |
| **06** | Active Directory & Kerberos Operations | `TA0006` | BloodHound, Kerberoasting, AS-REP Roasting, NTLM relay, DCSync |
| **07** | Defense Evasion, OpSec & C2 Operations | `TA0005` / `TA0011` | Sliver C2 redirectors, Sysmon/ETW/AMSI telemetry awareness |
| **08** | Exfiltration, Impact & Operator Reporting | `TA0010` | Controlled canary egress, cleanup ledgers, Purple Team Sigma reporting |

---

## Architecture

```
┌───────────────────────────────────────────────────────────────────┐
│                 Client (React 19 + Vite + PWA)                    │
│  Daily Command · MITRE Roadmap · Study Analyzer · Skill Matrix    │
└───────────────┬───────────────────────────────────┬───────────────┘
                │ Google Sign-In & Cloud Sync       │ POST /api/ai/*
                ▼                                   ▼
┌───────────────────────────────┐   ┌───────────────────────────────┐
│ Firebase Auth & Cloud Firestore│   │ Express Backend (server.ts)   │
│ - Per-user ABAC security rules │   │ - @google/genai SDK           │
│ - Strict schema validation     │   │ - Model: gemini-4-hydrogen    │
└───────────────────────────────┘   └───────────────────────────────┘
```

### Server AI Endpoints (`server.ts`)
- `POST /api/ai/daily-leads` — Generates 3–4 prioritized daily study leads from your active phase, recent study logs, and weak quiz topics.
- `POST /api/ai/analyze-material` — Breaks down pasted writeups or URLs (`url_context`) into attack-chain notes, MITRE tags, Debian CLI commands, OpSec telemetry, and a 4-question quiz.
- `POST /api/ai/adapt-command` — Explains flags and adapts curated Debian commands for specific authorized lab scenarios.

---

## Quick Start (Local Development)

### Prerequisites
- Node.js `>= 20` (tested on Node `v22`)
- A Gemini API key (`GEMINI_API_KEY`)
- A Firebase project configured in `firebase-applet-config.json` (Google Auth + Firestore enabled)

### 1. Clone & Install
```bash
git clone https://github.com/<your-username>/redtrace.git
cd redtrace
npm install
```

### 2. Configure Environment Variables
Copy the example file and add your local key (never commit `.env` — it is ignored by `.gitignore`):
```bash
cp .env.example .env
```
Edit `.env`:
```env
GEMINI_API_KEY="your_gemini_api_key"
APP_URL="http://localhost:3000"
```

### 3. Run Locally
```bash
npm run dev
```
Open `http://localhost:3000` in Chrome, Chromium, or Brave.

### 4. Production Build
```bash
npm run build
npm start
```

---

## Desktop App Options

### Option A: Instant Desktop PWA (Ubuntu / Debian)
Open RedTrace in Chrome, Chromium, or Brave and click **Install Desktop App** in the sidebar to add it to your desktop application menu with offline curriculum caching.

### Option B: Native `.deb` & `.exe` Installers (Electron)
Build standalone desktop packages using the included Electron configuration in [`electron/`](electron/README.md):
```bash
npm run build
cd electron
npm install
npm run dist:deb   # Outputs .deb and .AppImage to electron/release/
npm run dist:win   # Outputs .exe installer and portable build to electron/release/
```
Install on Ubuntu/Debian:
```bash
sudo dpkg -i electron/release/redtrace-desktop_1.0.0_amd64.deb
```

---

## Security & Privacy

- `.env`, `.env*`, `*.local`, and desktop build outputs are excluded in [`.gitignore`](.gitignore).
- `GEMINI_API_KEY` is read only on the Express server (`server.ts`) and never exposed to client bundles.
- Cloud Firestore data is isolated per authenticated user (`users/{userId}/...`) with hardened rules in [`firestore.rules`](firestore.rules) and schema definitions in [`firebase-blueprint.json`](firebase-blueprint.json).

---

## Contributing

Contributions are welcome! Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) and [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) before submitting a pull request.

## License

Released under the [MIT License](LICENSE).
