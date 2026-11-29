/**
 * Mapillary API Wrapper with typed responses
 * Graph API v4 documentation: https://www.mapillary.com/developer/api-documentation
 */

const MAPILLARY_API_BASE = "https://graph.mapillary.com";
const CLIENT_TOKEN = process.env.NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN;

if (!CLIENT_TOKEN) {
  console.warn("⚠️  NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN not configured");
}

export interface MapillaryImage {
  id: string;
  geometry: {
    type: "Point";
    coordinates: [number, number]; // [lng, lat]
  };
  computed_geometry?: {
    type: "Point";
    coordinates: [number, number];
  };
  compass_angle?: number; // 0-360 degrees
  sequence?: string;
  captured_at?: number; // Unix timestamp (ms)
  creator?: {
    id: string;
    username: string;
  };
  is_pano?: boolean;
  thumb_256_url?: string;
  thumb_1024_url?: string;
  thumb_2048_url?: string;
}

export interface MapillarySearchParams {
  bbox?: [number, number, number, number]; // [minLng, minLat, maxLng, maxLat]
  radius?: number; // meters
  center?: { lat: number; lng: number };
  limit?: number;
  minCapturedAt?: number; // Unix timestamp
  maxCapturedAt?: number; // Unix timestamp
  isPano?: boolean;
  organizationId?: string;
}

export interface MapillaryApiResponse {
  data: MapillaryImage[];
  next?: string; // Pagination cursor
}

/**
 * Search for images within a bounding box or radius
 */
export async function searchImages(
  params: MapillarySearchParams
): Promise<MapillaryImage[]> {
  if (!CLIENT_TOKEN) {
    throw new Error("Mapillary client token not configured");
  }

  const url = new URL(`${MAPILLARY_API_BASE}/images`);

  // Build query parameters
  const fields = [
    "id",
    "geometry",
    "computed_geometry",
    "compass_angle",
    "sequence",
    "captured_at",
    "creator",
    "is_pano",
    "thumb_256_url",
    "thumb_1024_url",
    "thumb_2048_url",
  ].join(",");

  url.searchParams.set("fields", fields);
  url.searchParams.set("access_token", CLIENT_TOKEN);
  url.searchParams.set("limit", String(params.limit || 100));

  if (params.bbox) {
    url.searchParams.set("bbox", params.bbox.join(","));
  }

  if (params.center && params.radius) {
    url.searchParams.set(
      "circle",
      `${params.center.lng},${params.center.lat},${params.radius}`
    );
  }

  if (params.minCapturedAt) {
    url.searchParams.set("min_captured_at", String(params.minCapturedAt));
  }

  if (params.maxCapturedAt) {
    url.searchParams.set("max_captured_at", String(params.maxCapturedAt));
  }

  if (params.isPano !== undefined) {
    url.searchParams.set("is_pano", String(params.isPano));
  }

  if (params.organizationId) {
    url.searchParams.set("organization_id", params.organizationId);
  }

  const response = await fetch(url.toString());

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Mapillary API error: ${response.status} - ${errorText}`
    );
  }

  const data: MapillaryApiResponse = await response.json();
  return data.data || [];
}

/**
 * Get a single image by ID
 * Returns null if the image no longer exists
 */
export async function getImageById(
  imageId: string
): Promise<MapillaryImage | null> {
  if (!CLIENT_TOKEN) {
    throw new Error("Mapillary client token not configured");
  }

  const fields = [
    "id",
    "geometry",
    "computed_geometry",
    "compass_angle",
    "sequence",
    "captured_at",
    "creator",
    "is_pano",
    "thumb_256_url",
    "thumb_1024_url",
    "thumb_2048_url",
  ].join(",");

  const url = `${MAPILLARY_API_BASE}/${imageId}?fields=${fields}&access_token=${CLIENT_TOKEN}`;

  try {
    const response = await fetch(url);

    if (response.status === 404) {
      return null; // Image no longer exists
    }

    if (!response.ok) {
      throw new Error(`Mapillary API error: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error(`Failed to fetch Mapillary image ${imageId}:`, error);
    return null;
  }
}

/**
 * Validate that an image still exists
 * Used before starting a round to ensure the location is still playable
 */
export async function validateImage(imageId: string): Promise<boolean> {
  const image = await getImageById(imageId);
  return image !== null;
}

/**
 * Calculate quality score for an image (0-100)
 * Higher is better. Based on:
 * - Recency (newer = better)
 * - Is panorama (yes = better)
 * - Has thumbnails (yes = better)
 */
export function calculateImageQuality(image: MapillaryImage): number {
  let score = 50; // Base score

  // Recency bonus (up to +30 points)
  if (image.captured_at) {
    const ageYears =
      (Date.now() - image.captured_at) / (1000 * 60 * 60 * 24 * 365);
    if (ageYears < 1) score += 30;
    else if (ageYears < 2) score += 20;
    else if (ageYears < 3) score += 10;
    else if (ageYears > 7) score -= 20; // Penalty for very old
  }

  // Panorama bonus (+15 points)
  if (image.is_pano) {
    score += 15;
  }

  // Thumbnail availability (+5 points)
  if (image.thumb_256_url) {
    score += 5;
  }

  return Math.max(0, Math.min(100, score));
}

/**
 * Get coordinates from image (prefers computed_geometry)
 */
export function getImageCoordinates(image: MapillaryImage): {
  lat: number;
  lng: number;
} {
  const coords =
    image.computed_geometry?.coordinates || image.geometry.coordinates;
  return {
    lng: coords[0],
    lat: coords[1],
  };
}

/**
 * Filter images by quality criteria
 */
export function filterHighQualityImages(
  images: MapillaryImage[],
  minQualityScore: number = 60
): MapillaryImage[] {
  return images
    .filter((img) => {
      // Must have thumbnails
      if (!img.thumb_256_url) return false;

      // Calculate quality
      const quality = calculateImageQuality(img);
      return quality >= minQualityScore;
    })
    .sort((a, b) => {
      // Sort by quality descending
      return calculateImageQuality(b) - calculateImageQuality(a);
    });
}

/**
 * Find the best image near a point
 * Returns the highest quality image within the search radius
 */
export async function findBestImageNearPoint(
  lat: number,
  lng: number,
  radiusMeters: number = 500,
  requirePano: boolean = true
): Promise<MapillaryImage | null> {
  try {
    // Search for images
    const images = await searchImages({
      center: { lat, lng },
      radius: radiusMeters,
      limit: 50,
      isPano: requirePano,
      // Prefer recent images (last 5 years)
      minCapturedAt: Date.now() - 5 * 365 * 24 * 60 * 60 * 1000,
    });

    if (images.length === 0) {
      return null;
    }

    // Filter and sort by quality
    const qualityImages = filterHighQualityImages(images, 60);

    if (qualityImages.length === 0) {
      return null;
    }

    // Return best image
    return qualityImages[0];
  } catch (error) {
    console.error("Error finding best image near point:", error);
    return null;
  }
}
