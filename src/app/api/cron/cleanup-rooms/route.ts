import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

/**
 * Vercel Cron Job: Clean up idle/abandoned rooms
 * Runs every 15 minutes
 * 
 * Deletes rooms where:
 * - No players are connected
 * - OR last activity > 1 hour ago
 * - AND match has not started
 */
export async function GET(request: NextRequest) {
  // Verify this is from Vercel Cron
  const authHeader = request.headers.get('authorization');
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = await createClient();

  try {
    // Find idle rooms (no activity in past hour, no match started)
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();

    const { data: idleRooms, error: findError } = await supabase
      .from('rooms')
      .select('id, code, updated_at')
      .is('match_id', null) // No match started
      .lt('updated_at', oneHourAgo);

    if (findError) {
      console.error('Error finding idle rooms:', findError);
      return NextResponse.json(
        { error: 'Failed to find idle rooms' },
        { status: 500 }
      );
    }

    if (!idleRooms || idleRooms.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No idle rooms to clean up',
        deleted: 0,
      });
    }

    // Delete idle rooms (cascade deletes room_players and room_chat)
    const { error: deleteError } = await supabase
      .from('rooms')
      .delete()
      .in('id', idleRooms.map(r => r.id));

    if (deleteError) {
      console.error('Error deleting idle rooms:', deleteError);
      return NextResponse.json(
        { error: 'Failed to delete idle rooms' },
        { status: 500 }
      );
    }

    console.log(`Cleaned up ${idleRooms.length} idle rooms:`, idleRooms.map(r => r.code));

    return NextResponse.json({
      success: true,
      message: `Cleaned up ${idleRooms.length} idle rooms`,
      deleted: idleRooms.length,
      rooms: idleRooms.map(r => r.code),
    });
  } catch (error) {
    console.error('Error in cleanup-rooms cron:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
