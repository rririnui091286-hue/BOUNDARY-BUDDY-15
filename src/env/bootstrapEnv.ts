import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { config as loadDotEnv } from "dotenv";

type BootstrappedEnvState = {
  loadedFiles: string[];
};

const BOOTSTRAP_KEY = "__boundaryBuddyEnvBootstrapped__";
const STATE_KEY = "__boundaryBuddyEnvState__";

type GlobalWithEnvBootstrap = typeof globalThis & {
  [BOOTSTRAP_KEY]?: boolean;
  [STATE_KEY]?: BootstrappedEnvState;
};

const globalState = globalThis as GlobalWithEnvBootstrap;

function bootstrapEnv(): BootstrappedEnvState {
  if (globalState[BOOTSTRAP_KEY] === true && globalState[STATE_KEY]) {
    return globalState[STATE_KEY];
  }

  const loadedFiles: string[] = [];
  const runningNodeTests = process.argv.includes("--test");
  if (runningNodeTests) {
    const state = { loadedFiles };
    globalState[BOOTSTRAP_KEY] = true;
    globalState[STATE_KEY] = state;
    return state;
  }

  const candidates = [".env.local", ".env"];

  for (const candidate of candidates) {
    const candidatePath = resolve(process.cwd(), candidate);
    if (!existsSync(candidatePath)) {
      continue;
    }

    loadDotEnv({ path: candidatePath, override: false });
    loadedFiles.push(candidate);
  }

  const state = { loadedFiles };
  globalState[BOOTSTRAP_KEY] = true;
  globalState[STATE_KEY] = state;
  return state;
}

const bootstrappedState = bootstrapEnv();

export function getLoadedEnvFiles(): string[] {
  return [...bootstrappedState.loadedFiles];
}
