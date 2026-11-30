import { checkStagingWhenSelected } from "./lib/staging/config";

export async function register() {
  if (checkStagingWhenSelected(process.env) && process.env.NEXT_RUNTIME === "nodejs") {
    const { installStagingNetworkGuard } = await import("./lib/staging/network");
    installStagingNetworkGuard();
  }
}
