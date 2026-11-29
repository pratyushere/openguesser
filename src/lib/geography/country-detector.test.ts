import { describe, it, expect } from "vitest";
import { detectCountry, getContinent, areInSameCountry } from "./country-detector";

describe("Country Detector", () => {
  it("detects United States from NYC coordinates", async () => {
    const country = await detectCountry({ lat: 40.7128, lng: -74.0060 });
    expect(country).toBe("United States of America");
  });

  it("detects France from Paris coordinates", async () => {
    const country = await detectCountry({ lat: 48.8566, lng: 2.3522 });
    expect(country).toBe("France");
  });

  it("detects Japan from Tokyo coordinates", async () => {
    const country = await detectCountry({ lat: 35.6762, lng: 139.6503 });
    expect(country).toBe("Japan");
  });

  it("detects Australia from Sydney coordinates", async () => {
    const country = await detectCountry({ lat: -33.8688, lng: 151.2093 });
    expect(country).toBe("Australia");
  });

  it("returns null for ocean coordinates", async () => {
    const country = await detectCountry({ lat: 0, lng: -170 }); // Pacific Ocean
    expect(country).toBeNull();
  });

  it("detects correct continent for coordinates", async () => {
    const continent = await getContinent({ lat: 40.7128, lng: -74.0060 });
    expect(continent).toBe("North America");
  });

  it("confirms two coordinates in same country", async () => {
    const same = await areInSameCountry(
      { lat: 40.7128, lng: -74.0060 }, // NYC
      { lat: 34.0522, lng: -118.2437 }  // LA
    );
    expect(same).toBe(true);
  });

  it("confirms two coordinates in different countries", async () => {
    const same = await areInSameCountry(
      { lat: 40.7128, lng: -74.0060 }, // NYC, USA
      { lat: 48.8566, lng: 2.3522 }    // Paris, France
    );
    expect(same).toBe(false);
  });
});
