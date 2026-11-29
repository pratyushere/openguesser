# Rooms & Lobby System - Testing Guide

## Quick Start

### 1. Run Migration
```bash
npx supabase db reset
```

### 2. Start Dev Server
```bash
npm run dev
```

### 3. Open Two Browsers

**Browser 1 (Alice - Host):**
```
http://localhost:3000/rooms
```

**Browser 2 (Bob - Member):**
```
http://localhost:3000/rooms
```

---

## Test Scenario: Create, Join, Chat, Ready, Kick

### Browser 1 (Alice)

#### Step 1: Create Room
1. Click "Create Room"
2. Enter name: "Test Room"
3. Leave as Public
4. Set Max Players: 4
5. Click "Create Room"
6. ✅ You're redirected to `/room/ABC123` (or similar code)

#### Step 2: Verify Lobby
1. ✅ See your username in player list
2. ✅ Crown icon next to your name (you're host)
3. ✅ "Not Ready" badge
4. ✅ Code displayed: `ABC123`
5. ✅ Game settings shown (Classic, 5 rounds, etc.)

#### Step 3: Wait for Bob
1. Copy the room code (e.g., `ABC123`)
2. Send code to Browser 2
3. Wait for Bob to join...

#### Step 4: Chat
1. Type in chat: "Hi Bob!"
2. Press Enter
3. ✅ Message appears in chat with your username

#### Step 5: See Bob Join
1. ✅ Bob appears in player list
2. ✅ Bob has no crown
3. ✅ Bob shows "Not Ready"
4. ✅ Player count updates: 2/4

#### Step 6: See Bob's Messages
1. ✅ Bob's chat messages appear in real-time

#### Step 7: Kick Bob
1. Hover over Bob's player card
2. Click the kick button (UserMinus icon)
3. ✅ Bob disappears from player list
4. ✅ Player count: 1/4

---

### Browser 2 (Bob)

#### Step 1: Join Room
1. Click "Join by Code"
2. Enter code from Alice: `ABC123`
3. Click "Join Room"
4. ✅ Redirected to `/room/ABC123`

#### Step 2: Verify Lobby
1. ✅ See Alice in player list with crown
2. ✅ See yourself in player list (no crown)
3. ✅ "Not Ready" badge on yourself
4. ✅ Alice's "Hi Bob!" message in chat

#### Step 3: Chat
1. Type: "Hey Alice!"
2. Press Enter
3. ✅ Your message appears

#### Step 4: Ready Up
1. Click "Ready Up" button
2. ✅ Button changes to "Not Ready"
3. ✅ Your badge changes to "Ready"
4. ✅ Alice sees your ready status update

#### Step 5: Get Kicked
1. Alice kicks you...
2. ✅ Redirected back to `/rooms`

---

## Test Scenario: Host Transfer

### Browser 1 (Alice)

#### Step 1: Create Room (as above)
1. Create "Transfer Test" room
2. Note the code

### Browser 2 (Bob)

#### Step 2: Join
1. Join via code
2. Ready up

### Browser 1 (Alice)

#### Step 3: Leave
1. Click "Leave Room"
2. ✅ Redirected to `/rooms`

### Browser 2 (Bob)

#### Step 4: Verify Host Transfer
1. ✅ Crown icon appears next to your name
2. ✅ You're now the host
3. ✅ "Start Game" button appears (host only)
4. ✅ Settings edit button appears (host only)

---

## Test Scenario: Password Protected Room

### Browser 1 (Alice)

#### Step 1: Create Private Room
1. Click "Create Room"
2. Name: "Private Room"
3. Toggle "Public Room" OFF
4. Enter password: `test123`
5. Click "Create Room"

### Browser 2 (Bob)

#### Step 2: Join with Wrong Password
1. Click "Join by Code"
2. Enter Alice's code
3. Enter password: `wrong`
4. Click "Join Room"
5. ✅ Error: "Invalid password"

#### Step 3: Join with Correct Password
1. Try again
2. Enter password: `test123`
3. Click "Join Room"
4. ✅ Successfully joined

---

## Test Scenario: Start Game (Partial - No Gameplay Yet)

### Browser 1 (Alice - Host)

#### Step 1: Create Room
1. Create room with 2 max players

### Browser 2 (Bob)

#### Step 2: Join
1. Join room

### Browser 1 (Alice)

#### Step 3: Try to Start (Not Ready)
1. ✅ "Start Game" button is DISABLED
2. ✅ Shows: "Need 2 more ready"

#### Step 4: Ready Up
1. Click "Ready Up"
2. ✅ Button enabled, now shows: "Need 1 more ready"

### Browser 2 (Bob)

#### Step 5: Ready Up
1. Click "Ready Up"

### Browser 1 (Alice)

#### Step 6: Start Game
1. ✅ "Start Game" button now ENABLED
2. Click "Start Game"
3. 🚧 **TODO (Part 8)**: Create match and start gameplay

---

## Test Scenario: Public Rooms Browser

### Browser 1 (Alice)

#### Step 1: Create Public Room
1. Create room, leave as Public
2. Note it appears in list at `/rooms`

### Browser 2 (Bob)

#### Step 2: Browse Rooms
1. Navigate to `/rooms`
2. ✅ See Alice's room in list
3. ✅ Shows: name, code, host, player count, settings
4. Click "Join" button
5. ✅ Auto-join without code entry

---

## Test Scenario: Realtime Updates

### Browser 1 (Alice)

1. Create room

### Browser 2 (Bob)

2. Join room

### Browser 1 (Alice)

3. Type chat message
4. Ready up
5. Change room name (if host edit implemented)

### Browser 2 (Bob)

**All changes appear instantly without refresh:**
- ✅ Chat messages
- ✅ Ready status updates
- ✅ Player joins/leaves
- ✅ Settings changes (if edited)

---

## Cleanup Test

### Manual Cleanup Test

#### Step 1: Create Abandoned Room
1. Create room in Browser 1
2. Close browser (don't leave properly)

#### Step 2: Wait 30+ Minutes
3. Run cleanup function:
```bash
npx supabase functions invoke cleanup-rooms
```

#### Step 3: Verify
4. ✅ Room deleted from database
5. ✅ Function returns `{ deletedCount: 1 }`

---

## Edge Cases to Test

### 1. **Full Room**
- Create room with max 2 players
- Two players join
- Third player tries to join
- ✅ Error: "Cannot join room (full)"

### 2. **Join In-Progress Game**
- Create room, start game (future)
- Another player tries to join
- ✅ Error: "Cannot join room (already started)"

### 3. **Last Player Leaves**
- Create room
- Host leaves
- ✅ Room auto-deleted

### 4. **Kick Yourself**
- Try to kick yourself as host
- ✅ Error: "Cannot kick yourself"

### 5. **Non-Host Kick**
- Bob tries to kick Alice
- ✅ RLS policy blocks (403 Forbidden)

### 6. **Non-Host Edit Settings**
- Bob tries to change rounds
- ✅ RLS policy blocks (403 Forbidden)

### 7. **Chat Spam**
- Send 150+ messages
- ✅ Only last 100 kept (auto-pruned)

---

## Database Verification

### Check Room Created
```sql
SELECT * FROM rooms WHERE code = 'ABC123';
```

### Check Players
```sql
SELECT * FROM room_players WHERE room_id = '<room_id>';
```

### Check Chat
```sql
SELECT * FROM room_chat WHERE room_id = '<room_id>';
```

### Check Host Transfer
```sql
-- After Alice leaves, verify Bob is host
SELECT is_host FROM room_players 
WHERE room_id = '<room_id>' AND user_id = '<bob_id>';
-- Should return: true
```

---

## Common Issues

### Issue: "Room not found"
**Cause**: Code expired or room deleted
**Fix**: Create new room

### Issue: Realtime not working
**Cause**: Realtime not enabled in Supabase
**Fix**: 
1. Go to Supabase Dashboard
2. Database → Replication
3. Enable for `rooms`, `room_players`, `room_chat`

### Issue: Password doesn't work
**Cause**: Missing `pgcrypto` extension
**Fix**: 
```sql
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
```

### Issue: Can't kick players
**Cause**: RLS policy issue
**Fix**: Verify you're the host
```sql
SELECT host_id FROM rooms WHERE code = 'ABC123';
```

---

## Success Criteria ✅

After completing all tests above, you should have verified:

- [x] Create room (public and private)
- [x] Join room by code
- [x] Password protection works
- [x] Player list updates in real-time
- [x] Chat messages appear in real-time
- [x] Ready/unready toggle works
- [x] Host can kick players
- [x] Host transfer on leave
- [x] Leave room works
- [x] Public rooms browser works
- [x] Quick join from browser works
- [x] Start game button enables correctly
- [x] RLS prevents unauthorized actions
- [x] Cleanup function deletes idle rooms

---

## Next: Part 8

Once all tests pass, you're ready for **Part 8: Gameplay Sync**!

This will add:
- Match creation from room
- Synchronized rounds (all players see same location)
- Live guess markers
- Synchronized timer
- Multiplayer scoring
- Spectator mode (optional)
