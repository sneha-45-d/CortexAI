import express from "express";
import {
  createConversations,
  deleteConversation,
  deleteAllConversations,
  getConversationById,
  getConversations,
  getMessages,
  saveMessage,
  updateConversation,
} from "../controllers/chat.controllers.js";
import { requireSessionUser } from "../../../shared/auth/requireSessionUser.js";

const router = express.Router();

router.use(requireSessionUser);

router.get("/create-conversation", createConversations);
router.post("/create-conversation", createConversations);
router.get("/get-conversation", getConversations);
router.get("/get-conversation/:conversationId", getConversationById);
router.get("/update-conversation", updateConversation);
router.patch("/update-conversation", updateConversation);
router.delete("/delete-conversation/:conversationId", deleteConversation);
router.delete("/delete-all-conversations", deleteAllConversations);
router.post("/save-message", saveMessage);
router.get("/get-messages/:conversationId", getMessages);
router.post("/get-messages", getMessages);

export default router;