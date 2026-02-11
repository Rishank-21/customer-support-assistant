export function routerAgent(
  messages: { role: string; content: string }[]
) {
  const lastMessage =
    messages[messages.length - 1].content.toLowerCase()

  if (lastMessage.includes("order")) return "order"
  if (lastMessage.includes("bill") || lastMessage.includes("payment"))
    return "billing"

  return "support"
}
