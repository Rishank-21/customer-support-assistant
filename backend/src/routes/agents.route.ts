import { Hono } from "hono"

const router = new Hono()

const capabilities: Record<string, string[]> = {
  support: ["FAQs", "troubleshooting", "conversation history"],
  order: ["order status", "tracking", "cancellations"],
  billing: ["payments", "refunds", "invoices"],
}

router.get("/", (c) =>
  c.json(
    Object.entries(capabilities).map(([type, caps]) => ({
      type,
      capabilities: caps,
    }))
  )
)

router.get("/:type/capabilities", (c) => {
  const type = c.req.param("type")
  const caps = capabilities[type]

  if (!caps) {
    return c.json({ error: "Unknown agent type" }, 404)
  }

  return c.json({ type, capabilities: caps })
})

export default router
