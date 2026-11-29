import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Map, Users, Trophy, Settings } from "lucide-react";

export function Navbar() {
  return (
    <nav className="border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto px-4">
        <div className="flex h-16 items-center justify-between">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 font-bold text-xl">
            <div className="rounded-lg bg-primary p-2 text-primary-foreground">
              <Map className="h-5 w-5" />
            </div>
            <span>OpenGuessr</span>
          </Link>

          {/* Navigation */}
          <div className="flex items-center gap-6">
            <Link
              href="/play"
              className="text-sm font-medium transition-colors hover:text-primary"
            >
              Play
            </Link>
            <Link
              href="/maps"
              className="text-sm font-medium transition-colors hover:text-primary"
            >
              Maps
            </Link>
            <Link
              href="/rooms"
              className="text-sm font-medium transition-colors hover:text-primary"
            >
              Rooms
            </Link>
            <Link
              href="/leaderboard"
              className="text-sm font-medium transition-colors hover:text-primary"
            >
              Leaderboard
            </Link>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon">
              <Settings className="h-5 w-5" />
            </Button>
            <Button variant="outline">Sign In</Button>
            <Button>Sign Up</Button>
          </div>
        </div>
      </div>
    </nav>
  );
}
