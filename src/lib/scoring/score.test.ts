import { describe, it, expect } from "vitest";
import { calculateGuessScore, calculateMapSize, isValidGuess } from "./score";

describe("calculateGuessScore", () => {
  const WORLD_SIZE_KM = 14916.862;

  it("gives 5000 points for perfect guess (< 25m)", () => {
    const result = calculateGuessScore(40.7128, -74.006, 40.7128, -74.006);
    expect(result.score).toBe(5000);
    expect(result.distanceMeters).toBeLessThan(25);
  });

  it("gives 5000 points for very close guess (10m)", () => {
    // ~10m away (0.0001 degrees at NYC)
    const result = calculateGuessScore(40.7128, -74.006, 40.71285, -74.006);
    expect(result.score).toBe(5000);
    expect(result.distanceMeters).toBeLessThan(25);
  });

  it("calculates correct score for 1km distance", () => {
    // NYC to point ~1km away
    const result = calculateGuessScore(40.7128, -74.006, 40.722, -74.006);
    expect(result.distanceKm).toBeGreaterThan(0.9);
    expect(result.distanceKm).toBeLessThan(1.1);
    // Should be very high score (~4950+)
    expect(result.score).toBeGreaterThan(4900);
  });

  it("calculates correct score for 100km distance", () => {
    // NYC to ~100km away
    const result = calculateGuessScore(40.7128, -74.006, 41.6, -74.006);
    expect(result.distanceKm).toBeGreaterThan(90);
    expect(result.distanceKm).toBeLessThan(110);
    // Should be moderate score (~4600-4700)
    expect(result.score).toBeGreaterThan(4500);
    expect(result.score).toBeLessThan(4800);
  });

  it("calculates correct score for 1000km distance", () => {
    // NYC to ~1000km away (roughly Florida)
    const result = calculateGuessScore(40.7128, -74.006, 32, -74.006);
    expect(result.distanceKm).toBeGreaterThan(900);
    expect(result.distanceKm).toBeLessThan(1100);
    // Should be lower score (~3000-3500)
    expect(result.score).toBeGreaterThan(2900);
    expect(result.score).toBeLessThan(3600);
  });

  it("gives low score for antipodal points (opposite side of Earth)", () => {
    // NYC to opposite side (Indian Ocean)
    const result = calculateGuessScore(40.7128, -74.006, -40.7128, 105.994);
    // Distance should be ~half Earth's circumference
    expect(result.distanceKm).toBeGreaterThan(18000);
    // Score should be nearly 0
    expect(result.score).toBeLessThan(50);
  });

  it("never gives negative score", () => {
    // Maximum possible distance
    const result = calculateGuessScore(90, 0, -90, 180);
    expect(result.score).toBeGreaterThanOrEqual(0);
  });

  it("never exceeds 5000 points", () => {
    const result = calculateGuessScore(0, 0, 0, 0);
    expect(result.score).toBeLessThanOrEqual(5000);
  });

  it("scales correctly for smaller maps", () => {
    // For a city-sized map (10km), 1km distance should give lower score
    const worldResult = calculateGuessScore(0, 0, 0.009, 0, WORLD_SIZE_KM);
    const cityResult = calculateGuessScore(0, 0, 0.009, 0, 10);

    // Same distance, but city map should give lower score (distance is more significant)
    expect(cityResult.score).toBeLessThan(worldResult.score);
  });

  it("handles edge case: same point", () => {
    const result = calculateGuessScore(0, 0, 0, 0);
    expect(result.distanceMeters).toBe(0);
    expect(result.score).toBe(5000);
  });

  it("handles edge case: North Pole", () => {
    const result = calculateGuessScore(90, 0, 89, 0);
    expect(result.distanceMeters).toBeGreaterThan(0);
    expect(result.score).toBeGreaterThan(0);
    expect(result.score).toBeLessThanOrEqual(5000);
  });

  it("handles edge case: International Date Line", () => {
    const result = calculateGuessScore(0, 179.9, 0, -179.9);
    // Should calculate shorter distance across date line
    expect(result.distanceKm).toBeLessThan(50);
  });
});

describe("calculateMapSize", () => {
  it("returns world size for no bounds", () => {
    const size = calculateMapSize();
    expect(size).toBe(14916.862);
  });

  it("calculates size for European bounds", () => {
    const size = calculateMapSize({
      minLat: 35,
      maxLat: 71,
      minLng: -10,
      maxLng: 40,
    });
    // Europe is roughly 4000-5000 km diagonally
    expect(size).toBeGreaterThan(4000);
    expect(size).toBeLessThan(6000);
  });

  it("calculates size for city bounds", () => {
    const size = calculateMapSize({
      minLat: 40.7,
      maxLat: 40.8,
      minLng: -74.1,
      maxLng: -73.9,
    });
    // NYC area, roughly 15-25 km
    expect(size).toBeGreaterThan(10);
    expect(size).toBeLessThan(30);
  });
});

describe("isValidGuess", () => {
  it("accepts valid coordinates", () => {
    expect(isValidGuess(40.7128, -74.006)).toBe(true);
    expect(isValidGuess(0, 0)).toBe(true);
    expect(isValidGuess(90, 180)).toBe(true);
    expect(isValidGuess(-90, -180)).toBe(true);
  });

  it("rejects out-of-range latitude", () => {
    expect(isValidGuess(91, 0)).toBe(false);
    expect(isValidGuess(-91, 0)).toBe(false);
  });

  it("rejects out-of-range longitude", () => {
    expect(isValidGuess(0, 181)).toBe(false);
    expect(isValidGuess(0, -181)).toBe(false);
  });

  it("rejects NaN values", () => {
    expect(isValidGuess(NaN, 0)).toBe(false);
    expect(isValidGuess(0, NaN)).toBe(false);
  });

  it("rejects non-numbers", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(isValidGuess("40.7128" as any, -74.006)).toBe(false);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(isValidGuess(40.7128, "-74.006" as any)).toBe(false);
  });
});
