/**
 * Supabase Edge Function: Cleanup Inactive Rooms
 * Scheduled via cron to run every 10 minutes
 * 
 * Setup:
 * supabase functions deploy cleanup-rooms
 * supabase functions schedule create cleanup-rooms --cron "ASTERISK-SLASH10 ASTERISK ASTERISK ASTERISK ASTERISK"
 * (Replace ASTERISK-SLASH with actual characters)
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (req) => {
  try {
    // Create Supabase client with service role key
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Call cleanup function
    const { data, error } = await supabase.rpc("cleanup_inactive_rooms");

    if (error) {
      console.error("Failed to cleanup rooms:", error);
      return new Response(
        JSON.stringify({ error: error.message }),
        {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    console.log(`Cleaned up ${data} inactive rooms`);

    return new Response(
      JSON.stringify({
        success: true,
        deletedCount: data,
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in cleanup function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
});
