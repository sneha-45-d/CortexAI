import { useEffect, useState } from "react";
import {
  LogOut,
  CreditCard,
  MessageSquare,
  PanelLeftIcon,
  PenSquare,
  Trash2,
  UserCircle2,
} from "lucide-react";
import { useDispatch, useSelector } from "react-redux";

import api from "../../utils/axios";
import { getConversation } from "../features/getConversation";
import { createConversation } from "../features/createConversation";
import {
  addConversation,
  removeConversation,
  setConversation,
  setSelectedConversation,
} from "../redux/conversationSlice";
import { setArtifacts, setMessages } from "../redux/messageSlice";

function SideBar({
  onGoogleLogin,
  onGoogleLogout,
  onOpenBilling,
  mobileOpen = false,
  onCloseMobile,
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [avatarErrorFor, setAvatarErrorFor] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const [deletingConversationId, setDeletingConversationId] = useState(null);
  const [chatActionError, setChatActionError] = useState("");
  const dispatch = useDispatch();
  const userData = useSelector((state) => state.user?.userData);
  const { conversations = [], selectedConversation } = useSelector(
    (state) => state.conversation
  );

  const avatarKey = userData?.avatar || userData?.email || "";
  const avatarError = avatarErrorFor === avatarKey;

  useEffect(() => {
    const getConv = async () => {
      try {
        const data = await getConversation();
        if (Array.isArray(data)) {
          dispatch(setConversation(data));
          if (data.length === 0 && userData) {
            const created = await createConversation("New Chat");
            const nextConversation =
              created && !Array.isArray(created)
                ? created
                : created && Array.isArray(created) && created.length > 0
                  ? created[0]
                  : { _id: `local-${Date.now()}`, title: "New Chat" };

            if (nextConversation) {
              dispatch(addConversation(nextConversation));
              dispatch(setSelectedConversation(nextConversation));
              onCloseMobile?.();
            }
          }
        }
      } catch (error) {
        console.error("Failed to get conversations:", error);
      }
    };

    if (userData) {
      getConv();
    }
  }, [dispatch, onCloseMobile, userData]);

  const handleCreateConversation = async () => {
    try {
      const data = await createConversation();
      const nextConversation =
        data && !Array.isArray(data)
          ? data
          : data && Array.isArray(data) && data.length > 0
            ? data[0]
            : {
                _id: `local-${Date.now()}`,
                title: `New Chat ${conversations.length + 1}`,
              };

      if (nextConversation) {
        dispatch(addConversation(nextConversation));
        dispatch(setSelectedConversation(nextConversation));
        onCloseMobile?.();
      }
    } catch (error) {
      console.error("Failed to create conversation:", error);
      const fallbackConversation = {
        _id: `local-${Date.now()}`,
        title: `New Chat ${conversations.length + 1}`,
      };
      dispatch(addConversation(fallbackConversation));
      dispatch(setSelectedConversation(fallbackConversation));
      onCloseMobile?.();
    }
  };

  const handleSelectConversation = (conversation) => {
    dispatch(setSelectedConversation(conversation));
  };

  const handleDeleteConversation = async (event, conversation) => {
    event.stopPropagation();
    const conversationId = conversation?._id;
    if (!conversationId || deletingConversationId) return;

    setDeletingConversationId(conversationId);
    setChatActionError("");

    try {
      if (!String(conversationId).startsWith("local-")) {
        await api.delete(
          `/api/chat/delete-conversation/${encodeURIComponent(conversationId)}`
        );
      }

      const remaining = conversations.filter(
        (item) => String(item?._id) !== String(conversationId)
      );
      const deletedSelected =
        String(selectedConversation?._id) === String(conversationId);

      dispatch(removeConversation(conversationId));

      try {
        const raw = localStorage.getItem("cortex-messages");
        const storedMessages = raw ? JSON.parse(raw) : {};
        delete storedMessages[conversationId];
        localStorage.setItem("cortex-messages", JSON.stringify(storedMessages));
      } catch (error) {
        console.warn("Could not remove the local chat cache:", error);
      }
      try {
        localStorage.setItem("cortex-conversations", JSON.stringify(remaining));
      } catch (error) {
        console.warn("Could not update the local chat list cache:", error);
      }

      if (deletedSelected) {
        dispatch(setMessages([]));
        dispatch(setArtifacts([]));
        dispatch(setSelectedConversation(remaining[0] || null));
      }
    } catch (error) {
      console.error("Failed to delete conversation:", error);
      setChatActionError(
        error?.response?.data?.message || "Could not delete this chat. Please try again."
      );
    } finally {
      setDeletingConversationId(null);
    }
  };

  const handleClearAllConversations = async () => {
    setChatActionError("");
    try {
      await api.delete("/api/chat/delete-all-conversations");
      dispatch(setConversation([]));
      dispatch(setSelectedConversation(null));
      dispatch(setMessages([]));
      dispatch(setArtifacts([]));

      try {
        localStorage.removeItem("cortex-conversations");
        localStorage.removeItem("cortex-messages");
      } catch (error) {
        console.warn("Could not clear the local chat cache:", error);
      }

      const created = await createConversation("New Chat");
      const starter =
        created && !Array.isArray(created)
          ? created
          : Array.isArray(created) && created.length > 0
            ? created[0]
            : null;

      if (starter) {
        dispatch(addConversation(starter));
        dispatch(setSelectedConversation(starter));
      } else {
        setChatActionError("Chats were deleted, but a new chat could not be created.");
      }
    } catch (error) {
      console.error("Failed to clear conversations:", error);
      setChatActionError(
        error?.response?.data?.message || "Could not delete chats. Please try again."
      );
    }
  };

  const userInitials = userData?.name
    ? userData.name
        .split(" ")
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase()
    : "G";

  const handleSidebarToggle = () => {
    if (window.matchMedia("(max-width: 1023px)").matches) {
      onCloseMobile?.();
      return;
    }

    setCollapsed((current) => !current);
  };

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex h-[100dvh] w-[min(85vw,300px)] shrink-0 flex-col border-r border-white/[0.06] bg-[#0d0f14] transition-all duration-300 lg:relative lg:inset-auto lg:z-auto lg:h-full ${
        mobileOpen ? "translate-x-0" : "-translate-x-full"
      } lg:translate-x-0 ${
        collapsed ? "lg:w-[70px]" : "lg:w-[270px]"
      }`}
    >
      <div className="flex items-center gap-2.5 border-b border-white/[0.06] px-4 py-4">
        <button
          onClick={handleSidebarToggle}
          aria-label={mobileOpen ? "Close navigation menu" : "Collapse sidebar"}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-none bg-transparent text-slate-300 transition-colors duration-150 hover:bg-white/[0.05] hover:text-white"
        >
          <PanelLeftIcon size={16} />
        </button>

        {!collapsed && (
          <>
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <span className="text-[16px] font-semibold tracking-tight text-white">
                CortexAI
              </span>
              <button
                type="button"
                onClick={onOpenBilling}
                className="rounded-full border border-indigo-600/30 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-medium tracking-wide text-indigo-300 transition hover:border-indigo-400/40 hover:bg-indigo-500/20"
                aria-label="Open plan and billing"
              >
                Free plan
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={handleCreateConversation}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-none bg-transparent text-slate-300 transition-colors duration-150 hover:bg-white/[0.05] hover:text-white"
                aria-label="Create new chat"
              >
                <PenSquare size={15} />
              </button>
              <button
                onClick={handleClearAllConversations}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-none bg-transparent text-slate-300 transition-colors duration-150 hover:bg-red-500/10 hover:text-red-300"
                aria-label="Delete all chats"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </>
        )}
      </div>

      {!collapsed && (
        <div className="px-3 pt-4">
          <button
            onClick={handleCreateConversation}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-none bg-gradient-to-br from-indigo-500 to-violet-700 py-[10px] text-sm font-medium text-white transition-opacity duration-150 hover:opacity-90"
          >
            <MessageSquare size={17} />
            <span>New Chat</span>
          </button>
        </div>
      )}

      {!collapsed && (
        <div className="flex-1 overflow-y-auto px-3 py-4">
          {chatActionError && (
            <p role="alert" className="mb-2 rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {chatActionError}
            </p>
          )}
          {conversations.length === 0 ? (
            <p className="px-2 py-3 text-center text-sm text-slate-500">
              No recent conversations
            </p>
          ) : (
            <div className="space-y-1">
              {conversations.map((conversation) => {
                const isSelected = selectedConversation?._id === conversation._id;

                return (
                  <div
                    key={conversation._id}
                    className={`group flex w-full items-center gap-1 rounded-lg pr-1 text-sm transition-colors ${
                      isSelected
                        ? "bg-indigo-500/15 text-white"
                        : "text-slate-300 hover:bg-white/[0.05] hover:text-white"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        handleSelectConversation(conversation);
                        onCloseMobile?.();
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2 text-left"
                    >
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full transition-all ${
                          isSelected
                            ? "bg-indigo-500 opacity-100"
                            : "bg-transparent opacity-0 group-hover:bg-slate-500 group-hover:opacity-100"
                        }`}
                      />
                      <span className="truncate">{conversation.title || "New Chat"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={(event) => handleDeleteConversation(event, conversation)}
                      disabled={deletingConversationId !== null}
                      aria-label={`Delete ${conversation.title || "chat"}`}
                      title="Delete chat"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-500 opacity-0 transition hover:bg-red-500/15 hover:text-red-300 group-hover:opacity-100 focus:opacity-100 disabled:cursor-wait disabled:opacity-40"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="relative border-t border-white/[0.06] p-3">
        {userData ? (
          <div className="relative">
            <button
              type="button"
              onClick={() => setProfileOpen((prev) => !prev)}
              className="flex w-full items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-2.5 py-2.5 text-left transition-colors hover:bg-white/[0.05]"
            >
              {!avatarError && userData.avatar ? (
                <img
                  src={userData.avatar}
                  alt={userData.name || userData.email || "User"}
                  onError={() => setAvatarErrorFor(avatarKey)}
                  className="h-9 w-9 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-500/20 text-xs font-semibold text-indigo-200">
                  {userInitials}
                </div>
              )}

              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white">
                    {userData.name || userData.email || "Account"}
                  </p>
                  <p className="truncate text-[11px] text-slate-400">
                    {userData.email || "Signed in"}
                  </p>
                </div>
              )}
            </button>

            {profileOpen && !collapsed && (
              <div className="absolute bottom-[calc(100%+8px)] left-0 right-0 z-20 rounded-xl border border-white/[0.08] bg-[#11151d] p-3 shadow-2xl shadow-black/30">
                <div className="mb-2 border-b border-white/[0.06] pb-2">
                  <p className="truncate text-sm font-semibold text-white">
                    {userData.name || "Account"}
                  </p>
                  <p className="truncate text-xs text-slate-400">
                    {userData.email || "No email available"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onOpenBilling?.();
                  }}
                  className="mb-2 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white"
                >
                  <CreditCard size={14} />
                  Plan & billing
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onGoogleLogout?.();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-white/[0.06]"
                >
                  <LogOut size={14} />
                  Logout
                </button>
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onGoogleLogin?.()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-white/[0.06]"
          >
            <UserCircle2 size={16} />
            {!collapsed && <span>Login</span>}
          </button>
        )}
      </div>
    </aside>
  );
}

export default SideBar;
