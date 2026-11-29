# Integration Guide

Quick reference for integrating the new features into your OpenGuessr app.

## 1. Dark Mode Integration

### Step 1: Add ThemeScript to Layout

```tsx
// src/app/layout.tsx
import { ThemeScript } from '@/components/ThemeScript';
import { ThemeProvider } from '@/components/ThemeProvider';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body>
        <ThemeProvider>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
```

### Step 2: Add Theme Toggle to Navbar

```tsx
// src/components/Navbar.tsx (or wherever your nav lives)
import { ThemeToggle } from '@/components/ThemeToggle';

export function Navbar() {
  return (
    <nav>
      {/* ...existing nav items... */}
      <ThemeToggle />
    </nav>
  );
}
```

That's it! Dark mode is now functional.

## 2. Pin Customizer Integration

### Add to Settings/Profile Page

```tsx
// src/app/settings/page.tsx (or profile page)
import { PinCustomizer } from '@/components/PinCustomizer';
import { useState } from 'react';

export default function SettingsPage() {
  const [pinColor, setPinColor] = useState<PinColor>('green');
  const [pinStyle, setPinStyle] = useState<PinStyle>('default');

  const handleSave = async () => {
    // Update profile via API
    const response = await fetch('/api/profiles/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pin_style: { color: pinColor, style: pinStyle }
      })
    });
  };

  return (
    <div>
      <h2>Pin Preferences</h2>
      <PinCustomizer
        selectedColor={pinColor}
        selectedStyle={pinStyle}
        onColorChange={setPinColor}
        onStyleChange={setPinStyle}
      />
      <button onClick={handleSave}>Save Changes</button>
    </div>
  );
}
```

## 3. Round Replay Integration

### Add to Game History Page

```tsx
// src/app/games/[id]/history/page.tsx
import { RoundReplay } from '@/components/RoundReplay';

export default function GameHistoryPage({ params }: { params: { id: string } }) {
  // Fetch game data with rounds and guesses
  const game = await fetchGame(params.id);
  
  return (
    <div>
      {game.rounds.map((round, index) => {
        const guess = round.guess;
        
        return (
          <div key={round.id}>
            <h3>Round {index + 1}</h3>
            <RoundReplay
              actualLocation={round.location}
              guessLocation={guess}
              distanceMeters={guess.distance_meters}
              score={guess.score}
              timeTakenMs={guess.time_taken_ms}
              pinColor={userProfile.pin_style.color}
              pinStyle={userProfile.pin_style.style}
              className="h-96 w-full"
            />
          </div>
        );
      })}
    </div>
  );
}
```

## 4. Streaks Mode Integration

### Step 1: Add to Game Settings Modal

```tsx
// src/components/game-settings-modal.tsx
import { GameMode } from '@/types/game';

// In your mode selector:
const modes: GameMode[] = [
  'classic',
  'moving',
  'no-move',
  'nmpz',
  'streaks'  // Add this
];

// When rendering options:
{mode === 'streaks' && (
  <p className="text-sm text-muted-foreground">
    Click anywhere on the map to guess the country. 
    Correct guesses continue your streak!
  </p>
)}
```

### Step 2: Create Streaks Game API

```tsx
// src/app/api/games/create-streaks/route.ts
import { createClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  // Create streaks game
  const { data: game, error } = await supabase
    .from('games')
    .insert({
      user_id: user?.id,
      mode: 'streaks',
      current_streak: 0,
      state: 'in_progress'
    })
    .select()
    .single();

  return Response.json({ game });
}
```

### Step 3: Add Country Guess Handler

```tsx
// src/app/api/games/[id]/guess-country/route.ts
import { checkCountryGuess } from '@/lib/geo/country-resolver';
import { createClient } from '@/lib/supabase/server';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const { guessLat, guessLng } = await request.json();
  
  // Get current round
  const { data: round } = await supabase
    .from('rounds')
    .select('*, location:locations(*)')
    .eq('game_id', id)
    .order('round_number', { ascending: false })
    .limit(1)
    .single();

  // Check country match
  const result = await checkCountryGuess(
    { lat: guessLat, lng: guessLng },
    { lat: round.location.lat, lng: round.location.lng }
  );

  // Update round
  await supabase
    .from('rounds')
    .update({
      guessed_country: result.guessedCountry,
      actual_country: result.actualCountry
    })
    .eq('id', round.id);

  // If wrong, end game
  if (!result.correct) {
    await supabase
      .from('games')
      .update({
        state: 'completed',
        ended_by_wrong_guess: true
      })
      .eq('id', id);
  } else {
    // Increment streak
    await supabase
      .from('games')
      .update({
        current_streak: round.game.current_streak + 1
      })
      .eq('id', id);
  }

  return Response.json({
    correct: result.correct,
    actualCountry: result.actualCountryName,
    streak: result.correct ? round.game.current_streak + 1 : round.game.current_streak
  });
}
```

### Step 4: Display Streak in Game UI

```tsx
// In your game page component
{gameMode === 'streaks' && (
  <div className="absolute top-4 right-4 bg-card/90 backdrop-blur-sm border border-border rounded-lg p-3">
    <div className="text-center">
      <div className="text-2xl font-bold">{currentStreak}</div>
      <div className="text-xs text-muted-foreground">Current Streak</div>
    </div>
    <div className="text-center mt-2">
      <div className="text-sm font-semibold text-primary">{bestStreak}</div>
      <div className="text-xs text-muted-foreground">Personal Best</div>
    </div>
  </div>
)}
```

## 5. Using Pin Preferences in Maps

### Apply User's Pin Color

```tsx
// When creating map markers
import { PIN_COLOR_VALUES } from '@/types/game';

const userPinColor = PIN_COLOR_VALUES[userProfile.pin_style.color];

// MapLibre marker
new maplibregl.Marker({ color: userPinColor })
  .setLngLat([lng, lat])
  .addTo(map);
```

## 6. Database Migration

Before using new features, run the migration:

```bash
# Option 1: Via Supabase CLI
npx supabase db push

# Option 2: Manual in SQL Editor
# Run the contents of:
# supabase/migrations/007_streaks_and_pin_cosmetics.sql
```

## 7. Environment Variables

### Update .env.local

```bash
# Add server-side Mapillary token
MAPILLARY_SERVER_TOKEN=your-server-token

# Keep existing client token
NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN=your-client-token

# Configure map tiles for production
NEXT_PUBLIC_MAP_TILE_URL=https://api.maptiler.com/maps/streets/{z}/{x}/{y}.png?key=YOUR_KEY
```

### Update Seed Script

```ts
// scripts/seed-locations.ts
// Change Mapillary API calls to use server token:

const mapillaryToken = process.env.MAPILLARY_SERVER_TOKEN || 
                      process.env.NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN;
```

## Testing Checklist

After integration:

- [ ] Dark mode toggle works
- [ ] Theme persists across page loads
- [ ] No flash on initial page load
- [ ] Pin colors appear in settings
- [ ] Pin color saves to profile
- [ ] Chosen pin color shows in game
- [ ] Round replay displays correctly
- [ ] Streaks mode creates game
- [ ] Country guess validates correctly
- [ ] Wrong guess ends streaks game
- [ ] Streak counter updates
- [ ] Personal best updates after game

## Troubleshooting

### Theme Not Applying
- Ensure `<ThemeScript />` is in `<head>`
- Check that `<ThemeProvider>` wraps app
- Verify `globals.css` has both light and dark variables

### Pin Colors Not Showing
- Check profile has `pin_style` column
- Run migration 007 if column missing
- Verify Zod schema matches database format

### Country Resolution Failing
- Ensure Natural Earth data is in `public/data/`
- Check turf.js is installed
- Verify coordinates are valid (lat/lng not swapped)

### Streaks Mode Not Working
- Run migration 007 to add `mode` column
- Update game-settings-modal.tsx mode type
- Check API route is created for country guessing

## Need Help?

See [CHANGES.md](./CHANGES.md) for detailed implementation notes.
See [IMPLEMENTATION_SUMMARY.md](./IMPLEMENTATION_SUMMARY.md) for status overview.
See [DEPLOYMENT.md](./DEPLOYMENT.md) for production configuration.
