"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import Map, { Marker, Source, Layer, type MapRef } from "react-map-gl/maplibre";
import { Button } from "./ui/button";
import { MapPin, Maximize2, Minimize2 } from "lucide-react";
import type { LngLat } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

interface GuessMapProps {
  onGuess?: (lat: number, lng: number) => void;
  onPinPlaced?: (lat: number, lng: number) => void;
  disabled?: boolean;
  className?: string;
  tileUrl?: string;
}

/**
 * Collapsible guess map component with pin placement
 * Grows on hover (desktop) or tap (mobile)
 */
export function GuessMap({
  onGuess,
  onPinPlaced,
  disabled = false,
  className = "",
  tileUrl = process.env.NEXT_PUBLIC_MAP_TILE_URL ||
    "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
}: GuessMapProps) {
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const mapRef = useRef<MapRef>(null);

  // Auto-expand on pin placement
  useEffect(() => {
    if (pin && !isExpanded) {
      setIsExpanded(true);
    }
  }, [pin, isExpanded]);

  const handleMapClick = useCallback(
    (event: any) => {
      if (disabled) return;

      const { lngLat } = event;
      const newPin = {
        lat: lngLat.lat,
        lng: lngLat.lng,
      };

      setPin(newPin);
      onPinPlaced?.(newPin.lat, newPin.lng);
    },
    [disabled, onPinPlaced]
  );

  const handleGuessClick = () => {
    if (pin && onGuess) {
      onGuess(pin.lat, pin.lng);
    }
  };

  const toggleExpanded = () => {
    setIsExpanded(!isExpanded);
  };

  // Determine size
  const sizeClasses = isExpanded
    ? "w-full h-full md:w-[600px] md:h-[400px]"
    : isHovered
    ? "w-80 h-60"
    : "w-64 h-48";

  return (
    <div
      className={`fixed bottom-4 right-4 z-40 transition-all duration-300 ease-in-out ${sizeClasses} ${className}`}
      onMouseEnter={() => !isExpanded && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="relative w-full h-full rounded-lg overflow-hidden shadow-2xl border-2 border-border">
        {/* Map */}
        <Map
          ref={mapRef}
          initialViewState={{
            longitude: 0,
            latitude: 20,
            zoom: 1.5,
          }}
          style={{ width: "100%", height: "100%" }}
          mapStyle={{
            version: 8,
            sources: {
              osm: {
                type: "raster",
                tiles: [tileUrl],
                tileSize: 256,
                attribution: "&copy; OpenStreetMap Contributors",
              },
            },
            layers: [
              {
                id: "osm",
                type: "raster",
                source: "osm",
                minzoom: 0,
                maxzoom: 19,
              },
            ],
          }}
          onClick={handleMapClick}
          cursor={disabled ? "default" : "crosshair"}
          attributionControl={false}
        >
          {/* Pin marker */}
          {pin && (
            <Marker longitude={pin.lng} latitude={pin.lat} anchor="bottom">
              <div className="relative">
                <MapPin className="w-10 h-10 text-primary drop-shadow-lg animate-in zoom-in duration-200" />
                <div className="absolute inset-0 w-10 h-10 bg-primary/20 rounded-full blur-xl animate-pulse" />
              </div>
            </Marker>
          )}
        </Map>

        {/* Controls overlay */}
        <div className="absolute top-2 right-2 flex gap-2">
          <Button
            variant="secondary"
            size="icon"
            className="h-8 w-8 bg-background/90 backdrop-blur-sm hover:bg-background shadow-lg"
            onClick={toggleExpanded}
          >
            {isExpanded ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </Button>
        </div>

        {/* Guess button */}
        {pin && !disabled && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
            <Button
              onClick={handleGuessClick}
              size="lg"
              className="shadow-2xl animate-in slide-in-from-bottom-4 duration-300"
            >
              <MapPin className="mr-2 h-5 w-5" />
              Make Guess
            </Button>
          </div>
        )}

        {/* Instruction hint (when no pin placed) */}
        {!pin && !disabled && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="bg-background/90 backdrop-blur-sm px-4 py-2 rounded-lg shadow-lg text-sm text-center max-w-xs">
              <MapPin className="w-6 h-6 mx-auto mb-1 text-muted-foreground" />
              <p className="font-medium">Click to place your guess</p>
              <p className="text-xs text-muted-foreground mt-1">
                Hover to expand · Click pin to move
              </p>
            </div>
          </div>
        )}

        {disabled && (
          <div className="absolute inset-0 bg-background/60 backdrop-blur-sm flex items-center justify-center">
            <div className="bg-background px-4 py-2 rounded-lg shadow-lg text-sm">
              Round complete
            </div>
          </div>
        )}

        {/* Attribution */}
        <div className="absolute bottom-1 right-1 text-[10px] text-muted-foreground bg-background/70 px-1 rounded">
          © OpenStreetMap
        </div>
      </div>
    </div>
  );
}
