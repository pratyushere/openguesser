# ✅ OpenGuessr Foundation Checklist

## Setup Verification

Run through this checklist to verify your setup is complete.

### 1. Installation

- [ ] `npm install` completed successfully
- [ ] No dependency errors or warnings
- [ ] `node_modules/` directory exists

### 2. Environment Variables

Check `.env.local` file exists and contains:

- [ ] `NEXT_PUBLIC_SUPABASE_URL` - Supabase project URL
- [ ] `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Supabase anon key
- [ ] `SUPABASE_SERVICE_ROLE_KEY` - Supabase service role key
- [ ] `NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN` - Mapillary API token (starts with `MLY|`)
- [ ] `NEXT_PUBLIC_MAP_TILE_URL` - Map tile URL (OSM or MapTiler/Stadia)
- [ ] `NEXT_PUBLIC_APP_URL=http://localhost:3000`

### 3. Database

#### Supabase Project

- [ ] Supabase project created (remote or local)
- [ ] Can access Supabase Studio/Dashboard
- [ ] Database is running

#### Migrations

- [ ] `supabase db push` completed (or `supabase start` for local)
- [ ] 13 tables exist in `public` schema:
  - [ ] profiles
  - [ ] locations
  - [ ] maps
  - [ ] map_locations
  - [ ] games
  - [ ] rounds
  - [ ] guesses
  - [ ] rooms
  - [ ] room_players
  - [ ] room_rounds
  - [ ] matches
  - [ ] daily_challenges
  - [ ] challenge_links

#### Seed Data

- [ ] World map exists with ID `a0000000-0000-0000-0000-000000000001`
- [ ] Can query: `SELECT * FROM maps WHERE id = 'a0000000-0000-0000-0000-000000000001'`

#### Row Level Security

- [ ] 30+ RLS policies active
- [ ] Check in Supabase Studio → Authentication → Policies
- [ ] All tables have "RLS Enabled" badge

### 4. External APIs

#### Mapillary

- [ ] Token obtained from https://www.mapillary.com/dashboard/developers
- [ ] Token starts with `MLY|`
- [ ] Token works (test at `/test-location`)

#### Map Tiles

- [ ] Tile URL is set
- [ ] If using MapTiler/Stadia, API key is included in URL

### 5. Data Files

- [ ] `public/data/` directory exists
- [ ] `public/data/ne_110m_admin_0_countries.json` exists (838KB)
- [ ] Natural Earth GeoJSON is valid JSON

### 6. Development Server

- [ ] `npm run dev` starts without errors
- [ ] Server runs on http://localhost:3000
- [ ] No console errors in terminal

### 7. Pages Load

Visit each page and verify it loads:

- [ ] http://localhost:3000 - Home page with hero
- [ ] http://localhost:3000/play - Play page (placeholder)
- [ ] http://localhost:3000/maps - Maps page (placeholder)
- [ ] http://localhost:3000/rooms - Rooms page (placeholder)
- [ ] http://localhost:3000/leaderboard - Leaderboard page (placeholder)
- [ ] http://localhost:3000/test-location - Location tester

### 8. Test Location Pipeline

On http://localhost:3000/test-location:

- [ ] Click "Generate Random Location" button
- [ ] Wait 2-10 seconds
- [ ] Mapillary street view loads
- [ ] Location info shows:
  - [ ] Image ID
  - [ ] Coordinates
  - [ ] Country name (or "Unknown")
  - [ ] Difficulty (easy/medium/hard)
- [ ] Can click "Generate" again for different location

### 9. Code Quality

Run these commands:

- [ ] `npm run lint` - No errors
- [ ] `npm run typecheck` - No errors (after `npm install` completes)
- [ ] `npm run format:check` - All files formatted

### 10. Automated Verification

- [ ] `npm run verify` - All 5 checks pass:
  1. ✓ Environment variables set
  2. ✓ Supabase connection works
  3. ✓ All 13 tables exist
  4. ✓ World map exists
  5. ✓ RLS policies active

### 11. Git Hooks

- [ ] `.husky/` directory exists
- [ ] `.husky/pre-commit` file exists
- [ ] Try committing - should run lint + typecheck
- [ ] Commit blocked if lint/type errors exist

### 12. Documentation

- [ ] README.md exists and is readable
- [ ] SETUP.md exists with detailed instructions
- [ ] PROJECT_STATUS.md exists with current progress
- [ ] All markdown files render correctly on GitHub

---

## 🚨 Common Issues

### Issue: "Module not found" errors

**Fix:**
```bash
rm -rf node_modules package-lock.json
npm install
```

### Issue: "Failed to load countries GeoJSON"

**Fix:**
```bash
# Windows PowerShell
Invoke-WebRequest -Uri "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson" -OutFile "public/data/ne_110m_admin_0_countries.json"

# macOS/Linux
curl -o public/data/ne_110m_admin_0_countries.json "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson"
```

### Issue: "Supabase connection failed"

**Fix:**
1. Check `.env.local` has correct credentials
2. For remote: Wait 2-3 minutes after creating project
3. For local: Ensure Docker is running, then `supabase start`

### Issue: "Mapillary API error: 401"

**Fix:**
1. Token must start with `MLY|`
2. Get new token at https://www.mapillary.com/dashboard/developers
3. Update `NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN` in `.env.local`
4. Restart dev server

### Issue: Pre-commit hook fails

**Fix:**
```bash
# See errors
npm run lint
npm run typecheck

# Auto-fix lint issues
npm run lint -- --fix

# Skip hook (not recommended)
git commit --no-verify -m "message"
```

---

## ✅ All Done!

If all items are checked, your foundation is complete and you're ready for **Part 3: Core Solo Game**!

### Quick Start for Part 3:

```bash
# Ensure everything works
npm run verify

# Start dev server
npm run dev

# In another terminal, watch for changes
npm run typecheck -- --watch
```

**Next**: Build the 5-round game loop with interactive guess map and server-side scoring!
