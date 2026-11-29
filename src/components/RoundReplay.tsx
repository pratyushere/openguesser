'use client';

import { useRef, useEffect, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Coordinate } from '@/types';
import { PIN_COLOR_VALUES, PinColor, PinStyle } from '@/types/game';

interface RoundReplayProps {
  actualLocation: Coordinate;
  guessLocation: Coordinate;
  distanceMeters: number;
  score: number;
  timeTakenMs?: number;
  pinColor?: PinColor;
  pinStyle?: PinStyle; // Currently unused but reserved for future pin rendering
  className?: string;
}

export function RoundReplay({
  actualLocation,
  guessLocation,
  distanceMeters,
  score,
  timeTakenMs,
  pinColor = 'green',
  pinStyle: _pinStyle = 'default', // Prefixed with _ to indicate intentionally unused
  className = '',
}: RoundReplayProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);

  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    // Initialize map
    const mapInstance = new maplibregl.Map({
      container: mapContainer.current,
      style: {
        version: 8,
        sources: {
          'raster-tiles': {
            type: 'raster',
            tiles: [
              process.env.NEXT_PUBLIC_MAP_TILE_URL ||
                'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
            ],
            tileSize: 256,
            attribution:
              '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          },
        },
        layers: [
          {
            id: 'simple-tiles',
            type: 'raster',
            source: 'raster-tiles',
            minzoom: 0,
            maxzoom: 19,
          },
        ],
      },
      center: [guessLocation.lng, guessLocation.lat],
      zoom: 2,
    });

    map.current = mapInstance;

    mapInstance.on('load', () => {
      setMapLoaded(true);
    });

    return () => {
      mapInstance.remove();
      map.current = null;
    };
  }, [guessLocation.lng, guessLocation.lat]);

  useEffect(() => {
    if (!map.current || !mapLoaded) return;

    const colorHex = PIN_COLOR_VALUES[pinColor];

    // Add markers
    // Actual location (green pin)
    new maplibregl.Marker({ color: '#22c55e' })
      .setLngLat([actualLocation.lng, actualLocation.lat])
      .addTo(map.current);

    // Guess location (user's pin color)
    new maplibregl.Marker({ color: colorHex })
      .setLngLat([guessLocation.lng, guessLocation.lat])
      .addTo(map.current);

    // Add line between guess and actual
    map.current.addSource('line', {
      type: 'geojson',
      data: {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: [
            [guessLocation.lng, guessLocation.lat],
            [actualLocation.lng, actualLocation.lat],
          ],
        },
      },
    });

    map.current.addLayer({
      id: 'line',
      type: 'line',
      source: 'line',
      layout: {},
      paint: {
        'line-color': colorHex,
        'line-width': 3,
        'line-dasharray': [2, 2],
      },
    });

    // Fit map to show both points
    const bounds = new maplibregl.LngLatBounds();
    bounds.extend([guessLocation.lng, guessLocation.lat]);
    bounds.extend([actualLocation.lng, actualLocation.lat]);

    map.current.fitBounds(bounds, {
      padding: 50,
      maxZoom: 15,
    });
  }, [mapLoaded, actualLocation, guessLocation, pinColor]);

  return (
    <div className={`relative ${className}`}>
      <div ref={mapContainer} className="w-full h-full rounded-lg overflow-hidden" />
      
      {/* Stats overlay */}
      <div className="absolute top-4 left-4 bg-card/90 backdrop-blur-sm border border-border rounded-lg p-3 shadow-lg">
        <div className="space-y-1 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Score:</span>
            <span className="font-bold text-foreground">{score.toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Distance:</span>
            <span className="font-semibold text-foreground">
              {distanceMeters < 1000
                ? `${Math.round(distanceMeters)}m`
                : `${(distanceMeters / 1000).toFixed(2)}km`}
            </span>
          </div>
          {timeTakenMs !== undefined && (
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Time:</span>
              <span className="font-semibold text-foreground">
                {(timeTakenMs / 1000).toFixed(1)}s
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Legend */}
      <div className="absolute bottom-4 left-4 bg-card/90 backdrop-blur-sm border border-border rounded-lg p-2 shadow-lg">
        <div className="flex gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full bg-green-500" />
            <span className="text-muted-foreground">Actual</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: PIN_COLOR_VALUES[pinColor] }}
            />
            <span className="text-muted-foreground">Your Guess</span>
          </div>
        </div>
      </div>
    </div>
  );
}
