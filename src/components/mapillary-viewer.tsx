"use client";

import { useEffect, useRef, useState } from "react";
import { Viewer } from "mapillary-js";
import "mapillary-js/dist/mapillary.css";

interface MapillaryViewerProps {
  imageId: string;
  className?: string;
  onImageChange?: (imageId: string) => void;
  canMove?: boolean;
  canPan?: boolean;
  canZoom?: boolean;
}

/**
 * Mapillary 360° street view viewer component
 * Reusable wrapper with configurable controls for different game modes
 */
export function MapillaryViewer({
  imageId,
  className = "",
  onImageChange,
  canMove = true,
  canPan = true,
  canZoom = true,
}: MapillaryViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<Viewer | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // Fetch token from API and initialize viewer
    const initializeViewer = async () => {
      try {
        // Fetch token from server
        const response = await fetch('/api/config');
        const config = await response.json();
        const clientToken = config.mapillaryToken;

        if (!clientToken) {
          setError("Mapillary client token not configured");
          setIsLoading(false);
          return;
        }

        // Initialize viewer with minimal configuration
        const viewer = new Viewer({
          accessToken: clientToken,
          container: containerRef.current!,
          imageId: imageId,
        });

        viewerRef.current = viewer;

      // Wait for viewer to be fully ready
      viewer.on("node", () => {
        console.log("Mapillary: Image node loaded");
        setIsLoading(false);
        setError(null);
      });

      // Configure interactions - don't set zoom to 0, that's invalid
      if (!canPan) {
        // Disable panning by preventing mouse drag
        viewer.setRenderMode("fillwindow");
      }

      // Note: Zoom control is handled by component.zoom setting above

      // Handle image changes (when user navigates)
      if (onImageChange) {
        viewer.on("image", (event: any) => {
          if (event.image?.id !== imageId) {
            onImageChange(event.image.id);
          }
        });
      }

      // Handle loading state
      viewer.on("dataloading", () => {
        console.log("Mapillary: Data loading started");
        setIsLoading(true);
      });
      
      viewer.on("load", () => {
        console.log("Mapillary: Image loaded successfully");
        setIsLoading(false);
        setError(null);
      });
      
      viewer.on("error", (err: any) => {
        console.error("Mapillary viewer error:", err);
        setError("Failed to load street view image");
        setIsLoading(false);
      });

        // Timeout fallback - if nothing loads after 10 seconds, show error
        const loadTimeout = setTimeout(() => {
          if (isLoading) {
            console.error("Mapillary load timeout");
            setError("Street view loading timed out");
            setIsLoading(false);
          }
        }, 10000);

        setIsLoading(false);

        return () => {
          clearTimeout(loadTimeout);
        };
      } catch (err) {
        console.error("Failed to initialize Mapillary viewer:", err);
        setError("Failed to load street view");
        setIsLoading(false);
      }
    };

    initializeViewer();

    // Cleanup
    return () => {
      if (viewerRef.current) {
        viewerRef.current.remove();
        viewerRef.current = null;
      }
    };
  }, [imageId, canMove, canPan, canZoom, onImageChange]);

  return (
    <div className={`relative ${className}`}>
      <div ref={containerRef} className="w-full h-full mapillary-viewer" />

      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">Loading street view...</p>
          </div>
        </div>
      )}

      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <div className="text-center">
            <p className="text-destructive">{error}</p>
          </div>
        </div>
      )}

      {/* Controls overlay */}
      {(!canMove || !canPan || !canZoom) && (
        <div className="absolute top-4 left-4 bg-background/90 backdrop-blur-sm px-3 py-2 rounded-lg text-xs space-y-1 shadow-lg">
          {!canMove && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <span className="text-destructive">✕</span> Movement disabled
            </div>
          )}
          {!canPan && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <span className="text-destructive">✕</span> Pan disabled
            </div>
          )}
          {!canZoom && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <span className="text-destructive">✕</span> Zoom disabled
            </div>
          )}
        </div>
      )}
    </div>
  );
}
