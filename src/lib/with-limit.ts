/** Gives up waiting after `ms`. The work itself may still go on. */
export async function withLimit<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("too_slow")), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
