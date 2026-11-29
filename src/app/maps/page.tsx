"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Plus,
  Search,
  MapPin,
  Users,
  TrendingUp,
  Clock,
  Star,
  Play,
  Loader2,
} from "lucide-react";

interface Map {
  id: string;
  name: string;
  description: string;
  slug: string;
  visibility: string;
  play_count: number;
  total_locations: number;
  map_size_km: number;
  created_at: string;
  owner: {
    id: string;
    username: string;
    avatar_url: string | null;
  };
}

function MapsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [maps, setMaps] = useState<Map[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState(searchParams.get("filter") || "public");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    fetchMaps();
  }, [filter, page]);

  const fetchMaps = async () => {
    setLoading(true);
    
    try {
      const params = new URLSearchParams({
        filter,
        page: page.toString(),
        limit: "20",
      });

      if (search) {
        params.set("search", search);
      }

      const response = await fetch(`/api/maps?${params}`);
      
      if (!response.ok) {
        throw new Error("Failed to fetch maps");
      }

      const data = await response.json();
      setMaps(data.maps);
      setTotalPages(data.pagination.totalPages);
    } catch (error) {
      console.error("Error fetching maps:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchMaps();
  };

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-4xl font-bold mb-2">Custom Maps</h1>
          <p className="text-muted-foreground">
            Create and explore custom location collections
          </p>
        </div>

        <Button asChild size="lg">
          <Link href="/maps/new">
            <Plus className="mr-2 h-5 w-5" />
            Create Map
          </Link>
        </Button>
      </div>

      {/* Search */}
      <form onSubmit={handleSearch} className="mb-6">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search maps..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Button type="submit">Search</Button>
        </div>
      </form>

      {/* Tabs */}
      <Tabs value={filter} onValueChange={(v) => { setFilter(v); setPage(1); }}>
        <TabsList>
          <TabsTrigger value="public">
            <Star className="w-4 h-4 mr-2" />
            Public
          </TabsTrigger>
          <TabsTrigger value="popular">
            <TrendingUp className="w-4 h-4 mr-2" />
            Popular
          </TabsTrigger>
          <TabsTrigger value="newest">
            <Clock className="w-4 h-4 mr-2" />
            Newest
          </TabsTrigger>
          <TabsTrigger value="mine">
            <Users className="w-4 h-4 mr-2" />
            My Maps
          </TabsTrigger>
        </TabsList>

        <TabsContent value={filter} className="mt-6">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : maps.length === 0 ? (
            <div className="text-center py-12">
              <MapPin className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">No maps found</h3>
              <p className="text-muted-foreground mb-4">
                {filter === "mine"
                  ? "You haven't created any maps yet"
                  : "No maps match your search"}
              </p>
              {filter === "mine" && (
                <Button asChild>
                  <Link href="/maps/new">
                    <Plus className="mr-2 h-4 w-4" />
                    Create Your First Map
                  </Link>
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {maps.map((map) => (
                  <MapCard key={map.id} map={map} />
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex justify-center gap-2 mt-8">
                  <Button
                    variant="outline"
                    disabled={page === 1}
                    onClick={() => setPage(page - 1)}
                  >
                    Previous
                  </Button>
                  <span className="flex items-center px-4 text-sm text-muted-foreground">
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    disabled={page === totalPages}
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                  </Button>
                </div>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function MapCard({ map }: { map: Map }) {
  const router = useRouter();

  const handlePlay = async () => {
    // Create game with this map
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

  return (
    <div className="bg-card border rounded-lg p-4 hover:bg-accent/5 transition-colors">
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <Link href={`/maps/${map.slug || map.id}`}>
            <h3 className="font-semibold hover:text-primary transition-colors line-clamp-1">
              {map.name}
            </h3>
          </Link>
          {map.description && (
            <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
              {map.description}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-4 text-xs text-muted-foreground mb-3">
        <div className="flex items-center gap-1">
          <MapPin className="w-3 h-3" />
          {map.total_locations} locations
        </div>
        <div className="flex items-center gap-1">
          <Play className="w-3 h-3" />
          {map.play_count} plays
        </div>
      </div>

      <div className="flex items-center justify-between">
        <Link
          href={`/u/${map.owner.username}`}
          className="text-xs text-muted-foreground hover:text-primary"
        >
          by {map.owner.username}
        </Link>

        <Button size="sm" onClick={handlePlay}>
          <Play className="w-3 h-3 mr-1" />
          Play
        </Button>
      </div>
    </div>
  );
}


export default function MapsPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-screen"><Loader2 className="w-8 h-8 animate-spin" /></div>}>
      <MapsPageContent />
    </Suspense>
  );
}
