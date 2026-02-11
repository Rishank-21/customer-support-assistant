import { Hono } from "hono"
import chatRoute from "./chat.route"
import agentsRoute from "./agents.route"

const apiRoutes = new Hono()

apiRoutes.route("/chat", chatRoute)
apiRoutes.route("/agents", agentsRoute)

export default apiRoutes
