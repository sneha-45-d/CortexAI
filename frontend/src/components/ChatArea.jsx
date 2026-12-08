import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Nav from "./Nav";
import MessageList from "./MessageList";
import ChatInput from "./ChatInput";
import getMessages from "../features/getMessages";
import { createConversation } from "../features/createConversation";
import { setMessages, setArtifacts } from "../redux/messageSlice";
import {
  addConversation,
  setConversation,
  setSelectedConversation,
} from "../redux/conversationSlice";
import api from "../../utils/axios";

const ChatArea = ({ artifactPanelOpen, onOpenArtifacts, onOpenMenu }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState("");
  const [taskProgress, setTaskProgress] = useState(null);
  const { conversations, selectedConversation } = useSelector(
    (state) => state.conversation
  );

  const { messages } = useSelector((state) => state.message);

  const dispatch = useDispatch();
  const extractArtifacts = (items) =>
    (Array.isArray(items) ? items : []).flatMap((message) =>
      Array.isArray(message?.artifacts) ? message.artifacts : []
    );

  useEffect(() => {
    let isMounted = true;

    const loadMessages = async () => {
      if (!selectedConversation?._id) {
        dispatch(setMessages([]));
        dispatch(setArtifacts([]));
        return;
      }

      try {
        const data = await getMessages(selectedConversation._id);

        if (isMounted) {
          const loadedMessages = Array.isArray(data) ? data : [];
          const loadedArtifacts = extractArtifacts(loadedMessages);
          dispatch(setMessages(loadedMessages));
          dispatch(setArtifacts(loadedArtifacts));
          if (loadedArtifacts.length > 0) {
            onOpenArtifacts?.();
          }
        }
      } catch (error) {
        console.error("Failed to load messages:", error);

        const fallback = (() => {
          try {
            const raw = localStorage.getItem("cortex-messages");
            const items = raw ? JSON.parse(raw) : {};

            return Array.isArray(
              items[selectedConversation._id]
            )
              ? items[selectedConversation._id]
              : [];
          } catch {
            return [];
          }
        })();

        if (isMounted) {
          dispatch(setMessages(fallback));
          dispatch(setArtifacts([]));
        }
      }
    };

    loadMessages();

    return () => {
      isMounted = false;
    };
  }, [dispatch, onOpenArtifacts, selectedConversation?._id]);

  const handleSendPrompt = async (
    prompt,
    conversation = selectedConversation,
    agentId = "chat",
    attachment = null,
    sourceText = "",
    settings = {}
  ) => {
    const trimmedPrompt = prompt?.trim?.() ?? "";
    const cleanSourceText = String(sourceText || "").trim();
    const requestPrompt = trimmedPrompt || (
      settings.outputFormat === "pdf"
        ? "Create a PDF from the provided content."
        : settings.outputFormat === "pptx"
          ? "Create a PowerPoint presentation from the provided content."
          : attachment?.name?.toLowerCase().endsWith(".pptx")
            ? "Convert this PowerPoint presentation to PDF."
            : attachment?.name?.toLowerCase().endsWith(".pdf")
              ? "Convert this PDF to PowerPoint."
              : settings.mode === "translate"
                ? `Translate the provided content into ${settings.language}.`
                : settings.mode === "simplify"
                  ? "Simplify the provided content."
                  : settings.mode === "professional"
                    ? "Rewrite the provided content professionally."
                    : settings.mode === "educational"
                      ? "Turn the provided content into educational material."
                      : "Summarize the provided content."
    );

    if (!trimmedPrompt && !attachment && !cleanSourceText) return;

    // Selected agent → trim + lowercase
    const normalizedAgentId = String(agentId || "chat")
      .trim()
      .toLowerCase();

    setIsLoading(true);
    setLoadingLabel("Thinking...");
    setTaskProgress(null);

    let activeConversation = conversation;
    let latestTaskProgress = null;

    // Create conversation if there is no selected conversation
    if (!activeConversation) {
      const defaultTitle =
        requestPrompt.length > 32
          ? `${requestPrompt.slice(0, 32).trim()}...`
          : requestPrompt || "New chat";

      try {
        const created = await createConversation(defaultTitle);

        const nextConversation =
          created && !Array.isArray(created)
            ? created
            : created &&
              Array.isArray(created) &&
              created.length > 0
            ? created[0]
            : {
                _id: `local-${Date.now()}`,
                title: defaultTitle,
              };

        if (nextConversation) {
          dispatch(addConversation(nextConversation));
          dispatch(setSelectedConversation(nextConversation));

          activeConversation = nextConversation;
        }
      } catch (error) {
        console.error(
          "Failed to create conversation before send:",
          error
        );
      }
    }

    // User message
    const userMessage = {
      _id: `user-${Date.now()}`,
      role: "user",
      content: [
        requestPrompt,
        attachment ? `Attached file: ${attachment.name}` : "",
        cleanSourceText
          ? `Pasted content: ${cleanSourceText.slice(0, 240)}${cleanSourceText.length > 240 ? "..." : ""}`
          : "",
      ].filter(Boolean).join("\n"),
    };

    const optimisticMessages = [
      ...messages,
      userMessage,
    ];

    dispatch(setMessages(optimisticMessages));

    // Save messages locally
    const persistLocalMessages = (items) => {
      if (!activeConversation?._id) return;

      try {
        const raw = localStorage.getItem("cortex-messages");
        const map = raw ? JSON.parse(raw) : {};

        map[activeConversation._id] = items;

        localStorage.setItem(
          "cortex-messages",
          JSON.stringify(map)
        );
      } catch {
        // Ignore localStorage errors
      }
    };

    persistLocalMessages(optimisticMessages);

    const safeHistory = Array.isArray(messages)
      ? messages.slice(-8).map((message) => ({
        role: message.role,
        content: message.content,
      }))
      : [];

    const syncConversationId = (conversationId) => {
      if (!conversationId || String(conversationId) === String(activeConversation?._id)) return;

      const oldConversationId = activeConversation?._id;
      const persistedConversation = { ...activeConversation, _id: conversationId };
      const updatedConversations = (conversations || []).filter(
        (item) => String(item?._id) !== String(oldConversationId)
      );
      dispatch(setConversation([persistedConversation, ...updatedConversations]));
      dispatch(setSelectedConversation(persistedConversation));

      try {
        const raw = localStorage.getItem("cortex-messages");
        const stored = raw ? JSON.parse(raw) : {};
        if (oldConversationId) delete stored[oldConversationId];
        localStorage.setItem("cortex-messages", JSON.stringify(stored));
      } catch (error) {
        console.warn("Could not migrate the local chat cache:", error);
      }

      activeConversation = persistedConversation;
    };

    const syncConversationTitle = () => {
      if (!activeConversation?._id || activeConversation.title && activeConversation.title !== "New Chat") {
        return;
      }

      const titleText = requestPrompt.trim();
      const title = titleText.length > 40
        ? `${titleText.slice(0, 37).trim()}...`
        : titleText || "New Chat";
      const updatedConversation = { ...activeConversation, title };
      const updatedConversations = (conversations || []).map((item) =>
        String(item?._id) === String(updatedConversation._id) ? updatedConversation : item
      );
      if (!updatedConversations.some((item) => String(item?._id) === String(updatedConversation._id))) {
        updatedConversations.unshift(updatedConversation);
      }
      dispatch(setConversation(updatedConversations));
      dispatch(setSelectedConversation(updatedConversation));
      activeConversation = updatedConversation;

      try {
        localStorage.setItem("cortex-conversations", JSON.stringify(updatedConversations));
      } catch (error) {
        console.warn("Could not update the local conversation title:", error);
      }
    };

    try {
      const { data: acceptedTask } = await api.post("/api/agent/chat", {
        prompt: requestPrompt,

        conversationId: String(activeConversation?._id || "").startsWith("local-")
          ? undefined
          : activeConversation?._id,

        // Send lowercase + trimmed agent
        agentId: normalizedAgentId,

        messages: safeHistory,

        attachment,
        sourceText: cleanSourceText,
        settings,
      });

      syncConversationId(acceptedTask?.conversationId);
      let data = acceptedTask;

      if (acceptedTask?.taskId) {
        const startedAt = Date.now();
        while (Date.now() - startedAt < 4 * 60 * 1000) {
          const { data: progress } = await api.get(
            `/api/agent/tasks/${encodeURIComponent(acceptedTask.taskId)}`
          );
          latestTaskProgress = progress;
          setTaskProgress(progress);

          const currentStep = progress.steps?.find(
            (step) => step.id === progress.currentStepId
          );
          setLoadingLabel(
            progress.status === "queued"
              ? "Starting your task..."
              : currentStep?.label || "Completing your task..."
          );

          if (progress.status === "failed") {
            throw new Error(progress.error || "The agent task failed.");
          }
          if (progress.status === "completed") {
            data = progress.result;
            break;
          }
          await new Promise((resolve) => window.setTimeout(resolve, 750));
        }

        if (data === acceptedTask) {
          throw new Error("This task is taking longer than expected. Please try again shortly.");
        }
      }
      if (!data || !(data.message || data.response || data.aiResponse)) {
        throw new Error("The agent task completed without a response.");
      }
      syncConversationId(data?.conversationId);
      syncConversationTitle();

      const aiText =
        data?.message ||
        data?.response ||
        data?.aiResponse ||
        "I’m here to help.";

      const assistantImages = Array.isArray(data?.images)
        ? data.images
        : Array.isArray(data?.response?.images)
        ? data.response.images
        : Array.isArray(data?.message?.images)
        ? data.message.images
        : [];

      const responseArtifacts = Array.isArray(data?.artifacts)
        ? data.artifacts
        : [];
      dispatch(setArtifacts(responseArtifacts));
      if (responseArtifacts.length > 0) {
        onOpenArtifacts?.();
      }

      const assistantMessage = {
        _id: `assistant-${Date.now() + 1}`,
        role: "assistant",
        content: aiText,
        images: assistantImages,
        artifacts: Array.isArray(data?.artifacts) ? data.artifacts : [],
      };

      const finalMessages = [
        ...optimisticMessages,
        assistantMessage,
      ];

      dispatch(setMessages(finalMessages));

      persistLocalMessages(finalMessages);
      setTaskProgress(
        latestTaskProgress?.status === "failed" ? latestTaskProgress : null
      );
      setIsLoading(false);
      setLoadingLabel("");
      return data;
    } catch (error) {
      const serverMessage =
        error?.response?.data?.message ||
        error?.message ||
        "The AI request failed.";

      const fallbackReply = {
        _id: `assistant-${Date.now() + 2}`,
        role: "assistant",
        content: `The AI request failed: ${serverMessage}`,
      };

      const finalMessages = [
        ...optimisticMessages,
        fallbackReply,
      ];

      dispatch(setMessages(finalMessages));

      persistLocalMessages(finalMessages);
      setTaskProgress(null);

      console.error(
        "Agent request failed:",
        error
      );
      setIsLoading(false);
      setLoadingLabel("");
      throw error;
    }
  };

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-[#0b1020] text-white">
      <div className="flex flex-1 flex-col overflow-hidden">
        <Nav
          artifactPanelOpen={artifactPanelOpen}
          onOpenArtifacts={onOpenArtifacts}
          onOpenMenu={onOpenMenu}
        />

        <MessageList
          isLoading={isLoading}
          loadingLabel={loadingLabel}
          taskProgress={taskProgress}
          onSuggestionSelect={(prompt, agentId) => {
            void handleSendPrompt(prompt, selectedConversation, agentId).catch(
              (error) => console.error("Suggested prompt failed:", error)
            );
          }}
        />

        <ChatInput
          onSend={handleSendPrompt}
          isLoading={isLoading}
        />
      </div>
    </main>
  );
};

export default ChatArea;