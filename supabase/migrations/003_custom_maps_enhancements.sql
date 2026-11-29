-- ============================================================================
-- Custom Maps Enhancements - Part 6
-- ============================================================================

-- Add visibility and moderation fields to maps table
ALTER TABLE maps 
  ADD COLUMN IF NOT EXISTS visibility TEXT NOT NULL DEFAULT 'private' 
    CHECK (visibility IN ('private', 'unlisted', 'public')),
  ADD COLUMN IF NOT EXISTS slug TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS map_size_km DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS total_locations INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS reported_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_moderated BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS moderation_notes TEXT;

-- Drop old policies that depend on is_public column before dropping the column
DROP POLICY IF EXISTS "maps_select_public" ON maps;
DROP POLICY IF EXISTS "map_locations_select_via_map" ON map_locations;

-- Drop old is_public column if it exists, replace with visibility
-- (migration safe - preserves data)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns 
             WHERE table_name = 'maps' AND column_name = 'is_public') THEN
    -- Migrate data: is_public=true → visibility='public'
    UPDATE maps SET visibility = 'public' WHERE is_public = true;
    UPDATE maps SET visibility = 'private' WHERE is_public = false;
    ALTER TABLE maps DROP COLUMN is_public;
  END IF;
END $$;

-- Generate slug from name
CREATE OR REPLACE FUNCTION generate_map_slug(map_name TEXT, map_id UUID)
RETURNS TEXT AS $$
DECLARE
  base_slug TEXT;
  final_slug TEXT;
  counter INTEGER := 0;
BEGIN
  -- Convert to lowercase, replace spaces/special chars with hyphens
  base_slug := lower(regexp_replace(map_name, '[^a-zA-Z0-9]+', '-', 'g'));
  base_slug := trim(both '-' from base_slug);
  
  -- Limit length
  base_slug := substring(base_slug from 1 for 50);
  
  final_slug := base_slug;
  
  -- Check for uniqueness, append counter if needed
  WHILE EXISTS (SELECT 1 FROM maps WHERE slug = final_slug AND id != map_id) LOOP
    counter := counter + 1;
    final_slug := base_slug || '-' || counter;
  END LOOP;
  
  RETURN final_slug;
END;
$$ LANGUAGE plpgsql;

-- Auto-generate slug on insert/update
CREATE OR REPLACE FUNCTION set_map_slug()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.slug IS NULL OR NEW.slug = '' THEN
    NEW.slug := generate_map_slug(NEW.name, NEW.id);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_set_map_slug
  BEFORE INSERT OR UPDATE ON maps
  FOR EACH ROW
  EXECUTE FUNCTION set_map_slug();

-- Calculate map size from bounds
CREATE OR REPLACE FUNCTION calculate_map_size(bounds_json JSONB)
RETURNS DOUBLE PRECISION AS $$
DECLARE
  min_lat DOUBLE PRECISION;
  max_lat DOUBLE PRECISION;
  min_lng DOUBLE PRECISION;
  max_lng DOUBLE PRECISION;
  center_lat DOUBLE PRECISION;
  lat_distance DOUBLE PRECISION;
  lng_distance DOUBLE PRECISION;
BEGIN
  IF bounds_json IS NULL THEN
    RETURN 14916.862; -- World map default
  END IF;
  
  min_lat := (bounds_json->>'minLat')::DOUBLE PRECISION;
  max_lat := (bounds_json->>'maxLat')::DOUBLE PRECISION;
  min_lng := (bounds_json->>'minLng')::DOUBLE PRECISION;
  max_lng := (bounds_json->>'maxLng')::DOUBLE PRECISION;
  
  center_lat := (min_lat + max_lat) / 2;
  
  -- Calculate distances in km (approximate)
  lat_distance := (max_lat - min_lat) * 111;
  lng_distance := (max_lng - min_lng) * 111 * cos(radians(center_lat));
  
  -- Return diagonal distance
  RETURN sqrt(lat_distance * lat_distance + lng_distance * lng_distance);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Auto-calculate map_size_km when bounds change
CREATE OR REPLACE FUNCTION update_map_size()
RETURNS TRIGGER AS $$
BEGIN
  NEW.map_size_km := calculate_map_size(NEW.bounds);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_map_size
  BEFORE INSERT OR UPDATE OF bounds ON maps
  FOR EACH ROW
  EXECUTE FUNCTION update_map_size();

-- ============================================================================
-- MAP GEOMETRY TABLE
-- Store polygon/country definitions for map areas
-- ============================================================================

CREATE TABLE map_geometry (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  map_id UUID NOT NULL REFERENCES maps(id) ON DELETE CASCADE,
  geometry_type TEXT NOT NULL CHECK (geometry_type IN ('polygon', 'country', 'circle')),
  geometry JSONB NOT NULL, -- GeoJSON format
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_map_geometry_map_id ON map_geometry(map_id);

-- RLS: Inherits from maps table
ALTER TABLE map_geometry ENABLE ROW LEVEL SECURITY;

CREATE POLICY "map_geometry_select" ON map_geometry
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM maps 
      WHERE maps.id = map_geometry.map_id 
      AND (maps.visibility IN ('public', 'unlisted') OR maps.owner_id = auth.uid())
    )
  );

CREATE POLICY "map_geometry_insert" ON map_geometry
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM maps 
      WHERE maps.id = map_geometry.map_id 
      AND maps.owner_id = auth.uid()
    )
  );

CREATE POLICY "map_geometry_delete" ON map_geometry
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM maps 
      WHERE maps.id = map_geometry.map_id 
      AND maps.owner_id = auth.uid()
    )
  );

-- ============================================================================
-- MAP REPORTS TABLE
-- Moderation system for inappropriate maps
-- ============================================================================

CREATE TABLE map_reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  map_id UUID NOT NULL REFERENCES maps(id) ON DELETE CASCADE,
  reporter_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  reason TEXT NOT NULL CHECK (reason IN (
    'inappropriate_content',
    'spam',
    'misleading',
    'copyright',
    'other'
  )),
  description TEXT CHECK (length(description) <= 500),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'dismissed', 'actioned')),
  reviewed_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_map_reports_map_id ON map_reports(map_id);
CREATE INDEX idx_map_reports_status ON map_reports(status);

-- RLS: Users can create reports, only moderators can review
ALTER TABLE map_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "map_reports_select_own" ON map_reports
  FOR SELECT USING (reporter_id = auth.uid());

CREATE POLICY "map_reports_insert" ON map_reports
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- ============================================================================
-- MAP LEADERBOARD VIEW
-- Top scores per map
-- ============================================================================

CREATE OR REPLACE VIEW map_leaderboard AS
SELECT 
  g.map_id,
  g.user_id,
  p.username,
  g.total_score,
  g.completed_at,
  ROW_NUMBER() OVER (PARTITION BY g.map_id ORDER BY g.total_score DESC, g.completed_at ASC) as rank
FROM games g
LEFT JOIN profiles p ON p.id = g.user_id
WHERE g.status = 'completed'
  AND g.total_score > 0;

-- ============================================================================
-- MAP CREATION RATE LIMITING
-- Prevent spam: max 10 maps per user per day
-- ============================================================================

CREATE OR REPLACE FUNCTION check_map_creation_rate_limit()
RETURNS TRIGGER AS $$
DECLARE
  map_count INTEGER;
BEGIN
  IF NEW.owner_id IS NULL THEN
    RETURN NEW; -- System maps bypass limit
  END IF;
  
  SELECT COUNT(*) INTO map_count
  FROM maps
  WHERE owner_id = NEW.owner_id
    AND created_at > NOW() - INTERVAL '24 hours';
  
  IF map_count >= 10 THEN
    RAISE EXCEPTION 'Rate limit exceeded: Maximum 10 maps per 24 hours';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_check_map_rate_limit
  BEFORE INSERT ON maps
  FOR EACH ROW
  EXECUTE FUNCTION check_map_creation_rate_limit();

-- ============================================================================
-- UPDATE MAP LOCATION COUNT
-- Keep total_locations in sync
-- ============================================================================

CREATE OR REPLACE FUNCTION update_map_location_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE maps 
    SET total_locations = total_locations + 1,
        updated_at = NOW()
    WHERE id = NEW.map_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE maps 
    SET total_locations = GREATEST(0, total_locations - 1),
        updated_at = NOW()
    WHERE id = OLD.map_id;
  END IF;
  
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_map_location_count
  AFTER INSERT OR DELETE ON map_locations
  FOR EACH ROW
  EXECUTE FUNCTION update_map_location_count();

-- ============================================================================
-- FIND NEAREST MAPILLARY PANO
-- For manual pin placement
-- ============================================================================

CREATE OR REPLACE FUNCTION find_nearest_pano(
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_max_distance_m DOUBLE PRECISION DEFAULT 100
)
RETURNS TABLE (
  location_id UUID,
  mapillary_image_id TEXT,
  distance_m DOUBLE PRECISION
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    l.id,
    l.mapillary_image_id,
    -- Haversine distance formula
    (
      6371000 * acos(
        cos(radians(p_lat)) * 
        cos(radians(l.lat)) * 
        cos(radians(l.lng) - radians(p_lng)) + 
        sin(radians(p_lat)) * 
        sin(radians(l.lat))
      )
    ) as distance_m
  FROM locations l
  WHERE l.is_pano = true -- Only panoramas
  ORDER BY distance_m ASC
  LIMIT 1;
END;
$$ LANGUAGE plpgsql STABLE;

-- ============================================================================
-- SAMPLE LOCATIONS FROM AREA
-- Generate random locations within map bounds/geometry
-- ============================================================================

CREATE OR REPLACE FUNCTION sample_locations_from_area(
  p_map_id UUID,
  p_count INTEGER,
  p_bounds JSONB
)
RETURNS TABLE (location_id UUID) AS $$
DECLARE
  min_lat DOUBLE PRECISION;
  max_lat DOUBLE PRECISION;
  min_lng DOUBLE PRECISION;
  max_lng DOUBLE PRECISION;
BEGIN
  -- Extract bounds
  min_lat := (p_bounds->>'minLat')::DOUBLE PRECISION;
  max_lat := (p_bounds->>'maxLat')::DOUBLE PRECISION;
  min_lng := (p_bounds->>'minLng')::DOUBLE PRECISION;
  max_lng := (p_bounds->>'maxLng')::DOUBLE PRECISION;
  
  -- Sample random locations within bounds
  RETURN QUERY
  SELECT l.id
  FROM locations l
  WHERE l.lat BETWEEN min_lat AND max_lat
    AND l.lng BETWEEN min_lng AND max_lng
    AND l.quality_score >= 65
    -- Exclude already added locations
    AND NOT EXISTS (
      SELECT 1 FROM map_locations ml
      WHERE ml.map_id = p_map_id AND ml.location_id = l.id
    )
  ORDER BY RANDOM()
  LIMIT p_count;
END;
$$ LANGUAGE plpgsql VOLATILE;

-- ============================================================================
-- UPDATE RLS POLICIES FOR MAPS (replace old ones)
-- ============================================================================

-- Drop old policies if they exist
DROP POLICY IF EXISTS "maps_select_all" ON maps;
DROP POLICY IF EXISTS "maps_select_public" ON maps;
DROP POLICY IF EXISTS "maps_select_own" ON maps;
DROP POLICY IF EXISTS "maps_insert_own" ON maps;
DROP POLICY IF EXISTS "maps_update_own" ON maps;
DROP POLICY IF EXISTS "maps_delete_own" ON maps;

-- New policies with visibility support
CREATE POLICY "maps_select_public_unlisted" ON maps
  FOR SELECT USING (visibility IN ('public', 'unlisted'));

CREATE POLICY "maps_select_own" ON maps
  FOR SELECT USING (owner_id = auth.uid());

CREATE POLICY "maps_insert_own" ON maps
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL 
    AND (owner_id = auth.uid() OR owner_id IS NULL)
  );

CREATE POLICY "maps_update_own" ON maps
  FOR UPDATE USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "maps_delete_own" ON maps
  FOR DELETE USING (owner_id = auth.uid());

-- ============================================================================
-- INDEXES FOR PERFORMANCE
-- ============================================================================

CREATE INDEX idx_maps_owner_id ON maps(owner_id);
CREATE INDEX idx_maps_visibility ON maps(visibility);
CREATE INDEX idx_maps_slug ON maps(slug);
CREATE INDEX idx_maps_featured ON maps(is_featured) WHERE is_featured = true;
CREATE INDEX idx_maps_play_count ON maps(play_count DESC);
CREATE INDEX idx_maps_created_at ON maps(created_at DESC);

-- Composite index for map browser queries
CREATE INDEX idx_maps_visibility_created ON maps(visibility, created_at DESC);
CREATE INDEX idx_maps_visibility_playcount ON maps(visibility, play_count DESC);

COMMENT ON TABLE maps IS 'Custom location collections with visibility and moderation';
COMMENT ON TABLE map_geometry IS 'Geographic boundaries for maps (polygons, countries, circles)';
COMMENT ON TABLE map_reports IS 'User reports for inappropriate maps';
COMMENT ON FUNCTION calculate_map_size IS 'Calculate diagonal distance of map bounds in km for fair scoring';
COMMENT ON FUNCTION find_nearest_pano IS 'Find closest Mapillary panorama to a clicked point';
COMMENT ON FUNCTION sample_locations_from_area IS 'Generate random locations within map boundaries';
