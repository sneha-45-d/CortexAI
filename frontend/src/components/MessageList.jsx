import { useSelector } from "react-redux";
import MessageBubble from "./MessageBubble";
import { CircleAlert, LoaderCircle } from "lucide-react";

const MessageList = ({
  isLoading = false,
  loadingLabel = "",
  taskProgress = null,
  onSuggestionSelect,
}) => {
  const { selectedConversation } = useSelector(
    (state) => state.conversation
  );

  const { messages } = useSelector(
    (state) => state.message
  );

  const suggestions = [
    { prompt: "Write a Netflix Clone", agentId: "coding" },
    { prompt: "Explain Redis", agentId: "chat" },
    { prompt: "Build a dashboard", agentId: "coding" },
  ];

  return (
    <>
      <div className="flex flex-1 overflow-y-auto bg-[#0b1020] px-6 py-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {!selectedConversation || messages?.length === 0 ? (
          <div className="flex flex-1 items-center justify-center text-center">
            <div className="flex flex-col items-center justify-center">
              <h1 className="text-[20px] font-semibold text-white/90 tracking-tight">
                CortexAI
              </h1>

              <p className="mt-2 text-[15px] font-semibold text-indigo-200 tracking-tight">
                Ask anything
              </p>

              <p className="mt-1 max-w-md text-[13px] font-medium text-slate-300 tracking-tight">
                Ask anything — code, ideas, explanations, or just a quick
                question.
              </p>
            </div>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-4xl">
            {messages?.map((msg, i) => (
              <MessageBubble
                key={msg._id || i}
                role={msg.role}
                content={msg.content}
                images={Array.isArray(msg.images) ? msg.images : []}
                artifacts={Array.isArray(msg.artifacts) ? msg.artifacts : []}
              />
            ))}
            {(isLoading || taskProgress?.status === "failed") && (
              <div className="mb-5 rounded-xl border border-indigo-400/15 bg-indigo-400/[0.04] px-4 py-3 text-sm text-violet-100" role="status" aria-live="polite">
                <div className="flex items-center gap-2">
                  {taskProgress?.status === "failed"
                    ? <CircleAlert size={16} className="text-red-300" />
                    : <LoaderCircle size={16} className="animate-spin text-indigo-300" />}
                  <span>
                    {taskProgress?.status === "failed"
                      ? `Task failed: ${taskProgress.error || "An agent step could not be completed."}`
                      : loadingLabel || "Working..."}
                  </span>
                </div>
                {taskProgress?.steps?.length > 0 && (
                  <ol className="mt-3 grid gap-1.5 sm:grid-cols-2">
                    {taskProgress.steps.map((step) => (
                      <li
                        key={step.id}
                        className={`flex items-center gap-2 text-xs ${
                          step.status === "completed"
                            ? "text-emerald-300"
                            : step.status === "running"
                              ? "text-indigo-200"
                              : step.status === "failed"
                                ? "text-red-300"
                                : "text-slate-500"
                        }`}
                      >
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
                        {step.label}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {(!selectedConversation || messages?.length === 0) && (
        <div className="mt-1 flex flex-wrap justify-center gap-2">
          {suggestions.map(({ prompt, agentId }) => (
            <button
              key={prompt}
              type="button"
              disabled={isLoading}
              onClick={() => onSuggestionSelect?.(prompt, agentId)}
              className="cursor-pointer rounded-lg border border-indigo-500/20 bg-indigo-500/10 px-3 py-1.5 text-[12px] text-indigo-100 transition-colors duration-150 hover:bg-indigo-500/20 hover:text-white disabled:cursor-wait disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}
    </>
  );
};

export default MessageList;