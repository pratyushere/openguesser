-- ============================================================================
-- Multiplayer Matches - Part 8
-- Synchronized gameplay with Party Mode and Duels Mode
-- ============================================================================

-- ============================================================================
-- EXTEND MATCHES TABLE
-- Add multiplayer-specific fields
-- ============================================================================

ALTER TABLE matches 
  ADD COLUMN IF NOT EXISTS match_type TEXT NOT NULL DEFAULT 'party' 
    CHECK (match_type IN ('party', 'duel', 'team', 'battle_royale')),
  ADD COLUMN IF NOT EXISTS room_id UUID REFERENCES rooms(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS current_round_number INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS round_started_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS round_ends_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'waiting' 
    CHECK (status IN ('waiting', 'in_progress', 'completed', 'abandoned'));

-- ============================================================================
-- MATCH_PLAYERS TABLE
-- Track per-player state in multiplayer matches
-- ============================================================================

CREATE TABLE IF NOT EXISTS match_players (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  
  -- Multiplayer state
  placement INTEGER, -- Final rank (1st, 2nd, 3rd...)
  total_score INTEGER NOT NULL DEFAULT 0,
  is_eliminated BOOLEAN NOT NULL DEFAULT false,
  disconnected_at TIMESTAMPTZ,
  rejoined_at TIMESTAMPTZ,
  
  -- Duel mode specific
  hp INTEGER DEFAULT 6000, -- Health points for duels
  damage_dealt INTEGER DEFAULT 0,
  damage_taken INTEGER DEFAULT 0,
  
  -- Metadata
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ,
  
  UNIQUE(match_id, user_id)
);

CREATE INDEX idx_match_players_match_id ON match_players(match_id);
CREATE INDEX idx_match_players_user_id ON match_players(user_id);

-- RLS
ALTER TABLE match_players ENABLE ROW LEVEL SECURITY;

CREATE POLICY "match_players_select_participant" ON match_players
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM match_players mp
      WHERE mp.match_id = match_players.match_id
      AND mp.user_id = auth.uid()
    )
  );

CREATE POLICY "match_players_insert" ON match_players
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- ============================================================================
-- MATCH_ROUNDS TABLE  
-- Track round state and results
-- ============================================================================

CREATE TABLE IF NOT EXISTS match_rounds (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  round_number INTEGER NOT NULL,
  location_id UUID NOT NULL REFERENCES locations(id),
  
  -- Round timing (server-authoritative)
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ends_at TIMESTAMPTZ, -- NULL for unlimited time
  ended_at TIMESTAMPTZ,
  
  -- Round results
  all_guessed BOOLEAN NOT NULL DEFAULT false,
  guess_count INTEGER NOT NULL DEFAULT 0,
  
  UNIQUE(match_id, round_number)
);

CREATE INDEX idx_match_rounds_match_id ON match_rounds(match_id);
CREATE INDEX idx_match_rounds_ended_at ON match_rounds(ended_at);

-- RLS
ALTER TABLE match_rounds ENABLE ROW LEVEL SECURITY;

CREATE POLICY "match_rounds_select_participant" ON match_rounds
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM match_players
      WHERE match_players.match_id = match_rounds.match_id
      AND match_players.user_id = auth.uid()
    )
  );

-- ============================================================================
-- MATCH_GUESSES TABLE
-- Player guesses in multiplayer rounds
-- ============================================================================

CREATE TABLE IF NOT EXISTS match_guesses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  round_id UUID NOT NULL REFERENCES match_rounds(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  
  -- Guess data
  lat DOUBLE PRECISION NOT NULL CHECK (lat >= -90 AND lat <= 90),
  lng DOUBLE PRECISION NOT NULL CHECK (lng >= -180 AND lng <= 180),
  
  -- Results (calculated by server)
  distance_km DOUBLE PRECISION NOT NULL,
  distance_meters DOUBLE PRECISION NOT NULL,
  score INTEGER NOT NULL,
  time_taken_ms INTEGER NOT NULL,
  
  -- Metadata
  guessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revealed_at TIMESTAMPTZ, -- When other players can see it
  
  UNIQUE(match_id, round_id, user_id)
);

CREATE INDEX idx_match_guesses_match_id ON match_guesses(match_id);
CREATE INDEX idx_match_guesses_round_id ON match_guesses(round_id);
CREATE INDEX idx_match_guesses_user_id ON match_guesses(user_id);

-- RLS
ALTER TABLE match_guesses ENABLE ROW LEVEL SECURITY;

-- Players can see their own guesses anytime
CREATE POLICY "match_guesses_select_own" ON match_guesses
  FOR SELECT USING (user_id = auth.uid());

-- Players can see others' guesses only after round reveal
CREATE POLICY "match_guesses_select_revealed" ON match_guesses
  FOR SELECT USING (
    revealed_at IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM match_players
      WHERE match_players.match_id = match_guesses.match_id
      AND match_players.user_id = auth.uid()
    )
  );

CREATE POLICY "match_guesses_insert_own" ON match_guesses
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL
    AND user_id = auth.uid()
  );

-- ============================================================================
-- DUEL_QUEUE TABLE
-- Matchmaking queue for 1v1 duels
-- ============================================================================

CREATE TABLE duel_queue (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  match_id UUID REFERENCES matches(id) ON DELETE SET NULL,
  
  UNIQUE(user_id)
);

CREATE INDEX idx_duel_queue_joined_at ON duel_queue(joined_at);
CREATE INDEX idx_duel_queue_unmatched ON duel_queue(match_id) WHERE match_id IS NULL;

-- RLS
ALTER TABLE duel_queue ENABLE ROW LEVEL SECURITY;

CREATE POLICY "duel_queue_select_own" ON duel_queue
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "duel_queue_insert_own" ON duel_queue
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "duel_queue_delete_own" ON duel_queue
  FOR DELETE USING (user_id = auth.uid());

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Create match from room
CREATE OR REPLACE FUNCTION create_match_from_room(p_room_id UUID)
RETURNS UUID AS $$
DECLARE
  v_room RECORD;
  v_match_id UUID;
  v_location_ids UUID[];
  v_player_id UUID;
BEGIN
  -- Get room details
  SELECT * INTO v_room FROM rooms WHERE id = p_room_id;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Room not found';
  END IF;
  
  IF v_room.status != 'waiting' THEN
    RAISE EXCEPTION 'Room is not in waiting state';
  END IF;
  
  -- Sample locations
  IF v_room.map_id IS NOT NULL THEN
    -- Use custom map locations
    SELECT array_agg(location_id ORDER BY order_index)
    INTO v_location_ids
    FROM map_locations
    WHERE map_id = v_room.map_id
    LIMIT v_room.rounds;
  ELSE
    -- Use random world locations
    SELECT array_agg(id)
    INTO v_location_ids
    FROM (
      SELECT id FROM locations
      WHERE quality_score >= 65
      ORDER BY RANDOM()
      LIMIT v_room.rounds
    ) l;
  END IF;
  
  IF array_length(v_location_ids, 1) < v_room.rounds THEN
    RAISE EXCEPTION 'Not enough locations available';
  END IF;
  
  -- Determine match type (party or duel based on player count)
  DECLARE
    v_match_type TEXT;
    v_player_count INTEGER;
  BEGIN
    SELECT COUNT(*) INTO v_player_count
    FROM room_players
    WHERE room_id = p_room_id;
    
    v_match_type := CASE 
      WHEN v_player_count = 2 THEN 'duel'
      ELSE 'party'
    END;
    
    -- Create match
    INSERT INTO matches (
      match_type,
      room_id,
      status,
      current_round_number
    ) VALUES (
      v_match_type,
      p_room_id,
      'waiting',
      1
    ) RETURNING id INTO v_match_id;
  END;
  
  -- Add players
  FOR v_player_id IN 
    SELECT user_id FROM room_players WHERE room_id = p_room_id
  LOOP
    INSERT INTO match_players (match_id, user_id, hp)
    VALUES (v_match_id, v_player_id, 6000);
  END LOOP;
  
  -- Create rounds
  FOR i IN 1..v_room.rounds LOOP
    INSERT INTO match_rounds (
      match_id,
      round_number,
      location_id
    ) VALUES (
      v_match_id,
      i,
      v_location_ids[i]
    );
  END LOOP;
  
  -- Update room
  UPDATE rooms
  SET status = 'in_progress',
      match_id = v_match_id
  WHERE id = p_room_id;
  
  RETURN v_match_id;
END;
$$ LANGUAGE plpgsql;

-- Start round (server-authoritative timing)
CREATE OR REPLACE FUNCTION start_match_round(
  p_match_id UUID,
  p_round_number INTEGER,
  p_time_limit_seconds INTEGER DEFAULT 0
)
RETURNS JSONB AS $$
DECLARE
  v_round RECORD;
  v_started_at TIMESTAMPTZ;
  v_ends_at TIMESTAMPTZ;
BEGIN
  v_started_at := NOW();
  
  IF p_time_limit_seconds > 0 THEN
    v_ends_at := v_started_at + (p_time_limit_seconds || ' seconds')::INTERVAL;
  ELSE
    v_ends_at := NULL;
  END IF;
  
  -- Update round timing
  UPDATE match_rounds
  SET started_at = v_started_at,
      ends_at = v_ends_at
  WHERE match_id = p_match_id
    AND round_number = p_round_number
  RETURNING * INTO v_round;
  
  -- Update match state
  UPDATE matches
  SET status = 'in_progress',
      current_round_number = p_round_number,
      round_started_at = v_started_at,
      round_ends_at = v_ends_at
  WHERE id = p_match_id;
  
  RETURN jsonb_build_object(
    'round_id', v_round.id,
    'round_number', v_round.round_number,
    'location_id', v_round.location_id,
    'started_at', v_started_at,
    'ends_at', v_ends_at,
    'server_time', NOW()
  );
END;
$$ LANGUAGE plpgsql;

-- End round and reveal all guesses
CREATE OR REPLACE FUNCTION end_match_round(p_match_id UUID, p_round_number INTEGER)
RETURNS JSONB AS $$
DECLARE
  v_round_id UUID;
  v_guesses JSONB;
  v_leaderboard JSONB;
BEGIN
  -- Get round ID
  SELECT id INTO v_round_id
  FROM match_rounds
  WHERE match_id = p_match_id AND round_number = p_round_number;
  
  -- Mark round as ended
  UPDATE match_rounds
  SET ended_at = NOW(),
      all_guessed = true
  WHERE id = v_round_id;
  
  -- Reveal all guesses
  UPDATE match_guesses
  SET revealed_at = NOW()
  WHERE round_id = v_round_id AND revealed_at IS NULL;
  
  -- Get all guesses with profiles
  SELECT jsonb_agg(
    jsonb_build_object(
      'user_id', mg.user_id,
      'username', p.username,
      'lat', mg.lat,
      'lng', mg.lng,
      'distance_km', mg.distance_km,
      'score', mg.score,
      'time_taken_ms', mg.time_taken_ms
    ) ORDER BY mg.score DESC
  ) INTO v_guesses
  FROM match_guesses mg
  JOIN profiles p ON p.id = mg.user_id
  WHERE mg.round_id = v_round_id;
  
  -- Update player total scores
  UPDATE match_players mp
  SET total_score = mp.total_score + COALESCE(
    (SELECT score FROM match_guesses 
     WHERE round_id = v_round_id AND user_id = mp.user_id),
    0
  )
  WHERE mp.match_id = p_match_id;
  
  -- Calculate leaderboard
  SELECT jsonb_agg(
    jsonb_build_object(
      'user_id', mp.user_id,
      'username', p.username,
      'total_score', mp.total_score,
      'hp', mp.hp,
      'is_eliminated', mp.is_eliminated,
      'rank', ROW_NUMBER() OVER (ORDER BY mp.total_score DESC)
    ) ORDER BY mp.total_score DESC
  ) INTO v_leaderboard
  FROM match_players mp
  JOIN profiles p ON p.id = mp.user_id
  WHERE mp.match_id = p_match_id;
  
  RETURN jsonb_build_object(
    'round_number', p_round_number,
    'guesses', COALESCE(v_guesses, '[]'::jsonb),
    'leaderboard', COALESCE(v_leaderboard, '[]'::jsonb),
    'ended_at', NOW()
  );
END;
$$ LANGUAGE plpgsql;

-- Process duel damage
CREATE OR REPLACE FUNCTION process_duel_damage(
  p_match_id UUID,
  p_round_number INTEGER
)
RETURNS JSONB AS $$
DECLARE
  v_players RECORD;
  v_score_diff INTEGER;
  v_damage INTEGER;
  v_multiplier NUMERIC;
  v_loser_id UUID;
  v_winner_id UUID;
BEGIN
  -- Calculate damage multiplier (1x, 1.5x, 2x, 2.5x, 3x...)
  v_multiplier := 1.0 + ((p_round_number - 1) * 0.5);
  
  -- Get both players' scores this round
  SELECT 
    mg1.user_id as player1_id,
    mg1.score as player1_score,
    mg2.user_id as player2_id,
    mg2.score as player2_score
  INTO v_players
  FROM match_guesses mg1
  JOIN match_guesses mg2 ON mg1.round_id = mg2.round_id
  WHERE mg1.match_id = p_match_id
    AND mg1.round_id = (
      SELECT id FROM match_rounds 
      WHERE match_id = p_match_id AND round_number = p_round_number
    )
    AND mg1.user_id < mg2.user_id
  LIMIT 1;
  
  -- Calculate damage
  v_score_diff := ABS(v_players.player1_score - v_players.player2_score);
  v_damage := FLOOR(v_score_diff * v_multiplier);
  
  -- Determine loser
  IF v_players.player1_score < v_players.player2_score THEN
    v_loser_id := v_players.player1_id;
    v_winner_id := v_players.player2_id;
  ELSE
    v_loser_id := v_players.player2_id;
    v_winner_id := v_players.player1_id;
  END IF;
  
  -- Apply damage
  UPDATE match_players
  SET hp = GREATEST(0, hp - v_damage),
      damage_taken = damage_taken + v_damage
  WHERE match_id = p_match_id AND user_id = v_loser_id;
  
  UPDATE match_players
  SET damage_dealt = damage_dealt + v_damage
  WHERE match_id = p_match_id AND user_id = v_winner_id;
  
  -- Check for elimination
  UPDATE match_players
  SET is_eliminated = true,
      finished_at = NOW()
  WHERE match_id = p_match_id 
    AND user_id = v_loser_id 
    AND hp <= 0;
  
  RETURN jsonb_build_object(
    'loser_id', v_loser_id,
    'winner_id', v_winner_id,
    'damage', v_damage,
    'multiplier', v_multiplier,
    'eliminated', (SELECT hp <= 0 FROM match_players WHERE user_id = v_loser_id AND match_id = p_match_id)
  );
END;
$$ LANGUAGE plpgsql;

-- Complete match
CREATE OR REPLACE FUNCTION complete_match(p_match_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_final_standings JSONB;
BEGIN
  -- Calculate final placements
  WITH ranked AS (
    SELECT 
      mp.user_id,
      mp.total_score,
      mp.hp,
      ROW_NUMBER() OVER (ORDER BY mp.total_score DESC, mp.hp DESC) as rank
    FROM match_players mp
    WHERE mp.match_id = p_match_id
  )
  UPDATE match_players mp
  SET placement = r.rank,
      finished_at = NOW()
  FROM ranked r
  WHERE mp.match_id = p_match_id AND mp.user_id = r.user_id;
  
  -- Mark match as completed
  UPDATE matches
  SET status = 'completed'
  WHERE id = p_match_id;
  
  -- Get final standings
  SELECT jsonb_agg(
    jsonb_build_object(
      'user_id', mp.user_id,
      'username', p.username,
      'placement', mp.placement,
      'total_score', mp.total_score,
      'hp', mp.hp
    ) ORDER BY mp.placement
  ) INTO v_final_standings
  FROM match_players mp
  JOIN profiles p ON p.id = mp.user_id
  WHERE mp.match_id = p_match_id;
  
  RETURN jsonb_build_object(
    'match_id', p_match_id,
    'standings', v_final_standings
  );
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- REALTIME PUBLICATION
-- ============================================================================

ALTER PUBLICATION supabase_realtime ADD TABLE matches;
ALTER PUBLICATION supabase_realtime ADD TABLE match_players;
ALTER PUBLICATION supabase_realtime ADD TABLE match_rounds;
ALTER PUBLICATION supabase_realtime ADD TABLE match_guesses;

COMMENT ON TABLE match_players IS 'Per-player state in multiplayer matches';
COMMENT ON TABLE match_rounds IS 'Round state and timing (server-authoritative)';
COMMENT ON TABLE match_guesses IS 'Player guesses (hidden until reveal)';
COMMENT ON FUNCTION create_match_from_room IS 'Create synchronized match from lobby';
COMMENT ON FUNCTION start_match_round IS 'Start round with server-authoritative timing';
COMMENT ON FUNCTION end_match_round IS 'End round and reveal all guesses';
COMMENT ON FUNCTION process_duel_damage IS 'Calculate and apply HP damage in duels';
