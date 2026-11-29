import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    mapillaryToken: process.env.MAPILLARY_CLIENT_TOKEN || '',
  });
}
