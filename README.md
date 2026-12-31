# StudyMate 2.0 — AI-Powered Learning Workspace

StudyMate 2.0 transforms PDF study notes into an interactive learning workspace powered by React, TypeScript, Vite, Python Flask, PyPDF, and Google Gemini.

## Appearance Studio & Themes
- **Default Identity — Monochrome (System Mode):** Minimal, distraction-free layered neutrals (soft greys, white cards, charcoal typography, and restrained black accents in Light mode; near-black, charcoal, layered dark grey surfaces, and restrained white accents in Dark mode), following OS preference automatically for new users while preserving existing users' saved preferences.
- **Built-in Palettes:** **Monochrome** *(Default)*, **Sage Garden** *(Morning Studio)*, **Midnight Focus**, **Lavender Dream**, **Ocean Breeze**, **Peach Bloom**, and **Midnight Blue**.
- **Modes & Custom Accent:** Light, Dark, and System modes (live OS tracking) plus a WCAG 2.2 AA contrast-tuned custom accent picker persisted in `localStorage` without flash on initial load.

## Core Modules
1. **Home Dashboard:** Real activity overview, continue learning, recent documents/notes, and quick launch actions.
2. **My Library:** Drag-and-drop PDF upload, validation, collections, search/filter/sort, rename, PDF & extracted text preview, and IndexedDB storage.
3. **AI Workspace:** Structured 5-part summaries (expandable, copyable, Markdown export, save-to-notes), grounded document Q&A, concept explainer, and revision extraction.
4. **Smart Notes:** Rich-text editing (headings, lists, highlights), tags, bookmarks, search, and automatic debounced autosave.
5. **Flashcards:** AI generation from documents, manual card/deck creation, 3D flip animation, keyboard navigation, shuffle, and review flags.
6. **Quiz Studio:** Document-grounded MCQs, topic-based quizzes, manual authoring, instant feedback with explanations, mistake review, and retry.
7. **Revision Room:** Important concepts, saved difficult questions, bookmarked notes, flagged flashcards, recent quiz mistakes, and a quick revision session player.
8. **Settings:** Theme & accent customization, reduced-motion toggle, live backend connection diagnostics, and JSON workspace backup/reset.

## Architecture
- **Frontend (`frontend/`):** React 19, TypeScript, Vite, Lucide icons, IndexedDB + `localStorage` repository abstraction.
- **Backend (`backend/`):** Modular Flask API (`app.py`, `services/pdf_service.py`, `services/ai_service.py`), `pypdf`, `google-genai` (`gemini-3.5-flash-lite`), `gunicorn`, CORS, file validation (15 MB max), and per-IP sliding-window rate limiting.

### Backend API Endpoints
- `GET /` — Legacy health endpoint (v1 compatible)
- `GET /health` — Lightweight service status, version (`2.0`), AI configuration vs. verified availability state, and active Gemini model
- `POST /extract` — Validates and extracts PDF text & page metadata
- `POST /summarize` — Generates structured 5-part study summaries (accepts PDF upload or JSON text; preserves v1 `summary` key)
- `POST /ask` — Grounded document Q&A, concept explanation, and revision material
- `POST /generate-flashcards` — Generates active-recall flashcards from document text
- `POST /generate-quiz` — Generates grounded or topic-based MCQs with explanations

## Running Locally

### 1. Backend (Flask)
```bash
cd backend
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Add your GEMINI_API_KEY to backend/.env
python app.py
```

Run backend tests:
```bash
cd backend
pytest
```

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
During local development, Vite proxies `/api/*` requests to `http://127.0.0.1:5000`.

Run frontend checks:
```bash
cd frontend
npm run build
npm test
```

## Deployment

### Backend on Render (Existing Service)
- Root Directory: `backend`
- Build Command: `pip install -r requirements.txt`
- Start Command: `gunicorn app:app --bind 0.0.0.0:$PORT --workers 2 --timeout 120` (also defined in `backend/Procfile`)
- Environment Variables:
  - `GEMINI_API_KEY` (required)
  - `GEMINI_MODEL=gemini-3.5-flash-lite` (optional)
  - `CORS_ORIGINS=https://<your-vercel-domain>.vercel.app,http://localhost:5173` (recommended)

### Frontend on Vercel
- Root Directory: `frontend`
- Framework Preset: `Vite` (configured in `frontend/vercel.json`)
- Build Command: `npm run build`
- Output Directory: `dist`
- Environment Variable:
  - `VITE_API_BASE_URL=https://studymate-05kf.onrender.com`
