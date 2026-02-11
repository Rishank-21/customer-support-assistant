import { Context, Next } from "hono"

const requests = new Map<
  string,
  { count: number; resetAt: number }
>()

export function rateLimit(max = 50, windowMs = 60_000) {
  return async (c: Context, next: Next) => {
    const ip = c.req.header("x-forwarded-for") ?? "local"
    const now = Date.now()

    const record = requests.get(ip)
    if (!record || record.resetAt <= now) {
      requests.set(ip, { count: 1, resetAt: now + windowMs })
      await next()
      return
    }

    if (record.count >= max) {
      return c.json({ error: "Too many requests" }, 429)
    }

    record.count += 1
    requests.set(ip, record)
    await next()
  }
}
