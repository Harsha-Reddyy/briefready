# BriefReady — Round 2 prototype

## Stack
React + Vite + Tailwind CSS; Node.js + Express; OpenAI API; AJV JSON Schema; browser Local Storage; JavaScript, HTML and CSS.

## Run locally
Requires Node.js 20+.
1. `npm install`
2. Copy `.env.example` to `.env`
3. Add your real `OPENAI_API_KEY` and optionally set `OPENAI_MODEL=gpt-4.1-mini`
4. Run `npm run dev`
5. Open `http://localhost:5173`

Without an API key, demo mode works using rule-based analysis. It is for UI demonstration only; OpenAI mode provides AI analysis.

## API
- `GET /api/health`
- `POST /api/analyze` with `{ "requestText": "..." }`

The server validates the AI response using JSON Schema and checks source evidence against the original request. The OpenAI key stays on the server.

## Deployment
**Render backend:** Build `npm install`, start `npm start`; set `OPENAI_API_KEY`, `OPENAI_MODEL`, `CLIENT_ORIGIN` (your Vercel URL). Render supplies `PORT`.

**Vercel frontend:** Framework Vite, build `npm run build`, output `dist`; set `VITE_API_URL` to the Render backend URL, then redeploy.

## Demo flow
Paste or use the example → Analyse → show Confirmed / Unclear / Missing → open Requirements to show evidence → open Project brief and copy → open Questions and copy client questions.

## Team
- V.S.M. Harsha Vardhan Reddy — Project Lead & Product / AI Analyst
- V. Sravani — Frontend Developer & UI/UX Designer
- R. Kiran Kumar — Backend & AI Integration Developer
- V. Pushpanjali — Testing, Research & Documentation Lead

AI output is a draft. Verify all details with the client. Never paste sensitive client data. Do not commit `.env`.
