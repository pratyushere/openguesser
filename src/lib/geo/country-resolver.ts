/**
 * Server-side country resolution for Streaks mode
 * Uses Natural Earth + turf.js for offline country lookup
 */

import { findCountryForPoint, getCountryCode } from './bounds';
import { Coordinate } from '@/types';

export interface CountryGuessResult {
  correct: boolean;
  guessedCountry: string | null;
  actualCountry: string;
  actualCountryName: string;
}

/**
 * Resolve a clicked coordinate to a country and check if it matches
 * the actual location's country
 * 
 * @param guessCoord - Clicked coordinate
 * @param actualCoord - True location coordinate
 * @returns Result with correctness and country codes
 */
export async function checkCountryGuess(
  guessCoord: Coordinate,
  actualCoord: Coordinate
): Promise<CountryGuessResult> {
  // Get countries for both coordinates
  const [guessedCountry, actualCountry] = await Promise.all([
    findCountryForPoint(guessCoord),
    findCountryForPoint(actualCoord),
  ]);

  if (!actualCountry) {
    throw new Error('Could not determine actual location country');
  }

  const actualCountryCode = actualCountry.properties.ISO_A2;
  const actualCountryName = actualCountry.properties.ADMIN;
  const guessedCountryCode = guessedCountry?.properties.ISO_A2 || null;

  return {
    correct: guessedCountryCode === actualCountryCode,
    guessedCountry: guessedCountryCode,
    actualCountry: actualCountryCode,
    actualCountryName,
  };
}

/**
 * Batch resolve multiple coordinates to countries
 * Useful for validating game setup
 */
export async function resolveCountries(
  coords: Coordinate[]
): Promise<(string | null)[]> {
  return Promise.all(
    coords.map(async (coord) => {
      const country = await findCountryForPoint(coord);
      return country?.properties.ISO_A2 || null;
    })
  );
}
