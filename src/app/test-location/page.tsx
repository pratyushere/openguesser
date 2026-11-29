"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { MapillaryViewer } from "@/components/mapillary-viewer";
import { MapLocation } from "@/types";

export default function TestLocationPage() {
  const [location, setLocation] = useState<MapLocation | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generateLocation() {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/locations/random?region=world");
      
      if (!response.ok) {
        throw new Error("Failed to generate location");
      }

      const data = await response.json();
      setLocation(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
      console.error("Failed to generate location:", err);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="min-h-screen p-8">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold mb-4">Location Pipeline Test</h1>
        <p className="text-muted-foreground mb-6">
          Test the Mapillary integration and country detection
        </p>

        <div className="space-y-4">
          <Button
            onClick={generateLocation}
            disabled={isLoading}
            size="lg"
          >
            {isLoading ? "Generating..." : "Generate Random Location"}
          </Button>

          {error && (
            <div className="p-4 bg-destructive/10 border border-destructive rounded-lg">
              <p className="text-destructive">{error}</p>
            </div>
          )}

          {location && (
            <div className="space-y-4">
              <div className="p-4 bg-card rounded-lg border">
                <h2 className="font-semibold mb-2">Location Info</h2>
                <dl className="space-y-1 text-sm">
                  <div className="flex gap-2">
                    <dt className="font-medium">Image ID:</dt>
                    <dd className="font-mono">{location.imageId}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="font-medium">Coordinates:</dt>
                    <dd>
                      {location.coordinate.lat.toFixed(6)}, {location.coordinate.lng.toFixed(6)}
                    </dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="font-medium">Country:</dt>
                    <dd>{location.country || "Unknown"}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="font-medium">Difficulty:</dt>
                    <dd className="capitalize">{location.difficulty || "N/A"}</dd>
                  </div>
                </dl>
              </div>

              <div className="border rounded-lg overflow-hidden" style={{ height: "600px" }}>
                <MapillaryViewer
                  imageId={location.imageId}
                  className="w-full h-full"
                  movementAllowed={true}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
