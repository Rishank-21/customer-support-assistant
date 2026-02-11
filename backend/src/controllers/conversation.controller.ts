import { Context } from "hono"
import { prisma } from "../lib/prisma"

export async function listConversations(c: Context) {
  const conversations = await prisma.conversation.findMany({
    orderBy: { createdAt: "desc" },
  })
  return c.json(conversations)
}

export async function getConversation(c: Context) {
  const id = c.req.param("id")

  const messages = await prisma.message.findMany({
    where: { conversationId: id },
    orderBy: { id: "asc" },
  })

  return c.json(messages)
}

export async function deleteConversation(c: Context) {
  const id = c.req.param("id")

  await prisma.message.deleteMany({
    where: { conversationId: id },
  })

  await prisma.conversation.delete({
    where: { id },
  })

  return c.json({ success: true })
}
