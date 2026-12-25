export interface BootConfig {
  port: number;
}

export function resolveBootConfig(env: Record<string, string | undefined>): BootConfig {
  return { port: Number(env.PORT ?? 3002) };
}
