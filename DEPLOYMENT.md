# Deployment Guide

This guide covers deploying OpenGuessr to production on Vercel with Supabase.

## Prerequisites

- [Vercel account](https://vercel.com/signup)
- [Supabase project](https://supabase.com/dashboard)
- [Mapillary API access](https://www.mapillary.com/developer)
- GitHub repository for CI/CD

## Environment Variables

Create a `.env.local` file (or configure in Vercel) with the following variables:

```bash
# Supabase (Public - safe to expose)
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

# Supabase (Secret - DO NOT expose)
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Mapillary (Public)
NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN=your-mapillary-client-token

# Map Tiles (Public)
NEXT_PUBLIC_MAP_TILE_URL=https://tile.openstreetmap.org/{z}/{x}/{y}.png
```

### Environment Variable Table

| Variable | Type | Required | Description |
|----------|------|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Public | ✅ | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | ✅ | Supabase anonymous/public key (safe for client-side) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret** | ✅ | Service role key for server-side operations (bypass RLS) |
| `NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN` | Public | ✅ | Mapillary API client token |
| `NEXT_PUBLIC_MAP_TILE_URL` | Public | ❌ | Map tile server URL (defaults to OSM) |

## Supabase Setup

### 1. Create Project

1. Go to [Supabase Dashboard](https://supabase.com/dashboard)
2. Click "New Project"
3. Choose a name, database password, and region
4. Wait for project to be provisioned (~2 minutes)

### 2. Run Migrations

```bash
# Install Supabase CLI
npm install -g supabase

# Link to your project
npx supabase link --project-ref your-project-ref

# Run migrations
npx supabase db push
```

Alternatively, run each migration file manually in the SQL Editor:
1. `001_initial_schema.sql`
2. `002_auth_and_social.sql`
3. `003_custom_maps_enhancements.sql`
4. `004_rooms_and_lobby.sql`
5. `005_multiplayer_matches.sql`
6. `006_security_and_production.sql`

### 3. Seed Locations

```bash
# Seed 5000 locations (default)
npm run seed

# Seed 10000 locations from US only
npm run seed -- --target 10000 --country US

# Resume interrupted seeding
npm run seed -- --resume
```

### 4. Configure Authentication

**Email (Magic Link):**
1. Go to Authentication → Providers
2. Enable "Email" provider
3. Configure email templates (optional)

**OAuth Providers:**
1. Go to Authentication → Providers
2. Enable desired providers (Google, GitHub, Discord, etc.)
3. Configure OAuth credentials from each provider
4. Add redirect URLs: `https://your-domain.com/api/auth/callback`

**Site URL:**
- Development: `http://localhost:3000`
- Production: `https://your-domain.com`

**Redirect URLs:**
- `http://localhost:3000/**` (development)
- `https://your-domain.com/**` (production)

### 5. Configure Map Tiles

**⚠️ IMPORTANT: OpenStreetMap Tile Usage Policy**

The default `tile.openstreetmap.org` tile server is for **development and testing only**. It is **NOT suitable for production traffic**.

From the [OSM Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/):
- Heavy use (>1000 tile requests/day) should use a commercial provider or self-host
- Must have a valid HTTP User-Agent identifying your application
- Must have a valid HTTP Referer
- Bulk downloading is forbidden

**For Production:**

Use one of these free-tier tile providers instead:

**Option 1: MapTiler (Recommended)**
```bash
# Free tier: 100,000 tile requests/month
# Sign up: https://www.maptiler.com/cloud/

NEXT_PUBLIC_MAP_TILE_URL=https://api.maptiler.com/maps/streets/{z}/{x}/{y}.png?key=YOUR_MAPTILER_KEY
```

**Option 2: Stadia Maps**
```bash
# Free tier: 20,000 tile requests/month
# Sign up: https://stadiamaps.com/

NEXT_PUBLIC_MAP_TILE_URL=https://tiles.stadiamaps.com/tiles/alidade_smooth/{z}/{x}/{y}{r}.png?api_key=YOUR_STADIA_KEY
```

**Option 3: Self-Host Tiles**
- Use tile server software like [tileserver-gl](https://github.com/maptiler/tileserver-gl)
- Pre-generate tiles for your regions of interest
- Host on your own infrastructure

**Tile Attribution:**

Whatever tile provider you use, you MUST:
1. Display attribution on the map (done automatically by MapLibre)
2. Include provider in `/legal` page (see Attribution section below)

### 6. Enable Realtime

1. Go to Database → Replication
2. Enable replication for these tables:
   - `room_players`
   - `room_chat`
   - `match_players`
   - `match_rounds`
   - `match_guesses`

### 6. Configure RLS Policies

RLS policies are created automatically by the migrations. Verify them in Database → Policies.

**Key policies to verify:**
- `games`: Users can only read/update their own games
- `guesses`: Users can only create guesses for their games
- `rooms`: Public rooms are visible to all, private require join code
- `matches`: Players can only see matches they're part of
- `match_guesses`: Hidden until round ends (`revealed_at`)

### 7. Set Up Edge Functions (Optional)

Deploy the room cleanup function:

```bash
npx supabase functions deploy cleanup-rooms
```

Or set up a Vercel Cron Job (see `vercel.json`).

## Vercel Deployment

### 1. Connect Repository

1. Go to [Vercel Dashboard](https://vercel.com/dashboard)
2. Click "Add New" → "Project"
3. Import your GitHub repository
4. Select "Next.js" framework preset

### 2. Configure Build Settings

Vercel should auto-detect these, but verify:

- **Framework Preset:** Next.js
- **Build Command:** `npm run build`
- **Output Directory:** `.next`
- **Install Command:** `npm install --legacy-peer-deps`

> **Note:** The `--legacy-peer-deps` flag is required due to React 19 / Next.js 15 peer dependency conflicts.

### 3. Add Environment Variables

In Vercel project settings → Environment Variables, add all variables from the table above.

**Important:**
- Add variables for all environments (Production, Preview, Development)
- Mark `SUPABASE_SERVICE_ROLE_KEY` as sensitive
- Never commit secrets to git

### 4. Deploy

Click "Deploy" and wait for the build to complete (~2-5 minutes).

### 5. Configure Domains

1. Go to Settings → Domains
2. Add your custom domain
3. Configure DNS according to Vercel's instructions
4. Update Supabase Site URL and Redirect URLs to match

## GitHub Actions Setup

The CI pipeline runs automatically on push/PR to `main` or `develop` branches.

### 1. Add GitHub Secrets

Go to your GitHub repository → Settings → Secrets and variables → Actions

Add these secrets:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN`

### 2. Pipeline Steps

The pipeline runs:
1. **Lint:** ESLint checks
2. **Type Check:** TypeScript compilation check
3. **Unit Tests:** Vitest unit tests
4. **E2E Tests:** Playwright smoke tests
5. **Build:** Production build verification
6. **Security Audit:** npm audit check

### 3. Required Status Checks

Configure branch protection on `main`:
1. Go to Settings → Branches → Branch protection rules
2. Require status checks to pass:
   - Lint and Type Check
   - Unit Tests
   - Build Check
3. Require pull request reviews (optional)

## Production Checklist

Before going live, verify:

### Database

- [ ] All 6 migrations applied successfully
- [ ] At least 1000 locations seeded
- [ ] RLS policies enabled on all tables
- [ ] Realtime enabled for multiplayer tables
- [ ] Database backup schedule configured (Supabase Pro)

### Authentication

- [ ] Email auth configured and tested
- [ ] OAuth providers configured (optional)
- [ ] Site URL and redirect URLs updated for production domain
- [ ] Email templates customized (optional)

### Security

- [ ] All environment variables set in Vercel
- [ ] `SUPABASE_SERVICE_ROLE_KEY` marked as sensitive
- [ ] No secrets committed to git
- [ ] Rate limiting tested (try to spam API endpoints)
- [ ] Profanity filter tested (try inappropriate usernames/chat)
- [ ] HTTPS enabled (automatic with Vercel)
- [ ] Security headers configured (`vercel.json`)

### Performance

- [ ] Lighthouse score > 85 on mobile
- [ ] Images optimized (use Next.js Image component where possible)
- [ ] Map library lazy-loaded
- [ ] Skeleton loaders in place for async content
- [ ] Database indexes verified (created by migrations)

### Monitoring

- [ ] Error tracking set up (Sentry, LogRocket, etc.)
- [ ] Analytics configured (optional)
- [ ] Uptime monitoring (UptimeRobot, Pingdom, etc.)
- [ ] Database connection pooling (Supabase Pooler)

### Content

- [ ] Legal page reviewed and updated with correct links
- [ ] README.md updated with production URL
- [ ] Social media preview images configured (Open Graph)
- [ ] Favicon and app icons in place

### Testing

- [ ] All game modes tested in production
- [ ] Multiplayer tested with real users
- [ ] Mobile experience tested on iOS/Android
- [ ] Different network conditions tested (3G, 4G, WiFi)
- [ ] Cross-browser testing (Chrome, Firefox, Safari, Edge)

## Post-Deployment

### 1. Monitor Errors

Check Vercel logs and Supabase logs for errors:

```bash
# Vercel logs
vercel logs

# Supabase logs
npx supabase logs --db
```

### 2. Database Maintenance

**Daily:**
- Monitor database size (Supabase Dashboard)
- Check error_logs table for issues

**Weekly:**
- Review location_reports for image quality issues
- Check rate_limits table for abuse patterns
- Clean up old guest accounts (optional)

**Monthly:**
- Database backup (automatic on Supabase Pro)
- Review and archive old games/matches (optional)

### 3. Update Daily Challenge

The daily challenge updates automatically via cron job (`/api/cron/update-daily-challenge`).

Verify it's running:
1. Check Vercel Cron Jobs dashboard
2. Query `daily_challenges` table
3. Test on the homepage

### 4. Scale as Needed

**Supabase:**
- Free tier: 500MB database, 50,000 monthly active users
- Pro tier ($25/mo): 8GB database, 100,000 monthly active users
- Upgrade when approaching limits

**Vercel:**
- Hobby tier: Free for personal projects
- Pro tier ($20/mo): Production apps with teams
- Enterprise: Custom pricing for high traffic

## Backup & Restore

### Database Backup

**Automated (Supabase Pro):**
- Daily automatic backups
- Point-in-time recovery

**Manual:**
```bash
# Export schema
npx supabase db dump --schema public > backup-schema.sql

# Export data
npx supabase db dump --data-only > backup-data.sql
```

### Restore from Backup

```bash
# Restore schema
psql -h your-db-host -U postgres -d postgres < backup-schema.sql

# Restore data
psql -h your-db-host -U postgres -d postgres < backup-data.sql
```

## Rollback Plan

If a deployment fails:

1. **Vercel:** Redeploy previous successful deployment
   - Go to Deployments → Select previous → Click "Promote to Production"

2. **Database:** Restore from backup
   - Use point-in-time recovery (Supabase Pro)
   - Or restore from manual backup (see above)

3. **Code:** Revert git commit
   ```bash
   git revert HEAD
   git push origin main
   ```

## Common Issues

### Build Failures

**Peer dependency conflicts:**
```bash
npm install --legacy-peer-deps
```

**TypeScript errors:**
```bash
npm run typecheck
# Fix all errors before deploying
```

### Runtime Errors

**Supabase connection issues:**
- Verify environment variables are set correctly
- Check Supabase project is not paused (free tier pauses after 1 week inactivity)
- Verify database connection pooler is enabled

**Mapillary images not loading:**
- Check Mapillary client token is valid
- Verify images exist in database (`locations` table)
- Check browser console for CORS errors

**Realtime not working:**
- Verify realtime is enabled for tables (Database → Replication)
- Check WebSocket connection in browser DevTools
- Ensure RLS policies allow realtime subscriptions

## Support

For issues:
1. Check [Next.js Deployment docs](https://nextjs.org/docs/deployment)
2. Check [Supabase docs](https://supabase.com/docs)
3. Open an issue on GitHub
4. Join the OpenGuessr Discord (if available)

## License

Remember to comply with attribution requirements:
- Mapillary: CC BY-SA 4.0
- OpenStreetMap: ODbL 1.0
- Natural Earth: Public Domain (CC0)

See [/legal](https://your-domain.com/legal) for full attribution.
