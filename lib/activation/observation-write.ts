/** Retry one failed best-effort write. The database unique key makes retries idempotent. */
export async function writeObservation(write:()=>PromiseLike<{error:{code?:string}|null}>) {
  for(let attempt=0;attempt<2;attempt++) {
    try {
      const {error}=await write();
      if(!error || error.code === "23505") return true;
      if(attempt === 1) console.error("Product activity recording failed",error.code ?? "unknown");
    } catch {
      if(attempt === 1) console.error("Product activity recording failed", "network");
    }
  }
  return false;
}
