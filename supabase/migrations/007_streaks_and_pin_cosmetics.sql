-- ============================================================================
-- Migration 007: Streaks Mode & Pin Cosmetics
-- ============================================================================

-- Add streak tracking to profiles
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS longest_country_streak INTEGER NOT NULL DEFAULT 0;

-- Update pin_style column to support new pin cosmetics
-- New format: {"color": "green", "style": "default"}
-- Color options: green, blue, red, yellow, purple, pink, orange, cyan
-- Style options: default, circle, star, diamond, square, heart

-- Add constraint for valid pin colors and styles
ALTER TABLE profiles
  DROP CONSTRAINT IF EXISTS profiles_pin_style_check;

ALTER TABLE profiles
  ADD CONSTRAINT profiles_pin_style_check
  CHECK (
    pin_style::jsonb ? 'color' AND
    pin_style::jsonb ? 'style' AND
    pin_style->>'color' IN ('green', 'blue', 'red', 'yellow', 'purple', 'pink', 'orange', 'cyan') AND
    pin_style->>'style' IN ('default', 'circle', 'star', 'diamond', 'square', 'heart')
  );

-- Update existing profiles to new pin format
UPDATE profiles
SET pin_style = '{"color": "green", "style": "default"}'::jsonb
WHERE NOT (pin_style::jsonb ? 'color' AND pin_style::jsonb ? 'style');

-- Add mode column to games table if not exists
-- Note: This requires checking if the games table exists first
DO $$
BEGIN
  IF EXISTS (
    SELECT FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name = 'games'
  ) THEN
    -- Add mode column if it doesn't exist
    IF NOT EXISTS (
      SELECT FROM information_schema.columns 
      WHERE table_schema = 'public' 
      AND table_name = 'games' 
      AND column_name = 'mode'
    ) THEN
      ALTER TABLE games
        ADD COLUMN mode TEXT NOT NULL DEFAULT 'classic'
        CHECK (mode IN ('classic', 'moving', 'no-move', 'nmpz', 'streaks'));
    END IF;

    -- Add streak columns to games table for streaks mode
    IF NOT EXISTS (
      SELECT FROM information_schema.columns 
      WHERE table_schema = 'public' 
      AND table_name = 'games' 
      AND column_name = 'current_streak'
    ) THEN
      ALTER TABLE games
        ADD COLUMN current_streak INTEGER DEFAULT 0,
        ADD COLUMN ended_by_wrong_guess BOOLEAN DEFAULT false;
    END IF;
  END IF;
END$$;

-- Add country_guessed to rounds table for streaks mode
DO $$
BEGIN
  IF EXISTS (
    SELECT FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name = 'rounds'
  ) THEN
    IF NOT EXISTS (
      SELECT FROM information_schema.columns 
      WHERE table_schema = 'public' 
      AND table_name = 'rounds' 
      AND column_name = 'guessed_country'
    ) THEN
      ALTER TABLE rounds
        ADD COLUMN guessed_country TEXT,  -- ISO 2-letter code from clicked point
        ADD COLUMN actual_country TEXT;   -- ISO 2-letter code from location
    END IF;
  END IF;
END$$;

-- Add country_correct to guesses table for streaks mode
DO $$
BEGIN
  IF EXISTS (
    SELECT FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name = 'guesses'
  ) THEN
    IF NOT EXISTS (
      SELECT FROM information_schema.columns 
      WHERE table_schema = 'public' 
      AND table_name = 'guesses' 
      AND column_name = 'country_correct'
    ) THEN
      ALTER TABLE guesses
        ADD COLUMN country_correct BOOLEAN;  -- NULL for non-streak modes
    END IF;
  END IF;
END$$;

-- Create index for streak leaderboards
CREATE INDEX IF NOT EXISTS idx_profiles_longest_country_streak 
  ON profiles(longest_country_streak DESC);

-- Function to update profile streak after game
CREATE OR REPLACE FUNCTION update_profile_country_streak()
RETURNS TRIGGER AS $$
BEGIN
  -- Only update for streaks mode
  IF NEW.mode = 'streaks' AND NEW.state = 'completed' THEN
    UPDATE profiles
    SET 
      longest_country_streak = GREATEST(longest_country_streak, NEW.current_streak),
      updated_at = NOW()
    WHERE id = NEW.user_id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update streak
DROP TRIGGER IF EXISTS trigger_update_profile_country_streak ON games;
CREATE TRIGGER trigger_update_profile_country_streak
  AFTER UPDATE ON games
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION update_profile_country_streak();

-- Comments
COMMENT ON COLUMN profiles.longest_country_streak IS 'Highest country streak achieved (streaks mode)';
COMMENT ON COLUMN profiles.pin_style IS 'Pin appearance preferences: {"color": "green", "style": "default"}';
COMMENT ON COLUMN games.mode IS 'Game mode: classic, moving, no-move, nmpz, or streaks';
COMMENT ON COLUMN games.current_streak IS 'Current streak count (streaks mode only)';
COMMENT ON COLUMN games.ended_by_wrong_guess IS 'Whether game ended due to wrong country guess (streaks mode)';
COMMENT ON COLUMN rounds.guessed_country IS 'Guessed country ISO code (streaks mode)';
COMMENT ON COLUMN rounds.actual_country IS 'Actual country ISO code (streaks mode)';
COMMENT ON COLUMN guesses.country_correct IS 'Whether country guess was correct (streaks mode only)';
