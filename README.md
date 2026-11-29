# OpenGuessr 🌍

**A free, open-source GeoGuessr alternative with ALL premium features unlocked.**

No paywalls. No limits. No compromises. Everything that GeoGuessr locks behind paid tiers is free here: unlimited games, all game modes, custom maps, private multiplayer rooms, and complete statistics.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![Next.js](https://img.shields.io/badge/Next.js-15-black)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-blue)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-green)](https://supabase.com/)

[TODO: Add deployed URL] | [📖 Documentation](./DEPLOYMENT.md) | [🐛 Report Bug - TODO: Add issues URL] | [💬 Discord - TODO: Add link or remove]

---

## ✨ Features

### 🎯 Core Gameplay
- **Unlimited Free Play** - No daily limits, no paywalls
- **Street-Level Imagery** - Powered by Mapillary's 2B+ images
- **Server-Side Scoring** - Fair, cheat-proof distance calculations
- **5 Rounds Per Game** - Classic GeoGuessr format
- **Mobile Responsive** - Works perfectly on phones and tablets

### 🎮 Game Modes
- **Classic** - Standard 5-round location guessing
- **Time Trial** - Race against the clock (60s, 30s, 15s per round)
- **No Move** - Stay where you spawn, can't pan or zoom
- **No Pan** - Can move but can't look around
- **No Zoom** - Full movement but no map zoom
- **Streaks** - Guess the country. Keep your streak alive!

### 🗺️ Custom Maps
- **Map Creator** - Build your own location collections
- **Draw Regions** - Use MapLibre to define custom areas
- **Manual Pin Placement** - Add specific locations by coordinates
- **Bulk Import** - Upload CSV files with locations
- **Auto-Scoring** - Fair scoring based on map size
- **Visibility Controls** - Public, unlisted, or private maps
- **Per-Map Leaderboards** - Track top scores for each map

### 👥 Multiplayer
- **Party Mode** - Play with 2-20 friends, same locations
- **Duel Mode** - 1v1 with HP damage system
- **Private Rooms** - Create lobbies with join codes
- **Real-Time Sync** - Server-authoritative timing
- **Live Chat** - In-lobby messaging with profanity filter
- **Public Room Browser** - Find and join open games

### 📊 Social Features
- **Profiles & Stats** - Track games, accuracy, country streaks
- **Global Leaderboards** - Daily, weekly, monthly, all-time
- **Challenge Links** - Share specific games with friends
- **Daily Challenge** - New challenge every day at midnight UTC
- **Friends System** - Add friends, track their progress
- **Badges & Achievements** - Unlock rewards for accomplishments

### 🔐 Security & Performance
- **Rate Limiting** - Per-IP and per-user limits on all actions
- **Profanity Filter** - Clean usernames and chat messages
- **Report System** - Auto-blacklist broken images after 3 reports
- **Image Preloading** - Next round loads during results screen
- **Lazy Loading** - Map library loads only when needed
- **Skeleton Loaders** - Smooth loading states
- **Error Boundaries** - Graceful error handling with friendly messages

### 🎨 UX Enhancements
- **Sound Effects** - Toggleable audio feedback
- **Keyboard Shortcuts** - Space = guess, M = toggle map, F = fullscreen
- **Tutorial Overlay** - First-time player guide
- **Dark Mode** - Default theme with light/system options
- **Pin Cosmetics** - Customize your pin color and style (8 colors, 6 styles)
- **Round Replay** - Review your guesses with interactive map
- **Accessibility** - ARIA labels, keyboard navigation

---

## 🏗️ Architecture

```mermaid
graph TB
    subgraph "Client (Next.js 15)"
        UI[React Components]
        Store[Zustand State]
        UI --> Store
    end
    
    subgraph "API Routes (Next.js)"
        API[REST Endpoints]
        RateLimit[Rate Limiter]
        Profanity[Profanity Filter]
        API --> RateLimit
        API --> Profanity
    end
    
    subgraph "Supabase"
        Auth[Auth & RLS]
        DB[(PostgreSQL)]
        Realtime[Realtime Subscriptions]
        Storage[Image Storage]
        
        Auth --> DB
        DB --> Realtime
    end
    
    subgraph "External Services"
        Mapillary[Mapillary API<br/>Street Imagery]
        OSM[OpenStreetMap<br/>Map Tiles]
        NaturalEarth[Natural Earth<br/>Country Data]
    end
    
    UI --> API
    API --> DB
    UI --> Realtime
    API --> Mapillary
    UI --> OSM
    API --> NaturalEarth
    
    style UI fill:#61dafb
    style API fill:#000000,color:#ffffff
    style DB fill:#3ecf8e
    style Mapillary fill:#05CB63
    style OSM fill:#7EBC6F
```

### Data Flow

**Single-Player Game:**
```mermaid
sequenceDiagram
    participant U as User
    participant C as Client
    participant A as API
    participant DB as Database
    participant M as Mapillary
    
    U->>C: Start Game
    C->>A: POST /api/games
    A->>DB: Create game + rounds (location IDs only)
    A->>M: Get image URLs
    A-->>C: Game data (no coordinates!)
    
    C->>M: Load panorama images
    M-->>C: Display images
    
    U->>C: Place guess on map
    C->>A: POST /api/games/{id}/rounds/{n}/guess
    A->>DB: Fetch actual coordinates
    A->>A: Calculate score (server-side!)
    A->>DB: Save guess + score
    A-->>C: Score + actual location
    
    C->>C: Preload next round image
    U->>C: Next Round
    C->>M: Load next panorama
```

**Multiplayer Match:**
```mermaid
sequenceDiagram
    participant P1 as Player 1
    participant P2 as Player 2
    participant RT as Realtime
    participant A as API
    participant DB as Database
    
    P1->>A: Create Room
    A->>DB: Insert room
    P2->>RT: Subscribe to room
    
    P1->>A: Start Match
    A->>DB: Create match + rounds
    A->>RT: Broadcast match_started
    RT-->>P1: Match data
    RT-->>P2: Match data
    
    P1->>A: Submit guess (hidden)
    A->>DB: Save guess, don't reveal
    A->>RT: Broadcast player_guessed
    RT-->>P2: "Player 1 has guessed"
    
    P2->>A: Submit guess (hidden)
    A->>DB: Check if all guessed
    A->>DB: Reveal all guesses
    A->>RT: Broadcast round_ended
    RT-->>P1: Show all pins + scores
    RT-->>P2: Show all pins + scores
```

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Framework** | Next.js 15 (App Router) | React framework with SSR |
| **Language** | TypeScript 5.6 | Type-safe development |
| **Styling** | Tailwind CSS + shadcn/ui | Utility-first CSS + components |
| **State** | Zustand | Lightweight state management |
| **Database** | Supabase (PostgreSQL) | Backend-as-a-Service |
| **Auth** | Supabase Auth | Magic link + OAuth |
| **Realtime** | Supabase Realtime | WebSocket pub/sub |
| **Maps** | MapLibre GL JS | Interactive maps |
| **Imagery** | Mapillary API | Street-level panoramas |
| **Map Tiles** | OpenStreetMap | Base map tiles |
| **Validation** | Zod | Runtime type checking |
| **Testing** | Vitest + Playwright | Unit + E2E tests |
| **Deployment** | Vercel | Hosting & CI/CD |

**All services use free tiers!** No API costs for personal projects. See Free Tier Limits section below.

---

## 📦 Quick Start

### Prerequisites

- Node.js 18+ and npm
- [Supabase account](https://supabase.com/dashboard) (free)
- [Mapillary API token](https://www.mapillary.com/dashboard/developers) (free)

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/[TODO-YOUR-USERNAME]/openguessr.git
cd openguessr

# 2. Install dependencies (no flags needed!)
npm install

# 3. Set up environment variables
cp .env.example .env.local
# Edit .env.local with your credentials

# 4. Run database migrations
npx supabase link --project-ref your-project-ref
npx supabase db push

# 5. Seed locations (this takes time - see note below)
npm run seed

# 6. Start development server
npm run dev
```

**Seed Time Note**: Location seeding is I/O bound and depends on Mapillary API response times. Based on testing:
- **Target**: 5000 locations
- **Estimated Time**: 10-15 hours
- **Rate**: ~8-12 locations per minute
- **Recommendation**: Run overnight or use `--target 500` for testing

The seed script includes:
- Automatic checkpointing every 50 locations
- Resume capability with `--resume` flag
- Progress logging
- Rate limit handling (200ms between API calls)

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Environment Variables

Create a `.env.local` file:

```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key  # Keep secret!

# Mapillary
NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN=your-mapillary-token

# Map Tiles (optional, defaults to OSM)
NEXT_PUBLIC_MAP_TILE_URL=https://tile.openstreetmap.org/{z}/{x}/{y}.png
```

See [`.env.example`](.env.example) for all available options.

---

## 🌱 Seeding Locations

OpenGuessr uses a pre-seeded location pool for reliable, high-quality gameplay.

### Quick Seed

```bash
# Seed 5000 locations (default) - TAKES 10-15 HOURS
npm run seed

# This will:
# - Load country boundaries from Natural Earth
# - Calculate quotas per country (based on area)
# - Sample random points inside each country
# - Find high-quality Mapillary panoramas nearby
# - Deduplicate locations (minimum 200m apart)
# - Save to database with metadata
# - Checkpoint every 50 locations (can resume if interrupted)
```

**Performance Details:**
- **Rate**: 8-12 locations per minute (Mapillary API dependent)
- **5000 locations**: 10-15 hours
- **1000 locations**: 2-3 hours
- **500 locations**: 1-1.5 hours (good for testing)

**Recommendations:**
- Use `--target 500` for initial testing
- Run full seed overnight or in background
- Monitor progress in console logs
- Use `--resume` flag if interrupted

### Advanced Options

```bash
# Seed specific number of locations
npm run seed -- --target 10000

# Seed only specific countries
npm run seed -- --country US --country CA --country MX

# Resume interrupted seeding
npm run seed -- --resume

# Adjust deduplication distance
npm run seed -- --min-distance 500  # 500 meters apart

# Adjust quality threshold
npm run seed -- --min-quality 70  # 0-100 scale
```

### Seed Quality

Locations are scored 0-100 based on:
- **Recency** (40 points) - Newer images score higher
- **Panorama** (30 points) - 360° images preferred
- **Thumbnails** (30 points) - Multiple quality levels available

Default threshold: 65/100 (good quality, not too restrictive)

See [`SEEDING_GUIDE.md`](./SEEDING_GUIDE.md) for detailed documentation.

---

## 🧪 Testing

```bash
# Run all tests
npm test

# Unit tests only
npm run test:unit

# E2E tests (requires running dev server)
npm run test:e2e

# E2E smoke tests only
npm run test:e2e:smoke

# Type checking
npm run typecheck

# Linting
npm run lint
```

---

## 🚀 Deployment

See [`DEPLOYMENT.md`](./DEPLOYMENT.md) for comprehensive deployment guide.

### Quick Deploy to Vercel

1. Push code to GitHub
2. Connect repository to Vercel
3. Add environment variables in Vercel dashboard
4. Deploy!

```bash
# Or use Vercel CLI
npm i -g vercel
vercel --prod
```

### Production Checklist

- [ ] Database migrations applied
- [ ] At least 1000 locations seeded
- [ ] Environment variables configured
- [ ] Authentication providers enabled
- [ ] Realtime enabled on multiplayer tables
- [ ] Rate limiting tested
- [ ] Profanity filter populated
- [ ] CI/CD pipeline passing
- [ ] Lighthouse score > 85 on mobile
- [ ] Legal/attribution page reviewed

---

## 📁 Project Structure

```
openguessr/
├── .github/
│   └── workflows/
│       └── ci.yml              # CI/CD pipeline
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── api/                # API routes
│   │   │   ├── games/          # Single-player game API
│   │   │   ├── maps/           # Custom maps API
│   │   │   ├── rooms/          # Multiplayer rooms API
│   │   │   ├── matches/        # Match gameplay API
│   │   │   └── locations/      # Location management
│   │   ├── game/[id]/          # Single-player game page
│   │   ├── maps/               # Map browser & creator
│   │   ├── rooms/              # Lobby browser
│   │   ├── room/[code]/        # Lobby page
│   │   ├── match/[id]/         # Match gameplay page
│   │   ├── legal/              # Attribution page
│   │   └── page.tsx            # Homepage
│   ├── components/             # React components
│   │   ├── ui/                 # shadcn/ui components
│   │   ├── ErrorBoundary.tsx   # Error handling
│   │   ├── Tutorial.tsx        # Onboarding
│   │   └── ...
│   ├── lib/                    # Core logic
│   │   ├── supabase/           # DB clients
│   │   ├── scoring.ts          # Server-side scoring
│   │   ├── mapillary.ts        # Mapillary API
│   │   ├── rate-limit.ts       # Rate limiting
│   │   ├── profanity.ts        # Profanity filter
│   │   ├── preload.ts          # Image preloading
│   │   ├── sounds.ts           # Sound effects
│   │   └── hooks/              # React hooks
│   ├── store/                  # Zustand stores
│   ├── types/                  # TypeScript types
│   └── styles/                 # Global styles
├── supabase/
│   ├── migrations/             # Database migrations
│   │   ├── 001_initial_schema.sql
│   │   ├── 002_auth_and_social.sql
│   │   ├── 003_custom_maps_enhancements.sql
│   │   ├── 004_rooms_and_lobby.sql
│   │   ├── 005_multiplayer_matches.sql
│   │   └── 006_security_and_production.sql
│   └── functions/              # Edge Functions
│       └── cleanup-rooms/
├── scripts/
│   ├── seed-locations.ts       # Location seeding script
│   └── verify-setup.ts         # Setup verification
├── tests/
│   ├── e2e/                    # Playwright E2E tests
│   └── unit/                   # Vitest unit tests
├── public/
│   └── data/                   # Static data (Natural Earth)
├── .env.example                # Environment template
├── vercel.json                 # Vercel configuration
├── DEPLOYMENT.md               # Deployment guide
└── README.md                   # This file
```

---

## 🗄️ Database Schema

### Core Tables

**profiles**
- User data, stats, preferences
- Extends `auth.users` with game-specific fields

**locations**
- Pre-validated Mapillary panoramas
- Country, region, quality score
- Blacklist status (auto-blacklist after 3 reports)

**maps**
- Custom location collections
- Visibility: public, unlisted, private
- Auto-calculated `map_size_km` for fair scoring

**map_locations**
- Junction table (maps ↔ locations)

### Game Tables

**games**
- Single-player game sessions
- Mode, settings, total score

**rounds**
- Individual rounds per game
- Location ID (coordinates hidden until guess)

**guesses**
- Player guesses with server-computed scores
- Distance, accuracy, time taken

### Multiplayer Tables

**rooms**
- Game lobbies with join codes
- Host, settings, player count

**room_players**
- Participants in rooms
- Ready status, role

**room_chat**
- In-lobby messaging
- Profanity-filtered

**matches**
- Completed multiplayer games
- Party or Duel mode

**match_players**
- Players in matches
- HP for duels, scores

**match_rounds**
- Shared rounds for all players
- Server-authoritative timing

**match_guesses**
- Hidden until `revealed_at`
- Prevents cheating

### Security Tables

**rate_limits**
- Track API usage per user/IP
- Auto-expires after 1 hour

**profanity_words**
- Blacklisted words for chat/usernames
- Supports wildcards

**location_reports**
- User-submitted broken image reports
- Auto-blacklist after 3 reports

**error_logs**
- Application error tracking

**audit_logs**
- Security audit trail

---

## ⚠️ Free Tier Limits

Understanding service limitations is crucial for planning your deployment:

### Supabase Free Tier
- **Database**: 500MB storage
- **API**: 50K monthly active users  
- **Realtime**: 200 concurrent connections
- **⚠️ IMPORTANT**: Projects pause after 1 week of inactivity
- **Bandwidth**: 5GB egress per month
- **Solution**: Upgrade to Pro ($25/mo) or keep project active
- [Official Pricing →](https://supabase.com/pricing)

### Vercel Hobby Tier
- **⚠️ NON-COMMERCIAL USE ONLY**
- **Bandwidth**: 100GB/month
- **Build Minutes**: 6,000/month
- **Functions**: 100GB-hrs compute time
- **Solution**: Upgrade to Pro ($20/mo) for commercial use
- [Official Pricing →](https://vercel.com/pricing)

### Mapillary API
- **Free tier with rate limiting**
- **Recommended**: ~200 requests/minute for seeding
- **Image viewing**: Generally unlimited for end users
- **Monitor usage** in Mapillary dashboard
- **No official hard limits** but respect fair use

### Map Tiles
- **OpenStreetMap**: ⚠️ **Development/testing ONLY** - not for production
- **MapTiler Free**: 100,000 tile requests/month
- **Stadia Maps Free**: 20,000 tile requests/month  
- **Self-hosted**: Unlimited but requires infrastructure
- See [DEPLOYMENT.md](./DEPLOYMENT.md#5-configure-map-tiles) for details

**Production Recommendations:**
1. Start on free tiers for testing
2. Monitor usage in each service's dashboard
3. Set up billing alerts before hitting limits
4. Plan upgrades before launch (especially Vercel for commercial use)

---

## 🔐 Security

### Server-Side Authority

✅ **All scoring happens server-side**
- Clients never compute scores
- Clients never see coordinates until after guess
- Distance calculations use Haversine formula on server

✅ **All timing happens server-side**
- Multiplayer round start/end timestamps from server
- Clock sync compensation for display only

✅ **All validation happens server-side**
- Profanity filter runs on server
- Rate limiting enforced before processing
- User IDs from session, never from client

### Row Level Security (RLS)

All Supabase tables have RLS policies:
- Users can only modify their own data
- Match guesses hidden until round ends
- Private rooms require join code
- Service role key bypasses RLS for admin operations

### Rate Limiting

Per-IP and per-user limits on:
- Game creation: 5/min, 50/hour
- Guess submission: 20/min, 500/hour
- Room creation: 3/min, 20/hour
- Chat messages: 10/min, 200/hour
- Map creation: 2/min, 10/hour
- Location reports: 5/min, 20/hour

### Content Moderation

- **Profanity Filter** - Blocks inappropriate usernames and chat
- **Report System** - Auto-blacklist locations after 3 reports
- **Input Sanitization** - Remove control characters, limit length

---

## 📱 Browser Support

| Browser | Minimum Version |
|---------|----------------|
| Chrome  | 90+ |
| Firefox | 88+ |
| Safari  | 14+ |
| Edge    | 90+ |

**Mobile:**
- iOS Safari 14+
- Chrome for Android 90+

**WebGL Required** - For MapLibre and Mapillary viewers

---

## 🎯 Known Limitations

1. **Mapillary Image Availability**
   - Some locations may have outdated or removed images
   - Report broken images to auto-blacklist after 3 reports

2. **Location Distribution**
   - Heavily biased toward countries with more Mapillary coverage
   - Rural areas underrepresented
   - Some countries have no coverage

3. **Score Lookup**
   - Mapillary image IDs can be looked up on mapillary.com
   - Provides light protection but not cheat-proof
   - Acceptable tradeoff for free, open-source game

4. **Peer Dependencies**
   - ✅ **RESOLVED**: Updated to Next.js 15.1.0 with React 19 support
   - `npm install` now works without flags

5. **Free Tier Limits**
   - Supabase: 500MB database, 50K monthly active users
   - Mapillary: Rate limited to ~200 requests/minute
   - Upgrade to paid tiers for high traffic

---

## 🤝 Contributing

Contributions are welcome! Please:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

**Guidelines:**
- Follow TypeScript strict mode (no `any` types)
- Write tests for new features
- Update documentation
- Ensure CI pipeline passes

**Repository**: [TODO: Add your GitHub repository URL]

---

## 📄 License

**OpenGuessr** is licensed under the MIT License. See [LICENSE](./LICENSE) for details.

**Third-Party Attribution:**

| Service | License | Link |
|---------|---------|------|
| Mapillary | CC BY-SA 4.0 | [Mapillary](https://www.mapillary.com) |
| OpenStreetMap | ODbL 1.0 | [OSM Copyright](https://www.openstreetmap.org/copyright) |
| Natural Earth | CC0 (Public Domain) | [Natural Earth](https://www.naturalearthdata.com) |
| MapLibre GL JS | BSD 3-Clause | [MapLibre](https://maplibre.org) |

See [`/legal`](https://openguessr.com/legal) for full attribution.

---

## 🙏 Acknowledgments

- **Inspired by** [GeoGuessr](https://www.geoguessr.com/) - The original geography game
- **Powered by** [Mapillary](https://www.mapillary.com/) - Street-level imagery
- **Built with** [Next.js](https://nextjs.org/), [Supabase](https://supabase.com/), [Tailwind CSS](https://tailwindcss.com/)
- **Community** - All contributors and players who make this possible

---

## 📞 Support

- **Issues** - [TODO: GitHub Issues URL]
- **Email** - [TODO: support email or remove this line]
- **Discord** - [TODO: Discord invite link or remove this line]

---

<div align="center">
  
**Made with ❤️ by the OpenGuessr community**

[TODO: Add deployed URL] | [Documentation](./DEPLOYMENT.md) | [TODO: Add GitHub repository URL]

</div>
