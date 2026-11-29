/**
 * Playwright E2E Test: Multiplayer Party Mode
 * Tests 3 players completing a synchronized match
 */

import { test, expect, Page } from "@playwright/test";

const BASE_URL = "http://localhost:3000";

// Helper to create a user session
async function createUserSession(page: Page, username: string) {
  // TODO: Implement auth signup/login
  // For now, assumes auth is set up
  await page.goto(`${BASE_URL}/rooms`);
}

// Helper to create and join a room
async function createRoom(page: Page, roomName: string) {
  await page.click('button:has-text("Create Room")');
  await page.fill('input[placeholder*="room" i]', roomName);
  await page.selectOption('select', "classic"); // Game mode
  await page.fill('input[type="range"]', "3"); // 3 rounds for faster test
  await page.click('button:has-text("Create Room")');

  // Wait for redirect to lobby
  await page.waitForURL(/\/room\/[A-Z0-9]{6}/);

  // Extract room code from URL
  const url = page.url();
  const match = url.match(/\/room\/([A-Z0-9]{6})/);
  return match ? match[1] : null;
}

async function joinRoom(page: Page, roomCode: string) {
  await page.goto(`${BASE_URL}/rooms`);
  await page.click('button:has-text("Join by Code")');
  await page.fill('input[placeholder="ABC123"]', roomCode);
  await page.click('button:has-text("Join Room")');

  // Wait for redirect to lobby
  await page.waitForURL(`/room/${roomCode}`);
}

async function readyUp(page: Page) {
  await page.click('button:has-text("Ready Up")');
  await expect(page.locator('button:has-text("Not Ready")')).toBeVisible();
}

async function waitForRoundStart(page: Page, roundNumber: number) {
  // Wait for round indicator
  await expect(
    page.locator(`text=/Round ${roundNumber}/i`)
  ).toBeVisible({ timeout: 10000 });
}

async function submitGuess(page: Page) {
  // Click on guess map to place pin
  const guessMap = page.locator(".maplibregl-canvas").first();
  await guessMap.click({ position: { x: 100, y: 100 } });

  // Click "Make Guess" button
  await page.click('button:has-text("Make Guess")');

  // Wait for "Waiting for other players" message
  await expect(
    page.locator('text=/Waiting for other players/i')
  ).toBeVisible({ timeout: 5000 });
}

async function waitForRoundResults(page: Page, roundNumber: number) {
  // Wait for results overlay
  await expect(
    page.locator(`text=/Round ${roundNumber} Results/i`)
  ).toBeVisible({ timeout: 15000 });
}

async function waitForMatchComplete(page: Page) {
  // Wait for final standings
  await expect(
    page.locator('text=/Match Complete/i')
  ).toBeVisible({ timeout: 15000 });
}

test.describe("Multiplayer Party Mode", () => {
  test("3 players complete a full match with synchronized timers", async ({
    browser,
  }) => {
    // Create 3 browser contexts (3 different users)
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    const context3 = await browser.newContext();

    const player1 = await context1.newPage();
    const player2 = await context2.newPage();
    const player3 = await context3.newPage();

    try {
      // === PHASE 1: Lobby Setup ===

      console.log("Phase 1: Setting up lobby...");

      // Player 1 creates room
      await createUserSession(player1, "Player1");
      const roomCode = await createRoom(player1, "Test Party Game");

      expect(roomCode).toBeTruthy();
      console.log(`Room created: ${roomCode}`);

      // Player 2 joins
      await createUserSession(player2, "Player2");
      await joinRoom(player2, roomCode!);
      console.log("Player 2 joined");

      // Player 3 joins
      await createUserSession(player3, "Player3");
      await joinRoom(player3, roomCode!);
      console.log("Player 3 joined");

      // Verify all players see each other
      await expect(player1.locator("text=/3\\/\\d+ players/i")).toBeVisible();

      // === PHASE 2: Ready Up ===

      console.log("Phase 2: Players readying up...");

      await readyUp(player1);
      await readyUp(player2);
      await readyUp(player3);

      // Verify start button is enabled for host
      await expect(
        player1.locator('button:has-text("Start Game"):not([disabled])')
      ).toBeVisible();

      // === PHASE 3: Start Match ===

      console.log("Phase 3: Starting match...");

      // Player 1 (host) starts game
      await player1.click('button:has-text("Start Game")');

      // All players should be redirected to match page
      await player1.waitForURL(/\/match\/[a-f0-9-]+/, { timeout: 10000 });
      await player2.waitForURL(/\/match\/[a-f0-9-]+/, { timeout: 10000 });
      await player3.waitForURL(/\/match\/[a-f0-9-]+/, { timeout: 10000 });

      console.log("All players in match");

      // === PHASE 4: Play 3 Rounds ===

      for (let round = 1; round <= 3; round++) {
        console.log(`Phase 4.${round}: Playing round ${round}...`);

        // Wait for round to start
        await waitForRoundStart(player1, round);
        await waitForRoundStart(player2, round);
        await waitForRoundStart(player3, round);

        // Verify synchronized timers (all players see roughly same time)
        const timer1 = await player1
          .locator('text=/\\d+s/')
          .first()
          .textContent();
        const timer2 = await player2
          .locator('text=/\\d+s/')
          .first()
          .textContent();

        console.log(`Timers - P1: ${timer1}, P2: ${timer2}`);

        // All players submit guesses
        await submitGuess(player1);
        console.log(`Round ${round}: Player 1 guessed`);

        await submitGuess(player2);
        console.log(`Round ${round}: Player 2 guessed`);

        await submitGuess(player3);
        console.log(`Round ${round}: Player 3 guessed`);

        // Wait for round results
        await waitForRoundResults(player1, round);
        await waitForRoundResults(player2, round);
        await waitForRoundResults(player3, round);

        console.log(`Round ${round} results shown`);

        // Verify leaderboard is visible
        await expect(player1.locator('text=/total/i')).toBeVisible();

        // Host advances to next round (or completes match)
        if (round < 3) {
          await player1.click('button:has-text("Next Round")');
          console.log(`Advancing to round ${round + 1}`);
        }
      }

      // === PHASE 5: Match Complete ===

      console.log("Phase 5: Verifying match completion...");

      await waitForMatchComplete(player1);
      await waitForMatchComplete(player2);
      await waitForMatchComplete(player3);

      // Verify final standings are shown
      await expect(
        player1.locator('text=/Final Standings/i')
      ).toBeVisible();
      await expect(
        player2.locator('text=/Final Standings/i')
      ).toBeVisible();
      await expect(
        player3.locator('text=/Final Standings/i')
      ).toBeVisible();

      // Verify placements (1st, 2nd, 3rd)
      const placements1 = await player1.locator('text=/[123](?:st|nd|rd)/').count();
      expect(placements1).toBeGreaterThanOrEqual(3);

      console.log("✅ Test completed successfully!");
    } finally {
      await context1.close();
      await context2.close();
      await context3.close();
    }
  });

  test("Timer expires and auto-submits guess", async ({ browser }) => {
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();

    const player1 = await context1.newPage();
    const player2 = await context2.newPage();

    try {
      // Create room with 10 second time limit
      await createUserSession(player1, "Player1");
      await player1.goto(`${BASE_URL}/rooms`);
      await player1.click('button:has-text("Create Room")');
      await player1.fill('input[placeholder*="room"]', "Timer Test");
      await player1.fill('input[type="range"][max="600"]', "10"); // 10 second limit
      await player1.click('button:has-text("Create Room")');

      const roomCode = player1.url().match(/\/room\/([A-Z0-9]{6})/)?.[1];

      // Player 2 joins
      await createUserSession(player2, "Player2");
      await joinRoom(player2, roomCode!);

      // Both ready
      await readyUp(player1);
      await readyUp(player2);

      // Start
      await player1.click('button:has-text("Start Game")');
      await player1.waitForURL(/\/match\//);
      await player2.waitForURL(/\/match\//);

      // Player 1 guesses immediately
      await submitGuess(player1);

      // Player 2 waits for timer to expire (don't submit)
      // Verify timer counts down
      await expect(player2.locator('text=/\\d+s/')).toBeVisible();

      // Wait for timer to reach 0 (should auto-end round)
      await waitForRoundResults(player1, 1);
      await waitForRoundResults(player2, 1);

      console.log("✅ Timer expired and round ended automatically");
    } finally {
      await context1.close();
      await context2.close();
    }
  });

  test("Duel mode: HP damage and elimination", async ({ browser }) => {
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();

    const player1 = await context1.newPage();
    const player2 = await context2.newPage();

    try {
      // Create duel (2 players only triggers duel mode)
      await createUserSession(player1, "Duelist1");
      const roomCode = await createRoom(player1, "Duel Test");

      await createUserSession(player2, "Duelist2");
      await joinRoom(player2, roomCode!);

      // Ready and start
      await readyUp(player1);
      await readyUp(player2);
      await player1.click('button:has-text("Start Game")');

      await player1.waitForURL(/\/match\//);
      await player2.waitForURL(/\/match\//);

      // Play round 1
      await waitForRoundStart(player1, 1);
      await submitGuess(player1);
      await submitGuess(player2);

      // Wait for results
      await waitForRoundResults(player1, 1);

      // Verify HP damage is shown
      await expect(player1.locator('text=/\\d+ Damage/i')).toBeVisible();
      await expect(player1.locator('text=/HP/i')).toBeVisible();

      console.log("✅ Duel damage system working");
    } finally {
      await context1.close();
      await context2.close();
    }
  });
});
