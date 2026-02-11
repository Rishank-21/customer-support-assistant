import { Context } from "hono"
import { prisma } from "../lib/prisma"
import { chatService } from "../services/chat.service"
import { getIO } from "../lib/socket"

export async function sendMessage(c: Context) {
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

  // 1. Ensure conversation exists
  let conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
  })

  if (!conversation) {
    conversation = await prisma.conversation.create({
      data: { id: conversationId },
    })
  }

  // 2. Save user message
  await prisma.message.create({
    data: {
      role: "user",
      content: message,
      conversationId,
    },
  })

  const io = getIO()
  if (io) {
    io.to(conversationId).emit("typing", {
      conversationId,
      status: true,
    })
  }

  // 3. Call service (router -> agent)
  const agentResponse = await chatService(
    message,
    conversationId,
    agent
  )

  // 4. Save agent response
  await prisma.message.create({
    data: {
      role: "assistant",
      content: agentResponse.reply,
      conversationId,
    },
  })

  if (io) {
    io.to(conversationId).emit("typing", {
      conversationId,
      status: false,
    })
    io.to(conversationId).emit("message", {
      conversationId,
      agent: agentResponse.agent,
      reply: agentResponse.reply,
    })
  }

  // 5. Return response
  return c.json({
    agent: agentResponse.agent,
    reply: agentResponse.reply,
  })
}
