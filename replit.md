# Market Monitor

A real-time prediction market monitoring application that tracks Kalshi and Polymarket markets and sends Slack alerts when probabilities change significantly.

## Overview

This application allows users to:
- Add markets from **Kalshi** or **Polymarket** by pasting URLs
- Monitor market probabilities with continuous polling (default: every 60 seconds)
- View probabilities as both percentages and decimal prices (e.g., 65% ($0.65))
- Toggle between showing Yes/No prices or Yes-only view
- Receive Slack alerts when contract probabilities change by a configurable threshold (default: 10%)
- View all monitored markets and their contracts in a real-time dashboard
- Track probability change history and past alerts

## Architecture

### Frontend (React + Vite)
- **Dashboard** (`client/src/pages/dashboard.tsx`) - Main view with tabs for Markets, Alerts, and Settings
- **Components**:
  - `add-market-dialog.tsx` - Dialog to add new markets via URL extraction (supports both Kalshi and Polymarket URLs)
  - `market-card.tsx` - Displays market details, contracts with Yes/No prices and decimal values, plus Yes-only toggle
  - `settings-panel.tsx` - Configure polling interval, alert threshold, Slack webhook
  - `alerts-panel.tsx` - View recent probability change alerts
  - `polling-status.tsx` - Shows current polling status
  - `theme-toggle.tsx` - Light/dark mode toggle

### Backend (Express + Node.js)
- **Routes** (`server/routes.ts`) - REST API endpoints with source detection for Kalshi/Polymarket
- **Storage** (`server/storage.ts`) - Database operations with Drizzle ORM
- **Kalshi API** (`server/kalshi.ts`) - Fetches event and contract data from Kalshi Trade API
- **Polymarket API** (`server/polymarket.ts`) - Fetches market data from Polymarket Gamma API
- **Slack** (`server/slack.ts`) - Sends formatted webhook alerts
- **Poller** (`server/poller.ts`) - Background polling service for both platforms

### Database (PostgreSQL)
Tables defined in `shared/schema.ts`:
- `markets` - Tracked markets with source (kalshi/polymarket) and sourceUrl
- `contracts` - Individual market contracts with Yes/No prices
- `probability_history` - Historical probability data
- `alerts` - Triggered probability change alerts
- `settings` - App configuration (webhook URL, thresholds)

## API Endpoints

- `GET /api/markets` - List all monitored markets with contracts
- `POST /api/markets` - Add a new market by URL (auto-detects Kalshi or Polymarket)
- `DELETE /api/markets/:id` - Remove a market from monitoring
- `POST /api/markets/:id/poll` - Manually poll a specific market
- `GET /api/alerts` - List recent alerts
- `GET /api/settings` - Get current settings
- `PUT /api/settings` - Update settings
- `POST /api/settings/test-webhook` - Test Slack webhook connection
- `GET /api/contracts/:id/history` - Get probability history for a contract

## Configuration

Settings are stored in the database and can be configured via the UI:
- **Polling Interval**: 30-300 seconds (default: 60s)
- **Alert Threshold**: 1-50% probability change (default: 10%)
- **Slack Webhook URL**: Optional webhook for receiving alerts
- **Polling Enabled**: Toggle to pause/resume background polling

## Supported Platforms

### Kalshi
- URL format: `https://kalshi.com/markets/EVENT_TICKER` or `https://kalshi.com/events/EVENT_TICKER`
- Can also enter raw event ticker (e.g., `KXBTC`)
- Uses Kalshi Trade API v2

### Polymarket
- URL format: `https://polymarket.com/event/SLUG` or `https://polymarket.com/market/SLUG`
- Uses Polymarket Gamma API
- Automatically prefixes internal ticker with `PM-`

## Development

The project uses:
- Vite for frontend bundling
- Express for the backend API
- Drizzle ORM for database operations
- TanStack Query for frontend data fetching
- shadcn/ui for UI components
- Tailwind CSS for styling

### Scripts
- `npm run dev` - Start development server
- `npm run db:push` - Push schema changes to database
