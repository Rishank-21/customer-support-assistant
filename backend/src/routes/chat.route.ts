import { Hono } from "hono"
import { streamText } from "hono/streaming"
import { sendMessage } from "../controllers/chat.controller"
import { chatService } from "../services/chat.service"
import { getIO } from "../lib/socket"

const router = new Hono()

// Normal (non-streaming) chat
router.post("/messages", sendMessage)

// Streaming chat
router.post("/messages/stream", async (c) => {
  const body = (await c.req.json()) as {
    message?: unknown
    conversationId?: unknown
    agent?: unknown
  }
  const { message, conversationId, agent } = body

  if (typeof message !== "string" || typeof conversationId !== "string") {
    return c.json(
      { error: "message and conversationId are required" },
      400
    )
  }

  if (
    agent !== undefined &&
    agent !== "support" &&
    agent !== "order" &&
    agent !== "billing"
  ) {
    return c.json({ error: "invalid agent" }, 400)
  }

  const io = getIO()
  if (io) {
    io.to(conversationId).emit("typing", {
      conversationId,
      status: true,
    })
  }

  return streamText(c, async (stream) => {
    // optional typing indicator
    await stream.write("typing...\n")

    const reply = await chatService(message, conversationId, agent)

    for (const char of reply.reply) {
      await stream.write(char)
      await new Promise(r => setTimeout(r, 25))
    }

    if (io) {
      io.to(conversationId).emit("typing", {
        conversationId,
        status: false,
      })
      io.to(conversationId).emit("message", {
        conversationId,
        agent: reply.agent,
        reply: reply.reply,
      })
    }
  })
})

export default router
