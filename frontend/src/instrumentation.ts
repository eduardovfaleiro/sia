export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { exitWithoutRequiredEnv } = await import("@/shared/exit-without-env");
  exitWithoutRequiredEnv();
}
