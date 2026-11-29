import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Map, Users, Sparkles, Trophy, Globe, Zap } from "lucide-react";

export default function Home() {
  return (
    <main className="min-h-[calc(100vh-4rem)]">
      {/* Hero Section */}
      <section className="container mx-auto px-4 py-24">
        <div className="text-center max-w-4xl mx-auto">
          <h1 className="text-6xl font-bold mb-6 bg-gradient-to-r from-primary to-green-400 bg-clip-text text-transparent">
            Explore the World for Free
          </h1>
          <p className="text-xl text-muted-foreground mb-12 leading-relaxed">
            Everything GeoGuessr locks behind its paid plan is free here. Unlimited
            games, custom maps, private rooms, and full statistics. Forever.
          </p>

          {/* CTA Buttons */}
          <div className="flex gap-4 justify-center mb-16">
            <Button asChild size="lg" className="text-lg px-8">
              <Link href="/play">
                <Globe className="mr-2 h-5 w-5" />
                Start Playing
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="text-lg px-8">
              <Link href="/maps">
                <Map className="mr-2 h-5 w-5" />
                Create Map
              </Link>
            </Button>
          </div>

          {/* Feature Grid */}
          <div className="grid md:grid-cols-3 gap-6 mt-16">
            <FeatureCard
              icon={<Zap className="h-8 w-8 text-primary" />}
              title="Unlimited Games"
              description="Play as much as you want. No daily limits, no subscriptions."
            />
            <FeatureCard
              icon={<Map className="h-8 w-8 text-primary" />}
              title="Custom Maps"
              description="Create and share location collections with specific regions or themes."
            />
            <FeatureCard
              icon={<Users className="h-8 w-8 text-primary" />}
              title="Private Rooms"
              description="Invite friends to custom lobbies with your own rules."
            />
            <FeatureCard
              icon={<Sparkles className="h-8 w-8 text-primary" />}
              title="Daily Challenges"
              description="Compete globally on the same locations every day."
            />
            <FeatureCard
              icon={<Trophy className="h-8 w-8 text-primary" />}
              title="Full Statistics"
              description="Track your progress, best scores, and country mastery."
            />
            <FeatureCard
              icon={<Globe className="h-8 w-8 text-primary" />}
              title="Real Imagery"
              description="Powered by Mapillary's global street-level coverage."
            />
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="border-t border-border bg-muted/30 py-16">
        <div className="container mx-auto px-4">
          <div className="grid md:grid-cols-4 gap-8 text-center">
            <StatCard number="100%" label="Free Forever" />
            <StatCard number="∞" label="Unlimited Plays" />
            <StatCard number="195+" label="Countries" />
            <StatCard number="0" label="Paywalls" />
          </div>
        </div>
      </section>
    </main>
  );
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="p-6 rounded-lg border bg-card hover:bg-accent/5 transition-colors">
      <div className="mb-4">{icon}</div>
      <h3 className="font-semibold text-lg mb-2">{title}</h3>
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function StatCard({ number, label }: { number: string; label: string }) {
  return (
    <div>
      <div className="text-4xl font-bold text-primary mb-2">{number}</div>
      <div className="text-muted-foreground">{label}</div>
    </div>
  );
}
