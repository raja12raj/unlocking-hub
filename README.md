# UNLOCKING HUB — Ad-Free Auto-Updating GSM & FRP Tool Support Tracker

A fast, 100% ad-free web app (similar to ToolMatch GSM, with zero ads/popups and fixed mobile responsiveness) that tracks **36+ GSM & FRP tools** in the market and automatically updates whenever tools add new model support.

## Features
- **Zero Ads & Clean Dark/Light UI** — no banners, popups, or sponsored cards.
- **36 Market Tools Tracked** — UnlockTool, TSM Tool, Chimera Tool, UMT, AMT, SamFw Tool, TFT Unlock, Hydra Tool, Octoplus, Z3X, Pandora, Sigma Plus, Cheetah Tool, EFT Pro, TFM Tool Pro, Infinity CM2, DFT Pro, Griffin Unlocker, MDM Fix Tool, DTPro Tool, TR Tools Pro, UAT Pro, NCK Box, Avenger Box, Fenix Tool, TMT Pro, Galaxy Unlock, Global Unlocker, SamKey, HW-Key, CellTool, LazyLoader, ZeroKnox, Android Utility, HalabTech Tool, MRT Key.
- **Instant Global Search** — search by model name, code (`SM-A156B`, `V2315`, `CPH2681`), brand, or chipset (`Dimensity`, `Snapdragon`, `Exynos`, `Unisoc`).
- **Model Support Matrix** — Tool, Source (`changelog` / `list` / `channel`), Operations (`FRP`, `Reset`, `Flash`, `MDM`, `KG`, `Mi Account`, `Huawei ID`, `Demo`, `IMEI`), BIT version, Method, Updated date, plus **"Not listed yet by"** section.
- **Recent Updates (`Naye updates`) & `What's New` modal** with tool filters.
- **Sources & Status modal** showing live scraper health (`Working` / `Stale` / `Error`), last checked, and last new data timestamps.
- **Auto-Update Engine** — `scripts/updater.py` + GitHub Actions cron (`.github/workflows/auto-update.yml`) runs every 6 hours, parses official tool changelogs, deduplicates models, and commits fresh data automatically.

## Run Locally (Zero Install)
Simply open **`index.html`** in any browser!
Because `data/bundle.js` is pre-generated, it works directly via `file://` without needing Node.js or a local server.

## Enable Automatic 6-Hour Cloud Updates (Free)
1. Create a GitHub repository and push this folder.
2. Enable **GitHub Pages** (Settings → Pages → Deploy from `main` branch, root folder) — or connect the repo to **Vercel / Netlify**.
3. Go to **Actions → Auto-Update FRP Tool Support** and click **Run workflow** once to test.
4. From then on, GitHub Actions runs automatically every 6 hours, fetches the latest tool changelogs, updates `data/*.json` and `data/bundle.js`, and your live site updates automatically.

## Run Updater Manually
```bash
pip install -r scripts/requirements.txt
python scripts/updater.py
```
