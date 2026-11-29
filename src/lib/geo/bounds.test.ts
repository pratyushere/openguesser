import { describe, it, expect } from "vitest";
import { haversineDistance, createBboxAroundPoint, countryCodeToFlag } from "./bounds";

describe("haversineDistance", () => {
  it("calculates distance between New York and Los Angeles", () => {
    const distance = haversineDistance(40.7128, -74.006, 34.0522, -118.2437);
    // Actual distance is ~3936 km
    expect(distance).toBeGreaterThan(3900000);
    expect(distance).toBeLessThan(4000000);
  });

  it("calculates distance between Paris and London", () => {
    const distance = haversineDistance(48.8566, 2.3522, 51.5074, -0.1278);
    // Actual distance is ~344 km
    expect(distance).toBeGreaterThan(340000);
    expect(distance).toBeLessThan(350000);
  });

  it("returns 0 for same coordinates", () => {
    expect(haversineDistance(0, 0, 0, 0)).toBe(0);
  });

  it("handles antipodal points", () => {
    // North Pole to South Pole
    const distance = haversineDistance(90, 0, -90, 0);
    // Should be ~20,000 km (half Earth's circumference)
    expect(distance).toBeGreaterThan(19000000);
    expect(distance).toBeLessThan(21000000);
  });
});

describe("createBboxAroundPoint", () => {
  it("creates bbox with correct size", () => {
    const bbox = createBboxAroundPoint({ lat: 0, lng: 0 }, 1000);
    expect(bbox).toHaveLength(4);

    const [minLng, minLat, maxLng, maxLat] = bbox;

    // Check that min < max
    expect(minLng).toBeLessThan(maxLng);
    expect(minLat).toBeLessThan(maxLat);

    // At equator, 1km ≈ 0.009 degrees
    const latDelta = maxLat - minLat;
    const lngDelta = maxLng - minLng;

    expect(latDelta).toBeGreaterThan(0.015);
    expect(latDelta).toBeLessThan(0.02);
    expect(lngDelta).toBeGreaterThan(0.015);
    expect(lngDelta).toBeLessThan(0.02);
  });

  it("adjusts for latitude when creating bbox", () => {
    // At higher latitudes, longitude degrees cover less distance
    const bboxEquator = createBboxAroundPoint({ lat: 0, lng: 0 }, 1000);
    const bbox60N = createBboxAroundPoint({ lat: 60, lng: 0 }, 1000);

    const lngDeltaEquator = bboxEquator[2] - bboxEquator[0];
    const lngDelta60N = bbox60N[2] - bbox60N[0];

    // At 60°N, longitude delta should be roughly 2x equator delta
    expect(lngDelta60N).toBeGreaterThan(lngDeltaEquator * 1.5);
  });
});

describe("countryCodeToFlag", () => {
  it("converts US to flag emoji", () => {
    expect(countryCodeToFlag("US")).toBe("🇺🇸");
  });

  it("converts GB to flag emoji", () => {
    expect(countryCodeToFlag("GB")).toBe("🇬🇧");
  });

  it("converts FR to flag emoji", () => {
    expect(countryCodeToFlag("FR")).toBe("🇫🇷");
  });

  it("handles lowercase codes", () => {
    expect(countryCodeToFlag("de")).toBe("🇩🇪");
  });

  it("returns empty string for invalid codes", () => {
    expect(countryCodeToFlag("")).toBe("");
    expect(countryCodeToFlag("USA")).toBe("");
  });
});
