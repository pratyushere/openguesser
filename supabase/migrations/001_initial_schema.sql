-- ============================================================================
-- OpenGuessr Database Schema - Complete Foundation
-- ============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis"; -- For geographic calculations



-- ============================================================================
-- PROFILES TABLE
-- Extends auth.users with game-specific data
-- ============================================================================

CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL CHECK (length(username) >= 3 AND length(username) <= 20),
  display_name TEXT CHECK (length(display_name) <= 50),
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  -- Stats
  total_games INTEGER NOT NULL DEFAULT 0,
  total_score BIGINT NOT NULL DEFAULT 0,
  best_game_score INTEGER NOT NULL DEFAULT 0,
  perfect_rounds INTEGER NOT NULL DEFAULT 0,
  longest_country_streak INTEGER NOT NULL DEFAULT 0,
  current_daily_streak INTEGER NOT NULL DEFAULT 0,
  longest_daily_streak INTEGER NOT NULL DEFAULT 0,
  last_daily_challenge_date DATE,
  
  -- Preferences
  default_settings JSONB NOT NULL DEFAULT '{"rounds": 5, "timeLimit": 0, "movementAllowed": true, "panAllowed": true, "zoomAllowed": true}'::jsonb,
  pin_style JSONB NOT NULL DEFAULT '{"color": "#22c55e", "icon": "default"}'::jsonb
);

-- RLS: Users can read all profiles, but only update their own
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles_select_all" ON profiles
  FOR SELECT USING (true);

CREATE POLICY "profiles_insert_own" ON profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles_update_own" ON profiles
  FOR UPDATE USING (auth.uid() = id);

-- Index for username lookups
CREATE INDEX idx_profiles_username ON profiles(username);

-- ============================================================================
-- LOCATIONS TABLE
-- Pre-validated Mapillary imagery locations
-- ============================================================================

CREATE TABLE locations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  mapillary_image_id TEXT UNIQUE NOT NULL,
  lat DOUBLE PRECISION NOT NULL CHECK (lat >= -90 AND lat <= 90),
  lng DOUBLE PRECISION NOT NULL CHECK (lng >= -180 AND lng <= 180),
  country_code TEXT, -- ISO 2-letter code
  heading DOUBLE PRECISION CHECK (heading >= 0 AND heading < 360),
  is_pano BOOLEAN NOT NULL DEFAULT false,
  quality_score INTEGER CHECK (quality_score >= 0 AND quality_score <= 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS: Anyone can read locations (they're pre-validated public data)
ALTER TABLE locations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "locations_select_all" ON locations
  FOR SELECT USING (true);

-- Indexes
CREATE INDEX idx_locations_mapillary_id ON locations(mapillary_image_id);
CREATE INDEX idx_locations_country ON locations(country_code);
CREATE INDEX idx_locations_quality ON locations(quality_score DESC);

-- ============================================================================
-- MAPS TABLE
-- Custom location collections (user-created or system)
-- ============================================================================

CREATE TABLE maps (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID REFERENCES profiles(id) ON DELETE CASCADE, -- NULL = system map
  name TEXT NOT NULL CHECK (length(name) >= 1 AND length(name) <= 100),
  description TEXT CHECK (length(description) <= 500),
  is_public BOOLEAN NOT NULL DEFAULT false,
  bounds JSONB, -- {"minLat": -90, "maxLat": 90, "minLng": -180, "maxLng": 180}
  play_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS: Anyone can read public maps, owners can manage their own
ALTER TABLE maps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "maps_select_public" ON maps
  FOR SELECT USING (is_public = true OR owner_id = auth.uid());

CREATE POLICY "maps_insert_own" ON maps
  FOR INSERT WITH CHECK (owner_id = auth.uid());

CREATE POLICY "maps_update_own" ON maps
  FOR UPDATE USING (owner_id = auth.uid());

CREATE POLICY "maps_delete_own" ON maps
  FOR DELETE USING (owner_id = auth.uid());

-- Indexes
CREATE INDEX idx_maps_owner ON maps(owner_id) WHERE owner_id IS NOT NULL;
CREATE INDEX idx_maps_public ON maps(is_public) WHERE is_public = true;

-- ============================================================================
-- MAP_LOCATIONS TABLE
-- Junction table: maps <-> locations
-- ============================================================================

CREATE TABLE map_locations (
  map_id UUID NOT NULL REFERENCES maps(id) ON DELETE CASCADE,
  location_id UUID NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  display_order INTEGER, -- Optional ordering within map
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (map_id, location_id)
);

-- RLS: Inherits visibility from maps
ALTER TABLE map_locations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "map_locations_select_via_map" ON map_locations
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM maps
      WHERE maps.id = map_locations.map_id
        AND (maps.is_public = true OR maps.owner_id = auth.uid())
    )
  );

CREATE POLICY "map_locations_insert_own_map" ON map_locations
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM maps
      WHERE maps.id = map_locations.map_id
        AND maps.owner_id = auth.uid()
    )
  );

CREATE POLICY "map_locations_delete_own_map" ON map_locations
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM maps
      WHERE maps.id = map_locations.map_id
        AND maps.owner_id = auth.uid()
    )
  );

-- Indexes
CREATE INDEX idx_map_locations_map ON map_locations(map_id);
CREATE INDEX idx_map_locations_location ON map_locations(location_id);

-- ============================================================================
-- GAMES TABLE
-- Individual game sessions
-- ============================================================================

CREATE TABLE games (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE SET NULL, -- NULL = anonymous
  map_id UUID REFERENCES maps(id) ON DELETE SET NULL,
  mode TEXT NOT NULL CHECK (mode IN ('classic', 'moving', 'no-move', 'nmpz', 'country-streak')),
  settings JSONB NOT NULL,
  
  -- State
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'abandoned')),
  current_round INTEGER NOT NULL DEFAULT 1,
  
  -- Results
  total_score INTEGER NOT NULL DEFAULT 0,
  country_streak INTEGER NOT NULL DEFAULT 0, -- For streak mode
  max_country_streak INTEGER NOT NULL DEFAULT 0,
  
  -- Challenge/Daily tracking
  challenge_link_code TEXT,
  is_daily_challenge BOOLEAN NOT NULL DEFAULT false,
  daily_challenge_date DATE,
  
  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

-- RLS: Users can read their own games, anonymous games have no user_id
ALTER TABLE games ENABLE ROW LEVEL SECURITY;

CREATE POLICY "games_select_own" ON games
  FOR SELECT USING (user_id = auth.uid() OR user_id IS NULL);

CREATE POLICY "games_insert_authenticated" ON games
  FOR INSERT WITH CHECK (user_id = auth.uid() OR user_id IS NULL);

CREATE POLICY "games_update_own" ON games
  FOR UPDATE USING (user_id = auth.uid() OR user_id IS NULL);

-- Indexes
CREATE INDEX idx_games_user ON games(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_games_status ON games(status);
CREATE INDEX idx_games_created_at ON games(created_at DESC);

-- ============================================================================
-- ROUNDS TABLE
-- Individual rounds within a game
-- ============================================================================

CREATE TABLE rounds (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  round_number INTEGER NOT NULL,
  location_id UUID NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  
  -- Time tracking
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ends_at TIMESTAMPTZ, -- For time-limited rounds
  
  UNIQUE(game_id, round_number)
);

-- RLS: Inherits visibility from games
ALTER TABLE rounds ENABLE ROW LEVEL SECURITY;

CREATE POLICY "rounds_select_via_game" ON rounds
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM games
      WHERE games.id = rounds.game_id
        AND (games.user_id = auth.uid() OR games.user_id IS NULL)
    )
  );

CREATE POLICY "rounds_insert_via_game" ON rounds
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM games
      WHERE games.id = rounds.game_id
        AND (games.user_id = auth.uid() OR games.user_id IS NULL)
    )
  );

CREATE POLICY "rounds_update_via_game" ON rounds
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM games
      WHERE games.id = rounds.game_id
        AND (games.user_id = auth.uid() OR games.user_id IS NULL)
    )
  );

-- Indexes
CREATE INDEX idx_rounds_game ON rounds(game_id);
CREATE INDEX idx_rounds_game_number ON rounds(game_id, round_number);
CREATE INDEX idx_rounds_location ON rounds(location_id);

-- ============================================================================
-- GUESSES TABLE
-- Player guesses for rounds
-- ============================================================================

CREATE TABLE guesses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  round_id UUID NOT NULL REFERENCES rounds(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  
  -- Guess coordinates
  lat DOUBLE PRECISION NOT NULL CHECK (lat >= -90 AND lat <= 90),
  lng DOUBLE PRECISION NOT NULL CHECK (lng >= -180 AND lng <= 180),
  
  -- Results (computed server-side, never trusted from client)
  distance_km DOUBLE PRECISION NOT NULL,
  score INTEGER NOT NULL CHECK (score >= 0 AND score <= 5000),
  time_taken_ms INTEGER NOT NULL CHECK (time_taken_ms >= 0),
  
  -- Timestamp
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS: Users can read guesses for their own games
ALTER TABLE guesses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "guesses_select_own_game" ON guesses
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM rounds r
      JOIN games g ON g.id = r.game_id
      WHERE r.id = guesses.round_id
        AND (g.user_id = auth.uid() OR g.user_id IS NULL)
    )
  );

CREATE POLICY "guesses_insert_own_game" ON guesses
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM rounds r
      JOIN games g ON g.id = r.game_id
      WHERE r.id = guesses.round_id
        AND (g.user_id = auth.uid() OR g.user_id IS NULL)
    )
  );

-- Indexes
CREATE INDEX idx_guesses_round ON guesses(round_id);
CREATE INDEX idx_guesses_user ON guesses(user_id) WHERE user_id IS NOT NULL;

-- ============================================================================
-- ROOMS TABLE
-- Multiplayer game rooms
-- ============================================================================

CREATE TABLE rooms (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code TEXT UNIQUE NOT NULL, -- 6-character join code
  host_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(name) >= 1 AND length(name) <= 100),
  
  -- Settings
  settings JSONB NOT NULL,
  map_id UUID REFERENCES maps(id) ON DELETE SET NULL,
  max_players INTEGER NOT NULL DEFAULT 10 CHECK (max_players >= 2 AND max_players <= 50),
  
  -- State
  state TEXT NOT NULL DEFAULT 'lobby' CHECK (state IN ('lobby', 'in_game', 'round_results', 'final_results')),
  current_round INTEGER NOT NULL DEFAULT 0,
  
  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  
  -- Auto-cleanup
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours')
);

-- RLS: Anyone with the code can read; only host can update
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "rooms_select_all" ON rooms
  FOR SELECT USING (true);

CREATE POLICY "rooms_insert_authenticated" ON rooms
  FOR INSERT WITH CHECK (host_id = auth.uid());

CREATE POLICY "rooms_update_host" ON rooms
  FOR UPDATE USING (host_id = auth.uid());

CREATE POLICY "rooms_delete_host" ON rooms
  FOR DELETE USING (host_id = auth.uid());

-- Indexes
CREATE INDEX idx_rooms_code ON rooms(code);
CREATE INDEX idx_rooms_host ON rooms(host_id);
CREATE INDEX idx_rooms_expires ON rooms(expires_at);

-- ============================================================================
-- ROOM PLAYERS TABLE
-- Players in multiplayer rooms
-- ============================================================================

CREATE TABLE room_players (
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_ready BOOLEAN NOT NULL DEFAULT false,
  score INTEGER NOT NULL DEFAULT 0,
  
  PRIMARY KEY (room_id, user_id)
);

-- RLS: Anyone in the room can read; users can manage their own entry
ALTER TABLE room_players ENABLE ROW LEVEL SECURITY;

CREATE POLICY "room_players_select_in_room" ON room_players
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM rooms WHERE rooms.id = room_players.room_id
    )
  );

CREATE POLICY "room_players_insert_own" ON room_players
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "room_players_update_own" ON room_players
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "room_players_delete_own" ON room_players
  FOR DELETE USING (user_id = auth.uid());

-- Indexes
CREATE INDEX idx_room_players_user ON room_players(user_id);

-- ============================================================================
-- ROOM ROUNDS TABLE
-- Shared rounds for multiplayer games
-- ============================================================================

CREATE TABLE room_rounds (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  round_number INTEGER NOT NULL,
  location_id UUID NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  
  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revealed_at TIMESTAMPTZ,
  
  UNIQUE(room_id, round_number)
);

-- RLS: Inherits from rooms
ALTER TABLE room_rounds ENABLE ROW LEVEL SECURITY;

CREATE POLICY "room_rounds_select_in_room" ON room_rounds
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM rooms WHERE rooms.id = room_rounds.room_id)
  );

CREATE POLICY "room_rounds_insert_host" ON room_rounds
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM rooms
      WHERE rooms.id = room_rounds.room_id AND rooms.host_id = auth.uid()
    )
  );

-- Indexes
CREATE INDEX idx_room_rounds_room ON room_rounds(room_id);
CREATE INDEX idx_room_rounds_location ON room_rounds(location_id);

-- ============================================================================
-- ROOM GUESSES TABLE
-- Individual player guesses in multiplayer rounds (references guesses table)
-- ============================================================================

-- Note: For multiplayer, we reuse the guesses table structure
-- This placeholder table is for future multiplayer-specific features

-- ============================================================================
-- MATCHES TABLE
-- Completed multiplayer matches (Part 8)
-- ============================================================================

CREATE TABLE matches (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_id UUID REFERENCES rooms(id) ON DELETE SET NULL,
  mode TEXT NOT NULL,
  settings JSONB NOT NULL,
  winner_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  
  -- Timestamps
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

-- RLS: Anyone can read completed matches
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "matches_select_all" ON matches
  FOR SELECT USING (true);

-- Indexes
CREATE INDEX idx_matches_room ON matches(room_id);
CREATE INDEX idx_matches_winner ON matches(winner_id);
CREATE INDEX idx_matches_completed ON matches(completed_at DESC);

-- ============================================================================
-- FUNCTIONS & TRIGGERS
-- ============================================================================

-- Update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_maps_updated_at BEFORE UPDATE ON maps
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();



-- ============================================================================
-- DAILY CHALLENGES TABLE
-- Pre-generated daily challenges with specific locations
-- ============================================================================

CREATE TABLE daily_challenges (
  date DATE PRIMARY KEY,
  location_ids UUID[] NOT NULL, -- Array of 5 location IDs
  seed TEXT NOT NULL, -- Random seed for reproducibility
  play_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS: Anyone can read daily challenges
ALTER TABLE daily_challenges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "daily_challenges_select_all" ON daily_challenges
  FOR SELECT USING (true);

-- Index
CREATE INDEX idx_daily_challenges_date ON daily_challenges(date DESC);

-- ============================================================================
-- CHALLENGE LINKS TABLE
-- Shareable custom challenge links (identical games for everyone)
-- ============================================================================

CREATE TABLE challenge_links (
  code TEXT PRIMARY KEY CHECK (length(code) = 6), -- 6-character code (uppercase alphanumeric)
  creator_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  game_settings JSONB NOT NULL,
  location_ids UUID[] NOT NULL,
  play_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ
);

-- RLS: Anyone can read challenge links
ALTER TABLE challenge_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "challenge_links_select_all" ON challenge_links
  FOR SELECT USING (true);

CREATE POLICY "challenge_links_insert_authenticated" ON challenge_links
  FOR INSERT WITH CHECK (creator_id = auth.uid() OR creator_id IS NULL);

-- Indexes
CREATE INDEX idx_challenge_links_creator ON challenge_links(creator_id) WHERE creator_id IS NOT NULL;
CREATE INDEX idx_challenge_links_created ON challenge_links(created_at DESC);

-- ============================================================================
-- CHALLENGE LEADERBOARD TABLE
-- Scores for challenge links and daily challenges
-- ============================================================================

CREATE TABLE challenge_leaderboard (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  challenge_code TEXT, -- References challenge_links.code OR 'daily-YYYY-MM-DD'
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  game_id UUID REFERENCES games(id) ON DELETE CASCADE,
  score INTEGER NOT NULL,
  time_taken_ms INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  UNIQUE(challenge_code, user_id) -- One entry per user per challenge
);

-- RLS: Anyone can read leaderboards
ALTER TABLE challenge_leaderboard ENABLE ROW LEVEL SECURITY;

CREATE POLICY "challenge_leaderboard_select_all" ON challenge_leaderboard
  FOR SELECT USING (true);

CREATE POLICY "challenge_leaderboard_insert_own" ON challenge_leaderboard
  FOR INSERT WITH CHECK (user_id = auth.uid() OR user_id IS NULL);

-- Indexes
CREATE INDEX idx_challenge_leaderboard_code ON challenge_leaderboard(challenge_code);
CREATE INDEX idx_challenge_leaderboard_score ON challenge_leaderboard(challenge_code, score DESC);

-- ============================================================================
-- GAME STATS TABLE
-- Detailed per-country, per-mode statistics
-- ============================================================================

CREATE TABLE game_stats (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  country_code TEXT,
  mode TEXT NOT NULL,
  
  -- Aggregated stats
  games_played INTEGER NOT NULL DEFAULT 0,
  rounds_played INTEGER NOT NULL DEFAULT 0,
  total_score INTEGER NOT NULL DEFAULT 0,
  perfect_guesses INTEGER NOT NULL DEFAULT 0,
  average_distance_km DOUBLE PRECISION,
  
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  UNIQUE(user_id, country_code, mode)
);

-- RLS: Users can only see their own stats
ALTER TABLE game_stats ENABLE ROW LEVEL SECURITY;

CREATE POLICY "game_stats_select_own" ON game_stats
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "game_stats_insert_own" ON game_stats
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "game_stats_update_own" ON game_stats
  FOR UPDATE USING (user_id = auth.uid());

-- Indexes
CREATE INDEX idx_game_stats_user ON game_stats(user_id);
CREATE INDEX idx_game_stats_user_mode ON game_stats(user_id, mode);

-- ============================================================================
-- INDEXES FOR PERFORMANCE
-- ============================================================================

-- Additional composite indexes for common queries
CREATE INDEX idx_games_user_completed ON games(user_id, completed_at DESC) WHERE status = 'completed';
CREATE INDEX idx_maps_owner_public ON maps(owner_id, is_public);
