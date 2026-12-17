# Building RedTrace Desktop Installers (`.deb` and `.exe`)

Export or clone this project onto your Ubuntu/Debian machine, then run:

## 1. Build the Web Frontend
```bash
npm install
npm run build
```

## 2. Build the `.deb` Installer (Ubuntu / Debian)
```bash
cd electron
npm install
npm run dist:deb
```
The compiled `.deb` package will appear in `electron/release/`:
```bash
sudo dpkg -i release/redtrace-desktop_1.0.0_amd64.deb
```

## 3. Build the `.exe` Installer (Windows / Cross-build with Wine)
```bash
cd electron
npm install
npm run dist:win
```
The `.exe` installer and portable executable will appear in `electron/release/`.

## 4. Configure `GEMINI_API_KEY` Locally
Create `~/.config/RedTrace/.env` (Linux) or `%APPDATA%\RedTrace\.env` (Windows) containing:
```env
GEMINI_API_KEY="your_free_gemini_api_key"
```
Then launch **RedTrace** from your application menu.
