import { getConversationHistory } from "../tools/conversation.tool"

type Message = {
  role: string
  content: string
}

export async function supportAgent(
  messages: Message[],
  conversationId: string
) {
  const history = await getConversationHistory(conversationId)
  const lastUserMessage =
    history
      .slice()
      .reverse()
      .find((msg) => msg.role === "user")?.content ?? "your question"

  return {
    agent: "support",
    data: {
      lastUserMessage,
      messageCount: history.length,
    },
  }
}
