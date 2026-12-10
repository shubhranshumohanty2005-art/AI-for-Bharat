import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000",
    trace: "retain-on-failure",
    launchOptions: {
      args: ["--disable-gpu", "--no-sandbox"],
    },
  },
  projects: [
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 5"] },
    },
  ],
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3000",
    url: "http://127.0.0.1:3000/api/health",
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
    env: {
      APP_ENV: "test",
      RATE_LIMIT_PER_MIN: "300",
      USE_FIREBASE_EMULATOR: "true",
      FIREBASE_PROJECT_ID: "ai-for-bharat-8dee3",
      FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
      FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
      NEXT_PUBLIC_USE_FIREBASE_EMULATOR: "true",
      NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
      NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: "ai-for-bharat-8dee3",
      NEXT_PUBLIC_FIREBASE_API_KEY: "emulator-local-api-key",
      NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "ai-for-bharat-8dee3.firebaseapp.com",
      NEXT_PUBLIC_FIREBASE_APP_ID: "1:641959013915:web:emulator",
    },
  },
});
