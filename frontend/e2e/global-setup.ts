import { execFileSync } from "node:child_process";
import path from "node:path";

import { ADMIN } from "./helpers";

/**
 * Prepares the development database before every browser run:
 *  - makes sure the test staff login exists,
 *  - removes products and categories left behind by earlier runs,
 *  - tops the demo stock up so repeated runs never sell it out.
 * Every command refuses to run unless the backend is in development mode.
 */
export default function globalSetup() {
  const backend = path.resolve(__dirname, "../../backend");
  // Locally the backend has its own virtualenv; CI installs into the runner's Python (E2E_PYTHON=python).
  const python = process.env.E2E_PYTHON ?? path.join(backend, ".venv/bin/python");
  const run = (...args: string[]) => execFileSync(python, ["manage.py", ...args], { cwd: backend, stdio: "inherit" });

  run("ensure_dev_staff", "--email", ADMIN.email, "--password", ADMIN.password);
  run("purge_e2e_products");
  run("seed_demo_catalog", "--restock");
}

/** Leaves the dev site tidy: the throwaway products tests created are removed again. */
export function removeTestProducts() {
  const backend = path.resolve(__dirname, "../../backend");
  const python = process.env.E2E_PYTHON ?? path.join(backend, ".venv/bin/python");
  execFileSync(python, ["manage.py", "purge_e2e_products"], {
    cwd: backend,
    stdio: "inherit",
  });
}
