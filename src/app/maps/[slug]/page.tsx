"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Play,
  MapPin,
  Trophy,
  Eye,
  EyeOff,
  Globe,
  Edit,
  Trash2,
  Flag,
  Loader2,
  Share2,
} from "lucide-react";
import Map, { Marker } from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";

interface MapData {
  id: string;
  name: string;
  description: string;
  slug: string;
  visibility: string;
  play_count: number;
  total_locations: number;
  map_size_km: number;
  created_at: string;
  bounds: {
    minLat: number;
    maxLat: number;
    minLng: number;
    maxLng: number;
  };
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

interface LeaderboardEntry {
  rank: number;
  user_id: string;
  username: string;
  total_score: number;
  completed_at: string;
}

export default function MapDetailPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  const [map, setMap] = useState<MapData | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOwner, setIsOwner] = useState(false);

  useEffect(() => {
    fetchMapData();
  }, [slug]);

  const fetchMapData = async () => {
    try {
      // Fetch map by slug or ID
      const response = await fetch(`/api/maps/${slug}`);

      if (!response.ok) {
        throw new Error("Map not found");
      }

      const data = await response.json();
      setMap(data);

      // Check ownership
      // TODO: Get current user and compare with owner_id

      // Fetch leaderboard
      const lbResponse = await fetch(`/api/maps/${data.id}/leaderboard`);
      if (lbResponse.ok) {
        const lbData = await lbResponse.json();
        setLeaderboard(lbData);
      }
    } catch (error) {
      console.error("Error fetching map:", error);
    } finally {
      setLoading(false);
    }
  };

  const handlePlay = async () => {
    if (!map) return;

    try {
      const response = await fetch("/api/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mapId: map.id,
          roundsCount: Math.min(map.total_locations, 5),
          timeLimit: 0,
          movementAllowed: true,
          panAllowed: true,
          zoomAllowed: true,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to create game");
      }

      const { gameId } = await response.json();
      router.push(`/game/${gameId}`);
    } catch (error) {
      console.error("Failed to start game:", error);
    }
  };

  const handleShare = async () => {
    if (!map) return;

    const shareUrl = `${window.location.origin}/maps/${map.slug || map.id}`;
    const shareText = `Check out "${map.name}" on OpenGuessr - ${map.total_locations} locations!`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: map.name,
          text: shareText,
          url: shareUrl,
        });
      } catch (err) {
        // User cancelled
      }
    } else {
      await navigator.clipboard.writeText(shareUrl);
      alert("Link copied to clipboard!");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!map) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p>Map not found</p>
        <Button onClick={() => router.push("/maps")}>Browse Maps</Button>
      </div>
    );
  }

  const visibilityIcon = {
    private: <EyeOff className="w-4 h-4" />,
    unlisted: <Eye className="w-4 h-4" />,
    public: <Globe className="w-4 h-4" />,
  }[map.visibility];

  const tileUrl =
    process.env.NEXT_PUBLIC_MAP_TILE_URL ||
    "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

  const centerLat = (map.bounds.minLat + map.bounds.maxLat) / 2;
  const centerLng = (map.bounds.minLng + map.bounds.maxLng) / 2;

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-start justify-between mb-4">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                {visibilityIcon}
                <span className="text-xs text-muted-foreground capitalize">
                  {map.visibility}
                </span>
              </div>
              <h1 className="text-4xl font-bold mb-2">{map.name}</h1>
              {map.description && (
                <p className="text-lg text-muted-foreground">{map.description}</p>
              )}
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={handleShare}>
                <Share2 className="w-4 h-4 mr-2" />
                Share
              </Button>
              {isOwner && (
                <Button variant="outline" asChild>
                  <Link href={`/maps/${map.id}/edit`}>
                    <Edit className="w-4 h-4 mr-2" />
                    Edit
                  </Link>
                </Button>
              )}
              <Button size="lg" onClick={handlePlay}>
                <Play className="w-5 h-5 mr-2" />
                Play Now
              </Button>
            </div>
          </div>

          {/* Stats */}
          <div className="flex items-center gap-6 text-sm text-muted-foreground">
            <div className="flex items-center gap-1">
              <MapPin className="w-4 h-4" />
              {map.total_locations} locations
            </div>
            <div className="flex items-center gap-1">
              <Play className="w-4 h-4" />
              {map.play_count} plays
            </div>
            <div className="flex items-center gap-1">
              <Trophy className="w-4 h-4" />
              {map.map_size_km.toFixed(0)} km map size
            </div>
            <span>•</span>
            <Link
              href={`/u/${map.owner.username}`}
              className="hover:text-primary transition-colors"
            >
              Created by {map.owner.username}
            </Link>
          </div>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="locations">
              Locations ({map.total_locations})
            </TabsTrigger>
            <TabsTrigger value="leaderboard">
              Leaderboard ({leaderboard.length})
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview">
            <div className="bg-card border rounded-lg overflow-hidden">
              <div className="h-[500px]">
                <Map
                  initialViewState={{
                    longitude: centerLng,
                    latitude: centerLat,
                    zoom: 8,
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
                >
                  {map.locations.map((loc) => (
                    <Marker
                      key={loc.id}
                      longitude={loc.location.lng}
                      latitude={loc.location.lat}
                    >
                      <MapPin className="w-6 h-6 text-primary" />
                    </Marker>
                  ))}
                </Map>
              </div>
            </div>
          </TabsContent>

          {/* Locations Tab */}
          <TabsContent value="locations">
            <div className="bg-card border rounded-lg p-6">
              <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
                {map.locations
                  .sort((a, b) => a.order_index - b.order_index)
                  .map((loc, index) => (
                    <div
                      key={loc.id}
                      className="flex items-center gap-3 p-3 rounded-lg bg-muted/30"
                    >
                      <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 font-mono text-sm">
                        {index + 1}
                      </div>
                      <div className="flex-1 text-sm">
                        <div className="font-mono">
                          {loc.location.lat.toFixed(4)}, {loc.location.lng.toFixed(4)}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {loc.location.country_code}
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </TabsContent>

          {/* Leaderboard Tab */}
          <TabsContent value="leaderboard">
            <div className="bg-card border rounded-lg p-6">
              {leaderboard.length === 0 ? (
                <div className="text-center py-12">
                  <Trophy className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground">
                    No scores yet. Be the first to play!
                  </p>
                  <Button className="mt-4" onClick={handlePlay}>
                    Play Now
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  {leaderboard.map((entry) => (
                    <div
                      key={`${entry.user_id}-${entry.completed_at}`}
                      className="flex items-center gap-4 p-3 rounded-lg bg-muted/30"
                    >
                      <div
                        className={`flex items-center justify-center w-10 h-10 rounded-full font-bold ${
                          entry.rank === 1
                            ? "bg-yellow-500/20 text-yellow-600"
                            : entry.rank === 2
                            ? "bg-gray-400/20 text-gray-600"
                            : entry.rank === 3
                            ? "bg-orange-500/20 text-orange-600"
                            : "bg-muted"
                        }`}
                      >
                        {entry.rank}
                      </div>

                      <div className="flex-1">
                        <Link
                          href={`/u/${entry.username}`}
                          className="font-semibold hover:text-primary"
                        >
                          {entry.username || "Guest"}
                        </Link>
                      </div>

                      <div className="font-mono font-bold text-lg">
                        {entry.total_score.toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
