# Contributing to RedTrace

Thank you for helping improve **RedTrace**! Whether you are expanding the MITRE ATT&CK curriculum, adding Debian-compatible Red Team lab drills, improving UI accessibility, or refining security rules, we welcome well-structured contributions.

---

## Ground Rules

1. **Authorized & Educational Scope Only**: All curriculum modules, lab exercises, and command references must target authorized learning environments (local VMs, TryHackMe, HackTheBox, or synthetic test ranges). Do not submit live exploit payloads targeting real-world organizations or domains.
2. **Never Commit Secrets**: Never commit `.env`, API keys, service account JSONs, or personal Firebase tokens. Verify `git status` before pushing.
3. **Keep TypeScript Clean**: All pull requests must pass `npm run lint` (`tsc --noEmit`), `npm run build`, and `npx eslint firestore.rules` (if rules are touched).

---

## How to Contribute

1. **Fork & Clone**
   ```bash
   git clone https://github.com/<your-username>/redtrace.git
   cd redtrace
   npm install
   ```
2. **Create a Feature Branch**
   ```bash
   git checkout -b feat/your-feature-name
   ```
3. **Verify Locally**
   ```bash
   cp .env.example .env
   # Add your local GEMINI_API_KEY in .env (do not commit .env)
   npm run lint
   npm run build
   ```
4. **Open a Pull Request**
   - Summarize the problem solved or curriculum addition clearly.
   - If modifying Firestore data structures, update `firebase-blueprint.json`, `firestore.rules`, and `src/lib/firestoreStore.ts` together so schema validation remains synchronized.

---

## High-Value Areas for Contributions

- **Curriculum Expansion (`src/data/curriculum.ts`)**: Additional Debian-oriented hands-on lab checklists, MITRE ATT&CK sub-techniques, and Blue Team detection pairings.
- **Tool Reference Entries**: Clean CLI workflows with accurate `debianInstall` commands and realistic OpSec noise classifications.
- **Accessibility & Testing**: Unit tests for streak math, rule validation tests, and keyboard navigation polish.

---

## Security Disclosures

If you discover a security vulnerability in `server.ts`, `firestore.rules`, or Electron packaging, please avoid posting exploit details publicly in an issue—report it responsibly to the maintainers first so it can be patched promptly.
