import express from "express"
import { agent } from "../controllers/agent.controller.js"
import { getAgentTask } from "../controllers/task.controller.js"
import { requireSessionUser } from "../../../shared/auth/requireSessionUser.js"
const router=express.Router()
router.use(requireSessionUser)
router.get("/tasks/:taskId", getAgentTask)
router.post("/chat",agent)
export default router