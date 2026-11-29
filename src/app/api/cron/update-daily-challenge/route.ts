import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

/**
 * Vercel Cron Job: Update daily challenge
 * Runs every day at midnight UTC
 * 
 * Creates a new daily challenge with 5 random locations
 */
export async function GET(request: NextRequest) {
  // Verify this is from Vercel Cron
  const authHeader = request.headers.get('authorization');
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = await createClient();

  try {
    // Get today's date (UTC)
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const dateStr = today.toISOString().split('T')[0]; // YYYY-MM-DD

    // Check if today's challenge already exists
    const { data: existing } = await supabase
      .from('daily_challenges')
      .select('id')
      .eq('date', dateStr)
      .single();

    if (existing) {
      return NextResponse.json({
        success: true,
        message: 'Daily challenge already exists for today',
        date: dateStr,
      });
    }

    // Get 5 random location IDs from pool (not blacklisted)
    const { data: locations, error: locError } = await supabase
      .from('locations')
      .select('id')
      .eq('is_blacklisted', false)
      .limit(1000); // Get a large pool to randomize from

    if (locError || !locations || locations.length < 5) {
      console.error('Error fetching locations:', locError);
      return NextResponse.json(
        { error: 'Not enough locations available' },
        { status: 500 }
      );
    }

    // Randomly select 5 locations
    const shuffled = locations.sort(() => Math.random() - 0.5);
    const selectedIds = shuffled.slice(0, 5).map(l => l.id);

    // Create daily challenge
    const { data: challenge, error: insertError } = await supabase
      .from('daily_challenges')
      .insert({
        date: dateStr,
        location_ids: selectedIds,
      })
      .select()
      .single();

    if (insertError) {
      console.error('Error creating daily challenge:', insertError);
      return NextResponse.json(
        { error: 'Failed to create daily challenge' },
        { status: 500 }
      );
    }

    console.log(`Created daily challenge for ${dateStr}:`, selectedIds);

    return NextResponse.json({
      success: true,
      message: 'Daily challenge created',
      date: dateStr,
      challengeId: challenge.id,
      locationCount: selectedIds.length,
    });
  } catch (error) {
    console.error('Error in update-daily-challenge cron:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
