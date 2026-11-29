// Load environment variables FIRST before any imports
import { config } from "dotenv";
import { resolve } from "path";
config({ path: resolve(process.cwd(), ".env.local") });

/**
 * Location Seeding Script
 * 
 * Generates a diverse pool of playable locations by:
 * 1. Sampling random points inside country polygons
 * 2. Finding quality Mapillary panoramas near each point
 * 3. Validating and deduplicating locations
 * 4. Storing in the database with quality scores
 * 
 * Usage:
 *   npm run seed                  # Seed 5000 locations (default)
 *   npm run seed -- --target 10000  # Seed 10000 locations
 *   npm run seed -- --country US    # Seed only US locations
 *   npm run seed -- --resume        # Resume from last checkpoint
 */

import { createClient } from "@supabase/supabase-js";
import {
  loadCountries,
  randomPointInPolygon,
  calculatePolygonArea,
  haversineDistance,
  type CountryFeature,
} from "../src/lib/geo/bounds";
import {
  findBestImageNearPoint,
  calculateImageQuality,
  getImageCoordinates,
  type MapillaryImage,
} from "../src/lib/mapillary";
import fs from "fs/promises";

// Configuration
const DEFAULT_TARGET = 5000;
const MIN_LOCATIONS_PER_COUNTRY = 10;
const MAX_LOCATIONS_PER_COUNTRY = 500;
const DEDUP_DISTANCE_METERS = 200; // Reject locations within 200m of existing
const MAPILLARY_RATE_LIMIT_MS = 200; // 200ms between API calls = 5 req/sec
const CHECKPOINT_INTERVAL = 50; // Save progress every 50 locations
const PROGRESS_FILE = ".seed-progress.json";

// Quality filtering
const MIN_QUALITY_SCORE = 65;
const REQUIRE_PANORAMA = true;
const MAX_IMAGE_AGE_YEARS = 5;

interface SeedProgress {
  totalTarget: number;
  locationsAdded: number;
  countriesProcessed: string[];
  lastCheckpoint: Date;
}

interface LocationCandidate {
  lat: number;
  lng: number;
  countryCode: string;
  countryName: string;
  mapillaryImageId: string;
  compassAngle: number | null;
  qualityScore: number;
  isPano: boolean;
}

// Initialize Supabase admin client
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false } }
);

/**
 * Load progress from checkpoint file
 */
async function loadProgress(): Promise<SeedProgress | null> {
  try {
    const data = await fs.readFile(PROGRESS_FILE, "utf-8");
    return JSON.parse(data);
  } catch {
    return null;
  }
}

/**
 * Save progress to checkpoint file
 */
async function saveProgress(progress: SeedProgress): Promise<void> {
  await fs.writeFile(PROGRESS_FILE, JSON.stringify(progress, null, 2));
}

/**
 * Calculate how many locations each country should get
 */
function calculateCountryQuotas(
  countries: CountryFeature[],
  totalTarget: number
): Map<string, number> {
  const quotas = new Map<string, number>();

  // Calculate areas
  const areas = countries.map((c) => ({
    country: c,
    area: calculatePolygonArea(c),
  }));

  const totalArea = areas.reduce((sum, { area }) => sum + area, 0);

  // Distribute by area, with min/max constraints
  for (const { country, area } of areas) {
    const proportional = Math.round((area / totalArea) * totalTarget);
    const quota = Math.max(
      MIN_LOCATIONS_PER_COUNTRY,
      Math.min(MAX_LOCATIONS_PER_COUNTRY, proportional)
    );
    quotas.set(country.properties.ISO_A2, quota);
  }

  return quotas;
}

/**
 * Check if a location is too close to existing locations
 */
async function isDuplicate(
  lat: number,
  lng: number,
  existingLocations: { lat: number; lng: number }[]
): Promise<boolean> {
  for (const existing of existingLocations) {
    const distance = haversineDistance(lat, lng, existing.lat, existing.lng);
    if (distance < DEDUP_DISTANCE_METERS) {
      return true;
    }
  }
  return false;
}

/**
 * Find a valid location in a country
 */
async function findLocationInCountry(
  country: CountryFeature,
  existingLocations: { lat: number; lng: number }[],
  maxAttempts: number = 10
): Promise<LocationCandidate | null> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    // 1. Sample random point in country
    const point = randomPointInPolygon(country, 100);
    if (!point) continue;

    // 2. Check for duplicates
    if (await isDuplicate(point.lat, point.lng, existingLocations)) {
      continue;
    }

    // 3. Find best Mapillary image near point
    const image = await findBestImageNearPoint(
      point.lat,
      point.lng,
      500, // 500m search radius
      REQUIRE_PANORAMA
    );

    if (!image) continue;

    // 4. Validate image quality
    const qualityScore = calculateImageQuality(image);
    if (qualityScore < MIN_QUALITY_SCORE) {
      continue;
    }

    // 5. Check image age
    if (image.captured_at) {
      const ageYears =
        (Date.now() - image.captured_at) / (1000 * 60 * 60 * 24 * 365);
      if (ageYears > MAX_IMAGE_AGE_YEARS) {
        continue;
      }
    }

    // 6. Get final coordinates from image
    const coords = getImageCoordinates(image);

    // 7. Final duplicate check with actual image coordinates
    if (await isDuplicate(coords.lat, coords.lng, existingLocations)) {
      continue;
    }

    // Success!
    return {
      lat: coords.lat,
      lng: coords.lng,
      countryCode: country.properties.ISO_A2,
      countryName: country.properties.ADMIN,
      mapillaryImageId: image.id,
      compassAngle: image.compass_angle || null,
      qualityScore,
      isPano: image.is_pano || false,
    };
  }

  return null;
}

/**
 * Save a location to the database
 */
async function saveLocation(location: LocationCandidate): Promise<boolean> {
  const { error } = await supabase.from("locations").insert({
    lat: location.lat,
    lng: location.lng,
    country_code: location.countryCode,
    mapillary_image_id: location.mapillaryImageId,
    heading: location.compassAngle,
    is_pano: location.isPano,
    quality_score: location.qualityScore,
  });

  if (error) {
    console.error(`Failed to save location:`, error);
    return false;
  }

  return true;
}

/**
 * Fetch existing locations from database for deduplication
 */
async function fetchExistingLocations(): Promise<
  { lat: number; lng: number }[]
> {
  const { data, error } = await supabase
    .from("locations")
    .select("lat, lng")
    .order("created_at", { ascending: false })
    .limit(10000); // Keep recent 10k in memory for dedup

  if (error) {
    console.error("Failed to fetch existing locations:", error);
    return [];
  }

  return data || [];
}

/**
 * Main seeding function
 */
async function seedLocations(
  targetCount: number,
  filterCountry?: string,
  resume: boolean = false
): Promise<void> {
  console.log("🌍 OpenGuessr Location Seeder");
  console.log("━".repeat(50));

  // Load progress if resuming
  let progress: SeedProgress;
  if (resume) {
    const saved = await loadProgress();
    if (saved) {
      progress = saved;
      console.log(`📂 Resuming from checkpoint: ${progress.locationsAdded} locations added`);
    } else {
      console.log("⚠️  No checkpoint found, starting fresh");
      progress = {
        totalTarget: targetCount,
        locationsAdded: 0,
        countriesProcessed: [],
        lastCheckpoint: new Date(),
      };
    }
  } else {
    progress = {
      totalTarget: targetCount,
      locationsAdded: 0,
      countriesProcessed: [],
      lastCheckpoint: new Date(),
    };
  }

  // Load countries
  console.log("📥 Loading Natural Earth country polygons...");
  const allCountries = await loadCountries();
  
  let countries = allCountries;
  if (filterCountry) {
    countries = allCountries.filter(
      (c) => c.properties.ISO_A2.toUpperCase() === filterCountry.toUpperCase()
    );
    if (countries.length === 0) {
      console.error(`❌ Country "${filterCountry}" not found`);
      process.exit(1);
    }
    console.log(`🔍 Filtering to: ${countries[0].properties.ADMIN}`);
  }

  console.log(`✓ Loaded ${countries.length} countries`);

  // Calculate quotas
  console.log("\n📊 Calculating location quotas per country...");
  const quotas = calculateCountryQuotas(countries, targetCount);
  
  console.log("Top 10 countries by quota:");
  const sortedQuotas = Array.from(quotas.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);
  for (const [code, quota] of sortedQuotas) {
    const country = countries.find((c) => c.properties.ISO_A2 === code);
    console.log(`  ${code}: ${quota} locations (${country?.properties.ADMIN})`);
  }

  // Load existing locations for deduplication
  console.log("\n🔍 Loading existing locations for deduplication...");
  const existingLocations = await fetchExistingLocations();
  console.log(`✓ Loaded ${existingLocations.length} existing locations`);

  // Start seeding
  console.log(`\n🎯 Target: ${targetCount} locations`);
  console.log(`⚙️  Min quality score: ${MIN_QUALITY_SCORE}`);
  console.log(`📐 Dedup distance: ${DEDUP_DISTANCE_METERS}m`);
  console.log(`⏱️  Rate limit: ${MAPILLARY_RATE_LIMIT_MS}ms between API calls`);
  console.log("\n🚀 Starting seed process...\n");

  const startTime = Date.now();
  let locationsAdded = progress.locationsAdded;
  let apiCalls = 0;
  let failures = 0;

  for (const country of countries) {
    const countryCode = country.properties.ISO_A2;
    const countryName = country.properties.ADMIN;

    // Skip if already processed in resume
    if (progress.countriesProcessed.includes(countryCode)) {
      continue;
    }

    const quota = quotas.get(countryCode) || MIN_LOCATIONS_PER_COUNTRY;
    console.log(`\n🌍 ${countryName} (${countryCode}) - Target: ${quota} locations`);

    let countryLocations = 0;
    let countryAttempts = 0;
    const maxAttemptsPerCountry = quota * 5; // Allow 5x attempts

    while (countryLocations < quota && countryAttempts < maxAttemptsPerCountry) {
      countryAttempts++;

      try {
        // Rate limiting
        await new Promise((resolve) => setTimeout(resolve, MAPILLARY_RATE_LIMIT_MS));
        apiCalls++;

        // Find location
        const location = await findLocationInCountry(country, existingLocations);

        if (!location) {
          failures++;
          if (failures % 10 === 0) {
            console.log(`  ⚠️  ${failures} failed attempts so far`);
          }
          continue;
        }

        // Save to database
        const saved = await saveLocation(location);
        if (saved) {
          existingLocations.push({ lat: location.lat, lng: location.lng });
          countryLocations++;
          locationsAdded++;

          console.log(
            `  ✓ [${locationsAdded}/${targetCount}] Added location (Q: ${location.qualityScore}, ${location.isPano ? "360°" : "photo"})`
          );

          // Checkpoint
          if (locationsAdded % CHECKPOINT_INTERVAL === 0) {
            progress.locationsAdded = locationsAdded;
            progress.lastCheckpoint = new Date();
            await saveProgress(progress);
            console.log(`  💾 Checkpoint saved`);
          }

          // Check if we reached total target
          if (locationsAdded >= targetCount) {
            console.log(`\n🎉 Target reached! ${locationsAdded} locations added`);
            break;
          }
        }
      } catch (error) {
        console.error(`  ❌ Error:`, error);
        failures++;
      }
    }

    console.log(`  ✓ ${countryName}: ${countryLocations}/${quota} locations added`);
    progress.countriesProcessed.push(countryCode);

    if (locationsAdded >= targetCount) {
      break;
    }
  }

  // Final stats
  const duration = (Date.now() - startTime) / 1000;
  const minutes = Math.floor(duration / 60);
  const seconds = Math.round(duration % 60);

  console.log("\n" + "━".repeat(50));
  console.log("📊 Seeding Complete!");
  console.log("━".repeat(50));
  console.log(`✓ Locations added: ${locationsAdded}`);
  console.log(`📡 API calls made: ${apiCalls}`);
  console.log(`⚠️  Failed attempts: ${failures}`);
  console.log(`⏱️  Duration: ${minutes}m ${seconds}s`);
  console.log(`📈 Rate: ${(locationsAdded / duration).toFixed(2)} locations/sec`);

  // Clean up progress file
  try {
    await fs.unlink(PROGRESS_FILE);
  } catch {
    // Ignore
  }
}

// Parse CLI arguments
const args = process.argv.slice(2);
let targetCount = DEFAULT_TARGET;
let filterCountry: string | undefined;
let resume = false;

for (let i = 0; i < args.length; i++) {
  if (args[i] === "--target" && args[i + 1]) {
    targetCount = parseInt(args[i + 1], 10);
    i++;
  } else if (args[i] === "--country" && args[i + 1]) {
    filterCountry = args[i + 1];
    i++;
  } else if (args[i] === "--resume") {
    resume = true;
  }
}

// Run
seedLocations(targetCount, filterCountry, resume).catch((error) => {
  console.error("❌ Fatal error:", error);
  process.exit(1);
});
