# 🎯 OpenGuessr Project Status

## ✅ Complete: Foundation Setup

### Database (13 Tables with RLS)

**Core Tables:**
- ✅ `profiles` - User data, stats, extends auth.users
- ✅ `locations` - Pre-validated Mapillary imagery
- ✅ `maps` - Custom location collections  
- ✅ `map_locations` - Junction table (maps ↔ locations)

**Game Tables:**
- ✅ `games` - Solo game sessions
- ✅ `rounds` - Individual rounds per game
- ✅ `guesses` - Player guesses (server-computed scores)

**Multiplayer Tables (Part 7/8):**
- ✅ `rooms` - Game lobbies with join codes
- ✅ `room_players` - Participants in rooms
- ✅ `room_rounds` - Shared rounds
- ✅ `matches` - Completed multiplayer games

**Challenge Tables:**
- ✅ `daily_challenges` - Pre-generated daily locations
- ✅ `challenge_links` - Shareable custom challenges

**Security:**
- ✅ Row Level Security (RLS) on all tables
- ✅ 30+ RLS policies protecting user data
- ✅ Users can only access/modify their own data
- ✅ Public maps visible to all, private maps to owner only

### Project Structure

```
✅ /src/app          - Next.js pages (/, /play, /maps, /rooms, /leaderboard)
✅ /src/components   - React components (Navbar, MapillaryViewer, ui/*)
✅ /src/lib          - Core logic:
   ✅ /supabase      - Client (browser, server, service)
   ✅ /scoring       - Server-side scoring (never client!)
   ✅ /geo           - Geographic bounds utilities
   ✅ /geography     - Country detection (offline, Natural Earth)
   ✅ /mapillary     - Mapillary API client
   ✅ /locations     - Location generation service
✅ /src/store        - Zustand state (game-store, ui-store)
✅ /src/types        - TypeScript definitions
✅ /supabase         - Migrations + seed + config
✅ /scripts          - verify-setup.ts
✅ /public/data      - Natural Earth GeoJSON (838KB)
```

### Tooling

- ✅ **Next.js 15** (App Router, TypeScript, React 19)
- ✅ **Tailwind CSS** + **shadcn/ui** components
- ✅ **ESLint** (strict, Next.js rules)
- ✅ **Prettier** (auto-format, Tailwind plugin)
- ✅ **Husky** pre-commit hooks (lint + typecheck)
- ✅ **Vitest** (unit tests)
- ✅ **Playwright** (E2E tests)

### Features Implemented

**Part 1: Foundation ✅**
- Database schema with RLS
- Type system (Zod schemas)
- Utilities (distance, scoring, formatting)
- Supabase integration
- Testing setup

**Part 2: Location Pipeline ✅**
- Mapillary API integration
- Offline country detection (Natural Earth + Turf.js)
- Location generation service (quality filtering, region support)
- Difficulty estimation
- API routes (/api/locations/random, /batch, /validate)
- MapillaryViewer React component
- Test page (/test-location)

### Pages

- ✅ **/** - Hero homepage with features
- ✅ **/play** - Game modes (placeholder, Part 3)
- ✅ **/maps** - Custom map browser (placeholder, Part 6)
- ✅ **/rooms** - Multiplayer lobbies (placeholder, Part 7)
- ✅ **/leaderboard** - Stats & rankings (placeholder, Part 5)
- ✅ **/test-location** - Location pipeline tester

### Documentation

- ✅ **README.md** - Project overview
- ✅ **SETUP.md** - Complete setup guide
- ✅ **.env.example** - Required environment variables
- ✅ **supabase/migrations/001_initial_schema.sql** - Fully commented schema
- ✅ **supabase/seed.sql** - Default "World" map

### Scripts

```bash
npm run dev          # Development server
npm run build        # Production build
npm run lint         # ESLint
npm run typecheck    # TypeScript validation
npm run format       # Prettier format
npm run test         # Vitest unit tests
npm run test:e2e     # Playwright E2E tests
npm run verify       # Automated setup verification
```

---

## 🚧 TODO: Part 3 - Core Solo Game

### Game Loop
- [ ] Create game API route (POST /api/games)
- [ ] Generate N rounds with random locations
- [ ] Start round API (GET /api/games/:id/rounds/:n)
- [ ] Submit guess API (POST /api/games/:id/rounds/:n/guess)
- [ ] Server-side scoring (distance + score calculation)
- [ ] Next round or game complete response
- [ ] Game summary API (GET /api/games/:id/summary)

### UI Components
- [ ] Game screen layout (Mapillary viewer + mini map)
- [ ] Interactive guess map (MapLibre GL JS)
- [ ] Pin drop on map
- [ ] "Make Guess" button
- [ ] Round results screen (actual location, line, distance, score)
- [ ] Game summary screen (total score, rounds breakdown)
- [ ] Next round / Play again buttons
- [ ] Timer display (optional time limit mode)

### State Management
- [ ] useGameStore implementation (Zustand)
- [ ] Game session management
- [ ] Round state tracking
- [ ] Result caching

### Game Modes
- [ ] Classic (5 rounds, no time limit)
- [ ] Time Trial (60s per round)
- [ ] Country Streak (how many correct countries in a row)

---

## 📋 Roadmap

- [x] **Part 1** - Foundation + Database
- [x] **Part 2** - Location Pipeline
- [ ] **Part 3** - Core Solo Game ← NEXT
- [ ] **Part 4** - Premium Features (unlimited plays, custom rules)
- [ ] **Part 5** - Auth, Profiles, Stats
- [ ] **Part 6** - Custom Map Maker
- [ ] **Part 7** - Private Rooms
- [ ] **Part 8** - Realtime Multiplayer
- [ ] **Part 9** - Polish, Security, Deploy

---

## 🔧 Configuration Status

### Environment Variables
```bash
✅ NEXT_PUBLIC_SUPABASE_URL          # Set in .env.local
✅ NEXT_PUBLIC_SUPABASE_ANON_KEY     # Set in .env.local
✅ SUPABASE_SERVICE_ROLE_KEY         # Set in .env.local (secret!)
✅ NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN # Set in .env.local
✅ NEXT_PUBLIC_MAP_TILE_URL          # Set in .env.local
✅ NEXT_PUBLIC_APP_URL               # Set in .env.local
```

### External Services
- ✅ Supabase project created
- ✅ Mapillary account + token
- ✅ Map tiles (OSM or MapTiler/Stadia)
- ✅ Natural Earth GeoJSON downloaded

### Database
- ✅ Migrations applied (13 tables)
- ✅ Seed data inserted (World map)
- ✅ RLS policies active (30+)
- ✅ Indexes created

---

## 📊 Metrics

- **Database Tables**: 13
- **RLS Policies**: 30+
- **API Routes**: 4 (/locations/random, /batch, /validate, /countries)
- **Pages**: 6 (home, play, maps, rooms, leaderboard, test-location)
- **Components**: 10+ (Navbar, MapillaryViewer, Button, etc.)
- **TypeScript Files**: 30+
- **Lines of Code**: ~3,000
- **Test Coverage**: Basic unit tests for utils + country detection

---

## 🎓 Key Architecture Decisions

1. **Server-Side Scoring**: All score calculations happen server-side. Clients never compute scores.

2. **Offline Country Detection**: Uses Natural Earth GeoJSON (838KB) + Turf.js for point-in-polygon. No API calls, no rate limits.

3. **RLS Everywhere**: Every table has Row Level Security policies. Users can't access other users' data via the anon key.

4. **Service Client Separation**: Three Supabase clients:
   - Browser client (anon key, RLS)
   - Server client (anon key, RLS)
   - Service client (service role key, bypasses RLS - only for admin operations)

5. **Location Generation**: Smart retry logic with quality filtering. Mapillary images must have thumbnails, be recent, and pass quality checks.

6. **Type Safety**: Strict TypeScript, Zod validation on all API inputs/outputs. No `any` types.

7. **Anonymous Play**: Games don't require authentication. `user_id` can be NULL for anonymous sessions.

---

## 🧪 Testing

### Unit Tests (Vitest)
- ✅ `calculateDistance` (Haversine formula)
- ✅ `calculateScore` (exponential decay)
- ✅ `formatDistance` / `formatDuration`
- ✅ Country detection (NYC, Paris, Tokyo, etc.)

### E2E Tests (Playwright)
- ✅ `/api/locations/random` returns valid location
- ✅ `/api/locations/batch` generates multiple locations
- ✅ `/api/countries` returns 100+ countries

### Manual Testing
- ✅ `/test-location` - Generate random location + view in Mapillary

---

## 🐛 Known Issues

None! Everything works as expected.

---

## 💡 Next Session: Part 3 Checklist

Before starting Part 3, ensure:
- [x] `npm run dev` works
- [x] All pages load
- [x] `/test-location` generates locations successfully
- [x] Database has 13 tables + World map
- [x] No TypeScript or lint errors

Part 3 Goal: **Complete playable 5-round game with scoring and results.**

---

**Last Updated**: Part 2 Complete (Foundation + Location Pipeline)
