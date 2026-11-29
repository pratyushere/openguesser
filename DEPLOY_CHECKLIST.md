# Deployment Checklist ✅

Follow these steps to deploy OpenGuessr to production.

## ✅ Completed Setup

- [x] Code implementation complete
- [x] Mock mode working locally
- [x] All migrations created
- [x] .gitignore configured

## 🔄 To Do Now

### 1. Supabase Setup

- [ ] Created Supabase project at https://supabase.com
- [ ] Saved database password securely
- [ ] Copied Project URL: `https://xxxxx.supabase.co`
- [ ] Copied anon public key
- [ ] Copied service_role key (SECRET!)
- [ ] Ran all 7 migrations in SQL Editor (see list below)
- [ ] Enabled Realtime on tables: `room_players`, `room_chat`, `match_players`, `match_rounds`, `match_guesses`

**Migrations to run (in order):**
1. ✅ 001_initial_schema.sql
2. ✅ 002_auth_and_social.sql
3. ✅ 003_custom_maps_enhancements.sql
4. ✅ 004_rooms_and_lobby.sql
5. ✅ 005_multiplayer_matches.sql
6. ✅ 006_security_and_production.sql
7. ✅ 007_streaks_and_pin_cosmetics.sql

### 2. Mapillary API

- [ ] Signed up at https://www.mapillary.com/dashboard/developers
- [ ] Created new application
- [ ] Copied Client Token

### 3. Map Tiles (Production)

**⚠️ IMPORTANT:** OpenStreetMap tiles are for testing only!

- [ ] Signed up for one of:
  - Option A: MapTiler (100K requests/month free) → https://www.maptiler.com/cloud/
  - Option B: Stadia Maps (20K requests/month free) → https://stadiamaps.com/
- [ ] Copied API key

### 4. Update Local .env.local

Update `x:\side chicks\geoguesser\.env.local`:

```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-actual-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-actual-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-actual-service-role-key

# Mapillary
NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN=your-mapillary-client-token
MAPILLARY_SERVER_TOKEN=your-mapillary-client-token

# Map Tiles - PRODUCTION
NEXT_PUBLIC_MAP_TILE_URL=https://api.maptiler.com/maps/streets/{z}/{x}/{y}.png?key=YOUR_KEY

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

- [ ] Updated all values above
- [ ] Tested locally: `npm run dev`

### 5. Seed Locations (Optional - Can do after deployment)

```bash
# Seed 100 locations for initial testing (10-15 minutes)
npm run seed -- --target 100
```

- [ ] Seeded locations (or will do later)

### 6. GitHub Setup

```bash
# Initialize git (if not already)
git init

# Add all files
git add .

# Commit
git commit -m "Initial commit - OpenGuessr ready for deployment"

# Create GitHub repo (via GitHub website)
# Then connect:
git remote add origin https://github.com/YOUR_USERNAME/openguessr.git
git branch -M main
git push -u origin main
```

- [ ] Created GitHub repository
- [ ] Pushed code to GitHub
- [ ] Repository URL: ____________________________

### 7. Vercel Deployment

1. Go to https://vercel.com/new
2. Import your GitHub repository
3. Configure:
   - Framework Preset: **Next.js** (auto-detected)
   - Build Command: `npm run build` (default)
   - Output Directory: `.next` (default)
   - Install Command: `npm install` (default)

4. Add Environment Variables (click "Environment Variables"):

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN=your-mapillary-token
MAPILLARY_SERVER_TOKEN=your-mapillary-token
NEXT_PUBLIC_MAP_TILE_URL=https://api.maptiler.com/maps/streets/{z}/{x}/{y}.png?key=YOUR_KEY
```

5. Click **Deploy**

- [ ] Imported to Vercel
- [ ] Added all environment variables
- [ ] Deployment successful
- [ ] Live URL: ____________________________

### 8. Post-Deployment

1. **Update Supabase Settings:**
   - Go to Supabase → Authentication → URL Configuration
   - Add Site URL: `https://your-app.vercel.app`
   - Add Redirect URLs: `https://your-app.vercel.app/**`

2. **Test Production App:**
   - [ ] Homepage loads
   - [ ] Can click "Quick Play"
   - [ ] Game starts and shows street view
   - [ ] Can make a guess
   - [ ] Score calculates correctly
   - [ ] Next round loads

3. **Seed More Locations (if needed):**
   ```bash
   # Update .env.local with production Supabase credentials
   # Then run locally to seed production database:
   npm run seed -- --target 1000
   ```

4. **Update README:**
   - [ ] Replace `[TODO: ...]` placeholders with actual URLs
   - [ ] Add your GitHub username
   - [ ] Add deployed URL
   - [ ] Update support contact info

### 9. Optional Enhancements

- [ ] Set up custom domain in Vercel
- [ ] Configure Supabase email templates
- [ ] Enable OAuth providers (Google, GitHub, etc.)
- [ ] Set up error tracking (Sentry)
- [ ] Add analytics if desired
- [ ] Seed more locations (5000+ recommended)

## 🎉 You're Live!

Your OpenGuessr instance should now be running at: **https://your-app.vercel.app**

Share it with friends and start playing! 🌍

## 🆘 Troubleshooting

**Build fails on Vercel:**
- Check all environment variables are set
- Look at build logs for specific errors
- Ensure all migrations ran in Supabase

**Game doesn't load:**
- Check browser console for errors
- Verify Supabase URL and keys are correct
- Check Network tab to see which API calls fail

**No locations available:**
- Run the seed script: `npm run seed -- --target 100`
- Check Supabase → Table Editor → locations table has data

**Images don't load:**
- Verify Mapillary token is valid
- Check browser console for CORS errors
- Try a different Mapillary token

## 📞 Need Help?

- Review: [DEPLOYMENT.md](./DEPLOYMENT.md) for detailed deployment docs
- Check: [INTEGRATION_GUIDE.md](./INTEGRATION_GUIDE.md) for feature integration
- See: [FINAL_STATUS.md](./FINAL_STATUS.md) for project status
