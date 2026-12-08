import { execSync } from "node:child_process";

/**
 * Starts the app and PostgreSQL with Docker Compose and waits until both are healthy.
 * Set SKIP_COMPOSE=1 to test an app that is already running at BASE_URL.
 */
export default function globalSetup() {
  if (process.env.SKIP_COMPOSE) return;
  execSync("docker compose up -d --build --wait", { stdio: "inherit" });
}
