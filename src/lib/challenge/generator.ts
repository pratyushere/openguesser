/**
 * Challenge code generation and validation
 */

const CHARSET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // No I, O, 0, 1 (ambiguous)
const CODE_LENGTH = 6;

/**
 * Generate a random 6-character challenge code
 * Format: ABC123 (uppercase alphanumeric, no ambiguous chars)
 */
export function generateChallengeCode(): string {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    const randomIndex = Math.floor(Math.random() * CHARSET.length);
    code += CHARSET[randomIndex];
  }
  return code;
}

/**
 * Validate challenge code format
 */
export function isValidChallengeCode(code: string): boolean {
  if (code.length !== CODE_LENGTH) return false;
  
  for (const char of code) {
    if (!CHARSET.includes(char.toUpperCase())) {
      return false;
    }
  }
  
  return true;
}

/**
 * Generate daily challenge seed from date
 * Returns deterministic seed for a given UTC date
 */
export function getDailyChallengeCode(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `daily-${year}-${month}-${day}`;
}

/**
 * Get today's daily challenge code (UTC)
 */
export function getTodaysDailyChallengeCode(): string {
  return getDailyChallengeCode(new Date());
}

/**
 * Seeded random number generator (for reproducible daily challenges)
 * Uses Mulberry32 algorithm
 */
export class SeededRandom {
  private seed: number;

  constructor(seed: string | number) {
    if (typeof seed === "string") {
      // Convert string to number seed
      this.seed = 0;
      for (let i = 0; i < seed.length; i++) {
        this.seed = (this.seed << 5) - this.seed + seed.charCodeAt(i);
        this.seed |= 0; // Convert to 32-bit integer
      }
    } else {
      this.seed = seed;
    }
  }

  /**
   * Generate next random number between 0 and 1
   */
  next(): number {
    this.seed = (this.seed + 0x6d2b79f5) | 0;
    let t = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /**
   * Generate random integer between min (inclusive) and max (exclusive)
   */
  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min)) + min;
  }

  /**
   * Shuffle array in-place using Fisher-Yates algorithm
   */
  shuffle<T>(array: T[]): T[] {
    const result = [...array];
    for (let i = result.length - 1; i > 0; i--) {
      const j = this.nextInt(0, i + 1);
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
}
