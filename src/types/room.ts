/**
 * Room and Multiplayer types
 */

import { z } from "zod";

export const RoomStatusSchema = z.enum(["waiting", "starting", "in_progress", "completed"]);
export type RoomStatus = z.infer<typeof RoomStatusSchema>;

export interface Room {
  id: string;
  code: string;
  name: string;
  host_id: string;
  is_public: boolean;
  password_hash: string | null;
  max_players: number;
  current_players: number;
  
  // Game settings
  map_id: string | null;
  game_mode: string;
  rounds: number;
  time_limit: number;
  movement_allowed: boolean;
  pan_allowed: boolean;
  zoom_allowed: boolean;
  
  // State
  status: RoomStatus;
  match_id: string | null;
  
  // Timestamps
  created_at: string;
  updated_at: string;
  last_activity_at: string;
}

export interface RoomPlayer {
  id: string;
  room_id: string;
  user_id: string;
  is_ready: boolean;
  is_host: boolean;
  joined_at: string;
  last_seen_at: string;
  
  // Joined profile data
  profile?: {
    username: string;
    avatar_url: string | null;
  };
}

export interface RoomChatMessage {
  id: string;
  room_id: string;
  user_id: string;
  message: string;
  created_at: string;
  
  // Joined profile data
  username?: string;
}

export interface RoomDetails {
  room: Room;
  players: RoomPlayer[];
  chat: RoomChatMessage[];
}

export interface PublicRoomListItem {
  id: string;
  code: string;
  name: string;
  host_id: string;
  host_username: string;
  host_avatar_url: string | null;
  max_players: number;
  current_players: number;
  game_mode: string;
  rounds: number;
  time_limit: number;
  map_name: string | null;
  status: RoomStatus;
  created_at: string;
}

export const CreateRoomSchema = z.object({
  name: z.string().min(1).max(100),
  isPublic: z.boolean().default(true),
  password: z.string().min(4).max(50).optional(),
  maxPlayers: z.number().int().min(2).max(20).default(10),
  
  // Game settings
  mapId: z.string().uuid().optional(),
  gameMode: z.enum(["classic", "moving", "no-move", "nmpz", "country-streak"]).default("classic"),
  rounds: z.number().int().min(1).max(20).default(5),
  timeLimit: z.number().int().min(0).max(600).default(0),
  movementAllowed: z.boolean().default(true),
  panAllowed: z.boolean().default(true),
  zoomAllowed: z.boolean().default(true),
});
export type CreateRoomInput = z.infer<typeof CreateRoomSchema>;

export const JoinRoomSchema = z.object({
  password: z.string().optional(),
});
export type JoinRoomInput = z.infer<typeof JoinRoomSchema>;

export const SendChatSchema = z.object({
  message: z.string().min(1).max(500),
});
export type SendChatInput = z.infer<typeof SendChatSchema>;
