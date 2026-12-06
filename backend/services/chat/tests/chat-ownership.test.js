import assert from "node:assert/strict";
import test from "node:test";
import {
  createConversations,
  getMessages,
  saveMessage,
  updateConversation,
} from "../controllers/chat.controllers.js";

const invoke = async (handler, { userId, body = {}, params = {} }) => {
  const response = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(value) {
      this.body = value;
      return this;
    },
  };
  await handler({
    headers: { "x-user-id": userId },
    body,
    params,
  }, response);
  return response;
};

test("conversation messages and updates are scoped to the owning user", async () => {
  const ownerId = `owner-${Date.now()}`;
  const strangerId = `stranger-${Date.now()}`;
  const created = await invoke(createConversations, {
    userId: ownerId,
    body: { title: "Ownership check" },
  });
  const conversationId = created.body._id;

  const ownerSave = await invoke(saveMessage, {
    userId: ownerId,
    body: { conversationId, role: "user", content: "Private message" },
  });
  const strangerRead = await invoke(getMessages, {
    userId: strangerId,
    params: { conversationId },
  });
  const strangerSave = await invoke(saveMessage, {
    userId: strangerId,
    body: { conversationId, role: "assistant", content: "Unauthorized write" },
  });
  const strangerUpdate = await invoke(updateConversation, {
    userId: strangerId,
    body: { conversationId, title: "Stolen chat" },
  });
  const ownerRead = await invoke(getMessages, {
    userId: ownerId,
    params: { conversationId },
  });

  assert.equal(ownerSave.statusCode, 200);
  assert.equal(strangerRead.statusCode, 404);
  assert.equal(strangerSave.statusCode, 404);
  assert.equal(strangerUpdate.statusCode, 404);
  assert.equal(ownerRead.statusCode, 200);
  assert.equal(ownerRead.body.length, 1);
});
