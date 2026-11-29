-- ============================================================================
-- OpenGuessr Seed Data
-- ============================================================================

-- Insert default "World" map (system-owned, public)
INSERT INTO maps (id, owner_id, name, description, is_public, bounds)
VALUES (
  'a0000000-0000-0000-0000-000000000001'::uuid,
  NULL, -- System map
  'World',
  'Explore street views from around the globe. Unlimited free plays with diverse locations spanning all continents.',
  true,
  '{"minLat": -60, "maxLat": 70, "minLng": -180, "maxLng": 180}'::jsonb
);

-- Note: Actual locations will be dynamically generated and cached
-- by the location service when games are created.
-- This seed only creates the map container.

COMMENT ON TABLE maps IS 'The "World" map (id: a0000000-0000-0000-0000-000000000001) is the default public map';
