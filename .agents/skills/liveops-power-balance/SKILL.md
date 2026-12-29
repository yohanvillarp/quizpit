---
name: liveops-power-balance
description: Data-driven LiveOps architecture for configuring, balancing, and toggling QuizPit companion powers, avatars, and global match parameters from apps/studio through apps/api-core into apps/game-engine without client redeployments.
---

# QuizPit LiveOps Power & Balance Workflow

Use this skill whenever adding a new companion power, modifying balance numbers, adding kill-switches, or updating the Studio balance editor.

## 1. Single Source of Truth

Never hardcode balance numbers (percentages, durations in ms, recharge rounds, max players) inside `cliente-web`, `cliente-mobile`, or power strategy classes in `game-engine`.

- **Persistent store**: PostgreSQL via `apps/api-core` (`SuperPower`, `Avatar`, `GameBalanceConfig`).
- **Shared validation & DTOs**: `packages/contracts` (`@quizpit/contracts`) defines typed parameter schemas per `effectType` and `BalanceSnapshotDto`.
- **Admin control plane**: `apps/studio` (`pages/balance/`, protected by `AdminRoute` and Clerk `admin` role).
- **Runtime execution**: `apps/game-engine` caches active config in `BalanceRegistry` and freezes a `balanceSnapshot` on `RoomState` at `createRoom()` time.

## 2. Per-Power Parameter Schema (`SuperPower.params`)

Each `SuperPower` row carries:
- `isEnabled` (`Boolean`): instant kill-switch; disabled powers cannot be activated in new rooms.
- `rechargeRounds` (`Int`): override for power recharge cadence.
- `params` (`Json`): validated by `effectType`:
  - `fox`: `{ "stealRatio": 0.5 }`
  - `owl`: `{ "removedCount": 2 }`
  - `bear`: `{ "bonusRatio": 0.5 }`
  - `cat`: `{ "bonusPoints": 250 }`
  - `rabbit`: `{ "speedThresholdMs": 5000, "bonusPoints": 300 }`
  - `dog`: `{ "shareVisual": true }`
  - `gallo`: `{ "silenceRounds": 2 }`
  - `dragon`: `{ "penaltyRatio": 0.5, "burnedOptions": 1 }`
  - `bat`: `{ "durationMs": 6000 }`
  - `peacock`: `{ "shuffleOptions": true }`
  - `duck`: `{ "bonusRatio": 0.25 }`
  - `medusa`: `{ "durationMs": 4000, "bonusRatio": 0.2 }`
  - `chameleon`: `{ "canCloneMythic": true }`

## 3. Hot-Reload & Match Snapshot Protocol

1. Admin updates a power or avatar in `apps/studio` (`PUT /api/avatars/:id` or `PUT /api/powers/:id` on `api-core`, protected by `ClerkAuthGuard` + `@Roles('admin')`).
2. `api-core` validates `params`, persists the change, increments `version`, and sends an authenticated internal request (`POST /api/rooms/internal/reload-balance` with `x-internal-api-key`) to `game-engine`.
3. `game-engine` refreshes `BalanceRegistry` in memory.
4. **In-flight match safety**: existing rooms keep their frozen `room.balanceSnapshot` until finished; all new rooms use the latest published balance immediately.

## 4. Verification Checklist Before Merging Balance Changes

- Validate parameter bounds (e.g., ratios in `0..2`, durations in `500..15000` ms) in both `api-core` DTOs and `studio` Zod schemas.
- Verify disabled powers (`isEnabled: false`) reject activation cleanly in `PowerService` unit tests.
- Confirm `GET /api/avatars` exposes updated `superPower.params`, `isEnabled`, `riveUrl`, and `thumbnailUrl` without leaking admin-only fields.
