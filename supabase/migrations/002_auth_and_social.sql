-- ============================================================================
-- Auth, Profiles, Social Features, and Guest Migration
-- ============================================================================

-- ============================================================================
-- FRIENDS SYSTEM
-- ============================================================================

CREATE TABLE friendships (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  friend_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'declined', 'blocked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  -- Prevent duplicate friendships and self-friending
  CHECK (user_id != friend_id),
  UNIQUE(user_id, friend_id)
);

-- RLS: Users can manage their own friendships
ALTER TABLE friendships ENABLE ROW LEVEL SECURITY;

CREATE POLICY "friendships_select_own" ON friendships
  FOR SELECT USING (user_id = auth.uid() OR friend_id = auth.uid());

CREATE POLICY "friendships_insert_own" ON friendships
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "friendships_update_own" ON friendships
  FOR UPDATE USING (user_id = auth.uid() OR friend_id = auth.uid());

CREATE POLICY "friendships_delete_own" ON friendships
  FOR DELETE USING (user_id = auth.uid() OR friend_id = auth.uid());

-- Indexes
CREATE INDEX idx_friendships_user ON friendships(user_id);
CREATE INDEX idx_friendships_friend ON friendships(friend_id);
CREATE INDEX idx_friendships_status ON friendships(status);

-- ============================================================================
-- BADGES SYSTEM
-- ============================================================================

CREATE TABLE badges (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code TEXT UNIQUE NOT NULL, -- e.g., 'first_win', 'perfect_round', 'globe_trotter'
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  icon TEXT, -- Emoji or icon name
  rarity TEXT CHECK (rarity IN ('common', 'rare', 'epic', 'legendary')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS: Anyone can view badges
ALTER TABLE badges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "badges_select_all" ON badges
  FOR SELECT USING (true);

CREATE TABLE user_badges (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  badge_id UUID NOT NULL REFERENCES badges(id) ON DELETE CASCADE,
  earned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  UNIQUE(user_id, badge_id)
);

-- RLS: Users can view their own badges, others can view earned badges
ALTER TABLE user_badges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user_badges_select_all" ON user_badges
  FOR SELECT USING (true);

CREATE POLICY "user_badges_insert_system" ON user_badges
  FOR INSERT WITH CHECK (false); -- Only via triggers/functions

-- Indexes
CREATE INDEX idx_user_badges_user ON user_badges(user_id);
CREATE INDEX idx_user_badges_earned ON user_badges(earned_at DESC);

-- ============================================================================
-- GUEST SESSIONS (for anonymous play tracking)
-- ============================================================================

CREATE TABLE guest_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_token TEXT UNIQUE NOT NULL, -- Client-generated UUID
  migrated_to_user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS: Anyone can read their own session
ALTER TABLE guest_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "guest_sessions_select_all" ON guest_sessions
  FOR SELECT USING (true);

CREATE POLICY "guest_sessions_insert_all" ON guest_sessions
  FOR INSERT WITH CHECK (true);

CREATE POLICY "guest_sessions_update_all" ON guest_sessions
  FOR UPDATE USING (true);

-- Index
CREATE INDEX idx_guest_sessions_token ON guest_sessions(session_token);
CREATE INDEX idx_guest_sessions_last_activity ON guest_sessions(last_activity_at);

-- Link games to guest sessions
ALTER TABLE games ADD COLUMN guest_session_id UUID REFERENCES guest_sessions(id) ON DELETE SET NULL;
CREATE INDEX idx_games_guest_session ON games(guest_session_id) WHERE guest_session_id IS NOT NULL;

-- ============================================================================
-- LEADERBOARD VIEWS
-- ============================================================================

-- Global all-time leaderboard
CREATE VIEW leaderboard_global AS
SELECT 
  p.id,
  p.username,
  p.avatar_url,
  p.total_score,
  p.total_games,
  p.best_game_score,
  CASE 
    WHEN p.total_games > 0 THEN p.total_score::float / p.total_games
    ELSE 0
  END as average_score,
  p.perfect_rounds,
  p.longest_country_streak,
  RANK() OVER (ORDER BY p.total_score DESC) as rank
FROM profiles p
WHERE p.total_games > 0
ORDER BY p.total_score DESC;

-- Weekly leaderboard (games from last 7 days)
CREATE VIEW leaderboard_weekly AS
SELECT 
  p.id,
  p.username,
  p.avatar_url,
  COUNT(g.id) as games_played,
  SUM(g.total_score) as total_score,
  MAX(g.total_score) as best_score,
  RANK() OVER (ORDER BY SUM(g.total_score) DESC) as rank
FROM profiles p
JOIN games g ON g.user_id = p.id
WHERE g.status = 'completed'
  AND g.created_at >= NOW() - INTERVAL '7 days'
GROUP BY p.id, p.username, p.avatar_url
HAVING COUNT(g.id) > 0
ORDER BY total_score DESC;

-- Daily leaderboard
CREATE VIEW leaderboard_daily AS
SELECT 
  p.id,
  p.username,
  p.avatar_url,
  COUNT(g.id) as games_played,
  SUM(g.total_score) as total_score,
  MAX(g.total_score) as best_score,
  RANK() OVER (ORDER BY SUM(g.total_score) DESC) as rank
FROM profiles p
JOIN games g ON g.user_id = p.id
WHERE g.status = 'completed'
  AND g.created_at >= CURRENT_DATE
GROUP BY p.id, p.username, p.avatar_url
HAVING COUNT(g.id) > 0
ORDER BY total_score DESC;

-- ============================================================================
-- FUNCTIONS & TRIGGERS
-- ============================================================================

-- Function to migrate guest games to user account
CREATE OR REPLACE FUNCTION migrate_guest_games(
  p_guest_session_token TEXT,
  p_user_id UUID
)
RETURNS INTEGER AS $$
DECLARE
  v_session_id UUID;
  v_migrated_count INTEGER;
BEGIN
  -- Find guest session
  SELECT id INTO v_session_id
  FROM guest_sessions
  WHERE session_token = p_guest_session_token
    AND migrated_to_user_id IS NULL;
  
  IF v_session_id IS NULL THEN
    RETURN 0;
  END IF;
  
  -- Migrate games
  UPDATE games
  SET user_id = p_user_id,
      guest_session_id = NULL
  WHERE guest_session_id = v_session_id;
  
  GET DIAGNOSTICS v_migrated_count = ROW_COUNT;
  
  -- Migrate guesses (update user_id)
  UPDATE guesses
  SET user_id = p_user_id
  WHERE user_id IS NULL
    AND round_id IN (
      SELECT r.id FROM rounds r
      JOIN games g ON g.id = r.game_id
      WHERE g.user_id = p_user_id
        AND g.guest_session_id = v_session_id
    );
  
  -- Mark session as migrated
  UPDATE guest_sessions
  SET migrated_to_user_id = p_user_id
  WHERE id = v_session_id;
  
  -- Recalculate user stats
  PERFORM update_user_stats(p_user_id);
  
  RETURN v_migrated_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to update user stats (called after games)
CREATE OR REPLACE FUNCTION update_user_stats(p_user_id UUID)
RETURNS VOID AS $$
DECLARE
  v_total_games INTEGER;
  v_total_score BIGINT;
  v_best_score INTEGER;
  v_perfect_rounds INTEGER;
BEGIN
  -- Aggregate game stats
  SELECT 
    COUNT(*),
    COALESCE(SUM(total_score), 0),
    COALESCE(MAX(total_score), 0)
  INTO v_total_games, v_total_score, v_best_score
  FROM games
  WHERE user_id = p_user_id
    AND status = 'completed';
  
  -- Count perfect rounds (5000 score)
  SELECT COUNT(*)
  INTO v_perfect_rounds
  FROM guesses gu
  JOIN rounds r ON r.id = gu.round_id
  JOIN games g ON g.id = r.game_id
  WHERE g.user_id = p_user_id
    AND gu.score = 5000;
  
  -- Update profile
  UPDATE profiles
  SET 
    total_games = v_total_games,
    total_score = v_total_score,
    best_game_score = v_best_score,
    perfect_rounds = v_perfect_rounds,
    updated_at = NOW()
  WHERE id = p_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to auto-update stats after game completion
CREATE OR REPLACE FUNCTION trigger_update_user_stats()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'completed' AND OLD.status != 'completed' THEN
    PERFORM update_user_stats(NEW.user_id);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_stats_on_game_complete
  AFTER UPDATE OF status ON games
  FOR EACH ROW
  WHEN (NEW.user_id IS NOT NULL)
  EXECUTE FUNCTION trigger_update_user_stats();

-- Function to check and award badges (trigger version)
CREATE OR REPLACE FUNCTION check_and_award_badges()
RETURNS TRIGGER AS $$
DECLARE
  v_badge_id UUID;
  v_profile profiles%ROWTYPE;
BEGIN
  SELECT * INTO v_profile FROM profiles WHERE id = NEW.id;
  
  -- First Win badge
  IF v_profile.total_games >= 1 THEN
    SELECT id INTO v_badge_id FROM badges WHERE code = 'first_win' LIMIT 1;
    IF v_badge_id IS NOT NULL THEN
      INSERT INTO user_badges (user_id, badge_id)
      VALUES (NEW.id, v_badge_id)
      ON CONFLICT (user_id, badge_id) DO NOTHING;
    END IF;
  END IF;
  
  -- Perfect Round badge
  IF v_profile.perfect_rounds >= 1 THEN
    SELECT id INTO v_badge_id FROM badges WHERE code = 'perfect_round' LIMIT 1;
    IF v_badge_id IS NOT NULL THEN
      INSERT INTO user_badges (user_id, badge_id)
      VALUES (NEW.id, v_badge_id)
      ON CONFLICT (user_id, badge_id) DO NOTHING;
    END IF;
  END IF;
  
  -- High Roller badge (100+ games)
  IF v_profile.total_games >= 100 THEN
    SELECT id INTO v_badge_id FROM badges WHERE code = 'high_roller' LIMIT 1;
    IF v_badge_id IS NOT NULL THEN
      INSERT INTO user_badges (user_id, badge_id)
      VALUES (NEW.id, v_badge_id)
      ON CONFLICT (user_id, badge_id) DO NOTHING;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to check badges after stats update
CREATE TRIGGER check_badges_after_stats
  AFTER UPDATE OF total_games, perfect_rounds ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION check_and_award_badges();

-- Function to delete user account and all data
CREATE OR REPLACE FUNCTION delete_user_account(p_user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  -- Delete in correct order (respects foreign keys)
  DELETE FROM user_badges WHERE user_id = p_user_id;
  DELETE FROM friendships WHERE user_id = p_user_id OR friend_id = p_user_id;
  DELETE FROM game_stats WHERE user_id = p_user_id;
  DELETE FROM challenge_leaderboard WHERE user_id = p_user_id;
  DELETE FROM guesses WHERE user_id = p_user_id;
  
  -- Games will cascade delete rounds and guesses
  DELETE FROM games WHERE user_id = p_user_id;
  
  -- Delete profile (cascades to auth.users via trigger)
  DELETE FROM profiles WHERE id = p_user_id;
  
  -- Delete auth user
  DELETE FROM auth.users WHERE id = p_user_id;
  
  RETURN TRUE;
EXCEPTION
  WHEN OTHERS THEN
    RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- SEED INITIAL BADGES
-- ============================================================================

INSERT INTO badges (code, name, description, icon, rarity) VALUES
  ('first_win', 'First Steps', 'Complete your first game', '🎯', 'common'),
  ('perfect_round', 'Perfection', 'Get a perfect 5000 score on a round', '💯', 'rare'),
  ('high_roller', 'High Roller', 'Play 100 games', '🎲', 'epic'),
  ('globe_trotter', 'Globe Trotter', 'Play locations in all continents', '🌍', 'epic'),
  ('country_master', 'Country Master', '10-streak in Country Streak mode', '🏆', 'rare'),
  ('speed_demon', 'Speed Demon', 'Complete a game in under 2 minutes', '⚡', 'rare'),
  ('daily_grind', 'Daily Grind', '7-day daily challenge streak', '📅', 'legendary'),
  ('social_butterfly', 'Social Butterfly', 'Have 10 friends', '🦋', 'common')
ON CONFLICT (code) DO NOTHING;
