/**
 * Verification script for gap closure requirements
 * Run with: npx tsx scripts/verify-gaps-closed.ts
 */

import { existsSync } from 'fs';
import { join } from 'path';

const checks = {
  '1. Streaks Mode': [
    'src/lib/geo/country-resolver.ts exists',
    'src/lib/geo/country-resolver.test.ts exists',
    'supabase/migrations/007_streaks_and_pin_cosmetics.sql exists',
    'src/types/game.ts contains "streaks"',
  ],
  '2. Round Replay': [
    'src/components/RoundReplay.tsx exists',
  ],
  '3. Pin Cosmetics': [
    'src/components/PinCustomizer.tsx exists',
    'src/types/game.ts contains PinColor',
    'supabase/migrations/007_streaks_and_pin_cosmetics.sql exists',
  ],
  '4. Dark Mode': [
    'src/lib/theme.ts exists',
    'src/lib/theme.test.ts exists',
    'src/components/ThemeProvider.tsx exists',
    'src/components/ThemeToggle.tsx exists',
    'src/components/ThemeScript.tsx exists',
    'src/app/globals.css contains ".light"',
  ],
  '5. Map Tiles': [
    'DEPLOYMENT.md contains "Configure Map Tiles"',
  ],
  '6. Mapillary Tokens': [
    '.env.example contains "MAPILLARY_SERVER_TOKEN"',
  ],
  '7. Dependency Conflict': [
    'package.json contains "^15.1.0"',
  ],
  '8. README Cleanup': [
    'README.md contains "[TODO:"',
    'README.md contains "Free Tier Limits"',
    'README.md does not contain "--legacy-peer-deps"',
  ],
};

const root = process.cwd();
let totalChecks = 0;
let passedChecks = 0;

console.log('🔍 Verifying Gap Closure Requirements\n');
console.log('='.repeat(60));

for (const [category, requirements] of Object.entries(checks)) {
  console.log(`\n${category}`);
  console.log('-'.repeat(60));

  for (const requirement of requirements) {
    totalChecks++;
    const [description, assertion] = requirement.split(' exists') as [string, string | undefined];
    const [file, ...rest] = description.split(' contains ');
    
    let passed = false;
    
    if (assertion === '') {
      // File existence check
      const filePath = join(root, file);
      passed = existsSync(filePath);
      console.log(passed ? '  ✅' : '  ❌', requirement);
    } else if (rest.length > 0) {
      // File content check
      const filePath = join(root, file);
      const searchTerm = rest.join(' contains ');
      
      if (existsSync(filePath)) {
        const content = require('fs').readFileSync(filePath, 'utf-8');
        passed = content.includes(searchTerm.replace(/"/g, ''));
        console.log(passed ? '  ✅' : '  ❌', requirement);
      } else {
        console.log('  ❌', requirement, '(file not found)');
      }
    }
    
    if (passed) passedChecks++;
  }
}

console.log('\n' + '='.repeat(60));
console.log(`\n📊 Results: ${passedChecks}/${totalChecks} checks passed`);

if (passedChecks === totalChecks) {
  console.log('\n✅ ALL REQUIREMENTS MET! 🎉');
  console.log('\nNext steps:');
  console.log('  1. Run: npx supabase db push');
  console.log('  2. See: INTEGRATION_GUIDE.md');
  console.log('  3. Update README placeholders');
  process.exit(0);
} else {
  console.log('\n⚠️  Some checks failed. See above for details.');
  process.exit(1);
}
