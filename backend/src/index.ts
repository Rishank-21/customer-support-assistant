import { Hono } from "hono"
import healthRoute from "./routes/health.route"
import apiRoutes from "./routes/app"
import { errorMiddleware } from "./middleware/error.middleware"
import conversationRoutes from "./routes/conversation.route"
import { rateLimit } from "./middleware/rateLimit.middleware"

const app = new Hono()

app.use("*", errorMiddleware)
app.use("/api/chat/*", rateLimit())

app.route("/health", healthRoute)
app.route("/api/conversations", conversationRoutes)
app.route("/api", apiRoutes)

export default app
