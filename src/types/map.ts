/**
 * Custom Maps types
 */

import { z } from "zod";

export const MapVisibilitySchema = z.enum(["private", "unlisted", "public"]);
export type MapVisibility = z.infer<typeof MapVisibilitySchema>;

export const MapBoundsSchema = z.object({
  minLat: z.number().min(-90).max(90),
  maxLat: z.number().min(-90).max(90),
  minLng: z.number().min(-180).max(180),
  maxLng: z.number().min(-180).max(180),
});
export type MapBounds = z.infer<typeof MapBoundsSchema>;

export interface CustomMap {
  id: string;
  owner_id: string | null;
  name: string;
  description: string | null;
  slug: string;
  visibility: MapVisibility;
  bounds: MapBounds | null;
  map_size_km: number;
  total_locations: number;
  play_count: number;
  is_featured: boolean;
  reported_count: number;
  created_at: string;
  updated_at: string;
}

export interface MapLocation {
  id: string;
  map_id: string;
  location_id: string;
  order_index: number;
  created_at: string;
}

export interface MapWithDetails extends CustomMap {
  owner: {
    id: string;
    username: string;
    avatar_url: string | null;
  };
  locations: Array<{
    id: string;
    order_index: number;
    location: {
      id: string;
      mapillary_image_id: string;
      lat: number;
      lng: number;
      country_code: string;
    };
  }>;
}

export interface MapReport {
  id: string;
  map_id: string;
  reporter_id: string | null;
  reason: "inappropriate_content" | "spam" | "misleading" | "copyright" | "other";
  description: string | null;
  status: "pending" | "reviewed" | "dismissed" | "actioned";
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface MapLeaderboardEntry {
  rank: number;
  map_id: string;
  user_id: string | null;
  username: string | null;
  total_score: number;
  completed_at: string;
}
