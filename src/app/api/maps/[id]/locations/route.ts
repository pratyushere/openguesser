/**
 * API Route: Map Location Management
 * POST /api/maps/:id/locations - Add locations to map
 * DELETE /api/maps/:id/locations/:locationId - Remove location
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const AddLocationsSchema = z.object({
  method: z.enum(["generate", "manual", "bulk"]),
  
  // For generate method
  count: z.number().int().min(1).max(100).optional(),
  
  // For manual method (find nearest pano to clicked point)
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  
  // For bulk method (add specific location IDs)
  locationIds: z.array(z.string().uuid()).optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const data = AddLocationsSchema.parse(body);

    const supabase = await createClient();

    // Get user
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify map ownership
    const { data: map } = await supabase
      .from("maps")
      .select("id, owner_id, bounds, total_locations")
      .eq("id", params.id)
      .eq("owner_id", user.id)
      .single();

    if (!map) {
      return NextResponse.json(
        { error: "Map not found or unauthorized" },
        { status: 404 }
      );
    }

    // Check location limit (max 1000 per map)
    if (map.total_locations >= 1000) {
      return NextResponse.json(
        { error: "Maximum 1000 locations per map" },
        { status: 400 }
      );
    }

    let addedLocations: any[] = [];

    // METHOD 1: Generate random locations within bounds
    if (data.method === "generate") {
      if (!data.count || !map.bounds) {
        return NextResponse.json(
          { error: "Count and bounds required for generate method" },
          { status: 400 }
        );
      }

      // Call sample_locations_from_area function
      const { data: sampledIds, error: sampleError } = await supabase.rpc(
        "sample_locations_from_area",
        {
          p_map_id: params.id,
          p_count: Math.min(data.count, 1000 - map.total_locations),
          p_bounds: map.bounds,
        }
      );

      if (sampleError || !sampledIds || sampledIds.length === 0) {
        return NextResponse.json(
          { error: "No locations found in this area" },
          { status: 404 }
        );
      }

      // Get current max order_index
      const { data: maxOrder } = await supabase
        .from("map_locations")
        .select("order_index")
        .eq("map_id", params.id)
        .order("order_index", { ascending: false })
        .limit(1)
        .single();

      const startIndex = (maxOrder?.order_index || 0) + 1;

      // Insert into map_locations
      const inserts = sampledIds.map((item: any, idx: number) => ({
        map_id: params.id,
        location_id: item.location_id,
        order_index: startIndex + idx,
      }));

      const { data: inserted, error: insertError } = await supabase
        .from("map_locations")
        .insert(inserts)
        .select("*, location:locations(*)");

      if (insertError) {
        console.error("Failed to insert locations:", insertError);
        return NextResponse.json(
          { error: "Failed to add locations" },
          { status: 500 }
        );
      }

      addedLocations = inserted || [];
    }

    // METHOD 2: Manual pin placement - find nearest pano
    else if (data.method === "manual") {
      if (data.lat === undefined || data.lng === undefined) {
        return NextResponse.json(
          { error: "Lat/lng required for manual method" },
          { status: 400 }
        );
      }

      // Find nearest panorama within 100m
      const { data: nearest, error: findError } = await supabase.rpc(
        "find_nearest_pano",
        {
          p_lat: data.lat,
          p_lng: data.lng,
          p_max_distance_m: 100,
        }
      );

      if (findError || !nearest || nearest.length === 0) {
        return NextResponse.json(
          { error: "No panorama found within 100 meters of this location" },
          { status: 404 }
        );
      }

      const nearestLocation = nearest[0];

      // Check if already added
      const { data: existing } = await supabase
        .from("map_locations")
        .select("id")
        .eq("map_id", params.id)
        .eq("location_id", nearestLocation.location_id)
        .single();

      if (existing) {
        return NextResponse.json(
          { error: "This location is already in the map" },
          { status: 400 }
        );
      }

      // Get next order index
      const { data: maxOrder } = await supabase
        .from("map_locations")
        .select("order_index")
        .eq("map_id", params.id)
        .order("order_index", { ascending: false })
        .limit(1)
        .single();

      // Add to map
      const { data: inserted, error: insertError } = await supabase
        .from("map_locations")
        .insert({
          map_id: params.id,
          location_id: nearestLocation.location_id,
          order_index: (maxOrder?.order_index || 0) + 1,
        })
        .select("*, location:locations(*)")
        .single();

      if (insertError) {
        console.error("Failed to add location:", insertError);
        return NextResponse.json(
          { error: "Failed to add location" },
          { status: 500 }
        );
      }

      addedLocations = [inserted];
    }

    // METHOD 3: Bulk add specific location IDs
    else if (data.method === "bulk") {
      if (!data.locationIds || data.locationIds.length === 0) {
        return NextResponse.json(
          { error: "locationIds required for bulk method" },
          { status: 400 }
        );
      }

      // Get current max order_index
      const { data: maxOrder } = await supabase
        .from("map_locations")
        .select("order_index")
        .eq("map_id", params.id)
        .order("order_index", { ascending: false })
        .limit(1)
        .single();

      const startIndex = (maxOrder?.order_index || 0) + 1;

      const inserts = data.locationIds.map((locationId, idx) => ({
        map_id: params.id,
        location_id: locationId,
        order_index: startIndex + idx,
      }));

      const { data: inserted, error: insertError } = await supabase
        .from("map_locations")
        .insert(inserts)
        .select("*, location:locations(*)");

      if (insertError) {
        console.error("Failed to insert locations:", insertError);
        return NextResponse.json(
          { error: "Failed to add locations" },
          { status: 500 }
        );
      }

      addedLocations = inserted || [];
    }

    return NextResponse.json({
      added: addedLocations.length,
      locations: addedLocations,
    });
  } catch (error) {
    console.error("Error adding locations:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request body", details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { searchParams } = new URL(request.url);
    const locationId = searchParams.get("locationId");

    if (!locationId) {
      return NextResponse.json(
        { error: "locationId query parameter required" },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // Get user
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify ownership and delete
    const { error } = await supabase
      .from("map_locations")
      .delete()
      .eq("map_id", params.id)
      .eq("location_id", locationId)
      .eq("map_id", params.id); // This will be checked via RLS

    if (error) {
      return NextResponse.json(
        { error: "Failed to remove location" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error removing location:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
