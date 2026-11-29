"use client";

import { useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import Map, { Marker, Source, Layer, type MapRef } from "react-map-gl/maplibre";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MapPin, Trash2, Shuffle, Loader2, Save, Eye, EyeOff, Globe } from "lucide-react";
import "maplibre-gl/dist/maplibre-gl.css";

interface MapLocation {
  id: string;
  location_id: string;
  location: {
    id: string;
    mapillary_image_id: string;
    lat: number;
    lng: number;
    country_code: string;
  };
}

export default function NewMapPage() {
  const router = useRouter();
  const mapRef = useRef<MapRef>(null);

  // Map metadata
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"private" | "unlisted" | "public">("private");
  
  // Map bounds
  const [bounds, setBounds] = useState<{
    minLat: number;
    maxLat: number;
    minLng: number;
    maxLng: number;
  } | null>(null);
  
  // Locations
  const [locations, setLocations] = useState<MapLocation[]>([]);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  
  // UI state
  const [mode, setMode] = useState<"draw" | "click">("draw");
  const [showPreview, setShowPreview] = useState(false);
  const [generateCount, setGenerateCount] = useState(20);
  
  const [error, setError] = useState<string | null>(null);

  // Define bounds by drawing a rectangle
  const handleDrawBounds = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (!map) return;

    const mapBounds = map.getBounds();
    setBounds({
      minLat: mapBounds.getSouth(),
      maxLat: mapBounds.getNorth(),
      minLng: mapBounds.getWest(),
      maxLng: mapBounds.getEast(),
    });
  }, []);

  // Generate random locations
  const handleGenerate = async () => {
    if (!bounds) {
      setError("Please define a map area first by zooming/panning");
      return;
    }

    setGenerating(true);
    setError(null);

    try {
      // First, create the map
      const createResponse = await fetch("/api/maps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name || "Untitled Map",
          description,
          visibility: "private", // Start as private
          bounds,
        }),
      });

      if (!createResponse.ok) {
        const errorData = await createResponse.json();
        throw new Error(errorData.error || "Failed to create map");
      }

      const map = await createResponse.json();

      // Generate locations
      const genResponse = await fetch(`/api/maps/${map.id}/locations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          method: "generate",
          count: generateCount,
        }),
      });

      if (!genResponse.ok) {
        throw new Error("Failed to generate locations");
      }

      const { locations: newLocations } = await genResponse.json();
      setLocations(newLocations);

      // Redirect to edit page
      router.push(`/maps/${map.id}/edit`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate locations");
    } finally {
      setGenerating(false);
    }
  };

  // Manual pin placement
  const handleMapClick = async (event: any) => {
    if (mode !== "click") return;

    setError(null);
    
    const { lngLat } = event;
    
    try {
      // This will be handled in the edit page
      // For now, show preview
      setLocations(prev => [
        ...prev,
        {
          id: `temp-${Date.now()}`,
          location_id: `temp-${Date.now()}`,
          location: {
            id: `temp-${Date.now()}`,
            mapillary_image_id: "preview",
            lat: lngLat.lat,
            lng: lngLat.lng,
            country_code: "XX",
          },
        },
      ]);
    } catch (err) {
      setError("Failed to add location");
    }
  };

  const tileUrl =
    process.env.NEXT_PUBLIC_MAP_TILE_URL ||
    "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <div className="bg-background border-b p-4">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex-1 max-w-2xl">
            <Input
              placeholder="Map Name (e.g., Bengaluru Only)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="text-lg font-semibold mb-2"
            />
            <Input
              placeholder="Description (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="text-sm"
            />
          </div>

          <div className="flex items-center gap-2 ml-4">
            <Button
              variant="outline"
              onClick={() => router.push("/maps")}
            >
              Cancel
            </Button>
            <Button onClick={handleGenerate} disabled={!name || generating}>
              {generating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  Create Map
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Main editor */}
      <div className="flex-1 flex">
        {/* Map */}
        <div className="flex-1 relative">
          <Map
            ref={mapRef}
            initialViewState={{
              longitude: 77.5946,
              latitude: 12.9716,
              zoom: 10,
            }}
            style={{ width: "100%", height: "100%" }}
            mapStyle={{
              version: 8,
              sources: {
                osm: {
                  type: "raster",
                  tiles: [tileUrl],
                  tileSize: 256,
                },
              },
              layers: [
                {
                  id: "osm",
                  type: "raster",
                  source: "osm",
                },
              ],
            }}
            onClick={handleMapClick}
            onMoveEnd={handleDrawBounds}
          >
            {/* Show current bounds */}
            {bounds && (
              <Source
                id="bounds"
                type="geojson"
                data={{
                  type: "Feature",
                  geometry: {
                    type: "Polygon",
                    coordinates: [[
                      [bounds.minLng, bounds.minLat],
                      [bounds.maxLng, bounds.minLat],
                      [bounds.maxLng, bounds.maxLat],
                      [bounds.minLng, bounds.maxLat],
                      [bounds.minLng, bounds.minLat],
                    ]],
                  },
                  properties: {},
                }}
              >
                <Layer
                  id="bounds-fill"
                  type="fill"
                  paint={{
                    "fill-color": "#22c55e",
                    "fill-opacity": 0.1,
                  }}
                />
                <Layer
                  id="bounds-outline"
                  type="line"
                  paint={{
                    "line-color": "#22c55e",
                    "line-width": 2,
                  }}
                />
              </Source>
            )}

            {/* Preview markers */}
            {showPreview && locations.map((loc) => (
              <Marker
                key={loc.id}
                longitude={loc.location.lng}
                latitude={loc.location.lat}
              >
                <MapPin className="w-6 h-6 text-primary" />
              </Marker>
            ))}
          </Map>

          {/* Instructions overlay */}
          <div className="absolute top-4 left-4 bg-background/90 backdrop-blur-sm rounded-lg p-4 max-w-sm shadow-lg">
            <h3 className="font-semibold mb-2">How to create a map:</h3>
            <ol className="text-sm space-y-1 list-decimal list-inside text-muted-foreground">
              <li>Zoom and pan to frame your desired area</li>
              <li>Set the number of locations (1-100)</li>
              <li>Click "Create Map" to generate random locations</li>
              <li>Fine-tune in the editor (add, remove, re-roll)</li>
            </ol>
          </div>

          {error && (
            <div className="absolute bottom-4 left-4 right-4 bg-destructive/90 text-destructive-foreground p-3 rounded-lg">
              {error}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="w-80 bg-muted/30 border-l p-4 space-y-4 overflow-y-auto">
          <div>
            <h3 className="font-semibold mb-3">Map Settings</h3>
            
            <div className="space-y-3">
              <div>
                <Label>Visibility</Label>
                <Select value={visibility} onValueChange={(v: any) => setVisibility(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="private">
                      <div className="flex items-center gap-2">
                        <EyeOff className="w-4 h-4" />
                        Private (only you)
                      </div>
                    </SelectItem>
                    <SelectItem value="unlisted">
                      <div className="flex items-center gap-2">
                        <Eye className="w-4 h-4" />
                        Unlisted (link only)
                      </div>
                    </SelectItem>
                    <SelectItem value="public">
                      <div className="flex items-center gap-2">
                        <Globe className="w-4 h-4" />
                        Public (everyone)
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Number of Locations</Label>
                <div className="flex items-center gap-2 mt-1">
                  <Input
                    type="range"
                    min="1"
                    max="100"
                    value={generateCount}
                    onChange={(e) => setGenerateCount(parseInt(e.target.value))}
                    className="flex-1"
                  />
                  <span className="text-sm font-mono w-12 text-center">
                    {generateCount}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Max 1000 per map
                </p>
              </div>
            </div>
          </div>

          <div className="border-t pt-4">
            <h3 className="font-semibold mb-2">Current Bounds</h3>
            {bounds ? (
              <div className="text-xs font-mono bg-background p-2 rounded space-y-1">
                <div>N: {bounds.maxLat.toFixed(4)}</div>
                <div>S: {bounds.minLat.toFixed(4)}</div>
                <div>E: {bounds.maxLng.toFixed(4)}</div>
                <div>W: {bounds.minLng.toFixed(4)}</div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Pan and zoom the map to define your area
              </p>
            )}
          </div>

          <div className="border-t pt-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold">Locations</h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowPreview(!showPreview)}
              >
                {showPreview ? "Hide" : "Show"}
              </Button>
            </div>
            <div className="text-sm text-muted-foreground">
              {locations.length} location{locations.length !== 1 ? "s" : ""} ready
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
