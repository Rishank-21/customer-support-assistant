import { prisma } from "../lib/prisma"

export async function getConversationHistory(conversationId: string) {
  return prisma.message.findMany({
    where: { conversationId },
    orderBy: { id: "asc" },
  })
}
