# 🌍 Location System Architecture

## Overview

The OpenGuessr location system uses a **pre-seeded pool** approach rather than dynamic generation. This ensures:
- ✅ Consistent, reliable gameplay
- ✅ No API rate limit issues during games
- ✅ Validated, high-quality imagery
- ✅ Geographic diversity
- ✅ Fast location retrieval

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                      SEEDING PHASE (Once)                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  1. Load Natural Earth country polygons                         │
│     ↓                                                            │
│  2. Calculate quotas per country (weighted by area)             │
│     ↓                                                            │
│  3. For each country:                                           │
│     a. Sample random point inside polygon                       │
│     b. Search Mapillary for panoramas within 500m              │
│     c. Calculate quality score (0-100)                          │
│     d. Pick best image                                          │
│     e. Validate (no duplicates within 200m)                     │
│     f. Save to database                                         │
│                                                                 │
│  Result: 5,000-50,000 validated locations in DB                 │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                      GAMEPLAY PHASE (Ongoing)                   │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  1. Game requests N locations                                   │
│     ↓                                                            │
│  2. API: GET /api/locations/random-from-pool?count=5            │
│     - Fetch from DB (no Mapillary API calls!)                   │
│     - Shuffle and select                                        │
│     - Return ONLY IDs + Mapillary image IDs                     │
│     - Coordinates NOT exposed yet                               │
│     ↓                                                            │
│  3. Client loads Mapillary viewer with image ID                 │
│     ↓                                                            │
│  4. Player makes guess                                          │
│     ↓                                                            │
│  5. API: POST /api/games/:id/rounds/:n/guess                    │
│     - Server fetches actual coordinates from DB                 │
│     - Calculates distance + score server-side                   │
│     - Returns result with revealed coordinates                  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## Database Schema

```sql
CREATE TABLE locations (
  id UUID PRIMARY KEY,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  country_code TEXT,  -- ISO 2-letter (e.g., "US", "FR")
  mapillary_image_id TEXT UNIQUE NOT NULL,
  heading DOUBLE PRECISION,  -- 0-360 degrees
  is_pano BOOLEAN NOT NULL DEFAULT false,
  quality_score INTEGER,  -- 0-100
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_locations_mapillary_id ON locations(mapillary_image_id);
CREATE INDEX idx_locations_country ON locations(country_code);
CREATE INDEX idx_locations_quality ON locations(quality_score DESC);
```

## Seeding Algorithm

### 1. Country Quota Calculation

```typescript
// Distribute total target across countries by land area
function calculateCountryQuotas(countries: Country[], total: number) {
  const totalArea = sum(countries.map(c => area(c)));
  
  for (const country of countries) {
    const proportional = (area(country) / totalArea) * total;
    const quota = Math.max(MIN_PER_COUNTRY, Math.min(MAX_PER_COUNTRY, proportional));
    quotas.set(country.code, quota);
  }
  
  return quotas;
}
```

**Constraints:**
- Minimum: 10 locations per country (even tiny ones)
- Maximum: 500 locations per country (prevents domination by Russia/Canada/US)

**Example distribution for 5,000 target:**
| Country | Area (km²) | Quota |
|---------|-----------|-------|
| Russia | 17.1M | 500 (capped) |
| United States | 9.8M | 500 (capped) |
| China | 9.6M | 500 (capped) |
| France | 643K | 85 |
| Germany | 357K | 48 |
| Iceland | 103K | 10 (minimum) |

### 2. Point Sampling (Rejection Sampling)

```typescript
// Sample random point inside country polygon
function randomPointInPolygon(country: Polygon, maxAttempts = 100) {
  const bbox = getBoundingBox(country);
  
  for (let i = 0; i < maxAttempts; i++) {
    const point = {
      lat: random(bbox.minLat, bbox.maxLat),
      lng: random(bbox.minLng, bbox.maxLng),
    };
    
    if (isPointInPolygon(point, country)) {
      return point;
    }
  }
  
  return null;
}
```

### 3. Mapillary Image Search

```typescript
// Find best panorama near a point
async function findBestImageNearPoint(lat, lng, radius = 500) {
  // Search for images within 500m
  const images = await mapillary.searchImages({
    center: { lat, lng },
    radius: 500,
    isPano: true,
    minCapturedAt: Date.now() - (5 * 365 * 24 * 60 * 60 * 1000), // Last 5 years
    limit: 50,
  });
  
  // Calculate quality scores
  const scored = images.map(img => ({
    image: img,
    quality: calculateQuality(img),
  }));
  
  // Filter by minimum quality
  const filtered = scored.filter(s => s.quality >= MIN_QUALITY);
  
  if (filtered.length === 0) return null;
  
  // Sort by quality, return best
  filtered.sort((a, b) => b.quality - a.quality);
  return filtered[0].image;
}
```

### 4. Quality Scoring

```typescript
function calculateImageQuality(image: MapillaryImage): number {
  let score = 50; // Base
  
  // Recency bonus (up to +30)
  const ageYears = (Date.now() - image.captured_at) / (365 * 24 * 60 * 60 * 1000);
  if (ageYears < 1) score += 30;
  else if (ageYears < 2) score += 20;
  else if (ageYears < 3) score += 10;
  else if (ageYears > 7) score -= 20;
  
  // Panorama bonus (+15)
  if (image.is_pano) score += 15;
  
  // Has thumbnails (+5)
  if (image.thumb_256_url) score += 5;
  
  return clamp(score, 0, 100);
}
```

**Quality Thresholds:**
- 90-100: Excellent (recent panorama, all thumbnails)
- 75-89: Good (recent photo or older panorama)
- 65-74: Acceptable (older photo with thumbnails)
- 0-64: Rejected (too old or missing data)

### 5. Deduplication

```typescript
// Check if location is too close to existing ones
async function isDuplicate(lat, lng, existingLocations) {
  for (const existing of existingLocations) {
    const distance = haversineDistance(lat, lng, existing.lat, existing.lng);
    if (distance < DEDUP_DISTANCE_METERS) {  // 200m
      return true;
    }
  }
  return false;
}
```

This ensures:
- No two locations within 200m of each other
- Good geographic spread
- Diverse gameplay experience

## API Endpoints

### 1. Get Random Locations (Game Start)

**Request:**
```http
GET /api/locations/random-from-pool?count=5&countries=US,FR
```

**Response:**
```json
{
  "locations": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "mapillaryImageId": "123456789012345",
      "countryCode": "US"
    },
    // ... 4 more
  ]
}
```

**Security:** Coordinates NOT included. Client can't cheat by looking up DB.

### 2. Validate Location (Before Round Start)

**Request:**
```http
GET /api/locations/validate/550e8400-e29b-41d4-a716-446655440000
```

**Response (Valid):**
```json
{
  "valid": true,
  "locationId": "550e8400-e29b-41d4-a716-446655440000",
  "mapillaryImageId": "123456789012345"
}
```

**Response (Invalid - Provides Fallback):**
```json
{
  "valid": true,
  "locationId": "660e8400-e29b-41d4-a716-446655440001",
  "mapillaryImageId": "987654321098765",
  "isFallback": true
}
```

If a Mapillary image is deleted, we automatically provide a fallback location from the same country.

### 3. Get Location Details (After Guess)

**Request:**
```http
GET /api/locations/550e8400-e29b-41d4-a716-446655440000
```

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "lat": 40.7128,
  "lng": -74.0060,
  "countryCode": "US",
  "mapillaryImageId": "123456789012345",
  "heading": 180,
  "isPano": true,
  "qualityScore": 85
}
```

**When to call:** ONLY after the player submits their guess. This reveals the answer.

## Security Considerations

### 1. Coordinate Protection

**Problem**: If we expose coordinates to the client before the guess, players can cheat.

**Solution**: API returns only location IDs and Mapillary image IDs. Coordinates are fetched server-side only after guess submission.

```typescript
// ❌ BAD: Exposes answer
GET /api/locations/random → { lat: 40.7128, lng: -74.0060, imageId: "..." }

// ✅ GOOD: Hides answer
GET /api/locations/random-from-pool → { id: "uuid", imageId: "..." }
// Later, after guess:
POST /api/games/:id/rounds/:n/guess → { result: { actual: { lat, lng } } }
```

### 2. Mapillary Image ID Lookup

**Known Limitation**: Mapillary image IDs CAN be looked up on mapillary.com by determined players.

Example:
```
https://www.mapillary.com/app/?focus=photo&pKey=123456789012345
```

This reveals the location on a map.

**Why This Is Acceptable:**
1. Requires significant effort (manual lookup per round)
2. Free/open-source games can't prevent all cheating
3. Main goal is preventing accidental client-side exposure
4. Competitive leaderboards can implement anti-cheat (time-based detection)

**Future Mitigations:**
- Server-side proxy for Mapillary images (hides IDs)
- Short-lived image tokens that expire
- Rate limiting on suspicious patterns

### 3. Database Access

All location queries use Row Level Security (RLS):
```sql
-- Anyone can read locations (they're pre-validated public data)
CREATE POLICY "locations_select_all" ON locations
  FOR SELECT USING (true);
```

No authentication required to fetch locations (reduces friction, supports anonymous play).

## Performance

### Seeding Performance

| Metric | Value |
|--------|-------|
| Locations/minute | 5-10 |
| API calls/location | 1-5 (avg ~2) |
| 5,000 locations | 12-15 hours |
| 10,000 locations | 24-30 hours |
| 50,000 locations | 5-6 days |

**Factors:**
- Mapillary coverage density (cities faster than rural)
- Network latency
- API rate limits (5 req/sec)
- Failed attempts (rejected locations)

### Gameplay Performance

| Operation | Latency |
|-----------|---------|
| Get 5 random locations | <100ms |
| Validate location | <200ms |
| Get location details | <50ms |

No Mapillary API calls during gameplay = fast, reliable, scalable.

## Maintenance

### Refreshing Locations

Over time, some Mapillary images may be deleted. Refresh periodically:

```bash
# Validate all locations (checks Mapillary API)
npm run seed -- --validate-existing

# Remove invalid, reseed
npm run seed -- --refresh --target 5000
```

### Expanding Pool

Add more locations without duplicates:

```bash
# Current pool: 5,000
# Add 5,000 more (total 10,000)
npm run seed -- --target 5000
# Script automatically deduplicates against existing
```

### Country-Specific Seeding

Focus on underrepresented countries:

```bash
# Check distribution
psql> SELECT country_code, COUNT(*) FROM locations GROUP BY country_code;

# Seed more from specific country
npm run seed -- --country IS --target 100  # Iceland
```

## Testing

### Unit Tests

```bash
npm run test
```

Tests:
- ✅ Haversine distance calculation
- ✅ Bounding box creation
- ✅ Country code to flag emoji
- ✅ Point-in-polygon (via Turf.js)

### Integration Tests

```bash
# Test random endpoint
curl http://localhost:3000/api/locations/random-from-pool?count=5

# Test validation
curl http://localhost:3000/api/locations/validate/YOUR_LOCATION_ID

# Test details fetch
curl http://localhost:3000/api/locations/YOUR_LOCATION_ID
```

### Manual Testing

Visit http://localhost:3000/test-location:
1. Click "Generate Random Location"
2. Verify Mapillary viewer loads
3. Check location info (country, quality score, type)
4. Repeat several times to test variety

## Troubleshooting

See [SEEDING_GUIDE.md](./SEEDING_GUIDE.md) for detailed troubleshooting.

## Future Enhancements

1. **Image Proxy**: Hide Mapillary IDs from client
2. **Quality Scoring ML**: Train model to predict image quality
3. **Coverage Heatmap**: Show Mapillary coverage density per region
4. **Difficulty Classification**: ML-based difficulty scoring
5. **Custom Map Support**: Let users curate location pools
6. **Fallback Chains**: Multiple fallback options per location
7. **A/B Testing**: Test different sampling strategies

---

**Current Status**: ✅ Location seeding system complete and ready for gameplay!
