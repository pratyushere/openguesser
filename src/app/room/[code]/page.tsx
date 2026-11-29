"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Crown,
  Check,
  X,
  UserMinus,
  Settings,
  Copy,
  Loader2,
  Send,
  LogOut,
} from "lucide-react";
import { RealtimeChannel } from "@supabase/supabase-js";

interface Player {
  id: string;
  user_id: string;
  is_ready: boolean;
  is_host: boolean;
  joined_at: string;
  profile: {
    username: string;
    avatar_url: string | null;
  };
}

interface ChatMessage {
  id: string;
  user_id: string;
  username: string;
  message: string;
  created_at: string;
}

interface Room {
  id: string;
  code: string;
  name: string;
  host_id: string;
  is_public: boolean;
  max_players: number;
  current_players: number;
  game_mode: string;
  rounds: number;
  time_limit: number;
  status: string;
}

export default function LobbyPage() {
  const params = useParams();
  const router = useRouter();
  const code = (params.code as string).toUpperCase();
  const supabase = createClient();

  const [room, setRoom] = useState<Room | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  
  // Chat state
  const [chatInput, setChatInput] = useState("");
  const [sending, setSending] = useState(false);
  const [starting, setStarting] = useState(false);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  
  // Realtime channels
  const channelRef = useRef<RealtimeChannel | null>(null);
  
  // Listen for match start
  useEffect(() => {
    if (!channelRef.current) return;

    const matchStartHandler = channelRef.current.on(
      "broadcast",
      { event: "match_start" },
      (payload) => {
        // Another player (host) started the match
        if (payload.payload?.match_id) {
          router.push(`/match/${payload.payload.match_id}`);
        }
      }
    );

    return () => {
      if (matchStartHandler) {
        channelRef.current?.unsubscribe();
      }
    };
  }, [router]);

  useEffect(() => {
    initializeLobby();
    
    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
      }
    };
  }, [code]);

  const initializeLobby = async () => {
    try {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUserId(user?.id || null);

      // Fetch room details
      await fetchRoomData();

      // Set up realtime subscriptions
      setupRealtimeSubscriptions();
    } catch (error) {
      console.error("Failed to initialize lobby:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRoomData = async () => {
    try {
      const response = await fetch(`/api/rooms/${code}`);
      
      if (!response.ok) {
        throw new Error("Room not found");
      }

      const data = await response.json();
      setRoom(data.room);
      setPlayers(data.players || []);
      setChatMessages(data.chat || []);
    } catch (error) {
      console.error("Failed to fetch room:", error);
      router.push("/rooms");
    }
  };

  const setupRealtimeSubscriptions = () => {
    const channel = supabase.channel(`room:${code}`);

    // Subscribe to room updates
    channel
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "rooms",
          filter: `code=eq.${code}`,
        },
        (payload) => {
          if (payload.eventType === "UPDATE") {
            setRoom(payload.new as Room);
          } else if (payload.eventType === "DELETE") {
            router.push("/rooms");
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "room_players",
        },
        () => {
          // Refetch players on any change
          fetchRoomData();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "room_chat",
        },
        () => {
          // Refetch chat on new message
          fetchRoomData();
          scrollToBottom();
        }
      )
      .subscribe();

    channelRef.current = channel;
  };

  const scrollToBottom = () => {
    setTimeout(() => {
      if (chatContainerRef.current) {
        chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
      }
    }, 100);
  };

  const handleToggleReady = async () => {
    if (!currentUserId) return;

    const currentPlayer = players.find((p) => p.user_id === currentUserId);
    if (!currentPlayer) return;

    try {
      await fetch(`/api/rooms/${code}/ready`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isReady: !currentPlayer.is_ready }),
      });
    } catch (error) {
      console.error("Failed to toggle ready:", error);
    }
  };

  const handleKick = async (userId: string) => {
    try {
      await fetch(`/api/rooms/${code}/kick`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
    } catch (error) {
      console.error("Failed to kick player:", error);
    }
  };

  const handleLeave = async () => {
    try {
      await fetch(`/api/rooms/${code}/leave`, {
        method: "POST",
      });
      router.push("/rooms");
    } catch (error) {
      console.error("Failed to leave room:", error);
    }
  };

  const handleStartGame = async () => {
    setStarting(true);

    try {
      const response = await fetch("/api/matches/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomCode: code }),
      });

      if (!response.ok) {
        const error = await response.json();
        alert(error.error || "Failed to start game");
        return;
      }

      const data = await response.json();

      // Broadcast match start to all players
      if (channelRef.current) {
        await channelRef.current.send({
          type: "broadcast",
          event: "match_start",
          payload: data,
        });
      }

      // Navigate to match
      router.push(`/match/${data.match_id}`);
    } catch (error) {
      console.error("Failed to start game:", error);
      alert("Failed to start game");
    } finally {
      setStarting(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!chatInput.trim() || sending) return;

    setSending(true);
    
    try {
      await fetch(`/api/rooms/${code}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: chatInput.trim() }),
      });
      
      setChatInput("");
    } catch (error) {
      console.error("Failed to send message:", error);
    } finally {
      setSending(false);
    }
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(code);
    // TODO: Show toast
  };

  const handleCopyLink = () => {
    const link = `${window.location.origin}/room/${code}`;
    navigator.clipboard.writeText(link);
    // TODO: Show toast
  };

  const isHost = currentUserId === room?.host_id;
  const currentPlayer = players.find((p) => p.user_id === currentUserId);
  const readyCount = players.filter((p) => p.is_ready).length;
  const canStart = readyCount >= 2 && players.length >= 2 && !starting;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!room) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p>Room not found</p>
        <Button onClick={() => router.push("/rooms")}>Browse Rooms</Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20 py-8 px-4">
      <div className="container mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-3xl font-bold">{room.name}</h1>
              <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-lg font-bold text-primary">
                    {code}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleCopyCode}
                    className="h-6 px-2"
                  >
                    <Copy className="w-3 h-3" />
                  </Button>
                </div>
                <Badge variant={room.is_public ? "default" : "secondary"}>
                  {room.is_public ? "Public" : "Private"}
                </Badge>
                <span>
                  {room.current_players} / {room.max_players} players
                </span>
              </div>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={handleCopyLink}>
                <Copy className="w-4 h-4 mr-2" />
                Copy Link
              </Button>
              <Button variant="outline" onClick={handleLeave}>
                <LogOut className="w-4 h-4 mr-2" />
                Leave
              </Button>
            </div>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {/* Players List */}
          <div className="md:col-span-2 space-y-6">
            {/* Players */}
            <div className="bg-card border rounded-lg p-6">
              <h2 className="text-xl font-bold mb-4">
                Players ({players.length}/{room.max_players})
              </h2>

              <div className="space-y-2">
                {players.map((player) => (
                  <div
                    key={player.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/30"
                  >
                    <div className="flex items-center gap-3">
                      {player.is_host && (
                        <Crown className="w-5 h-5 text-yellow-500" />
                      )}
                      <div>
                        <div className="font-semibold">
                          {player.profile.username}
                        </div>
                        {player.is_ready && (
                          <div className="text-xs text-green-600 flex items-center gap-1">
                            <Check className="w-3 h-3" />
                            Ready
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      {player.is_ready ? (
                        <Badge variant="default">Ready</Badge>
                      ) : (
                        <Badge variant="outline">Not Ready</Badge>
                      )}

                      {isHost && player.user_id !== currentUserId && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleKick(player.user_id)}
                        >
                          <UserMinus className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Ready Toggle */}
              {currentPlayer && (
                <div className="mt-4 pt-4 border-t">
                  <Button
                    onClick={handleToggleReady}
                    variant={currentPlayer.is_ready ? "outline" : "default"}
                    className="w-full"
                    size="lg"
                  >
                    {currentPlayer.is_ready ? (
                      <>
                        <X className="w-5 h-5 mr-2" />
                        Not Ready
                      </>
                    ) : (
                      <>
                        <Check className="w-5 h-5 mr-2" />
                        Ready Up
                      </>
                    )}
                  </Button>
                </div>
              )}

              {/* Start Game (Host Only) */}
              {isHost && (
                <div className="mt-4">
                  <Button
                    size="lg"
                    className="w-full"
                    disabled={!canStart || loading}
                    onClick={handleStartGame}
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                        Starting...
                      </>
                    ) : (
                      <>
                        Start Game
                        {!canStart && ` (Need ${2 - readyCount} more ready)`}
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>

            {/* Game Settings */}
            <div className="bg-card border rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold">Game Settings</h2>
                {isHost && (
                  <Button variant="ghost" size="sm">
                    <Settings className="w-4 h-4" />
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Mode:</span>
                  <div className="font-semibold capitalize">{room.game_mode}</div>
                </div>
                <div>
                  <span className="text-muted-foreground">Rounds:</span>
                  <div className="font-semibold">{room.rounds}</div>
                </div>
                <div>
                  <span className="text-muted-foreground">Time Limit:</span>
                  <div className="font-semibold">
                    {room.time_limit === 0 ? "Unlimited" : `${room.time_limit}s`}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Chat */}
          <div className="bg-card border rounded-lg flex flex-col h-[600px]">
            <div className="p-4 border-b">
              <h2 className="font-bold">Chat</h2>
            </div>

            <div
              ref={chatContainerRef}
              className="flex-1 overflow-y-auto p-4 space-y-3"
            >
              {chatMessages.length === 0 ? (
                <div className="text-center text-muted-foreground text-sm py-8">
                  No messages yet. Say hello!
                </div>
              ) : (
                chatMessages.map((msg) => (
                  <div key={msg.id} className="text-sm">
                    <span className="font-semibold text-primary">
                      {msg.username}:
                    </span>{" "}
                    <span>{msg.message}</span>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleSendMessage} className="p-4 border-t">
              <div className="flex gap-2">
                <Input
                  placeholder="Type a message..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  maxLength={500}
                  disabled={sending}
                />
                <Button type="submit" size="icon" disabled={sending || !chatInput.trim()}>
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
