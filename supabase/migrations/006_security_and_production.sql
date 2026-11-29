-- ============================================================================
-- Security & Production Enhancements - Part 9
-- Rate limiting, profanity filtering, image reporting
-- ============================================================================

-- ============================================================================
-- RATE LIMITING TABLES
-- ============================================================================

CREATE TABLE rate_limits (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  ip_address INET,
  action TEXT NOT NULL CHECK (action IN (
    'create_game',
    'submit_guess',
    'create_room',
    'send_chat',
    'create_map',
    'report_location'
  )),
  count INTEGER NOT NULL DEFAULT 1,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_rate_limits_user_action ON rate_limits(user_id, action, window_start);
CREATE INDEX idx_rate_limits_ip_action ON rate_limits(ip_address, action, window_start);
CREATE INDEX idx_rate_limits_window ON rate_limits(window_start);

-- Clean up old rate limit records (older than 1 hour)
CREATE OR REPLACE FUNCTION cleanup_old_rate_limits()
RETURNS INTEGER AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM rate_limits
  WHERE window_start < NOW() - INTERVAL '1 hour';
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Check rate limit
CREATE OR REPLACE FUNCTION check_rate_limit(
  p_user_id UUID,
  p_ip_address INET,
  p_action TEXT,
  p_max_per_minute INTEGER,
  p_max_per_hour INTEGER
)
RETURNS BOOLEAN AS $$
DECLARE
  v_count_minute INTEGER;
  v_count_hour INTEGER;
BEGIN
  -- Count actions in last minute (by user or IP)
  SELECT COUNT(*) INTO v_count_minute
  FROM rate_limits
  WHERE (user_id = p_user_id OR ip_address = p_ip_address)
    AND action = p_action
    AND window_start > NOW() - INTERVAL '1 minute';
  
  IF v_count_minute >= p_max_per_minute THEN
    RETURN false;
  END IF;
  
  -- Count actions in last hour
  SELECT COUNT(*) INTO v_count_hour
  FROM rate_limits
  WHERE (user_id = p_user_id OR ip_address = p_ip_address)
    AND action = p_action
    AND window_start > NOW() - INTERVAL '1 hour';
  
  IF v_count_hour >= p_max_per_hour THEN
    RETURN false;
  END IF;
  
  -- Record this action
  INSERT INTO rate_limits (user_id, ip_address, action)
  VALUES (p_user_id, p_ip_address, p_action);
  
  RETURN true;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- PROFANITY FILTER
-- Basic list - expand as needed
-- ============================================================================

CREATE TABLE profanity_words (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  word TEXT UNIQUE NOT NULL,
  severity TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Insert basic profanity list (expand this!)
INSERT INTO profanity_words (word, severity) VALUES
  ('fuck', 'high'),
  ('shit', 'medium'),
  ('damn', 'low'),
  ('ass', 'low'),
  ('bitch', 'high'),
  ('bastard', 'medium'),
  ('cunt', 'high'),
  ('dick', 'medium'),
  ('piss', 'low'),
  ('slut', 'high'),
  ('whore', 'high'),
  ('nazi', 'high'),
  ('nigger', 'high'),
  ('nigga', 'high'),
  ('fag', 'high'),
  ('faggot', 'high'),
  ('retard', 'high')
ON CONFLICT (word) DO NOTHING;

-- Check text for profanity
CREATE OR REPLACE FUNCTION contains_profanity(p_text TEXT)
RETURNS BOOLEAN AS $$
DECLARE
  v_word TEXT;
BEGIN
  -- Convert to lowercase for checking
  p_text := lower(p_text);
  
  -- Check each profanity word
  FOR v_word IN SELECT word FROM profanity_words LOOP
    IF p_text ~* ('\y' || v_word || '\y') THEN
      RETURN true;
    END IF;
  END LOOP;
  
  RETURN false;
END;
$$ LANGUAGE plpgsql STABLE;

-- Sanitize username (alphanumeric + underscore only)
CREATE OR REPLACE FUNCTION sanitize_username(p_username TEXT)
RETURNS TEXT AS $$
BEGIN
  RETURN regexp_replace(p_username, '[^a-zA-Z0-9_]', '', 'g');
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- ============================================================================
-- LOCATION REPORTING
-- Blacklist broken/inappropriate images
-- ============================================================================

CREATE TABLE location_reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  location_id UUID NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  reporter_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  reason TEXT NOT NULL CHECK (reason IN (
    'broken_image',
    'inappropriate',
    'wrong_location',
    'duplicate',
    'other'
  )),
  description TEXT CHECK (length(description) <= 500),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'dismissed', 'actioned')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_location_reports_location_id ON location_reports(location_id);
CREATE INDEX idx_location_reports_status ON location_reports(status);

-- RLS
ALTER TABLE location_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "location_reports_insert" ON location_reports
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND reporter_id = auth.uid());

CREATE POLICY "location_reports_select_own" ON location_reports
  FOR SELECT USING (reporter_id = auth.uid());

-- Auto-blacklist location after 3 reports
CREATE OR REPLACE FUNCTION check_location_blacklist()
RETURNS TRIGGER AS $$
DECLARE
  v_report_count INTEGER;
BEGIN
  -- Count reports for this location
  SELECT COUNT(*) INTO v_report_count
  FROM location_reports
  WHERE location_id = NEW.location_id
    AND status = 'pending';
  
  -- Blacklist if 3+ reports
  IF v_report_count >= 3 THEN
    UPDATE locations
    SET quality_score = 0  -- Effectively blacklists it (never sampled)
    WHERE id = NEW.location_id;
    
    -- Mark all reports as actioned
    UPDATE location_reports
    SET status = 'actioned'
    WHERE location_id = NEW.location_id
      AND status = 'pending';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_check_location_blacklist
  AFTER INSERT ON location_reports
  FOR EACH ROW
  EXECUTE FUNCTION check_location_blacklist();

-- ============================================================================
-- ENHANCED CHAT VALIDATION
-- ============================================================================

-- Update room_chat to validate on insert
CREATE OR REPLACE FUNCTION validate_chat_message()
RETURNS TRIGGER AS $$
BEGIN
  -- Check profanity
  IF contains_profanity(NEW.message) THEN
    RAISE EXCEPTION 'Message contains inappropriate content';
  END IF;
  
  -- Rate limit (10 per minute, 100 per hour)
  IF NOT check_rate_limit(NEW.user_id, '0.0.0.0'::inet, 'send_chat', 10, 100) THEN
    RAISE EXCEPTION 'Rate limit exceeded. Please slow down.';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_validate_chat_message
  BEFORE INSERT ON room_chat
  FOR EACH ROW
  EXECUTE FUNCTION validate_chat_message();

-- ============================================================================
-- USERNAME VALIDATION
-- ============================================================================

-- Update profiles to validate username
CREATE OR REPLACE FUNCTION validate_username()
RETURNS TRIGGER AS $$
BEGIN
  -- Sanitize
  NEW.username := sanitize_username(NEW.username);
  
  -- Check profanity
  IF contains_profanity(NEW.username) THEN
    RAISE EXCEPTION 'Username contains inappropriate content';
  END IF;
  
  -- Check length
  IF length(NEW.username) < 3 OR length(NEW.username) > 20 THEN
    RAISE EXCEPTION 'Username must be 3-20 characters';
  END IF;
  
  -- Cannot start with number
  IF NEW.username ~ '^\d' THEN
    RAISE EXCEPTION 'Username cannot start with a number';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_validate_username
  BEFORE INSERT OR UPDATE OF username ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION validate_username();

-- ============================================================================
-- ANALYTICS & MONITORING
-- ============================================================================

CREATE TABLE error_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  error_type TEXT NOT NULL,
  error_message TEXT,
  stack_trace TEXT,
  url TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_error_logs_created_at ON error_logs(created_at DESC);
CREATE INDEX idx_error_logs_type ON error_logs(error_type);

-- RLS
ALTER TABLE error_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "error_logs_insert" ON error_logs
  FOR INSERT WITH CHECK (true); -- Anyone can log errors

-- ============================================================================
-- SECURITY AUDIT LOG
-- ============================================================================

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  table_name TEXT,
  record_id UUID,
  old_data JSONB,
  new_data JSONB,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Get client IP (from request headers)
CREATE OR REPLACE FUNCTION get_client_ip()
RETURNS INET AS $$
BEGIN
  -- This should be populated from API middleware
  -- For now, return a default
  RETURN '0.0.0.0'::inet;
END;
$$ LANGUAGE plpgsql STABLE;

-- Log action to audit log
CREATE OR REPLACE FUNCTION log_audit(
  p_action TEXT,
  p_table_name TEXT,
  p_record_id UUID,
  p_old_data JSONB DEFAULT NULL,
  p_new_data JSONB DEFAULT NULL
)
RETURNS VOID AS $$
BEGIN
  INSERT INTO audit_logs (
    user_id,
    action,
    table_name,
    record_id,
    old_data,
    new_data,
    ip_address
  ) VALUES (
    auth.uid(),
    p_action,
    p_table_name,
    p_record_id,
    p_old_data,
    p_new_data,
    get_client_ip()
  );
END;
$$ LANGUAGE plpgsql;

COMMENT ON TABLE rate_limits IS 'Rate limiting for API actions (per IP and per user)';
COMMENT ON TABLE profanity_words IS 'Profanity filter word list';
COMMENT ON TABLE location_reports IS 'User reports for broken/inappropriate images';
COMMENT ON TABLE error_logs IS 'Client-side error tracking';
COMMENT ON TABLE audit_logs IS 'Security audit trail for sensitive actions';
COMMENT ON FUNCTION check_rate_limit IS 'Check if action is within rate limits';
COMMENT ON FUNCTION contains_profanity IS 'Check text for profanity';
COMMENT ON FUNCTION sanitize_username IS 'Remove non-alphanumeric characters from username';
