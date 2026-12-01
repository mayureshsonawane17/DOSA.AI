# DOSA AI

An interactive, dosa-obsessed AI assistant and digital culinary universe powered by **Google Gemini** (`@google/genai`), **Express**, and **React + Vite** served from one unified server.

## Features

- **AI Chat (`POST /api/chat`)**: Powered by Google Gemini with Server-Sent Events (SSE) streaming, multi-turn conversation history, Markdown + code block rendering, and three distinct personality modes (`Pure Dosa`, `Hybrid`, `Adaptive`).
- **Dosa Vision (`POST /api/vision`)**: Multimodal Gemini image analysis for uploaded food photos (JPEG, PNG, WebP, GIF up to 5MB), displaying visible ingredients, accompaniment checks, entertainment scores, and explicit visual uncertainty disclaimers.
- **Dosa Universe (`GET /api/search-images`)**: Live image search via the Wikimedia Commons API with full photographer, license, and source attribution.
- **Voice Experience (`VoiceStudio`)**: Two-way voice conversation supporting English, Hindi, Hinglish, Marathi, Tamil, Telugu, and Malayalam via browser Web Speech APIs (`SpeechRecognition` + chunked `SpeechSynthesis`), optional backend Google Cloud TTS (`POST /api/tts`), live audio-reactive visualizer, pause/resume/stop/replay, and mid-speech interruption.

## Environment Variables

Copy `.env.example` to `.env` (or `server/.env`) and set your backend-only Gemini API key:

```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_CHAT_MODEL=gemini-2.5-flash
GEMINI_VISION_MODEL=gemini-2.5-flash
# Optional for Google Cloud Neural Text-to-Speech:
# GOOGLE_TTS_API_KEY=your_google_tts_api_key_here
PORT=3001
```

> **Security Note:** Never expose `GEMINI_API_KEY` in frontend code or commit `.env` files. All Gemini requests are executed exclusively by the Express backend (`server/index.js`).

## Installation

```bash
npm run install:all
```

## Running the Project

### Combined Development Mode (Single Unified Server + Live Client Rebuild)
```bash
npm run dev
```
Builds `client/dist`, watches `client/src` for edits, and runs the unified Express server at `http://localhost:3001`.

### Production Build & Start
```bash
npm run build
npm start
```
Serves the compiled React frontend and all `/api/*` endpoints at `http://localhost:3001`.

### Running Backend or Frontend Standalone (Optional)
- Backend only: `cd server && npm start` (runs on `http://localhost:3001`)
- Frontend dev server only: `cd client && npm run dev` (runs on `http://localhost:5173` and proxies `/api` to `http://localhost:3001`)
