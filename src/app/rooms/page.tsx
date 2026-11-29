"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Plus,
  Users,
  Crown,
  Lock,
  Globe,
  Loader2,
  RefreshCw,
  LogIn,
} from "lucide-react";

interface PublicRoom {
  id: string;
  code: string;
  name: string;
  host_username: string;
  current_players: number;
  max_players: number;
  game_mode: string;
  rounds: number;
  map_name: string | null;
}

export default function RoomsPage() {
  const router = useRouter();

  const [rooms, setRooms] = useState<PublicRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);

  // Create room state
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [roomName, setRoomName] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [password, setPassword] = useState("");
  const [maxPlayers, setMaxPlayers] = useState(10);
  const [gameMode, setGameMode] = useState("classic");
  const [rounds, setRounds] = useState(5);

  // Join room state
  const [showJoinDialog, setShowJoinDialog] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [joinPassword, setJoinPassword] = useState("");

  useEffect(() => {
    fetchRooms();
    
    // Poll for updates every 10 seconds
    const interval = setInterval(fetchRooms, 10000);
    return () => clearInterval(interval);
  }, []);

  const fetchRooms = async () => {
    try {
      const response = await fetch("/api/rooms");
      
      if (response.ok) {
        const data = await response.json();
        setRooms(data);
      }
    } catch (error) {
      console.error("Failed to fetch rooms:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateRoom = async () => {
    if (!roomName.trim()) return;

    setCreating(true);

    try {
      const response = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: roomName.trim(),
          isPublic,
          password: password || undefined,
          maxPlayers,
          gameMode,
          rounds,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to create room");
      }

      const room = await response.json();
      router.push(`/room/${room.code}`);
    } catch (error) {
      console.error("Failed to create room:", error);
    } finally {
      setCreating(false);
    }
  };

  const handleJoinByCode = async () => {
    if (!joinCode.trim()) return;

    setJoining(true);

    try {
      const response = await fetch(`/api/rooms/${joinCode.toUpperCase()}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: joinPassword || undefined,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        alert(error.error || "Failed to join room");
        return;
      }

      router.push(`/room/${joinCode.toUpperCase()}`);
    } catch (error) {
      console.error("Failed to join room:", error);
      alert("Failed to join room");
    } finally {
      setJoining(false);
    }
  };

  const handleQuickJoin = async (code: string) => {
    router.push(`/room/${code}`);
  };

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-4xl font-bold mb-2">Multiplayer Rooms</h1>
          <p className="text-muted-foreground">
            Create or join a room to play with friends
          </p>
        </div>

        <div className="flex gap-2">
          <Dialog open={showJoinDialog} onOpenChange={setShowJoinDialog}>
            <DialogTrigger asChild>
              <Button variant="outline" size="lg">
                <LogIn className="mr-2 h-5 w-5" />
                Join by Code
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Join Room</DialogTitle>
                <DialogDescription>
                  Enter the 6-character room code to join
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-4">
                <div>
                  <Label>Room Code</Label>
                  <Input
                    placeholder="ABC123"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    maxLength={6}
                    className="font-mono text-lg"
                  />
                </div>

                <div>
                  <Label>Password (if required)</Label>
                  <Input
                    type="password"
                    placeholder="Optional"
                    value={joinPassword}
                    onChange={(e) => setJoinPassword(e.target.value)}
                  />
                </div>

                <Button
                  onClick={handleJoinByCode}
                  disabled={joining || joinCode.length !== 6}
                  className="w-full"
                >
                  {joining ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Joining...
                    </>
                  ) : (
                    "Join Room"
                  )}
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger asChild>
              <Button size="lg">
                <Plus className="mr-2 h-5 w-5" />
                Create Room
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create Room</DialogTitle>
                <DialogDescription>
                  Set up your multiplayer game lobby
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-4">
                <div>
                  <Label>Room Name</Label>
                  <Input
                    placeholder="My Awesome Room"
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    maxLength={100}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label>Public Room</Label>
                    <p className="text-xs text-muted-foreground">
                      Visible in room browser
                    </p>
                  </div>
                  <Switch checked={isPublic} onCheckedChange={setIsPublic} />
                </div>

                {!isPublic && (
                  <div>
                    <Label>Password (optional)</Label>
                    <Input
                      type="password"
                      placeholder="Leave empty for no password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                )}

                <div>
                  <Label>Max Players: {maxPlayers}</Label>
                  <Input
                    type="range"
                    min="2"
                    max="20"
                    value={maxPlayers}
                    onChange={(e) => setMaxPlayers(parseInt(e.target.value))}
                    className="mt-2"
                  />
                </div>

                <div>
                  <Label>Game Mode</Label>
                  <Select value={gameMode} onValueChange={setGameMode}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="classic">Classic (Moving)</SelectItem>
                      <SelectItem value="no-move">No Move</SelectItem>
                      <SelectItem value="nmpz">NMPZ</SelectItem>
                      <SelectItem value="country-streak">Country Streak</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Rounds: {rounds}</Label>
                  <Input
                    type="range"
                    min="1"
                    max="20"
                    value={rounds}
                    onChange={(e) => setRounds(parseInt(e.target.value))}
                    className="mt-2"
                  />
                </div>

                <Button
                  onClick={handleCreateRoom}
                  disabled={creating || !roomName.trim()}
                  className="w-full"
                  size="lg"
                >
                  {creating ? (
                    <>
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    "Create Room"
                  )}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Rooms List */}
      <div className="bg-card border rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold">Public Rooms</h2>
          <Button variant="ghost" size="sm" onClick={fetchRooms}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : rooms.length === 0 ? (
          <div className="text-center py-12">
            <Users className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold mb-2">No public rooms</h3>
            <p className="text-muted-foreground mb-4">
              Be the first to create one!
            </p>
            <Button onClick={() => setShowCreateDialog(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Create Room
            </Button>
          </div>
        ) : (
          <div className="grid gap-4">
            {rooms.map((room) => (
              <div
                key={room.id}
                className="flex items-center justify-between p-4 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold text-lg">{room.name}</h3>
                    <Badge variant="outline" className="font-mono">
                      {room.code}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Crown className="w-3 h-3" />
                      {room.host_username}
                    </div>
                    <div className="flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {room.current_players}/{room.max_players}
                    </div>
                    <span className="capitalize">{room.game_mode}</span>
                    <span>{room.rounds} rounds</span>
                    {room.map_name && <span>• {room.map_name}</span>}
                  </div>
                </div>

                <Button onClick={() => handleQuickJoin(room.code)}>
                  Join
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
