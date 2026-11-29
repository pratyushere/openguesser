# 🚀 OpenGuessr Setup Guide

Complete setup instructions for getting OpenGuessr running locally.

## Prerequisites

- **Node.js 18+** (recommended: 20.x)
- **npm, yarn, or pnpm**
- **Git**
- **Supabase account** (free tier)
- **Mapillary account** (free, for street imagery)

Optional:
- **Docker Desktop** (for local Supabase)
- **Supabase CLI** (`npm install -g supabase`)

---

## Step-by-Step Setup

### 1. Clone & Install Dependencies

```bash
git clone <your-repo-url> openguessr
cd openguessr
npm install
```

This installs all dependencies including:
- Next.js 15 + React 19
- Supabase client libraries
- Mapillary JS viewer
- Tailwind CSS + shadcn/ui
- TypeScript + ESLint + Prettier
- Testing tools (Vitest, Playwright)

---

### 2. Create Supabase Project

#### Option A: Remote Supabase (Recommended for production)

1. Go to https://supabase.com/dashboard
2. Click **"New Project"**
3. Fill in:
   - **Name**: `openguessr`
   - **Database Password**: Generate a strong password (save it!)
   - **Region**: Choose closest to you
   - **Plan**: Free tier is perfect

4. Wait ~2 minutes for provisioning

5. Go to **Project Settings → API** and copy:
   - **URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public key** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role key** → `SUPABASE_SERVICE_ROLE_KEY` ⚠️ (never expose!)

6. Link your local project:
   ```bash
   supabase login
   supabase link --project-ref your-project-ref
   ```

#### Option B: Local Supabase (Recommended for development)

```bash
# Install Supabase CLI globally
npm install -g supabase

# Start local instance (requires Docker Desktop running)
supabase start

# Output will show:
# - API URL: http://127.0.0.1:54321
# - anon key: eyJh...
# - service_role key: eyJh...
# - Studio URL: http://127.0.0.1:54323
```

Local Supabase runs in Docker containers with PostgreSQL, Auth, Realtime, and Studio UI.

---

### 3. Run Database Migrations

```bash
# Remote Supabase
supabase db push

# Local Supabase
# Migrations auto-apply on `supabase start`
# Or manually: supabase db reset
```

This creates 13 tables:
- `profiles`, `locations`, `maps`, `map_locations`
- `games`, `rounds`, `guesses`
- `rooms`, `room_players`, `room_rounds`, `matches`
- `daily_challenges`, `challenge_links`

**All tables have Row Level Security (RLS)** to protect user data.

---

### 4. Seed Default Data

```bash
# Remote Supabase
supabase db seed

# Local Supabase (auto-runs on start)
# Or manually: supabase db reset --seed-only
```

This creates the default **"World" map** with ID:
`a0000000-0000-0000-0000-000000000001`

---

### 5. Get Mapillary API Token

1. Go to https://www.mapillary.com/
2. Sign up/sign in (free)
3. Go to **Dashboard → Developers**
4. Click **"Register Application"**
5. Fill in:
   - **Name**: OpenGuessr
   - **Description**: Free geoguessr clone
   - **Callback URL**: `http://localhost:3000`
6. Copy the **Client Token** (starts with `MLY|`)

---

### 6. Configure Environment Variables

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```bash
# Supabase (from step 2)
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# Mapillary (from step 5)
NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN=MLY|xxxxxxxxxxxxxxxxx

# Map Tiles
# Option 1: OpenStreetMap (free, no account needed)
NEXT_PUBLIC_MAP_TILE_URL=https://tile.openstreetmap.org/{z}/{x}/{y}.png

# Option 2: MapTiler (better performance, free tier 100k tiles/month)
# NEXT_PUBLIC_MAP_TILE_URL=https://api.maptiler.com/maps/streets/{z}/{x}/{y}.png?key=YOUR_KEY

# Option 3: Stadia Maps (free tier 50k tiles/month)
# NEXT_PUBLIC_MAP_TILE_URL=https://tiles.stadiamaps.com/tiles/alidade_smooth/{z}/{x}/{y}.png?api_key=YOUR_KEY

# App URL
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

⚠️ **Never commit `.env.local` to Git!** It's already in `.gitignore`.

---

### 7. Run Development Server

```bash
npm run dev
```

Open http://localhost:3000

You should see:
- ✅ Home page with hero and features
- ✅ Navbar with Play, Maps, Rooms, Leaderboard links
- ✅ All pages load without errors

---

### 8. Verify Setup

Run the automated verification script:

```bash
npm run verify
```

This checks:
- ✓ All environment variables are set
- ✓ Supabase connection works
- ✓ All 13 database tables exist
- ✓ Default "World" map is seeded
- ✓ RLS policies are active (should report 30+ policies)

**Example output:**
```
🔍 Verifying OpenGuessr setup...

1. Checking environment variables...
   ✓ All environment variables set

2. Checking Supabase connection...
   ✓ Supabase connection successful

3. Checking database tables...
   ✓ All 13 tables exist

4. Checking default World map...
   ✓ World map exists: "World"

5. Checking RLS policies...
   ✓ 32 RLS policies active

✅ All checks passed! Project setup is complete.
```

---

### 9. Test Location Pipeline

Visit http://localhost:3000/test-location

1. Click **"Generate Random Location"**
2. Wait 2-5 seconds
3. See:
   - Random Mapillary street view image
   - Coordinates and country detected
   - Difficulty rating

This confirms:
- ✅ Mapillary API token works
- ✅ Country detection (offline) works
- ✅ Location generation pipeline works

---

## Development Workflow

### Code Quality Commands

```bash
# Linting
npm run lint                  # Check for lint errors
npm run lint -- --fix         # Auto-fix lint errors

# Type checking
npm run typecheck             # Validate TypeScript

# Formatting
npm run format                # Format all files with Prettier
npm run format:check          # Check if files are formatted

# Testing
npm run test                  # Unit tests (Vitest)
npm run test:e2e              # E2E tests (Playwright)
```

### Pre-commit Hook

Husky runs automatically on `git commit`:
- ✓ Lint check
- ✓ Type check

Commits are **blocked** if either fails. Fix issues before committing.

To skip (not recommended):
```bash
git commit --no-verify -m "message"
```

---

## Troubleshooting

### "Supabase connection failed"

**Cause**: Wrong credentials or project not provisioned yet.

**Fix**:
1. Check `.env.local` has correct URL and keys
2. For remote: Wait 2-3 minutes after creating project
3. For local: Ensure Docker Desktop is running, then `supabase start`

### "Mapillary API error: 401"

**Cause**: Invalid or missing Mapillary token.

**Fix**:
1. Check `NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN` in `.env.local`
2. Token should start with `MLY|`
3. Verify token at https://www.mapillary.com/dashboard/developers

### "Failed to load countries GeoJSON"

**Cause**: Natural Earth file not downloaded.

**Fix**:
```bash
# Windows (PowerShell)
Invoke-WebRequest -Uri "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson" -OutFile "public/data/ne_110m_admin_0_countries.json"

# macOS/Linux
curl -o public/data/ne_110m_admin_0_countries.json "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson"
```

### "Module not found" errors

**Cause**: Dependencies not installed.

**Fix**:
```bash
rm -rf node_modules package-lock.json
npm install
```

### Pre-commit hook fails

**Cause**: Lint or type errors in code.

**Fix**:
```bash
# See specific errors
npm run lint
npm run typecheck

# Auto-fix lint issues
npm run lint -- --fix
```

---

## Next Steps

✅ **Foundation Complete!** You now have:
- Database with 13 tables + RLS
- Location pipeline (Mapillary + country detection)
- Basic UI structure (navbar, pages)
- Testing setup
- Code quality tools

🎮 **Part 3: Core Solo Game** (Coming Next):
- Complete 5-round game loop
- Interactive guess map with pin dropping
- Server-side scoring
- Round results & game summary screens

---

## Useful Links

- **Supabase Dashboard**: https://supabase.com/dashboard
- **Mapillary Developer**: https://www.mapillary.com/dashboard/developers
- **Natural Earth Data**: https://www.naturalearthdata.com/
- **OpenStreetMap Tiles**: https://wiki.openstreetmap.org/wiki/Tile_usage_policy

---

## Need Help?

Check out:
- README.md - Project overview
- supabase/migrations/001_initial_schema.sql - Database schema
- src/types/index.ts - TypeScript type definitions
- .env.example - Required environment variables

Happy coding! 🌍
