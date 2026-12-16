export async function registerPwa(): Promise<void> {
  if (
    !import.meta.env.PROD ||
    !('serviceWorker' in navigator) ||
    !location.protocol.startsWith('http')
  )
    return;
  try {
    await navigator.serviceWorker.register('./sw.js');
  } catch {
    /* The live tuner remains usable if caching is denied. */
  }
}
