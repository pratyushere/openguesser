/**
 * Offline country detection using point-in-polygon
 * Uses Natural Earth GeoJSON + Turf.js
 * No API calls, respects rate limits
 */

import * as turf from "@turf/turf";
import type { Feature, Polygon, MultiPolygon } from "geojson";
import type { Coordinate } from "@/types";

// Country feature with properties
export interface CountryFeature extends Feature<Polygon | MultiPolygon> {
  properties: {
    ADMIN: string; // Country name
    ADM0_A3: string; // ISO 3-letter code
    ISO_A2: string; // ISO 2-letter code
    CONTINENT: string;
    REGION_UN: string;
    SUBREGION: string;
  };
}

let countriesData: CountryFeature[] | null = null;

/**
 * Load Natural Earth countries GeoJSON
 * Downloads on first use and caches in memory
 */
async function loadCountriesData(): Promise<CountryFeature[]> {
  if (countriesData) {
    return countriesData;
  }

  try {
    // Natural Earth 110m countries (simplified, ~1.5MB)
    // We'll store this in public folder
    const response = await fetch("/data/ne_110m_admin_0_countries.json");
    
    if (!response.ok) {
      throw new Error("Failed to load countries GeoJSON");
    }
    
    const geojson = await response.json();
    countriesData = geojson.features as CountryFeature[];
    
    return countriesData;
  } catch (error) {
    console.error("Failed to load countries data:", error);
    throw error;
  }
}

/**
 * Detect which country contains the given coordinate
 * Returns null if not in any country (ocean, disputed territory, etc.)
 */
export async function detectCountry(
  coordinate: Coordinate
): Promise<string | null> {
  const countries = await loadCountriesData();
  const point = turf.point([coordinate.lng, coordinate.lat]);

  for (const country of countries) {
    try {
      if (turf.booleanPointInPolygon(point, country)) {
        return country.properties.ADMIN; // Full country name
      }
    } catch (error) {
      // Some geometries might be invalid, skip them
      continue;
    }
  }

  return null; // Not in any country
}

/**
 * Get country ISO codes
 */
export async function getCountryCode(
  coordinate: Coordinate
): Promise<{ iso2: string; iso3: string } | null> {
  const countries = await loadCountriesData();
  const point = turf.point([coordinate.lng, coordinate.lat]);

  for (const country of countries) {
    try {
      if (turf.booleanPointInPolygon(point, country)) {
        return {
          iso2: country.properties.ISO_A2,
          iso3: country.properties.ADM0_A3,
        };
      }
    } catch (error) {
      continue;
    }
  }

  return null;
}

/**
 * Get continent for a coordinate
 */
export async function getContinent(
  coordinate: Coordinate
): Promise<string | null> {
  const countries = await loadCountriesData();
  const point = turf.point([coordinate.lng, coordinate.lat]);

  for (const country of countries) {
    try {
      if (turf.booleanPointInPolygon(point, country)) {
        return country.properties.CONTINENT;
      }
    } catch (error) {
      continue;
    }
  }

  return null;
}

/**
 * Check if two coordinates are in the same country
 */
export async function areInSameCountry(
  coord1: Coordinate,
  coord2: Coordinate
): Promise<boolean> {
  const [country1, country2] = await Promise.all([
    detectCountry(coord1),
    detectCountry(coord2),
  ]);

  if (!country1 || !country2) {
    return false;
  }

  return country1 === country2;
}

/**
 * Get random coordinate within a specific country
 * Uses bounding box sampling with rejection
 */
export async function getRandomCoordinateInCountry(
  countryName: string,
  maxAttempts: number = 100
): Promise<Coordinate | null> {
  const countries = await loadCountriesData();
  const country = countries.find(
    (c) => c.properties.ADMIN.toLowerCase() === countryName.toLowerCase()
  );

  if (!country) {
    return null;
  }

  // Get bounding box
  const bbox = turf.bbox(country);
  const [minLng, minLat, maxLng, maxLat] = bbox;

  // Try random points within bbox until one is inside the polygon
  for (let i = 0; i < maxAttempts; i++) {
    const coordinate: Coordinate = {
      lat: minLat + Math.random() * (maxLat - minLat),
      lng: minLng + Math.random() * (maxLng - minLng),
    };

    const point = turf.point([coordinate.lng, coordinate.lat]);

    try {
      if (turf.booleanPointInPolygon(point, country)) {
        return coordinate;
      }
    } catch (error) {
      continue;
    }
  }

  return null; // Failed to find point after maxAttempts
}

/**
 * List all available countries
 */
export async function getAllCountries(): Promise<
  Array<{ name: string; iso2: string; iso3: string; continent: string }>
> {
  const countries = await loadCountriesData();
  
  return countries.map((c) => ({
    name: c.properties.ADMIN,
    iso2: c.properties.ISO_A2,
    iso3: c.properties.ADM0_A3,
    continent: c.properties.CONTINENT,
  }));
}
