import { describe, it, expect } from "vitest"

describe("Chat API", () => {
  it("routes order query", async () => {
    const res = await fetch("/api/chat/messages", {
      method: "POST",
      body: JSON.stringify({
        conversationId: "test",
        message: "Where is my order ORD123",
      }),
    })

    const data = await res.json()
    expect(data.agent).toBe("order")
  })
})
