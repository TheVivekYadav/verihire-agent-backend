# VeriHire - AI-Powered Interview Platform

VeriHire is an advanced interview platform powered by AI voice agents, featuring integrated coding environments, collaborative whiteboards, and real-time voice interaction.

<picture>
  <source srcset="./.github/assets/readme-hero-dark.webp" media="(prefers-color-scheme: dark)">
  <source srcset="./.github/assets/readme-hero-light.webp" media="(prefers-color-scheme: light)">
  <img src="./.github/assets/readme-hero-light.webp" alt="App screenshot">
</picture>

### Features:

- **AI Voice Interviewer**: Real-time voice interaction with intelligent AI interviewer
- **Live Code Editor**: Built-in coding environment with syntax highlighting
- **Interactive Whiteboard**: Digital drawing area for technical discussions
- **Real-time Collaboration**: Share screen and collaborate seamlessly
- **Multi-language Support**: Support for multiple programming languages
- **Session Recording**: Record and review interview sessions

### Tech Stack

Built with Next.js, TypeScript, and modern web technologies.

### Project structure

```
agent-starter-react/
├── app/
│   ├── (app)/
│   ├── api/
│   ├── components/
│   ├── fonts/
│   ├── globals.css
│   └── layout.tsx
├── components/
│   ├── livekit/
│   ├── ui/
│   ├── app.tsx
│   ├── session-view.tsx
│   └── welcome.tsx
├── hooks/
├── lib/
├── public/
└── package.json
```

## Getting started

> [!TIP]
> If you'd like to try this application without modification, you can deploy an instance in just a few clicks with [LiveKit Cloud Sandbox](https://cloud.livekit.io/projects/p_/sandbox/templates/agent-starter-react).

[![Open on LiveKit](https://img.shields.io/badge/Open%20on%20LiveKit%20Cloud-002CF2?style=for-the-badge&logo=external-link)](https://cloud.livekit.io/projects/p_/sandbox/templates/agent-starter-react)

Run the following command to automatically clone this template.

```bash
lk app create --template agent-starter-react
```

Then run the app with:

```bash
pnpm install
pnpm dev
```

And open http://localhost:3000 in your browser.

---

## Docker — run locally with Docker Compose

Docker is the fastest way to get the frontend running locally without needing Node.js or pnpm installed on your machine.

### Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Docker Engine + Compose plugin v2.24+)

### 1. Set up environment variables

```bash
cp .env.example .env.local
```

Open `.env.local` and fill in your LiveKit credentials:

```env
LIVEKIT_API_KEY=your_livekit_api_key
LIVEKIT_API_SECRET=your_livekit_api_secret
LIVEKIT_URL=wss://your-project.livekit.cloud
```

### 2. Start the development server (hot reload)

```bash
docker compose up --build
```

Open **http://localhost:3000** in your browser.

Source files are bind-mounted into the container, so any change you make on the host is picked up immediately without restarting the container.

> [!TIP]
> On macOS and Windows (Docker Desktop), hot reload uses polling internally
> (`WATCHPACK_POLLING=true`). This is already configured in `docker-compose.yml`.

To stop the server press `Ctrl+C`, then clean up:

```bash
docker compose down
```

### 3. Test the production build locally

To validate the production bundle before deploying, use the production Compose file:

```bash
docker compose -f docker-compose.prod.yml up --build
```

This runs `next build` followed by `next start` inside the container — identical to a real deployment.

### Useful commands

| Task                              | Command                                                |
| --------------------------------- | ------------------------------------------------------ |
| Start dev server                  | `docker compose up --build`                            |
| Start dev server (detached)       | `docker compose up --build -d`                         |
| View logs                         | `docker compose logs -f`                               |
| Stop and remove containers        | `docker compose down`                                  |
| Remove containers **and** volumes | `docker compose down -v`                               |
| Test production build             | `docker compose -f docker-compose.prod.yml up --build` |
| Rebuild image (deps changed)      | `docker compose build --no-cache`                      |

> [!NOTE]
> If you change `package.json` or `pnpm-lock.yaml`, run
> `docker compose build --no-cache` to reinstall dependencies inside the
> image before starting the container again.

You'll also need an agent to speak with. Try our starter agent for [Python](https://github.com/livekit-examples/agent-starter-python), [Node.js](https://github.com/livekit-examples/agent-starter-node), or [create your own from scratch](https://docs.livekit.io/agents/start/voice-ai/).

## Configuration

This starter is designed to be flexible so you can adapt it to your specific agent use case. You can easily configure it to work with different types of inputs and outputs:

#### Example: App configuration (`app-config.ts`)

```ts
export const APP_CONFIG_DEFAULTS: AppConfig = {
  companyName: 'LiveKit',
  pageTitle: 'LiveKit Voice Agent',
  pageDescription: 'A voice agent built with LiveKit',

  supportsChatInput: true,
  supportsVideoInput: true,
  supportsScreenShare: true,
  isPreConnectBufferEnabled: true,

  logo: '/lk-logo.svg',
  accent: '#002cf2',
  logoDark: '/lk-logo-dark.svg',
  accentDark: '#1fd5f9',
  startButtonText: 'Start call',

  // for LiveKit Cloud Sandbox
  sandboxId: undefined,
  agentName: undefined,
};
```

You can update these values in [`app-config.ts`](./app-config.ts) to customize branding, features, and UI text for your deployment.

> [!NOTE]
> The `sandboxId` and `agentName` are for the LiveKit Cloud Sandbox environment.
> They are not used for local development.

#### Environment Variables

You'll also need to configure your LiveKit credentials in `.env.local` (copy `.env.example` if you don't have one):

```env
LIVEKIT_API_KEY=your_livekit_api_key
LIVEKIT_API_SECRET=your_livekit_api_secret
LIVEKIT_URL=https://your-livekit-server-url
```

These are required for the voice agent functionality to work with your LiveKit project.

## Contributing

This template is open source and we welcome contributions! Please open a PR or issue through GitHub, and don't forget to join us in the [LiveKit Community Slack](https://livekit.io/join-slack)!
