export async function runSchedulerTick(handler: () => Promise<void>): Promise<void> {
  await handler();
}

export function startScheduler(handler: () => Promise<void>, intervalMs = 5_000): () => void {
  const id = setInterval(() => {
    void runSchedulerTick(handler);
  }, intervalMs);
  return () => clearInterval(id);
}
