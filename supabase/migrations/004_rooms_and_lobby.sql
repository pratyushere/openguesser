-- ============================================================================
-- Rooms and Lobby System - Part 7
-- Real-time multiplayer lobbies with Supabase Presence
-- ============================================================================

-- ============================================================================
-- ROOMS TABLE
-- Multiplayer game lobbies
-- ============================================================================

-- Create table if not exists
CREATE TABLE IF NOT EXISTS rooms (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code TEXT UNIQUE NOT NULL, -- 6-character join code
  name TEXT NOT NULL CHECK (length(name) >= 1 AND length(name) <= 100),
  host_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  
  -- Privacy settings
  is_public BOOLEAN NOT NULL DEFAULT true,
  password_hash TEXT, -- bcrypt hash if password protected
  max_players INTEGER NOT NULL DEFAULT 10 CHECK (max_players >= 2 AND max_players <= 20),
  
  -- Game settings (chosen by host)
  map_id UUID REFERENCES maps(id) ON DELETE SET NULL,
  game_mode TEXT NOT NULL DEFAULT 'classic' CHECK (game_mode IN ('classic', 'moving', 'no-move', 'nmpz', 'country-streak')),
  rounds INTEGER NOT NULL DEFAULT 5 CHECK (rounds >= 1 AND rounds <= 20),
  time_limit INTEGER NOT NULL DEFAULT 0 CHECK (time_limit >= 0 AND time_limit <= 600),
  movement_allowed BOOLEAN NOT NULL DEFAULT true,
  pan_allowed BOOLEAN NOT NULL DEFAULT true,
  zoom_allowed BOOLEAN NOT NULL DEFAULT true,
  
  -- State
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'starting', 'in_progress', 'completed')),
  match_id UUID, -- References matches(id) - will add FK constraint after matches table exists
  
  -- Metadata
  current_players INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add columns if they don't exist (for partial migrations)
DO $$
BEGIN
  -- Add is_public column if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rooms' AND column_name = 'is_public'
  ) THEN
    ALTER TABLE rooms ADD COLUMN is_public BOOLEAN NOT NULL DEFAULT true;
  END IF;
  
  -- Add password_hash column if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rooms' AND column_name = 'password_hash'
  ) THEN
    ALTER TABLE rooms ADD COLUMN password_hash TEXT;
  END IF;
  
  -- Add max_players column if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rooms' AND column_name = 'max_players'
  ) THEN
    ALTER TABLE rooms ADD COLUMN max_players INTEGER NOT NULL DEFAULT 10 
      CHECK (max_players >= 2 AND max_players <= 20);
  END IF;
  
  -- Add game settings columns if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rooms' AND column_name = 'game_mode'
  ) THEN
    ALTER TABLE rooms ADD COLUMN game_mode TEXT NOT NULL DEFAULT 'classic' 
      CHECK (game_mode IN ('classic', 'moving', 'no-move', 'nmpz', 'country-streak'));
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rooms' AND column_name = 'rounds'
  ) THEN
    ALTER TABLE rooms ADD COLUMN rounds INTEGER NOT NULL DEFAULT 5 
      CHECK (rounds >= 1 AND rounds <= 20);
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rooms' AND column_name = 'time_limit'
  ) THEN
    ALTER TABLE rooms ADD COLUMN time_limit INTEGER NOT NULL DEFAULT 0 
      CHECK (time_limit >= 0 AND time_limit <= 600);
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rooms' AND column_name = 'movement_allowed'
  ) THEN
    ALTER TABLE rooms ADD COLUMN movement_allowed BOOLEAN NOT NULL DEFAULT true;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rooms' AND column_name = 'pan_allowed'
  ) THEN
    ALTER TABLE rooms ADD COLUMN pan_allowed BOOLEAN NOT NULL DEFAULT true;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rooms' AND column_name = 'zoom_allowed'
  ) THEN
    ALTER TABLE rooms ADD COLUMN zoom_allowed BOOLEAN NOT NULL DEFAULT true;
  END IF;
  
  -- Add status column if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rooms' AND column_name = 'status'
  ) THEN
    ALTER TABLE rooms ADD COLUMN status TEXT NOT NULL DEFAULT 'waiting' 
      CHECK (status IN ('waiting', 'starting', 'in_progress', 'completed'));
  END IF;
  
  -- Add match_id column if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rooms' AND column_name = 'match_id'
  ) THEN
    ALTER TABLE rooms ADD COLUMN match_id UUID;
  END IF;
  
  -- Add current_players column if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rooms' AND column_name = 'current_players'
  ) THEN
    ALTER TABLE rooms ADD COLUMN current_players INTEGER NOT NULL DEFAULT 1;
  END IF;
  
  -- Add timestamp columns if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rooms' AND column_name = 'created_at'
  ) THEN
    ALTER TABLE rooms ADD COLUMN created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rooms' AND column_name = 'updated_at'
  ) THEN
    ALTER TABLE rooms ADD COLUMN updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'rooms' AND column_name = 'last_activity_at'
  ) THEN
    ALTER TABLE rooms ADD COLUMN last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
  END IF;
END $$;

-- Generate unique 6-character room code
CREATE OR REPLACE FUNCTION generate_room_code()
RETURNS TEXT AS $$
DECLARE
  chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- No I, O, 0, 1
  result TEXT := '';
  i INTEGER;
BEGIN
  FOR i IN 1..6 LOOP
    result := result || substr(chars, floor(random() * length(chars) + 1)::int, 1);
  END LOOP;
  
  -- Check uniqueness
  WHILE EXISTS (SELECT 1 FROM rooms WHERE code = result) LOOP
    result := '';
    FOR i IN 1..6 LOOP
      result := result || substr(chars, floor(random() * length(chars) + 1)::int, 1);
    END LOOP;
  END LOOP;
  
  RETURN result;
END;
$$ LANGUAGE plpgsql VOLATILE;

-- Auto-generate code on insert
CREATE OR REPLACE FUNCTION set_room_code()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.code IS NULL OR NEW.code = '' THEN
    NEW.code := generate_room_code();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_set_room_code ON rooms;
CREATE TRIGGER trigger_set_room_code
  BEFORE INSERT ON rooms
  FOR EACH ROW
  EXECUTE FUNCTION set_room_code();

-- Update last_activity_at on any change
CREATE OR REPLACE FUNCTION update_room_activity()
RETURNS TRIGGER AS $$
BEGIN
  NEW.last_activity_at := NOW();
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_room_activity ON rooms;
CREATE TRIGGER trigger_update_room_activity
  BEFORE UPDATE ON rooms
  FOR EACH ROW
  EXECUTE FUNCTION update_room_activity();

-- Indexes
CREATE INDEX IF NOT EXISTS idx_rooms_code ON rooms(code);
CREATE INDEX IF NOT EXISTS idx_rooms_host_id ON rooms(host_id);
CREATE INDEX IF NOT EXISTS idx_rooms_status ON rooms(status);
CREATE INDEX IF NOT EXISTS idx_rooms_public ON rooms(is_public) WHERE is_public = true;
CREATE INDEX IF NOT EXISTS idx_rooms_last_activity ON rooms(last_activity_at);

-- RLS Policies
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;

-- Public rooms visible to all
DROP POLICY IF EXISTS "rooms_select_public" ON rooms;
CREATE POLICY "rooms_select_public" ON rooms
  FOR SELECT USING (is_public = true);

-- Members can see private rooms they're in
DROP POLICY IF EXISTS "rooms_select_member" ON rooms;
CREATE POLICY "rooms_select_member" ON rooms
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM room_players
      WHERE room_players.room_id = rooms.id
      AND room_players.user_id = auth.uid()
    )
  );

-- Authenticated users can create rooms
DROP POLICY IF EXISTS "rooms_insert" ON rooms;
CREATE POLICY "rooms_insert" ON rooms
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL 
    AND host_id = auth.uid()
  );

-- Only host can update room settings
DROP POLICY IF EXISTS "rooms_update_host" ON rooms;
CREATE POLICY "rooms_update_host" ON rooms
  FOR UPDATE USING (host_id = auth.uid())
  WITH CHECK (host_id = auth.uid());

-- Only host can delete room
DROP POLICY IF EXISTS "rooms_delete_host" ON rooms;
CREATE POLICY "rooms_delete_host" ON rooms
  FOR DELETE USING (host_id = auth.uid());

-- ============================================================================
-- ROOM_PLAYERS TABLE
-- Players in a room (live membership)
-- ============================================================================

CREATE TABLE IF NOT EXISTS room_players (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  
  -- State
  is_ready BOOLEAN NOT NULL DEFAULT false,
  is_host BOOLEAN NOT NULL DEFAULT false,
  
  -- Metadata
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  UNIQUE(room_id, user_id)
);

-- Add columns if they don't exist (for partial migrations)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'room_players' AND column_name = 'is_ready'
  ) THEN
    ALTER TABLE room_players ADD COLUMN is_ready BOOLEAN NOT NULL DEFAULT false;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'room_players' AND column_name = 'is_host'
  ) THEN
    ALTER TABLE room_players ADD COLUMN is_host BOOLEAN NOT NULL DEFAULT false;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'room_players' AND column_name = 'joined_at'
  ) THEN
    ALTER TABLE room_players ADD COLUMN joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'room_players' AND column_name = 'last_seen_at'
  ) THEN
    ALTER TABLE room_players ADD COLUMN last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
  END IF;
END $$;

-- Update player count on insert/delete
CREATE OR REPLACE FUNCTION update_room_player_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE rooms 
    SET current_players = current_players + 1,
        last_activity_at = NOW()
    WHERE id = NEW.room_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE rooms 
    SET current_players = GREATEST(0, current_players - 1),
        last_activity_at = NOW()
    WHERE id = OLD.room_id;
  END IF;
  
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_room_player_count ON room_players;
CREATE TRIGGER trigger_update_room_player_count
  AFTER INSERT OR DELETE ON room_players
  FOR EACH ROW
  EXECUTE FUNCTION update_room_player_count();

-- Transfer host if current host leaves
CREATE OR REPLACE FUNCTION handle_host_leaving()
RETURNS TRIGGER AS $$
DECLARE
  v_room_id UUID;
  v_was_host BOOLEAN;
  v_new_host_id UUID;
BEGIN
  v_room_id := OLD.room_id;
  v_was_host := OLD.is_host;
  
  -- Only if leaving player was host
  IF v_was_host THEN
    -- Find next player to be host (oldest member)
    SELECT user_id INTO v_new_host_id
    FROM room_players
    WHERE room_id = v_room_id
    ORDER BY joined_at ASC
    LIMIT 1;
    
    IF v_new_host_id IS NOT NULL THEN
      -- Transfer host
      UPDATE room_players
      SET is_host = true
      WHERE room_id = v_room_id AND user_id = v_new_host_id;
      
      UPDATE rooms
      SET host_id = v_new_host_id
      WHERE id = v_room_id;
    ELSE
      -- No players left, room will be auto-deleted by cleanup function
      NULL;
    END IF;
  END IF;
  
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_handle_host_leaving ON room_players;
CREATE TRIGGER trigger_handle_host_leaving
  BEFORE DELETE ON room_players
  FOR EACH ROW
  EXECUTE FUNCTION handle_host_leaving();

-- Indexes
CREATE INDEX IF NOT EXISTS idx_room_players_room_id ON room_players(room_id);
CREATE INDEX IF NOT EXISTS idx_room_players_user_id ON room_players(user_id);
CREATE INDEX IF NOT EXISTS idx_room_players_last_seen ON room_players(last_seen_at);

-- RLS Policies
ALTER TABLE room_players ENABLE ROW LEVEL SECURITY;

-- Players can see members of public rooms
DROP POLICY IF EXISTS "room_players_select_public" ON room_players;
CREATE POLICY "room_players_select_public" ON room_players
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM rooms
      WHERE rooms.id = room_players.room_id
      AND rooms.is_public = true
    )
  );

-- Players can see members of private rooms they're in
DROP POLICY IF EXISTS "room_players_select_member" ON room_players;
CREATE POLICY "room_players_select_member" ON room_players
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM room_players rp
      WHERE rp.room_id = room_players.room_id
      AND rp.user_id = auth.uid()
    )
  );

-- Players can join rooms
DROP POLICY IF EXISTS "room_players_insert" ON room_players;
CREATE POLICY "room_players_insert" ON room_players
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL
    AND user_id = auth.uid()
    -- Check room capacity
    AND EXISTS (
      SELECT 1 FROM rooms r
      WHERE r.id = room_id
      AND r.current_players < r.max_players
      AND r.status = 'waiting'
    )
  );

-- Players can update their own ready status
DROP POLICY IF EXISTS "room_players_update_own" ON room_players;
CREATE POLICY "room_players_update_own" ON room_players
  FOR UPDATE USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Players can leave (delete themselves)
DROP POLICY IF EXISTS "room_players_delete_own" ON room_players;
CREATE POLICY "room_players_delete_own" ON room_players
  FOR DELETE USING (user_id = auth.uid());

-- Host can kick players
DROP POLICY IF EXISTS "room_players_delete_host" ON room_players;
CREATE POLICY "room_players_delete_host" ON room_players
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM rooms
      WHERE rooms.id = room_players.room_id
      AND rooms.host_id = auth.uid()
    )
  );

-- ============================================================================
-- ROOM_CHAT TABLE
-- Lobby chat messages
-- ============================================================================

CREATE TABLE IF NOT EXISTS room_chat (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  message TEXT NOT NULL CHECK (length(message) >= 1 AND length(message) <= 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add columns if they don't exist (for partial migrations)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'room_chat' AND column_name = 'message'
  ) THEN
    ALTER TABLE room_chat ADD COLUMN message TEXT NOT NULL CHECK (length(message) >= 1 AND length(message) <= 500);
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'room_chat' AND column_name = 'created_at'
  ) THEN
    ALTER TABLE room_chat ADD COLUMN created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
  END IF;
END $$;

-- Auto-delete old messages (keep last 100 per room)
CREATE OR REPLACE FUNCTION cleanup_old_chat_messages()
RETURNS TRIGGER AS $$
BEGIN
  DELETE FROM room_chat
  WHERE room_id = NEW.room_id
  AND id NOT IN (
    SELECT id FROM room_chat
    WHERE room_id = NEW.room_id
    ORDER BY created_at DESC
    LIMIT 100
  );
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_cleanup_old_chat ON room_chat;
CREATE TRIGGER trigger_cleanup_old_chat
  AFTER INSERT ON room_chat
  FOR EACH ROW
  EXECUTE FUNCTION cleanup_old_chat_messages();

-- Indexes
CREATE INDEX IF NOT EXISTS idx_room_chat_room_id ON room_chat(room_id, created_at DESC);

-- RLS Policies
ALTER TABLE room_chat ENABLE ROW LEVEL SECURITY;

-- Members can read chat in public rooms
DROP POLICY IF EXISTS "room_chat_select_public" ON room_chat;
CREATE POLICY "room_chat_select_public" ON room_chat
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM rooms
      WHERE rooms.id = room_chat.room_id
      AND rooms.is_public = true
    )
  );

-- Members can read chat in private rooms they're in
DROP POLICY IF EXISTS "room_chat_select_member" ON room_chat;
CREATE POLICY "room_chat_select_member" ON room_chat
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM room_players
      WHERE room_players.room_id = room_chat.room_id
      AND room_players.user_id = auth.uid()
    )
  );

-- Members can send chat messages
DROP POLICY IF EXISTS "room_chat_insert_member" ON room_chat;
CREATE POLICY "room_chat_insert_member" ON room_chat
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL
    AND user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM room_players
      WHERE room_players.room_id = room_chat.room_id
      AND room_players.user_id = auth.uid()
    )
  );

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Check if user can join room (capacity, password, banned, etc.)
CREATE OR REPLACE FUNCTION can_join_room(
  p_room_id UUID,
  p_user_id UUID,
  p_password TEXT DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
  v_room RECORD;
  v_is_member BOOLEAN;
BEGIN
  -- Get room info
  SELECT * INTO v_room
  FROM rooms
  WHERE id = p_room_id;
  
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  
  -- Check if already a member
  SELECT EXISTS (
    SELECT 1 FROM room_players
    WHERE room_id = p_room_id AND user_id = p_user_id
  ) INTO v_is_member;
  
  IF v_is_member THEN
    RETURN true; -- Already in
  END IF;
  
  -- Check room status
  IF v_room.status != 'waiting' THEN
    RETURN false;
  END IF;
  
  -- Check capacity
  IF v_room.current_players >= v_room.max_players THEN
    RETURN false;
  END IF;
  
  -- Check password (if set)
  IF v_room.password_hash IS NOT NULL THEN
    IF p_password IS NULL THEN
      RETURN false;
    END IF;
    
    -- Verify password with crypt
    IF v_room.password_hash != crypt(p_password, v_room.password_hash) THEN
      RETURN false;
    END IF;
  END IF;
  
  RETURN true;
END;
$$ LANGUAGE plpgsql STABLE;

-- Get room with player details
CREATE OR REPLACE FUNCTION get_room_details(p_room_id UUID)
RETURNS TABLE (
  room_data JSONB,
  players JSONB,
  chat_messages JSONB
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    to_jsonb(r.*) as room_data,
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', rp.id,
            'user_id', rp.user_id,
            'is_ready', rp.is_ready,
            'is_host', rp.is_host,
            'joined_at', rp.joined_at,
            'profile', jsonb_build_object(
              'username', p.username,
              'avatar_url', p.avatar_url
            )
          )
        )
        FROM room_players rp
        JOIN profiles p ON p.id = rp.user_id
        WHERE rp.room_id = r.id
        ORDER BY rp.joined_at ASC
      ),
      '[]'::jsonb
    ) as players,
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', rc.id,
            'user_id', rc.user_id,
            'message', rc.message,
            'created_at', rc.created_at,
            'username', p.username
          )
          ORDER BY rc.created_at DESC
        )
        FROM (
          SELECT * FROM room_chat
          WHERE room_id = r.id
          ORDER BY created_at DESC
          LIMIT 50
        ) rc
        JOIN profiles p ON p.id = rc.user_id
      ),
      '[]'::jsonb
    ) as chat_messages
  FROM rooms r
  WHERE r.id = p_room_id;
END;
$$ LANGUAGE plpgsql STABLE;

-- Cleanup idle/empty rooms
CREATE OR REPLACE FUNCTION cleanup_inactive_rooms()
RETURNS INTEGER AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  -- Delete rooms that are:
  -- 1. Empty (no players)
  -- 2. OR idle for 30+ minutes in waiting state
  DELETE FROM rooms
  WHERE
    current_players = 0
    OR (
      status = 'waiting'
      AND last_activity_at < NOW() - INTERVAL '30 minutes'
    );
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- REALTIME PUBLICATION
-- Enable Supabase Realtime for lobby updates
-- ============================================================================

-- Enable Realtime for tables
ALTER PUBLICATION supabase_realtime ADD TABLE rooms;
ALTER PUBLICATION supabase_realtime ADD TABLE room_players;
ALTER PUBLICATION supabase_realtime ADD TABLE room_chat;

-- ============================================================================
-- VIEWS
-- ============================================================================

-- Public rooms browser view
CREATE OR REPLACE VIEW public_rooms_list AS
SELECT
  r.id,
  r.code,
  r.name,
  r.host_id,
  r.max_players,
  r.current_players,
  r.game_mode,
  r.rounds,
  r.time_limit,
  r.status,
  r.created_at,
  p.username as host_username,
  p.avatar_url as host_avatar_url,
  m.name as map_name
FROM rooms r
JOIN profiles p ON p.id = r.host_id
LEFT JOIN maps m ON m.id = r.map_id
WHERE r.is_public = true
  AND r.status = 'waiting'
  AND r.current_players < r.max_players
ORDER BY r.created_at DESC;

COMMENT ON TABLE rooms IS 'Multiplayer game lobbies with real-time presence';
COMMENT ON TABLE room_players IS 'Live membership and ready states for room players';
COMMENT ON TABLE room_chat IS 'Lobby chat messages (auto-pruned to last 100 per room)';
COMMENT ON FUNCTION generate_room_code IS 'Generate unique 6-character join code (no ambiguous chars)';
COMMENT ON FUNCTION can_join_room IS 'Check if user can join room (capacity, password, status)';
COMMENT ON FUNCTION cleanup_inactive_rooms IS 'Delete empty or idle rooms (run via cron)';
