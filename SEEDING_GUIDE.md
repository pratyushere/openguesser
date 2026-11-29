# 🌍 Location Seeding Guide

This guide explains how to populate your database with playable locations.

## Overview

The location seeding system:
1. Loads Natural Earth country polygons
2. Samples random points inside each country (weighted by area)
3. Searches Mapillary for high-quality panoramas near each point
4. Validates and deduplicates locations (no duplicates within 200m)
5. Stores locations in the database with quality scores

## Prerequisites

- ✅ Database migrations applied
- ✅ Mapillary API token set in `.env.local`
- ✅ Natural Earth GeoJSON in `public/data/`
- ✅ Supabase service role key configured

## Usage

### Basic Seeding (5,000 locations)

```bash
npm run seed
```

This will seed 5,000 locations across all countries, weighted by land area.

### Custom Target

```bash
npm run seed -- --target 10000
```

Seed 10,000 locations (or any number you want).

### Seed Specific Country

```bash
npm run seed -- --country US
npm run seed -- --country FR --target 1000
```

Seed only locations in a specific country (use ISO 2-letter code).

### Resume After Interruption

```bash
npm run seed -- --resume
```

If the script was interrupted (network issues, rate limits, etc.), resume from the last checkpoint.

## How It Works

### 1. Country Quota Calculation

Countries get quotas based on land area, with constraints:
- **Minimum**: 10 locations per country (even tiny countries)
- **Maximum**: 500 locations per country (prevents domination by Russia/Canada/US)

Example for 5,000 target:
- US: 500 locations (capped at max)
- Russia: 500 locations (capped at max)
- France: 85 locations (proportional)
- Iceland: 10 locations (minimum)

### 2. Random Sampling

For each country:
1. Sample random point inside polygon (rejection sampling)
2. Search Mapillary for images within 500m
3. Filter for panoramas only (`is_pano=true`)
4. Filter for recent captures (< 5 years old)
5. Calculate quality score (0-100)
6. Pick best image (highest quality, closest to point)

### 3. Quality Filtering

Images must meet these criteria:
- **Panorama**: 360° view preferred
- **Recent**: Captured in last 5 years
- **Quality Score**: >= 65/100
- **Thumbnails**: Must have preview images

Quality score factors:
- Recency (+30 points if < 1 year old)
- Panorama (+15 points)
- Has thumbnails (+5 points)
- Base score: 50 points

### 4. Deduplication

Before saving, check if any existing location is within 200m:
- If yes: reject (too close)
- If no: add to pool

This ensures good geographic diversity.

### 5. Rate Limiting

Mapillary API calls are rate-limited:
- **200ms** between requests (5 requests/second)
- Automatic backoff on errors
- Resumable with `--resume` flag

## Expected Performance

Based on testing:
- **Speed**: ~5-10 locations/minute
- **5,000 locations**: ~12-15 hours
- **10,000 locations**: ~24-30 hours

Factors affecting speed:
- Mapillary coverage density
- Network latency
- API rate limits
- Number of failed attempts

## Checkpointing

Progress is saved every 50 locations to `.seed-progress.json`:

```json
{
  "totalTarget": 5000,
  "locationsAdded": 2450,
  "countriesProcessed": ["US", "CA", "FR", "DE", ...],
  "lastCheckpoint": "2024-11-25T20:00:00.000Z"
}
```

If interrupted, run with `--resume` to continue from checkpoint.

## Monitoring Progress

The script outputs real-time progress:

```
🌍 United States (US) - Target: 500 locations
  ✓ [1/5000] Added location (Q: 85, 360°)
  ✓ [2/5000] Added location (Q: 78, 360°)
  ⚠️  10 failed attempts so far
  💾 Checkpoint saved
  ✓ United States: 500/500 locations added

🌍 France (FR) - Target: 85 locations
  ✓ [501/5000] Added location (Q: 92, 360°)
  ...
```

## Database Schema

Locations are stored in the `locations` table:

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `lat` | FLOAT | Latitude |
| `lng` | FLOAT | Longitude |
| `country_code` | TEXT | ISO 2-letter code (e.g., "US") |
| `mapillary_image_id` | TEXT | Mapillary image ID |
| `heading` | FLOAT | Compass angle (0-360°) |
| `is_pano` | BOOLEAN | Is 360° panorama |
| `quality_score` | INT | Quality score (0-100) |
| `created_at` | TIMESTAMP | When added |

## Troubleshooting

### "No locations found matching criteria"

**Cause**: Country has poor Mapillary coverage.

**Fix**: Lower quality threshold or try different country.

### "Mapillary API error: 429"

**Cause**: Rate limit exceeded.

**Fix**: Script has built-in backoff. Wait and resume with `--resume`.

### "Failed to load countries GeoJSON"

**Cause**: Natural Earth file missing.

**Fix**:
```bash
# Windows PowerShell
Invoke-WebRequest -Uri "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson" -OutFile "public/data/ne_110m_admin_0_countries.json"

# macOS/Linux
curl -o public/data/ne_110m_admin_0_countries.json "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson"
```

### "Database connection failed"

**Cause**: Supabase credentials wrong or project not running.

**Fix**:
1. Check `.env.local` has correct `SUPABASE_SERVICE_ROLE_KEY`
2. For local: Run `supabase start`
3. For remote: Check project is active on dashboard

### Script is too slow

**Strategies**:
1. **Seed specific regions**: Use `--country` to focus on well-covered areas
2. **Lower quality threshold**: Edit `MIN_QUALITY_SCORE` in script
3. **Run multiple instances**: Seed different countries in parallel
4. **Use local Supabase**: Faster than remote

## Advanced Configuration

Edit `scripts/seed-locations.ts` to customize:

```typescript
// Minimum locations per country
const MIN_LOCATIONS_PER_COUNTRY = 10;

// Maximum locations per country
const MAX_LOCATIONS_PER_COUNTRY = 500;

// Deduplication distance
const DEDUP_DISTANCE_METERS = 200;

// API rate limit
const MAPILLARY_RATE_LIMIT_MS = 200;

// Quality filtering
const MIN_QUALITY_SCORE = 65;
const REQUIRE_PANORAMA = true;
const MAX_IMAGE_AGE_YEARS = 5;
```

## Security Note

**Mapillary Image IDs are Public**

The seeded locations contain Mapillary image IDs, which can be looked up on mapillary.com by motivated players. This is a known limitation of using public imagery APIs.

**Mitigation**:
1. We only expose image IDs to the client, not coordinates
2. Coordinates are revealed only after guess submission
3. The `/api/locations/random-from-pool` endpoint returns IDs only
4. Full location details are fetched from `/api/locations/:id` after the round

This prevents casual lookup but doesn't stop determined players. Consider this acceptable for a free, open-source game.

## Next Steps

After seeding:

1. ✅ Verify locations in database:
   ```sql
   SELECT COUNT(*) FROM locations;
   SELECT country_code, COUNT(*) FROM locations GROUP BY country_code ORDER BY COUNT(*) DESC;
   ```

2. ✅ Test random endpoint:
   ```bash
   curl http://localhost:3000/api/locations/random-from-pool?count=5
   ```

3. ✅ Build game loop (Part 3)

---

**Recommended Initial Seed**: 5,000 locations (good diversity, reasonable time)

**Production Target**: 10,000-50,000 locations (excellent coverage, takes days)
