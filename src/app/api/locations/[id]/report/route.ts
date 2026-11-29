import { createClient } from '@/lib/supabase/server';
import { checkRateLimit, rateLimitResponse } from '@/lib/rate-limit';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();

  // Get authenticated user (optional - allow anonymous reports)
  const { data: { user } } = await supabase.auth.getUser();

  // Rate limit check
  const rateLimit = await checkRateLimit(request, 'location_report', user?.id);
  if (!rateLimit.allowed) {
    return rateLimitResponse(
      rateLimit.retryAfter || 60,
      rateLimit.message || 'Too many reports. Please try again later.'
    );
  }

  try {
    const body = await request.json();
    const { reason } = body;

    // Validate reason
    if (!reason || typeof reason !== 'string' || reason.length > 500) {
      return NextResponse.json(
        { error: 'Invalid reason. Must be a string with max 500 characters.' },
        { status: 400 }
      );
    }

    // Check if location exists
    const { data: location, error: locationError } = await supabase
      .from('locations')
      .select('id, is_blacklisted')
      .eq('id', id)
      .single();

    if (locationError || !location) {
      return NextResponse.json(
        { error: 'Location not found' },
        { status: 404 }
      );
    }

    if (location.is_blacklisted) {
      return NextResponse.json(
        { error: 'Location is already blacklisted' },
        { status: 400 }
      );
    }

    // Insert report
    const { error: insertError } = await supabase
      .from('location_reports')
      .insert({
        location_id: id,
        reported_by: user?.id || null,
        reason,
      });

    if (insertError) {
      console.error('Error inserting location report:', insertError);
      return NextResponse.json(
        { error: 'Failed to submit report' },
        { status: 500 }
      );
    }

    // Check if location should be auto-blacklisted (3+ reports)
    const { data: reports } = await supabase
      .from('location_reports')
      .select('id')
      .eq('location_id', id);

    const reportCount = reports?.length || 0;
    let blacklisted = false;

    if (reportCount >= 3) {
      // Auto-blacklist the location
      const { error: blacklistError } = await supabase
        .from('locations')
        .update({ is_blacklisted: true })
        .eq('id', id);

      if (!blacklistError) {
        blacklisted = true;
        console.log(`Location ${id} auto-blacklisted after ${reportCount} reports`);
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Report submitted successfully',
      reportCount,
      blacklisted,
    });
  } catch (error) {
    console.error('Error reporting location:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
