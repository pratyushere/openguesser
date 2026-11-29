import { describe, it, expect } from "vitest";
import { calculateDistance, calculateScore, formatDistance, formatDuration } from "./utils";

describe("calculateDistance", () => {
  it("calculates distance between New York and Los Angeles", () => {
    const distance = calculateDistance(40.7128, -74.0060, 34.0522, -118.2437);
    expect(distance).toBeGreaterThan(3900000); // ~3936km
    expect(distance).toBeLessThan(4000000);
  });

  it("returns 0 for same coordinates", () => {
    expect(calculateDistance(0, 0, 0, 0)).toBe(0);
  });
});

describe("calculateScore", () => {
  it("gives 5000 points for perfect guess", () => {
    expect(calculateScore(0)).toBe(5000);
    expect(calculateScore(10)).toBe(5000);
    expect(calculateScore(24)).toBe(5000);
  });

  it("gives decreasing scores for increasing distance", () => {
    const score1km = calculateScore(1000);
    const score10km = calculateScore(10000);
    const score100km = calculateScore(100000);
    
    expect(score1km).toBeGreaterThan(score10km);
    expect(score10km).toBeGreaterThan(score100km);
  });

  it("never goes below 0 or above 5000", () => {
    expect(calculateScore(0)).toBeLessThanOrEqual(5000);
    expect(calculateScore(10000000)).toBeGreaterThanOrEqual(0);
  });
});

describe("formatDistance", () => {
  it("formats meters for distances under 1km", () => {
    expect(formatDistance(500)).toBe("500 m");
  });

  it("formats kilometers with decimal for mid-range", () => {
    expect(formatDistance(5500)).toBe("5.5 km");
  });

  it("formats kilometers without decimal for large distances", () => {
    expect(formatDistance(150000)).toBe("150 km");
  });
});

describe("formatDuration", () => {
  it("formats seconds only for under 1 minute", () => {
    expect(formatDuration(5000)).toBe("5s");
    expect(formatDuration(45000)).toBe("45s");
  });

  it("formats minutes and seconds", () => {
    expect(formatDuration(65000)).toBe("1:05");
    expect(formatDuration(125000)).toBe("2:05");
  });
});
