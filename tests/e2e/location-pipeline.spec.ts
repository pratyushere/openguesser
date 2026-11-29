import { test, expect } from "@playwright/test";

test.describe("Location Pipeline API", () => {
  test("GET /api/locations/random returns valid location", async ({ request }) => {
    const response = await request.get("/api/locations/random?region=europe");
    
    expect(response.ok()).toBeTruthy();
    
    const location = await response.json();
    expect(location.id).toBeTruthy();
    expect(location.imageId).toBeTruthy();
    expect(location.coordinate).toBeDefined();
    expect(location.coordinate.lat).toBeGreaterThanOrEqual(-90);
    expect(location.coordinate.lat).toBeLessThanOrEqual(90);
  });

  test("POST /api/locations/batch generates multiple locations", async ({ request }) => {
    const response = await request.post("/api/locations/batch", {
      data: {
        count: 3,
        region: "northAmerica",
      },
    });
    
    expect(response.ok()).toBeTruthy();
    
    const result = await response.json();
    expect(result.locations).toBeDefined();
    expect(result.locations.length).toBeGreaterThan(0);
    expect(result.locations.length).toBeLessThanOrEqual(3);
  });

  test("GET /api/countries returns country list", async ({ request }) => {
    const response = await request.get("/api/countries");
    
    expect(response.ok()).toBeTruthy();
    
    const result = await response.json();
    expect(result.countries).toBeDefined();
    expect(result.countries.length).toBeGreaterThan(100); // Natural Earth has ~180 countries
    expect(result.countries[0].name).toBeTruthy();
    expect(result.countries[0].iso2).toBeTruthy();
  });

  test("Invalid region parameter returns 400", async ({ request }) => {
    const response = await request.get("/api/locations/random?region=invalid");
    
    expect(response.status()).toBe(400);
  });
});
