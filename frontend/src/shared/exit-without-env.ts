import { assertRequiredEnv } from "./config";

export function exitWithoutRequiredEnv() {
  try {
    assertRequiredEnv();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
