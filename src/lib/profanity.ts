import { createClient } from '@/lib/supabase/server';

/**
 * Check if text contains profanity using the database function
 * which checks against the profanity_words table
 */
export async function containsProfanity(text: string): Promise<boolean> {
  const supabase = await createClient();

  try {
    const { data, error } = await supabase.rpc('contains_profanity', {
      p_text: text,
    });

    if (error) {
      console.error('Profanity check error:', error);
      // Fail open - allow the text if profanity check fails
      return false;
    }

    return data === true;
  } catch (error) {
    console.error('Profanity check exception:', error);
    // Fail open
    return false;
  }
}

/**
 * Sanitize text by removing potentially harmful characters
 * while preserving emojis and international characters
 */
export function sanitizeText(text: string): string {
  // Remove control characters except newline, tab, and carriage return
  let sanitized = text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  
  // Trim whitespace
  sanitized = sanitized.trim();
  
  // Limit consecutive whitespace to 2
  sanitized = sanitized.replace(/\s{3,}/g, '  ');
  
  return sanitized;
}

/**
 * Validate username meets requirements:
 * - 3-20 characters
 * - Alphanumeric, underscores, hyphens only
 * - No profanity
 */
export async function validateUsername(
  username: string
): Promise<{ valid: boolean; error?: string }> {
  // Length check
  if (username.length < 3 || username.length > 20) {
    return {
      valid: false,
      error: 'Username must be between 3 and 20 characters',
    };
  }

  // Character check
  if (!/^[a-zA-Z0-9_-]+$/.test(username)) {
    return {
      valid: false,
      error: 'Username can only contain letters, numbers, underscores, and hyphens',
    };
  }

  // Profanity check
  const hasProfanity = await containsProfanity(username);
  if (hasProfanity) {
    return {
      valid: false,
      error: 'Username contains inappropriate language',
    };
  }

  return { valid: true };
}

/**
 * Validate chat message:
 * - Not empty after sanitization
 * - Max 500 characters
 * - No profanity
 */
export async function validateChatMessage(
  message: string
): Promise<{ valid: boolean; sanitized?: string; error?: string }> {
  // Sanitize first
  const sanitized = sanitizeText(message);

  // Empty check
  if (!sanitized) {
    return {
      valid: false,
      error: 'Message cannot be empty',
    };
  }

  // Length check
  if (sanitized.length > 500) {
    return {
      valid: false,
      error: 'Message cannot exceed 500 characters',
    };
  }

  // Profanity check
  const hasProfanity = await containsProfanity(sanitized);
  if (hasProfanity) {
    return {
      valid: false,
      error: 'Message contains inappropriate language',
    };
  }

  return { valid: true, sanitized };
}
