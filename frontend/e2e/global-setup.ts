import { execFileSync } from "node:child_process";
import path from "node:path";

/**
 * Browser tests buy real (demo) stock. Top the demo catalog up before every run so
 * repeated runs never sell it out. Development database only: the command refuses to run otherwise.
 */
export default function globalSetup() {
  const backend = path.resolve(__dirname, "../../backend");
  execFileSync(path.join(backend, ".venv/bin/python"), ["manage.py", "seed_demo_catalog", "--restock"], {
    cwd: backend,
    stdio: "inherit",
  });
}
