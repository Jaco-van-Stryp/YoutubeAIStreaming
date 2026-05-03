# YoutubeAIStreaming

An AI-powered podcast generator that creates infinite, real-time conversations between two animated AI hosts. Enter any topic and watch Jim and Sam talk about it forever — with synthesized voices, 3D character animations, and a live chat feed — all designed for autonomous livestreaming.

![Tech Stack](https://img.shields.io/badge/Backend-.NET%2010-512BD4) ![Tech Stack](https://img.shields.io/badge/Frontend-Angular%2021-DD0031) ![Tech Stack](https://img.shields.io/badge/AI-Grok%20%28xAI%29-000000) ![Tech Stack](https://img.shields.io/badge/3D-Three.js-049EF4)

---

## Features

- **Infinite AI dialogue** — Two distinct hosts (Jim and Sam) converse endlessly on any topic using Grok AI, with no sign-offs or endings
- **Text-to-speech** — Each line is synthesized to audio via Grok's TTS API and plays in sync with the chat feed
- **Animated 3D characters** — Procedurally animated WebGL characters react to speech with head movement, mouth animation, and particle effects
- **Real-time streaming** — Backend streams dialogue and audio over Server-Sent Events (SSE) as it's generated
- **Cyberpunk UI** — Grid backgrounds, CRT scanlines, waveform bars, and per-character color theming

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | ASP.NET Core 10 (C#) |
| AI / TTS | Grok (`grok-4-1-fast-non-reasoning`) via xAI API |
| Frontend | Angular 21 (standalone components, signals) |
| 3D Graphics | Three.js v0.184 |
| Streaming | Server-Sent Events (SSE) |
| Audio | Web Audio API |

---

## Prerequisites

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Node.js 20+](https://nodejs.org/) and npm
- A [Grok API key](https://console.x.ai/) from xAI

---

## Getting Started

### 1. Configure the API key

The backend uses ASP.NET Core User Secrets so the key is never committed to source control.

```bash
cd YoutubeAIStreaming
dotnet user-secrets set "Grok:ApiKey" "your-xai-api-key-here"
```

### 2. Start the backend

```bash
cd YoutubeAIStreaming
dotnet run
```

The API will be available at `https://localhost:7109`.

### 3. Start the frontend

```bash
cd YoutubeAIStreamingClient
npm install
npm start
```

Open `http://localhost:4200` in your browser. The Angular dev server proxies `/api` requests to the backend automatically.

---

## Usage

1. Type any topic into the input field (e.g. *"the future of nuclear energy"*)
2. Click **GO LIVE** to start the stream
3. Jim and Sam will begin conversing — their voices play in sequence and their 3D characters animate in response
4. Click **STOP** at any time to halt the stream

---

## Project Structure

```
YoutubeAIStreaming/
├── YoutubeAIStreaming/              # .NET backend
│   ├── Controllers/
│   │   └── StreamerEndpoints.cs    # POST /api/streamer/generate (SSE)
│   ├── Services/
│   │   └── GrokService.cs          # AI chat + TTS via xAI API
│   ├── Interfaces/
│   ├── Dtos/
│   └── Enums/
│
└── YoutubeAIStreamingClient/        # Angular frontend
    └── src/app/
        ├── app.ts                   # Root component (streaming logic, audio)
        ├── app.html                 # Template
        ├── app.scss                 # Cyberpunk styles
        └── character-stage.component.ts  # Three.js 3D stage
```

---

## How It Works

1. The frontend sends a POST request to `/api/streamer/generate` with the topic and conversation history
2. The backend calls Grok to generate 15 dialogue exchanges, then synthesizes each line to base64 audio via TTS
3. Each `{speaker, text, audio}` object is streamed back as an SSE event
4. The frontend decodes the audio into an `AudioBuffer` and queues it for playback
5. When a line's audio begins playing, it appears in the chat feed — keeping text and voice in sync
6. At message 10 of 15, the frontend fires the next batch request to keep the conversation flowing without gaps

---

## Configuration

| Setting | Location | Description |
|---|---|---|
| `Grok:ApiKey` | .NET User Secrets | xAI API key |
| `apiUrl` | `src/environments/environment.ts` | Backend base URL (empty = same host) |
| CORS | `Program.cs` | Allows `localhost:4200` in development |
| Dev proxy | `proxy.conf.json` | Proxies `/api` → `https://localhost:7109` |
