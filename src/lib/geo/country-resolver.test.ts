import { describe, it, expect } from 'vitest';
import { checkCountryGuess } from './country-resolver';

describe('Country Resolver', () => {
  it('should correctly identify matching countries', async () => {
    // Paris, France
    const parisCoord = { lat: 48.8566, lng: 2.3522 };
    // Lyon, France
    const lyonCoord = { lat: 45.7640, lng: 4.8357 };

    const result = await checkCountryGuess(lyonCoord, parisCoord);
    
    expect(result.correct).toBe(true);
    expect(result.actualCountry).toBe('FR');
    expect(result.guessedCountry).toBe('FR');
  });

  it('should correctly identify non-matching countries', async () => {
    // Paris, France
    const parisCoord = { lat: 48.8566, lng: 2.3522 };
    // Berlin, Germany
    const berlinCoord = { lat: 52.5200, lng: 13.4050 };

    const result = await checkCountryGuess(berlinCoord, parisCoord);
    
    expect(result.correct).toBe(false);
    expect(result.actualCountry).toBe('FR');
    expect(result.guessedCountry).toBe('DE');
  });

  it('should handle US coordinates', async () => {
    // New York
    const nyCoord = { lat: 40.7128, lng: -74.0060 };
    // Los Angeles
    const laCoord = { lat: 34.0522, lng: -118.2437 };

    const result = await checkCountryGuess(laCoord, nyCoord);
    
    expect(result.correct).toBe(true);
    expect(result.actualCountry).toBe('US');
    expect(result.guessedCountry).toBe('US');
  });
});
