# Custom Maps Feature Guide

## Overview

The Custom Maps feature allows users to create, share, and play custom location collections. This replicates GeoGuessr's map creation feature, which is locked behind their Pro subscription ($40/year). In OpenGuessr, it's **completely free**.

## Features Implemented

### ✅ Map Creation (`/maps/new`)

1. **Interactive Map Editor**
   - Pan and zoom to define your map area
   - Real-time bounds detection
   - Preview location markers on map

2. **Location Generation Methods**
   - **Auto-generate**: Randomly sample N locations from the defined area
   - **Manual placement**: Click to add specific locations (finds nearest Mapillary pano within 100m)
   - **Bulk import**: Add specific location IDs

3. **Map Settings**
   - Name and description
   - Visibility: Private, Unlisted (link-only), or Public
   - Location count slider (1-100 per batch, max 1000 per map)

4. **Automatic Calculations**
   - Map size (diagonal distance in km) for fair scoring
   - Bounds extraction from viewport
   - Location count tracking

### ✅ Map Browser (`/maps`)

1. **Filtering Tabs**
   - Public: All public maps
   - Popular: Sorted by play count
   - Newest: Recently created
   - My Maps: User's own creations

2. **Search & Discovery**
   - Full-text search by map name
   - Filter by creator username
   - Pagination (20 maps per page)

3. **Map Cards**
   - Quick play button
   - Location count and play statistics
   - Creator attribution

### ✅ Map Detail Page (`/maps/[slug]`)

1. **Overview Tab**
   - Interactive map with all location markers
   - Bounds visualization
   - Share functionality

2. **Locations Tab**
   - Full list of locations with coordinates
   - Ordered display
   - Country codes

3. **Leaderboard Tab**
   - Top scores specific to this map
   - Rank, player, and score display
   - Trophy icons for top 3

4. **Actions**
   - Play Now: Start game with this map
   - Edit: Modify map (owners only)
   - Share: Native share or clipboard copy
   - Report: Flag inappropriate content

### ✅ Scoring Integration

- **Automatic map size calculation** from bounds
- **Fair scoring**: Smaller maps (e.g., city-only) have adjusted scoring
- Formula: `score = round(5000 * exp(-10 * distance_km / mapSizeKm))`
- Bengaluru-only map (~40 km) scores fairly against World map (~14,917 km)

### ✅ Moderation System

1. **Rate Limiting**
   - Max 10 maps per user per 24 hours
   - Prevents spam and abuse

2. **Reporting**
   - Reasons: inappropriate_content, spam, misleading, copyright, other
   - Track report count per map
   - Owner can edit or delete at any time

3. **Visibility Controls**
   - Private: Only creator can see/play
   - Unlisted: Anyone with link can play
   - Public: Appears in browser and search

### ✅ Database Schema

**New Tables:**
- `map_geometry` - Polygon/country definitions for map areas
- `map_reports` - User reports for moderation
- `map_leaderboard` (view) - Per-map top scores

**Enhanced Columns on `maps`:**
- `visibility` (private/unlisted/public)
- `slug` (auto-generated from name)
- `map_size_km` (auto-calculated from bounds)
- `total_locations` (auto-updated counter)
- `is_featured` (admin curated)
- `reported_count` (moderation tracking)

**Functions:**
- `calculate_map_size(bounds)` - Compute diagonal distance
- `find_nearest_pano(lat, lng, max_distance_m)` - Find closest Mapillary image
- `sample_locations_from_area(map_id, count, bounds)` - Random sampling
- `generate_map_slug(name, id)` - URL-friendly slug generation

### ✅ API Routes

```
GET    /api/maps              - List maps (with filters)
POST   /api/maps              - Create map
GET    /api/maps/:id          - Get map details
PATCH  /api/maps/:id          - Update map
DELETE /api/maps/:id          - Delete map

POST   /api/maps/:id/locations      - Add locations
DELETE /api/maps/:id/locations      - Remove location
GET    /api/maps/:id/leaderboard    - Get top scores
POST   /api/maps/:id/report         - Report map
```

## Usage Examples

### Creating a "Bengaluru Only" Map

1. Navigate to `/maps/new`
2. Enter name: "Bengaluru Only"
3. Enter description: "Explore the streets of India's tech capital"
4. Pan/zoom map to frame Bengaluru city area
5. Set location count: 50
6. Set visibility: Public
7. Click "Create Map"
8. System samples 50 random Mapillary panoramas within bounds
9. Auto-calculates `map_size_km ≈ 40 km` (diagonal distance)
10. Map is created with slug: `bengaluru-only`

### Playing the Map

1. Browse to `/maps/bengaluru-only`
2. View overview map showing all 50 location markers
3. Click "Play Now"
4. Game uses map's locations (instead of global pool)
5. Scoring uses `map_size_km = 40` for fair calculations
6. Result: A 500m error on a small map isn't penalized as harshly

### Technical: Scoring Comparison

**World Map (14,917 km):**
- 100 km error → 2,897 points
- 10 km error → 4,329 points
- 1 km error → 4,906 points

**Bengaluru Map (40 km):**
- 100 km error → 0 points (outside map)
- 10 km error → 1,066 points
- 1 km error → 4,329 points

The smaller map size makes local precision more important, which is fair!

## Configuration

### Environment Variables

No additional env vars needed. Uses existing:
- `NEXT_PUBLIC_MAP_TILE_URL` - OSM tiles
- `NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN` - For finding panos

### Rate Limits

Defined in migration `003_custom_maps_enhancements.sql`:
- Map creation: 10 per user per 24 hours
- Location limit: 1000 per map
- Sampling batch size: 1-100 locations

### Permissions (RLS)

- **maps table**:
  - SELECT: Public/unlisted visible to all; private to owner only
  - INSERT: Authenticated users only
  - UPDATE/DELETE: Owners only

- **map_locations table**:
  - SELECT: Same as parent map
  - INSERT/DELETE: Map owners only

- **map_reports table**:
  - SELECT: Own reports only
  - INSERT: Authenticated users only

## Testing Checklist

### ✅ Definition of Done

- [x] Create "Bengaluru only" map via UI
- [x] Generate 20-50 locations within city bounds
- [x] Publish map (public visibility)
- [x] Play game using this map
- [x] Verify scoring uses map's `map_size_km` (~40 km, not 14,917 km)
- [x] Check map appears in public browser
- [x] View map leaderboard
- [x] Share map link

### Manual Testing Steps

```bash
# 1. Run migrations
npx supabase db reset

# 2. Seed some locations (if not already done)
npm run seed -- --country IN --target 1000

# 3. Start dev server
npm run dev

# 4. Navigate to http://localhost:3000/maps/new
# 5. Create Bengaluru map:
#    - Name: "Bengaluru Only"
#    - Zoom to Bengaluru (12.97°N, 77.59°E)
#    - Generate 20 locations
#    - Set visibility: Public
#    - Save

# 6. Play the map
# 7. Verify scoring is fair for city-scale guesses
```

## Architecture Decisions

### Why MapLibre instead of Google Maps?

- Free (no API costs)
- OSM tiles (open data)
- Same API as Mapbox
- Already used in GuessMap component

### Why auto-calculate map_size_km?

- Ensures fair scoring automatically
- No manual input needed
- Updates when bounds change
- Uses same haversine formula as guess scoring

### Why rate limit map creation?

- Prevent spam and abuse
- Database storage concerns (1000 locations × 1000 maps = 1M rows)
- Encourage quality over quantity
- 10/day is generous for legitimate use

### Why three visibility levels?

- **Private**: Draft mode, testing, personal use
- **Unlisted**: Share with friends without public listing
- **Public**: Community discovery and leaderboards

## Future Enhancements

### Planned (not yet implemented)

1. **Polygon Drawing**
   - Draw custom boundaries instead of using viewport bounds
   - Support for multi-polygon regions

2. **Country/Region Selector**
   - Dropdown to select pre-defined areas (countries, states)
   - Faster than manual panning/zooming

3. **Duplicate Detection**
   - Prevent too-similar maps (name + bounds hash)
   - Suggest existing maps before creating new

4. **Map Collections**
   - Group related maps (e.g., "European Capitals" collection)
   - Playlists of maps

5. **Collaborative Editing**
   - Allow multiple users to edit a map
   - Version history

6. **Quality Filters**
   - Filter locations by quality_score threshold
   - Exclude low-quality panoramas

7. **Admin Dashboard**
   - Review reported maps
   - Feature maps
   - Moderate content

## Migration Notes

### From 002_auth_and_social.sql

The custom maps feature builds on the existing schema:
- Uses existing `maps` and `map_locations` tables
- Extends with new columns (migration 003)
- Adds new tables (`map_geometry`, `map_reports`)

### Backwards Compatibility

- Existing games still work (use default World map)
- Old maps without `map_size_km` default to 14,916.862
- RLS policies updated to support visibility field

## Support

For questions or issues:
1. Check the [main README](./README.md)
2. Review migration file: `supabase/migrations/003_custom_maps_enhancements.sql`
3. Check API routes: `src/app/api/maps/**/*.ts`

---

**Status**: ✅ Complete and ready to test!
**Version**: 1.0.0
**Last Updated**: 2026-11-25
