# Polisense.AI — National Grid Intelligence & Investment Decision Platform

**Polisense.AI** is a bilingual (**Arabic RTL / English LTR**) geospatial decision-intelligence platform engineered for Iraq's power sector—connecting the Ministry of Electricity, all **18 Governorate Directorates**, and **citizen field reporting** inside a single real-time spatial and optimization workspace.

---

## 1. National Challenge & Mission

Iraq's electricity grid faces compounded structural stress: extreme summer cooling demand, uneven distribution substation coverage across urban and rural districts, and reliance on high-cost neighborhood private generators. Capital allocation decisions across **18 governorates (`IQ01`–`IQ18`)** and **101 ADM2 districts** require transparent, evidence-backed prioritization rather than static estimates.

**Polisense.AI** unifies:
1. **Explainable Spatial Prioritization (`/overview`):** Interactive MapLibre GL command center scoring all 101 Iraqi districts with real-time Open-Meteo thermal stress, NASA satellite baselines, and OpenStreetMap critical infrastructure topology.
2. **Open-Scale MILP Budget Simulator (`/simulator`):** Mixed-Integer Linear Programming (`SciPy HiGHS MILP`) supporting unbounded investment budgets (`$10K` to `$500M+`), dual currency (`USD $` / `IQD د.ع` at `1 USD = 1,310 IQD`), 35% governorate equity caps, and reverse deficit estimation (`resolve_deficit`).
3. **Directorate Governance & Live Triage (`/directorates`):** Multi-tenant governorate isolation (`Row-Level Security`), PostGIS spatial crisis cluster detection, photo evidence inspection, and dispatch/resolution workflows.
4. **Mobile-First Citizen Field Portal (`/report`):** Client-side image compression (`< 400 KB`), GPS & interactive MapLibre pin-drop, outage duration & generator ampere price capture, and multimodal AI Vision verification.
5. **Data Provenance & Audit Ledger (`/sources`):** Live synchronization telemetry across five authoritative open data feeds and full Adaptive MCDA methodology transparency.

---

## 2. System Architecture

```mermaid
flowchart LR
    Citizen["Citizen Mobile Portal\n(AR RTL / EN LTR)"] -->|"Multipart Photo <= 8MB\n+ GPS Pin"| FastAPI
    Ministry["Ministry & Directorate UI\n(Next.js 16 + MapLibre GL)"] -->|"HTTPS REST + Bearer Scope"| FastAPI
    Ministry -->|"Live Hourly Forecast"| OpenMeteo["Open-Meteo Live Thermal\n(Asia/Baghdad)"]

    subgraph Backend["FastAPI Backend (Python 3.13 / Render)"]
        Sec["Security Middleware\nHeaders + IP Rate Limit"] --> Routers["API Routers\n(60s Overview TTL Cache)"]
        Routers --> MCDA["Adaptive MCDA Engine\n(alpha = 0.15..0.45)"]
        Routers --> MILP["SciPy HiGHS MILP\nMulti-Scale Optimizer"]
        Routers --> Vision["Gemini Vision Verifier\n+ Pillow & pHash Guard"]
        ETL["Geospatial ETL Pipeline"] --> MCDA
    end

    FastAPI --> Sec
    Vision -->|"Structured JSON Check"| Gemini["Google Gemini API\n(gemini-3.5-flash-lite)"]
    Routers -->|"PostgREST / RPC / Storage"| Supabase["Supabase PostgreSQL + PostGIS\n(RLS + ST_Contains + DBSCAN)"]
    ETL -->|"Open Data Feeds"| OpenAPIs["HDX / geoBoundaries\nOSM QLever + Overpass\nNASA POWER & VIIRS"]
```

---

## 3. Core AI & Mathematical Engines

### A. Explainable Adaptive MCDA Engine (`backend/app/services/mcda_engine.py`)
Every district is scored dynamically on a `0–100` priority scale with transparent per-criterion attribution (`ExplainableFactor[]`) and an adaptive maturity parameter $\alpha \in [0.15, 0.45]$:

$$\alpha = \min\bigl(0.45,\; 0.15 + 0.05 \cdot N_{\text{verified\_reports}}\bigr)$$

- **NASA VIIRS Nightlight Deficit (`30%` nominal baseline):** Compares calibrated nightlight radiance against expected population-scaled demand.
- **Seasonal Thermal Grid Load Stress (`20%` nominal baseline):** Evaluates cooling load escalation above `22°C` (up to Summer peak) and heating/cold-snap demand below `22°C`.
- **Substation Proximity & Capacity Deficit (`20%` nominal baseline):** Smooth asymptotic distance decay ($70 \cdot (1 - e^{-d/26})$) combined with population-per-substation load and unbacked critical hospital counts so remote rural and overloaded districts separate cleanly without saturation ties.
- **Critical Infrastructure & Population Exposure (`15%` nominal baseline):** Weighs district population density alongside mapped hospital density.
- **AI-Verified Citizen Crises ($\alpha$ escalation):** Incorporates verified citizen outage severity and PostGIS `ST_ClusterDBSCAN` crisis hotspots as field evidence arrives.

### B. Open-Scale Multi-Intervention Budget Optimizer (`backend/app/services/optimizer_engine.py`)
Formulated as a binary **Mixed-Integer Linear Program (`scipy.optimize.milp`)** with deterministic efficiency-ranked greedy fallback:

- **4 Engineering Intervention Tiers:**
  1. `grid_rehab` (`$15K – $80K`): Local pole-mounted transformers & distribution feeder rehabilitation.
  2. `solar_microgrid` (`$150K – $1M`): Community and clinic/water-pumping solar microgrids.
  3. `hybrid_bess` (`$1M – $10M`): District-scale solar PV + Battery Energy Storage Systems.
  4. `new_substation` (`$10M – $45M`): High-voltage `132/33 kV` regional substation expansion.
- **Optimization Constraints:**
  - Strict total capital budget ceiling (or unbounded `resolve_deficit` reverse estimation).
  - Mutual exclusivity of one primary intervention per district in multi-district scope (allowing multi-tier stacking when targeting a single district).
  - Optional **35% Governorate Equity Cap** when 3 or more governorates are in scope.
- **Clean Energy Tracking:** Computes `clean_energy_share_pct` directly from allocated budget across renewable/hybrid tiers (`solar_microgrid` + `hybrid_bess`).

### C. Multimodal Citizen Verification Pipeline (`backend/app/routers/citizens.py`, `vision_verifier.py`)
1. **PostGIS Spatial Boundary Check:** Calls `resolve_point_admin_area(lng, lat)` via `ST_Contains` to map coordinates to Iraq's 18 governorates and 101 ADM2 districts (rejecting out-of-country coordinates).
2. **Strict Image Guard & Anti-Spam Deduplication:** Enforces `<= 8 MB` payload ceiling, verifies binary integrity and allowed formats (`JPEG`, `PNG`, `WEBP`) via Pillow, and computes perceptual hashes (`imagehash.phash` with `SHA-256` fallback) to reject duplicate uploads.
3. **Structured Multimodal AI Verification:** Screens photo evidence alongside Iraqi Arabic or English citizen descriptions using `gemini-3.5-flash-lite` (with `gemini-3.5-flash` fallback) and Pydantic-enforced JSON schema (`VisionScreeningSchema`).
4. **Automatic Crisis Clustering:** Verified photos upload to the `incident-photos` Supabase Storage bucket and trigger `recompute_governorate_clusters` (`ST_ClusterDBSCAN`) to surface active crisis clusters on Directorate and Overview maps.

---

## 4. Verified Real-Data Provenance (5 Open Sources)

Zero synthetic districts, fake KPIs, or placeholder incidents are seeded. All operational baselines are ingested by `backend/app/services/etl_pipeline.py` from authoritative open sources and logged to `data_provenance_logs`:

| Data Source | Provider / Endpoint | Scope & Verified Scale | Role in Polisense.AI |
| :--- | :--- | :--- | :--- |
| **HDX Iraq Boundaries** | `geoboundaries.org` (IRQ ADM2) | **101** official Iraqi district polygons | Spatial containment (`ST_Contains`), centroids & Arabic transliterations |
| **OpenStreetMap Power Grid** | `qlever.dev/api/osm-planet` (with Overpass fallback) | **2,707** assets (576 substations, 90 power plants, 2,041 hospitals) | Substation proximity gap, facility density & VIIRS proxy calibration |
| **NASA POWER Solar** | `power.larc.nasa.gov` Climatology API | **18** governorate GHI profiles (`ALLSKY_SFC_SW_DWN`) | Solar microgrid & hybrid BESS feasibility weighting |
| **Open-Meteo Live Thermal** | `api.open-meteo.com/v1/forecast` | **18** governorates + live client 24h forecast (`Asia/Baghdad`) | Real-time thermal load stress scoring & hourly temperature curve |
| **NASA VIIRS Black Marble** | `gibs.earthdata.nasa.gov` / `blackmarble.gsfc.nasa.gov` | **101** district baselines | Nighttime light deficit modeling & endpoint health verification |

---

## 5. Security & Governance Model

- **PostgreSQL + PostGIS Row-Level Security (`backend/sql/003_rls_and_storage.sql`):** Isolates directorate operational mutations by canonical governorate scope while allowing controlled public read access to aggregated intelligence metrics.
- **HTTP Security Headers Middleware (`backend/app/main.py`):** Injects `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(self), geolocation=(self)`.
- **Sliding-Window IP Rate Limiting (`backend/app/security.py`):** Throttles write/compute endpoints behind reverse proxies (`X-Forwarded-For` aware) to `10 req/min` on citizen report submissions and `30 req/min` on MILP optimizations (`HTTP 429` with `Retry-After`).
- **Sanitized Error & Secret Hygiene:** Upstream AI/Storage failures return clean bilingual diagnostics without internal trace leaks; `.gitignore` strictly excludes `.env`, `backend/.env`, `.env.local`, `.venv/`, `node_modules/`, `.next/`, and `__pycache__/`.

---

## 6. Project Structure

```text
polisense_ai/
├── render.yaml                         # Render web service blueprint for FastAPI backend
├── package.json                        # Next.js 16.5.0, React 19, MapLibre GL, Tailwind v4
├── src/
│   ├── app/
│   │   ├── overview/page.tsx           # Command Center (MapLibre + Open-Meteo + MCDA Drawer)
│   │   ├── simulator/page.tsx          # Open-Scale MILP Budget Simulator + Ministerial Print
│   │   ├── directorates/page.tsx       # Governorate RLS Isolation & Live Incident Triage
│   │   ├── report/page.tsx             # 3-Step Citizen Portal + Canvas Compression + QR Modal
│   │   └── sources/page.tsx            # 5-Source Data Provenance & Audit Ledger
│   ├── components/                     # 2.5D Bento UI, MapLibre canvases, drawers & controls
│   ├── dictionaries/                   # Full Arabic (RTL) & English (LTR) UI dictionaries
│   ├── lib/
│   │   ├── api.ts                      # Strict typed API client + 60s overview memory cache
│   │   ├── i18n.ts                     # 101 Iraqi district Arabic names, units & source labels
│   │   ├── iraqGovernorates.ts         # Official 18 governorates (IQ01–IQ18) & centroids
│   │   └── mapConfig.ts                # MapLibre Turbopack worker & Arabic RTL plugin setup
│   └── types/polisense.ts              # Shared TypeScript API contracts
└── backend/
    ├── requirements.txt                # FastAPI, SciPy, NumPy, Google GenAI, Supabase, Pillow
    ├── sql/
    │   ├── 001_extensions_and_tables.sql
    │   ├── 002_spatial_functions.sql
    │   ├── 003_rls_and_storage.sql
    │   └── 004_seed_governorates.sql
    ├── scripts/run_initial_etl.py      # CLI runner to ingest real Iraq geospatial baselines
    └── app/
        ├── main.py                     # FastAPI entrypoint, security headers, rate-limit & CORS
        ├── config.py                   # Pydantic Settings & IQ01–IQ18 normalization
        ├── security.py                 # Sliding-window IP rate limiter & Pillow image guard
        ├── routers/                    # intelligence (60s TTL cache), simulator, citizens, directorates, sources
        └── services/                   # mcda_engine, optimizer_engine, vision_verifier, etl_pipeline
```

---

## 7. Local Development Setup

### Prerequisites
- **Node.js 20+** and **npm**
- **Python 3.13+**
- A **Supabase** project with PostGIS enabled (`001` through `004` SQL scripts executed in order)
- A **Google Gemini API key**

### 1. Database Initialization (Supabase SQL Editor)
Execute the SQL scripts in [`backend/sql/`](backend/sql) in numerical order:
1. `001_extensions_and_tables.sql`
2. `002_spatial_functions.sql`
3. `003_rls_and_storage.sql`
4. `004_seed_governorates.sql`

### 2. Backend Setup & Real-Data ETL
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate   |   Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
```

Create `backend/.env`:
```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your_publishable_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
DATABASE_URL=postgresql://postgres:your_password@db.your-project.supabase.co:5432/postgres
GEMINI_API_KEY=your_gemini_api_key
CORS_ORIGINS=http://localhost:3000
```

Run the initial real-data ETL ingestion and start FastAPI:
```bash
python scripts/run_initial_etl.py
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend Setup
From the repository root, create `.env.local`:
```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_publishable_anon_key
```

Install dependencies and start Next.js:
```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## 8. Cloud Deployment Guide (Render + Vercel)

### Backend on Render (`render.yaml`)
1. Push the repository to GitHub (never commit `.env` or `.env.local`).
2. In Render, select **New → Blueprint** and connect this repository; Render detects [`render.yaml`](render.yaml) automatically (`rootDir: backend`).
3. Set the required secret environment variables in the Render dashboard:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `GEMINI_API_KEY`
   - `CORS_ORIGINS` (comma-separated, e.g. `https://polisense-ai.vercel.app,http://localhost:3000`)
4. Confirm `/health` returns `{"status":"ok", ...}` after deploy.

### Frontend on Vercel
1. Import the same GitHub repository in **Vercel** (Framework Preset: **Next.js**).
2. Configure environment variables in Vercel Project Settings:
   - `NEXT_PUBLIC_API_URL` → your deployed Render service URL (e.g. `https://polisense-ai-backend.onrender.com`)
   - `NEXT_PUBLIC_SUPABASE_URL` → your Supabase Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` → your Supabase Publishable Key
3. Deploy and add the production Vercel URL to `CORS_ORIGINS` on Render.
