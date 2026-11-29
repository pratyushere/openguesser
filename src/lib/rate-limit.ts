import { createClient } from '@/lib/supabase/server';
import { NextRequest } from 'next/server';

export type RateLimitAction = 
  | 'game_creation'
  | 'guess_submission'
  | 'room_creation'
  | 'chat_message'
  | 'map_creation'
  | 'location_report';

interface RateLimitConfig {
  maxPerMinute: number;
  maxPerHour: number;
}

const RATE_LIMIT_CONFIGS: Record<RateLimitAction, RateLimitConfig> = {
  game_creation: { maxPerMinute: 5, maxPerHour: 50 },
  guess_submission: { maxPerMinute: 20, maxPerHour: 500 },
  room_creation: { maxPerMinute: 3, maxPerHour: 20 },
  chat_message: { maxPerMinute: 10, maxPerHour: 200 },
  map_creation: { maxPerMinute: 2, maxPerHour: 10 },
  location_report: { maxPerMinute: 5, maxPerHour: 20 },
};

function getClientIp(request: NextRequest): string {
  // Check common headers for IP address
  const forwarded = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  const cfConnectingIp = request.headers.get('cf-connecting-ip');
  
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  if (realIp) {
    return realIp;
  }
  if (cfConnectingIp) {
    return cfConnectingIp;
  }
  
  return 'unknown';
}

export async function checkRateLimit(
  request: NextRequest,
  action: RateLimitAction,
  userId?: string
): Promise<{ allowed: boolean; retryAfter?: number; message?: string }> {
  const supabase = await createClient();
  const clientIp = getClientIp(request);
  const config = RATE_LIMIT_CONFIGS[action];

  try {
    const { data, error } = await supabase.rpc('check_rate_limit', {
      p_user_id: userId || null,
      p_ip_address: clientIp,
      p_action: action,
      p_max_per_minute: config.maxPerMinute,
      p_max_per_hour: config.maxPerHour,
    });

    if (error) {
      console.error('Rate limit check error:', error);
      // Fail open - allow the request if rate limit check fails
      return { allowed: true };
    }

    if (!data) {
      return {
        allowed: false,
        retryAfter: 60,
        message: `Rate limit exceeded for ${action}. Please try again later.`,
      };
    }

    return { allowed: true };
  } catch (error) {
    console.error('Rate limit check exception:', error);
    // Fail open
    return { allowed: true };
  }
}

export function rateLimitResponse(retryAfter: number, message: string) {
  return new Response(
    JSON.stringify({
      error: 'rate_limit_exceeded',
      message,
      retryAfter,
    }),
    {
      status: 429,
      headers: {
        'Content-Type': 'application/json',
        'Retry-After': retryAfter.toString(),
      },
    }
  );
}
