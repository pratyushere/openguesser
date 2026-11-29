import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ExternalLink, Home } from 'lucide-react';

export const metadata = {
  title: 'Legal & Attribution | OpenGuessr',
  description: 'Legal information and attribution for OpenGuessr',
};

export default function LegalPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container max-w-4xl mx-auto px-4 py-12">
        {/* Header */}
        <div className="mb-8">
          <Link href="/">
            <Button variant="ghost" size="sm" className="mb-4">
              <Home className="w-4 h-4 mr-2" />
              Back to Home
            </Button>
          </Link>
          <h1 className="text-4xl font-bold mb-2">Legal & Attribution</h1>
          <p className="text-muted-foreground">
            OpenGuessr is built with open-source technologies and freely available data sources.
          </p>
        </div>

        {/* Content */}
        <div className="space-y-8">
          {/* Mapillary */}
          <section className="bg-card border border-border rounded-lg p-6">
            <h2 className="text-2xl font-semibold mb-3 flex items-center gap-2">
              <img 
                src="https://www.mapillary.com/assets/images/mapillary-logo.svg" 
                alt="Mapillary" 
                className="h-6"
              />
              Mapillary
            </h2>
            <p className="text-muted-foreground mb-4">
              Street-level imagery is provided by Mapillary, a collaborative street-level imagery
              platform owned by Meta.
            </p>
            <div className="bg-muted p-4 rounded-md mb-4">
              <p className="text-sm font-mono">
                Imagery © Mapillary contributors
                <br />
                Licensed under CC BY-SA 4.0
              </p>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              All street-level panorama images used in OpenGuessr are sourced from Mapillary and
              are licensed under the{' '}
              <a
                href="https://creativecommons.org/licenses/by-sa/4.0/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline inline-flex items-center gap-1"
              >
                Creative Commons Attribution-ShareAlike 4.0 International License
                <ExternalLink className="w-3 h-3" />
              </a>
              . This means you are free to share and adapt the images as long as you give
              appropriate credit and distribute under the same license.
            </p>
            <a
              href="https://www.mapillary.com"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button variant="outline" size="sm">
                Visit Mapillary
                <ExternalLink className="w-4 h-4 ml-2" />
              </Button>
            </a>
          </section>

          {/* OpenStreetMap */}
          <section className="bg-card border border-border rounded-lg p-6">
            <h2 className="text-2xl font-semibold mb-3 flex items-center gap-2">
              OpenStreetMap
            </h2>
            <p className="text-muted-foreground mb-4">
              Map data and tiles are provided by OpenStreetMap, a collaborative project to create
              a free editable map of the world.
            </p>
            <div className="bg-muted p-4 rounded-md mb-4">
              <p className="text-sm font-mono">
                © OpenStreetMap contributors
                <br />
                Licensed under ODbL 1.0
              </p>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              OpenStreetMap data is licensed under the{' '}
              <a
                href="https://opendatacommons.org/licenses/odbl/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline inline-flex items-center gap-1"
              >
                Open Database License (ODbL)
                <ExternalLink className="w-3 h-3" />
              </a>
              . Any rights in individual contents of the database are licensed under the{' '}
              <a
                href="https://opendatacommons.org/licenses/dbcl/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline inline-flex items-center gap-1"
              >
                Database Contents License
                <ExternalLink className="w-3 h-3" />
              </a>
              .
            </p>
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button variant="outline" size="sm">
                View OSM Copyright
                <ExternalLink className="w-4 h-4 ml-2" />
              </Button>
            </a>
          </section>

          {/* Natural Earth */}
          <section className="bg-card border border-border rounded-lg p-6">
            <h2 className="text-2xl font-semibold mb-3">Natural Earth</h2>
            <p className="text-muted-foreground mb-4">
              Country boundaries and geographic data used for location sampling are provided by
              Natural Earth.
            </p>
            <div className="bg-muted p-4 rounded-md mb-4">
              <p className="text-sm font-mono">Public Domain</p>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              Natural Earth is a public domain map dataset available at 1:10m, 1:50m, and 1:110m
              scales. It is free for use in any type of project. All versions of Natural Earth
              raster and vector map data are in the{' '}
              <a
                href="https://creativecommons.org/publicdomain/zero/1.0/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline inline-flex items-center gap-1"
              >
                public domain (CC0)
                <ExternalLink className="w-3 h-3" />
              </a>
              .
            </p>
            <a
              href="https://www.naturalearthdata.com"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button variant="outline" size="sm">
                Visit Natural Earth
                <ExternalLink className="w-4 h-4 ml-2" />
              </Button>
            </a>
          </section>

          {/* MapLibre */}
          <section className="bg-card border border-border rounded-lg p-6">
            <h2 className="text-2xl font-semibold mb-3">MapLibre GL JS</h2>
            <p className="text-muted-foreground mb-4">
              Interactive maps are powered by MapLibre GL JS, an open-source TypeScript library for
              rendering interactive maps.
            </p>
            <div className="bg-muted p-4 rounded-md mb-4">
              <p className="text-sm font-mono">
                Licensed under BSD 3-Clause License
              </p>
            </div>
            <a
              href="https://maplibre.org"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button variant="outline" size="sm">
                Visit MapLibre
                <ExternalLink className="w-4 h-4 ml-2" />
              </Button>
            </a>
          </section>

          {/* OpenGuessr */}
          <section className="bg-card border border-border rounded-lg p-6">
            <h2 className="text-2xl font-semibold mb-3">OpenGuessr</h2>
            <p className="text-muted-foreground mb-4">
              OpenGuessr is an open-source project that aims to provide a free alternative to
              commercial geography guessing games.
            </p>
            <div className="bg-muted p-4 rounded-md mb-4">
              <p className="text-sm font-mono">
                Licensed under MIT License
              </p>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              The OpenGuessr source code is available on GitHub and is licensed under the MIT
              License. You are free to use, modify, and distribute the code as long as you include
              the original copyright notice.
            </p>
            <a
              href="https://github.com/yourusername/openguessr"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button variant="outline" size="sm">
                View on GitHub
                <ExternalLink className="w-4 h-4 ml-2" />
              </Button>
            </a>
          </section>

          {/* Privacy & Terms */}
          <section className="bg-card border border-border rounded-lg p-6">
            <h2 className="text-2xl font-semibold mb-3">Privacy & Terms</h2>
            <p className="text-muted-foreground mb-4">
              OpenGuessr respects your privacy. We collect minimal data necessary for the
              application to function.
            </p>
            <ul className="list-disc list-inside space-y-2 text-sm text-muted-foreground">
              <li>
                Authentication: We use Supabase Auth for secure authentication. Your email is only
                used for account management and is never shared with third parties.
              </li>
              <li>
                Game Data: Your game scores, statistics, and preferences are stored to provide
                leaderboards and track your progress.
              </li>
              <li>
                Cookies: We use essential cookies for authentication and session management only.
              </li>
              <li>
                Analytics: No third-party analytics or tracking scripts are used.
              </li>
              <li>
                User Content: Custom maps and usernames you create are public and may be viewed by
                other users.
              </li>
            </ul>
          </section>

          {/* Disclaimer */}
          <section className="bg-muted border border-border rounded-lg p-6">
            <h2 className="text-xl font-semibold mb-3">Disclaimer</h2>
            <p className="text-sm text-muted-foreground">
              OpenGuessr is provided "as is" without warranty of any kind. The accuracy of
              locations, map data, and imagery cannot be guaranteed. This is a fan project and is
              not affiliated with, endorsed by, or connected to GeoGuessr AB or any other
              commercial geography game.
            </p>
          </section>

          {/* Contact */}
          <section className="text-center pt-8 border-t border-border">
            <p className="text-sm text-muted-foreground mb-4">
              Questions or concerns about legal matters?
            </p>
            <a href="mailto:legal@openguessr.com">
              <Button variant="outline">
                Contact Us
                <ExternalLink className="w-4 h-4 ml-2" />
              </Button>
            </a>
          </section>
        </div>
      </div>
    </div>
  );
}
