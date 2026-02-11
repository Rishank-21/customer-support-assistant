import { serve } from "@hono/node-server"
import { Server as SocketIOServer } from "socket.io"
import app from "./index"
import { setIO } from "./lib/socket"

const port = 3000

const server = serve({
  fetch: app.fetch,
  port,
})

const io = new SocketIOServer(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"],
  },
})

io.on("connection", (socket) => {
  socket.on("join", (conversationId: string) => {
    if (typeof conversationId === "string") {
      socket.join(conversationId)
    }
  })
})

setIO(io)

console.log(`Hono server running on http://localhost:${port}`)
