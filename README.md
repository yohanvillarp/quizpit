# QuizPit

[![License: PolyForm Noncommercial 1.0.0](https://img.shields.io/badge/License-PolyForm%20Noncommercial%201.0.0-blue.svg)](LICENSE)

QuizPit is a real-time multiplayer educational game designed to make studying active, social, and engaging. A host creates a room (from curated quizzes or AI-generated study material) and players join a competitive arena on Web or Android using companion abilities and strategic powers.

## Table of Contents
- [Core Features](#core-features)
- [Architecture](#architecture)
- [Quick Start](#quick-start)
- [Testing and QA](#testing-and-qa)
- [Credits](#credits)
- [License](#license)

## Core Features
- **Real-Time Multiplayer Arena:** Host study rooms and compete in real time over WebSockets.
- **Companions and Abilities:** Strategic gameplay powered by unique animal abilities during matches.
- **AI Material Generation:** Convert study notes or PDF documents into playable quiz rooms.
- **Cross-Platform Clients:** Available natively on Android (`cliente-mobile`) and on Web (`cliente-web`), plus an admin dashboard (`studio`).

## Architecture (Monorepo)
This repository is a hybrid monorepo organized around shared TypeScript contracts and clean architectural boundaries:

- **`apps/api-core`**: REST API (NestJS, Prisma, PostgreSQL) following Hexagonal Architecture for quizzes, categories, avatars, clock sync, and AI PDF generation.
- **`apps/game-engine`**: Real-time game server (NestJS, Socket.IO) following Hexagonal Architecture for rooms, match lifecycle, scoring, and powers.
- **`apps/cliente-web`**: Web client (React, Vite, Tailwind, Zustand, PWA) following Feature-Sliced Design (FSD).
- **`apps/cliente-mobile`**: Native Android client (Kotlin, Jetpack Compose) following Multi-Module Clean Architecture.
- **`apps/studio`**: Admin dashboard (React, Clerk, React Hook Form, Zod) following Feature-Sliced Design (FSD).
- **`apps/qa`**: Automated QA suite (Playwright E2E, axe-core WCAG accessibility, visual regression, Cucumber BDD, and Socket.IO load testing).
- **`packages/contracts`**: Shared TypeScript DTOs, domain types, and WebSocket event catalogs (`@quizpit/contracts`).
- **`packages/config`**: Shared TypeScript base configurations (`@quizpit/config`).

## Quick Start (Development)

1. **Clone the repository:**
   ```bash
   git clone https://github.com/yohanvillarp/quizpit.git
   cd quizpit
   ```

2. **Install dependencies (Web / Backend / QA):**
   ```bash
   pnpm install
   ```

3. **Configure environment variables:**
   Copy the `.env.example` files in the root and each service (`apps/api-core`, `apps/game-engine`, `apps/cliente-web`, `apps/studio`) into `.env`.

4. **Build and test:**
   ```bash
   pnpm run build
   pnpm run test
   ```

5. **Run the Android Client:**
   Open `/apps/cliente-mobile` directly in Android Studio.

## Testing and QA
- **Unit tests (Backend):** `pnpm run test`
- **Typechecking:** `pnpm run typecheck`
- **E2E and Accessibility (Playwright + axe-core):** `pnpm run test:e2e`
- **BDD Acceptance (Cucumber):** `pnpm run test:bdd`
- **Socket.IO Load Testing:** `pnpm run test:load`

## Credits
- **UI Icons:** Premium icons provided by [Icons8](https://icons8.com).

## License
This project's source code is licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE) (non-commercial use only, attribution required). Commercial use requires a separate commercial license from the copyright holder.

The QuizPit brand, logo, companion characters, artwork (`.riv`, `.webp`, SVG), and audio assets are **All Rights Reserved**.
