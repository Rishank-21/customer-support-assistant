import { Hono } from "hono"
import {
  deleteConversation,
  getConversation,
  listConversations,
} from "../controllers/conversation.controller"

const router = new Hono()

router.get("/", listConversations)
router.get("/:id", getConversation)
router.delete("/:id", deleteConversation)

export default router
