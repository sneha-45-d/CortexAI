import Conversation from "../models/conversation.model.js";
import Message from "../models/message.model.js";
import mongoose from "mongoose";

const inMemory = {
  conversations: new Map(), // userId -> [{ _id,title,userId,createdAt,updatedAt }]
  messages: new Map(), // conversationId -> [{ _id,conversationId,role,content,createdAt }]
};

const getUserId = (req) =>
  String(req.user?.userId || req.headers["x-user-id"] || "").trim();

const normalizeConversationTitle = (value) => {
  const trimmed = String(value || "New Chat").trim();
  if (!trimmed) return "New Chat";
  return trimmed.length > 40 ? `${trimmed.slice(0, 37).trim()}...` : trimmed;
};

const isDbConnected = () => mongoose?.connection?.readyState === 1;

const makeId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const createConversations = async (req, res) => {
  try {
    const userId = getUserId(req);
    const incomingTitle = req.body?.title || req.query?.title;
    const title = normalizeConversationTitle(incomingTitle || "New Chat");

    if (isDbConnected()) {
      const conversation = await Conversation.create({ userId, title });
      return res.status(200).json(conversation);
    }

    // Fallback: in-memory
    const id = makeId();
    const now = new Date();
    const conv = { _id: id, userId, title, createdAt: now, updatedAt: now };
    conv.documentName = "";
    conv.documentContext = "";
    const list = inMemory.conversations.get(userId) || [];
    list.unshift(conv);
    inMemory.conversations.set(userId, list);
    return res.status(200).json(conv);
  } catch (error) {
    return res.status(500).json({ message: `create conversation error ${error.message || error}` });
  }
};

export const getConversations = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (isDbConnected()) {
      const conversations = await Conversation.find({ userId }).sort({ updatedAt: -1 });
      return res.status(200).json(conversations);
    }

    const list = inMemory.conversations.get(userId) || [];
    return res.status(200).json(list);
  } catch (error) {
    return res.status(500).json({ message: `get conversations error ${error.message || error}` });
  }
};

export const getConversationById = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { conversationId } = req.params;

    if (isDbConnected() && mongoose.isValidObjectId(conversationId)) {
      const conversation = await Conversation.findOne(
        { _id: conversationId, userId },
        { _id: 1, title: 1, documentName: 1, documentContext: 1 }
      );
      if (conversation) return res.status(200).json(conversation);
    }

    const conversation = (inMemory.conversations.get(userId) || []).find(
      (item) => String(item._id) === String(conversationId)
    );
    if (conversation) return res.status(200).json(conversation);

    return res.status(404).json({ message: "Conversation not found" });
  } catch (error) {
    return res.status(500).json({ message: `get conversation error ${error.message || error}` });
  }
};

export const updateConversation = async (req, res) => {
  try {
    const { id, title, conversationId } = req.body || {};
    const resolvedId = id || conversationId;
    const userId = getUserId(req);

    if (!resolvedId) {
      return res.status(400).json({ message: "conversationId is required" });
    }
    if (!userId) {
      return res.status(401).json({ message: "Authenticated user is required." });
    }

    const newTitle = normalizeConversationTitle(title || "New Chat");

    if (isDbConnected()) {
      if (!mongoose.isValidObjectId(resolvedId)) {
        return res.status(404).json({ message: "Conversation not found" });
      }
      const conversation = await Conversation.findOneAndUpdate(
        { _id: resolvedId, userId },
        { title: newTitle },
        { new: true }
      );
      if (!conversation) {
        return res.status(404).json({ message: "Conversation not found" });
      }
      return res.status(200).json(conversation);
    }

    const list = inMemory.conversations.get(userId) || [];
    const conversation = list.find((item) => String(item._id) === String(resolvedId));
    if (conversation) {
      conversation.title = newTitle;
      conversation.updatedAt = new Date();
      return res.status(200).json(conversation);
    }

    return res.status(404).json({ message: "conversation not found" });
  } catch (error) {
    return res.status(500).json({ message: `update conversation error ${error.message || error}` });
  }
};

export const saveMessage = async (req, res) => {
  try {
    const {
      conversationId,
      ConversationId,
      role,
      content,
      images = [],
      artifacts = [],
      documentName,
      documentContext,
    } = req.body || {};
    const resolvedConversationId = conversationId || ConversationId;

    if (!resolvedConversationId) {
      return res.status(400).json({ message: "conversationId is required" });
    }
    if (!["user", "assistant"].includes(role)) {
      return res.status(400).json({ message: "role must be user or assistant" });
    }

    const cleanContent = String(content ?? "").trim();
    if (!cleanContent && (!Array.isArray(images) || images.length === 0)) {
      return res.status(400).json({ message: "message content is required" });
    }

    const normalizedImages = Array.isArray(images) ? images.filter(Boolean).map((image) => String(image)) : [];
    const normalizedArtifacts = Array.isArray(artifacts) ? artifacts.filter((artifact) =>
      artifact && typeof artifact === "object" && typeof artifact.type === "string"
    ) : [];
    const cleanDocumentContext = String(documentContext ?? "").trim();
    const userId = getUserId(req);

    if (cleanDocumentContext.length > 50000) {
      return res.status(413).json({ message: "Document text exceeds the 50,000 character limit" });
    }
    if (!userId) {
      return res.status(401).json({ message: "Authenticated user is required." });
    }

    if (isDbConnected()) {
      if (!mongoose.isValidObjectId(resolvedConversationId)) {
        return res.status(404).json({ message: "Conversation not found" });
      }
      const conversation = await Conversation.findOne({
        _id: resolvedConversationId,
        userId,
      });
      if (!conversation) {
        return res.status(404).json({ message: "Conversation not found" });
      }

      if (cleanDocumentContext) {
        conversation.documentName = String(documentName || "Attached document").slice(0, 200);
        conversation.documentContext = cleanDocumentContext;
      }

      const message = await Message.create({
        conversationId: resolvedConversationId,
        content: cleanContent || "",
        role,
        images: normalizedImages,
        artifacts: normalizedArtifacts,
      });

      if (role === "user") {
        conversation.title = normalizeConversationTitle(
          conversation.title === "New Chat" ? cleanContent : conversation.title
        );
        conversation.updatedAt = new Date();
      }
      await conversation.save();

      return res.status(200).json(message);
    }

    const memoryConversation = (inMemory.conversations.get(userId) || []).find(
      (item) => String(item._id) === String(resolvedConversationId)
    );
    if (!memoryConversation) {
      return res.status(404).json({ message: "Conversation not found" });
    }

    const id = makeId();
    const now = new Date();
    const msg = {
      _id: id,
      conversationId: resolvedConversationId,
      content: cleanContent || "",
      role,
      images: normalizedImages,
      artifacts: normalizedArtifacts,
      createdAt: now,
    };
    const arr = inMemory.messages.get(resolvedConversationId) || [];
    arr.push(msg);
    inMemory.messages.set(resolvedConversationId, arr);

    if (cleanDocumentContext) {
      memoryConversation.documentName = String(documentName || "Attached document").slice(0, 200);
      memoryConversation.documentContext = cleanDocumentContext;
    }

    if (role === "user") {
      memoryConversation.title = normalizeConversationTitle(
        memoryConversation.title === "New Chat" ? cleanContent : memoryConversation.title
      );
      memoryConversation.updatedAt = now;
    }

    return res.status(200).json(msg);
  } catch (error) {
    return res.status(500).json({ message: `save message error ${error.message || error}` });
  }
};

export const getMessages = async (req, res) => {
  try {
    const conversationId = req.params.conversationId || req.body?.conversationId || req.body?.ConversationId;
    const userId = getUserId(req);

    if (!conversationId) {
      return res.status(400).json({ message: "conversationId is required" });
    }
    if (!userId) {
      return res.status(401).json({ message: "Authenticated user is required." });
    }

    if (isDbConnected()) {
      if (!mongoose.isValidObjectId(conversationId)) {
        return res.status(404).json({ message: "Conversation not found" });
      }
      const conversation = await Conversation.exists({ _id: conversationId, userId });
      if (!conversation) {
        return res.status(404).json({ message: "Conversation not found" });
      }
      const messages = await Message.find({ conversationId }).sort({ createdAt: 1 });
      return res.status(200).json(messages);
    }

    const conversation = (inMemory.conversations.get(userId) || []).find(
      (item) => String(item._id) === String(conversationId)
    );
    if (!conversation) {
      return res.status(404).json({ message: "Conversation not found" });
    }
    const messages = inMemory.messages.get(conversationId) || [];
    return res.status(200).json(messages);
  } catch (error) {
    return res.status(500).json({ message: `get messages error ${error.message || error}` });
  }
};

export const deleteAllConversations = async (req, res) => {
  try {
    const userId = getUserId(req);
    const memoryConversations = inMemory.conversations.get(userId) || [];
    const memoryIds = memoryConversations.map((conversation) => String(conversation._id));
    inMemory.conversations.delete(userId);
    memoryIds.forEach((conversationId) => inMemory.messages.delete(conversationId));

    if (isDbConnected()) {
      const conversations = await Conversation.find({ userId }).select("_id");
      const conversationIds = conversations.map((conversation) => conversation._id);

      if (conversationIds.length > 0) {
        const messageConversationIds = conversationIds.flatMap((id) => [id, String(id)]);
        await Message.deleteMany({ conversationId: { $in: messageConversationIds } });
        await Conversation.deleteMany({ _id: { $in: conversationIds } });
      }

      return res.status(200).json({
        success: true,
        deletedCount: conversationIds.length + memoryIds.length,
      });
    }

    return res.status(200).json({ success: true, deletedCount: memoryIds.length });
  } catch (error) {
    return res.status(500).json({ message: `delete all conversations error ${error}` });
  }
};

export const deleteConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = getUserId(req);

    if (!conversationId) {
      return res.status(400).json({ message: "conversationId is required" });
    }

    if (isDbConnected() && mongoose.isValidObjectId(conversationId)) {
      const conversation = await Conversation.findOne({
        _id: conversationId,
        userId,
      });

      if (conversation) {
        await Message.deleteMany({
          conversationId: { $in: [conversation._id, String(conversation._id)] },
        });
        await conversation.deleteOne();
        return res.status(200).json({ success: true, conversationId });
      }
    }

    const conversations = inMemory.conversations.get(userId) || [];
    const conversationIndex = conversations.findIndex(
      (item) => String(item._id) === String(conversationId)
    );

    if (conversationIndex === -1) {
      return res.status(404).json({ message: "Conversation not found" });
    }

    conversations.splice(conversationIndex, 1);
    inMemory.messages.delete(conversationId);
    return res.status(200).json({ success: true, conversationId });
  } catch (error) {
    return res.status(500).json({ message: `delete conversation error ${error.message || error}` });
  }
};
