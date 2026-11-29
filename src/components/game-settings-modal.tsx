"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Settings, Info } from "lucide-react";
import {
  GameMode,
  GameModeLabels,
  GameModeDescriptions,
  GameSettings,
} from "@/types/game";

interface GameSettingsModalProps {
  onStart: (mode: GameMode, settings: GameSettings) => void;
  defaultSettings?: Partial<GameSettings>;
}

export function GameSettingsModal({
  onStart,
  defaultSettings,
}: GameSettingsModalProps) {
  const [mode, setMode] = useState<GameMode>("classic");
  const [settings, setSettings] = useState<GameSettings>({
    rounds: defaultSettings?.rounds || 5,
    timeLimit: defaultSettings?.timeLimit || 0,
    movementAllowed: defaultSettings?.movementAllowed ?? true,
    panAllowed: defaultSettings?.panAllowed ?? true,
    zoomAllowed: defaultSettings?.zoomAllowed ?? true,
    countries: defaultSettings?.countries || undefined,
    excludeCountries: defaultSettings?.excludeCountries || undefined,
  });

  // Auto-update movement settings based on mode
  const handleModeChange = (newMode: GameMode) => {
    setMode(newMode);

    switch (newMode) {
      case "classic":
      case "moving":
        setSettings((s) => ({
          ...s,
          movementAllowed: true,
          panAllowed: true,
          zoomAllowed: true,
        }));
        break;
      case "no-move":
        setSettings((s) => ({
          ...s,
          movementAllowed: false,
          panAllowed: true,
          zoomAllowed: true,
        }));
        break;
      case "nmpz":
        setSettings((s) => ({
          ...s,
          movementAllowed: false,
          panAllowed: false,
          zoomAllowed: false,
        }));
        break;
      case "country-streak":
        setSettings((s) => ({
          ...s,
          movementAllowed: true,
          panAllowed: true,
          zoomAllowed: true,
          rounds: 999, // Unlimited until wrong
        }));
        break;
    }
  };

  const handleStart = () => {
    onStart(mode, settings);
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="lg" variant="outline">
          <Settings className="mr-2 h-5 w-5" />
          Custom Game
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Game Settings</DialogTitle>
          <DialogDescription>
            Everything GeoGuessr locks behind its paid plan is free here. No limits!
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="mode" className="mt-4">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="mode">Game Mode</TabsTrigger>
            <TabsTrigger value="rules">Rules</TabsTrigger>
            <TabsTrigger value="filters">Filters</TabsTrigger>
          </TabsList>

          {/* MODE TAB */}
          <TabsContent value="mode" className="space-y-4 mt-4">
            <div className="space-y-3">
              {(["classic", "no-move", "nmpz", "country-streak"] as GameMode[]).map(
                (m) => (
                  <div
                    key={m}
                    className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                      mode === m
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/50"
                    }`}
                    onClick={() => handleModeChange(m)}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className="font-semibold">{GameModeLabels[m]}</h3>
                        <p className="text-sm text-muted-foreground mt-1">
                          {GameModeDescriptions[m]}
                        </p>
                      </div>
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                          mode === m
                            ? "border-primary bg-primary"
                            : "border-muted-foreground"
                        }`}
                      >
                        {mode === m && (
                          <div className="w-2 h-2 rounded-full bg-background" />
                        )}
                      </div>
                    </div>
                  </div>
                )
              )}
            </div>

            <div className="p-4 bg-muted/50 rounded-lg flex items-start gap-2">
              <Info className="w-4 h-4 text-primary mt-0.5" />
              <p className="text-sm text-muted-foreground">
                <strong>All modes are FREE and UNLIMITED.</strong> GeoGuessr requires
                a paid subscription for most of these features.
              </p>
            </div>
          </TabsContent>

          {/* RULES TAB */}
          <TabsContent value="rules" className="space-y-4 mt-4">
            {mode !== "country-streak" && (
              <div className="space-y-2">
                <Label htmlFor="rounds">
                  Number of Rounds: {settings.rounds}
                </Label>
                <Input
                  id="rounds"
                  type="range"
                  min="1"
                  max="20"
                  value={settings.rounds}
                  onChange={(e) =>
                    setSettings({ ...settings, rounds: parseInt(e.target.value) })
                  }
                  className="w-full"
                />
                <p className="text-xs text-muted-foreground">
                  Choose 1-20 rounds (GeoGuessr limits this on free tier)
                </p>
              </div>
            )}

            {mode === "country-streak" && (
              <div className="p-4 bg-primary/10 rounded-lg">
                <h4 className="font-semibold mb-2">Streak Mode</h4>
                <p className="text-sm text-muted-foreground">
                  Rounds continue until you guess the wrong country. Your longest
                  streak is saved!
                </p>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="timeLimit">Time Limit per Round</Label>
              <Select
                value={String(settings.timeLimit)}
                onValueChange={(value) =>
                  setSettings({ ...settings, timeLimit: parseInt(value) })
                }
              >
                <SelectTrigger id="timeLimit">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">No limit</SelectItem>
                  <SelectItem value="10">10 seconds</SelectItem>
                  <SelectItem value="30">30 seconds</SelectItem>
                  <SelectItem value="60">1 minute</SelectItem>
                  <SelectItem value="120">2 minutes</SelectItem>
                  <SelectItem value="180">3 minutes</SelectItem>
                  <SelectItem value="300">5 minutes</SelectItem>
                  <SelectItem value="600">10 minutes</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {mode === "classic" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Movement</Label>
                    <p className="text-xs text-muted-foreground">
                      Navigate to adjacent images
                    </p>
                  </div>
                  <Switch
                    checked={settings.movementAllowed}
                    onCheckedChange={(checked) =>
                      setSettings({ ...settings, movementAllowed: checked })
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label>Panning</Label>
                    <p className="text-xs text-muted-foreground">Look around 360°</p>
                  </div>
                  <Switch
                    checked={settings.panAllowed}
                    onCheckedChange={(checked) =>
                      setSettings({ ...settings, panAllowed: checked })
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label>Zooming</Label>
                    <p className="text-xs text-muted-foreground">Zoom in/out</p>
                  </div>
                  <Switch
                    checked={settings.zoomAllowed}
                    onCheckedChange={(checked) =>
                      setSettings({ ...settings, zoomAllowed: checked })
                    }
                  />
                </div>
              </div>
            )}
          </TabsContent>

          {/* FILTERS TAB */}
          <TabsContent value="filters" className="space-y-4 mt-4">
            <div className="p-4 bg-muted/50 rounded-lg">
              <h4 className="font-semibold mb-2">🚧 Coming in Part 6</h4>
              <p className="text-sm text-muted-foreground">
                Country/continent filters will be available when you create custom
                maps. For now, all games use the World map with global locations.
              </p>
            </div>

            <div className="space-y-2">
              <Label>Include Countries (comma-separated ISO codes)</Label>
              <Input
                placeholder="e.g., US,FR,JP (Coming soon)"
                disabled
                className="opacity-50"
              />
            </div>

            <div className="space-y-2">
              <Label>Exclude Countries</Label>
              <Input
                placeholder="e.g., RU,CN (Coming soon)"
                disabled
                className="opacity-50"
              />
            </div>
          </TabsContent>
        </Tabs>

        <div className="flex justify-between items-center mt-6 pt-6 border-t">
          <div className="text-sm text-muted-foreground">
            💚 All features free forever
          </div>
          <Button onClick={handleStart} size="lg">
            Start Game
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
