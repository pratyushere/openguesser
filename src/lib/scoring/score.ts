/**
 * Server-side scoring logic
 * NEVER expose this to the client - all scoring MUST happen server-side
 */

import { haversineDistance } from "@/lib/geo";

/**
 * Calculate map extent size (largest dimension)
 * For World map: ~14,916 km (half Earth's circumference)
 */
export function calculateMapSize(bounds?: {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}): number {
  if (!bounds) {
    // World map default
    return 14916.862; // km (half circumference at equator)
  }

  // Calculate diagonal distance
  const latDelta = bounds.maxLat - bounds.minLat;
  const lngDelta = bounds.maxLng - bounds.minLng;
  const centerLat = (bounds.minLat + bounds.maxLat) / 2;

  // Distance in km
  const latDistance = latDelta * 111; // 1° lat ≈ 111 km
  const lngDistance = lngDelta * 111 * Math.cos((centerLat * Math.PI) / 180);

  return Math.sqrt(latDistance ** 2 + lngDistance ** 2);
}

/**
 * Calculate score for a guess using the official formula:
 * score = round(5000 * exp(-10 * distance_km / mapSizeKm))
 * 
 * @param actualLat - True location latitude
 * @param actualLng - True location longitude
 * @param guessLat - Guess latitude
 * @param guessLng - Guess longitude
 * @param mapSizeKm - Map extent (default: World = 14916.862 km)
 * @returns Score (0-5000), distance in meters and km
 */
export function calculateGuessScore(
  actualLat: number,
  actualLng: number,
  guessLat: number,
  guessLng: number,
  mapSizeKm: number = 14916.862
): {
  distanceMeters: number;
  distanceKm: number;
  score: number;
} {
  const distanceMeters = haversineDistance(actualLat, actualLng, guessLat, guessLng);
  const distanceKm = distanceMeters / 1000;

  // Perfect guess bonus (< 25m)
  if (distanceMeters < 25) {
    return {
      distanceMeters: Math.round(distanceMeters),
      distanceKm: Math.round(distanceKm * 100) / 100,
      score: 5000,
    };
  }

  // Exponential decay formula
  // score = 5000 * exp(-10 * distance_km / mapSizeKm)
  const exponent = (-10 * distanceKm) / mapSizeKm;
  const score = Math.round(5000 * Math.exp(exponent));

  return {
    distanceMeters: Math.round(distanceMeters),
    distanceKm: Math.round(distanceKm * 100) / 100,
    score: Math.max(0, Math.min(5000, score)),
  };
}

/**
 * Validate guess coordinates
 */
export function isValidGuess(lat: number, lng: number): boolean {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    !isNaN(lat) &&
    !isNaN(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Calculate time bonus (optional for time-trial mode)
 * Faster guesses get slightly higher scores
 */
export function calculateTimeBonus(timeMs: number, maxTimeMs: number): number {
  if (maxTimeMs <= 0) return 0; // No time limit

  const timeRatio = Math.min(1, timeMs / maxTimeMs);

  // Up to 100 bonus points for fast guesses
  // 100 at 0s, 50 at 50% time, 0 at 100% time
  return Math.round(100 * (1 - timeRatio));
}
