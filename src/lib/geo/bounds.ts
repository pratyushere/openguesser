/**
 * Geographic utilities: haversine distance, point-in-polygon, bounds
 */

import { Coordinate } from "@/types";
import * as turf from "@turf/turf";
import type { Feature, Polygon, MultiPolygon } from "geojson";

export interface Bounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export interface CountryFeature extends Feature<Polygon | MultiPolygon> {
  properties: {
    ADMIN: string; // Country name
    ADM0_A3: string; // ISO 3-letter code
    ISO_A2: string; // ISO 2-letter code
    CONTINENT: string;
    POP_EST: number; // Population estimate
  };
}

// Cache for loaded country data
let countriesCache: CountryFeature[] | null = null;

/**
 * Haversine distance between two coordinates (meters)
 */
export function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000; // Earth's radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lng2 - lng1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

/**
 * Load Natural Earth country polygons
 * Works in both browser and Node.js environments
 */
export async function loadCountries(): Promise<CountryFeature[]> {
  if (countriesCache) {
    return countriesCache;
  }

  // Check if we're in Node.js (seed script) or browser
  if (typeof window === "undefined") {
    // Node.js - load from file system
    const fs = await import("fs/promises");
    const path = await import("path");
    const filePath = path.join(process.cwd(), "public/data/ne_110m_admin_0_countries.json");
    const data = await fs.readFile(filePath, "utf-8");
    const geojson = JSON.parse(data);
    countriesCache = geojson.features as CountryFeature[];
    return countriesCache;
  } else {
    // Browser - fetch from public directory
    const response = await fetch("/data/ne_110m_admin_0_countries.json");
    if (!response.ok) {
      throw new Error("Failed to load countries GeoJSON");
    }
    const geojson = await response.json();
    countriesCache = geojson.features as CountryFeature[];
    return countriesCache;
  }
}

/**
 * Check if a point is inside a country polygon
 */
export function isPointInCountry(
  coord: Coordinate,
  country: CountryFeature
): boolean {
  const point = turf.point([coord.lng, coord.lat]);
  try {
    return turf.booleanPointInPolygon(point, country);
  } catch {
    return false;
  }
}

/**
 * Find which country contains a coordinate
 */
export async function findCountryForPoint(
  coord: Coordinate
): Promise<CountryFeature | null> {
  const countries = await loadCountries();
  const point = turf.point([coord.lng, coord.lat]);

  for (const country of countries) {
    try {
      if (turf.booleanPointInPolygon(point, country)) {
        return country;
      }
    } catch {
      continue;
    }
  }

  return null;
}

/**
 * Get country code (ISO A2) for a coordinate
 */
export async function getCountryCode(coord: Coordinate): Promise<string | null> {
  const country = await findCountryForPoint(coord);
  return country?.properties.ISO_A2 || null;
}

/**
 * Get country name for a coordinate
 */
export async function getCountryName(coord: Coordinate): Promise<string | null> {
  const country = await findCountryForPoint(coord);
  return country?.properties.ADMIN || null;
}

/**
 * Calculate area of a polygon in square meters (approximate)
 */
export function calculatePolygonArea(country: CountryFeature): number {
  try {
    return turf.area(country);
  } catch {
    return 0;
  }
}

/**
 * Generate random point inside a polygon using rejection sampling
 */
export function randomPointInPolygon(
  country: CountryFeature,
  maxAttempts: number = 100
): Coordinate | null {
  const bbox = turf.bbox(country);
  const [minLng, minLat, maxLng, maxLat] = bbox;

  for (let i = 0; i < maxAttempts; i++) {
    const coord: Coordinate = {
      lat: minLat + Math.random() * (maxLat - minLat),
      lng: minLng + Math.random() * (maxLng - minLng),
    };

    if (isPointInCountry(coord, country)) {
      return coord;
    }
  }

  return null;
}

/**
 * Check if a coordinate is within bounds
 */
export function isInBounds(coord: Coordinate, bounds: Bounds): boolean {
  return (
    coord.lat >= bounds.minLat &&
    coord.lat <= bounds.maxLat &&
    coord.lng >= bounds.minLng &&
    coord.lng <= bounds.maxLng
  );
}

/**
 * Get center point of bounds
 */
export function getBoundsCenter(bounds: Bounds): Coordinate {
  return {
    lat: (bounds.minLat + bounds.maxLat) / 2,
    lng: (bounds.minLng + bounds.maxLng) / 2,
  };
}

/**
 * Calculate bounds from array of coordinates
 */
export function calculateBounds(coordinates: Coordinate[]): Bounds {
  if (coordinates.length === 0) {
    return { minLat: -90, maxLat: 90, minLng: -180, maxLng: 180 };
  }

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  for (const coord of coordinates) {
    minLat = Math.min(minLat, coord.lat);
    maxLat = Math.max(maxLat, coord.lat);
    minLng = Math.min(minLng, coord.lng);
    maxLng = Math.max(maxLng, coord.lng);
  }

  return { minLat, maxLat, minLng, maxLng };
}

/**
 * Expand bounds by a margin (in degrees)
 */
export function expandBounds(bounds: Bounds, marginDegrees: number): Bounds {
  return {
    minLat: Math.max(-90, bounds.minLat - marginDegrees),
    maxLat: Math.min(90, bounds.maxLat + marginDegrees),
    minLng: Math.max(-180, bounds.minLng - marginDegrees),
    maxLng: Math.min(180, bounds.maxLng + marginDegrees),
  };
}

/**
 * Create a small bounding box around a point (for Mapillary search)
 */
export function createBboxAroundPoint(
  coord: Coordinate,
  radiusMeters: number
): [number, number, number, number] {
  // Approximate: 1 degree latitude ≈ 111km
  const latDelta = radiusMeters / 111000;
  // Longitude varies by latitude
  const lngDelta = radiusMeters / (111000 * Math.cos((coord.lat * Math.PI) / 180));

  return [
    coord.lng - lngDelta, // minLng
    coord.lat - latDelta, // minLat
    coord.lng + lngDelta, // maxLng
    coord.lat + latDelta, // maxLat
  ];
}

/**
 * Country code to flag emoji
 */
export function countryCodeToFlag(code: string): string {
  if (code.length !== 2) return "";
  const codePoints = code
    .toUpperCase()
    .split("")
    .map((char) => 127397 + char.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}

/**
 * Country code to full name mapping (common countries)
 */
const COUNTRY_NAMES: Record<string, string> = {
  US: "United States",
  GB: "United Kingdom",
  FR: "France",
  DE: "Germany",
  IT: "Italy",
  ES: "Spain",
  CA: "Canada",
  AU: "Australia",
  JP: "Japan",
  CN: "China",
  BR: "Brazil",
  MX: "Mexico",
  RU: "Russia",
  IN: "India",
  // Add more as needed
};

export function countryCodeToName(code: string): string {
  return COUNTRY_NAMES[code.toUpperCase()] || code;
}
