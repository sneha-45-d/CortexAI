
import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Bot,
  Code2,
  FileText,
  LoaderCircle,
  Mic,
  Paperclip,
  Presentation,
  Search,
  Sparkles,
  X,
} from "lucide-react";

import { useDispatch, useSelector } from "react-redux";
import { setArtifacts } from "../redux/messageSlice";

const AGENTS = [
  {
    id: "auto",
    label: "Auto",
    icon: Sparkles,
    accent: "from-violet-500 to-indigo-600",
  },
  {
    id: "chat",
    label: "Chat",
    icon: Bot,
    accent: "from-indigo-500 to-violet-600",
  },
  {
    id: "coding",
    label: "Coding",
    icon: Code2,
    accent: "from-cyan-500 to-blue-600",
  },
  {
    id: "search",
    label: "Search",
    icon: Search,
    accent: "from-emerald-500 to-teal-600",
  },
  {
    id: "pdf",
    label: "PDF",
    icon: FileText,
    accent: "from-amber-500 to-orange-600",
  },
  {
    id: "ppt",
    label: "PPT",
    icon: Presentation,
    accent: "from-pink-500 to-rose-600",
  },
];

const ChatInput = ({ onSend, isLoading = false }) => {
  const dispatch = useDispatch();

  const [value, setValue] = useState("");
  const [selectedAgentId, setSelectedAgentId] = useState("auto");
  const [selectedFile, setSelectedFile] = useState(null);
  const [sourceText, setSourceText] = useState("");
  const [showSourceText, setShowSourceText] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [transformationSettings, setTransformationSettings] = useState({
    mode: "transform",
    outputFormat: "auto",
    length: "standard",
    complexity: "auto",
    language: "",
    tone: "",
    audience: "",
  });
  const [fileError, setFileError] = useState("");

  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => () => {
    recognitionRef.current?.stop();
  }, []);

  const { selectedConversation } = useSelector(
    (state) => state.conversation
  );

  const selectedAgent =
    AGENTS.find((agent) => agent.id === selectedAgentId) ?? AGENTS[0];

  const handleVoiceInput = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError("Voice input is not supported in this browser. Try Chrome or Edge.");
      return;
    }

    setVoiceError("");
    const recognition = new SpeechRecognition();
    recognition.lang = navigator.language || "en-US";
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .slice(event.resultIndex)
        .filter((result) => result.isFinal)
        .map((result) => result[0].transcript.trim())
        .filter(Boolean)
        .join(" ");

      if (transcript) {
        setValue((current) =>
          current ? `${current.trimEnd()} ${transcript}` : transcript
        );
        setVoiceError("");
      }
    };
    recognition.onerror = (event) => {
      const messages = {
        "audio-capture": "No microphone was found. Connect a microphone and try again.",
        "no-speech": "No speech was detected. Try speaking again.",
        "not-allowed": "Microphone access was blocked. Allow microphone access in your browser settings.",
        "service-not-allowed": "Speech recognition is unavailable. Check your browser permissions and try again.",
      };
      setVoiceError(messages[event.error] || "Voice input stopped unexpectedly. Please try again.");
      setIsListening(false);
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
    } catch (error) {
      recognitionRef.current = null;
      setIsListening(false);
      setVoiceError("Could not start voice input. Check microphone permissions and try again.");
      console.error("Could not start voice input:", error);
    }
  };

  const handleFileSelect = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    const extension = file.name.split(".").pop()?.toLowerCase();
    if (!["pdf", "docx", "pptx", "txt"].includes(extension)) {
      setSelectedFile(null);
      setFileError("Choose a PDF, DOCX, PPTX, or TXT file.");
      return;
    }

    if (file.size > 7 * 1024 * 1024) {
      setSelectedFile(null);
      setFileError("Files must be 7 MB or smaller.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setFileError(`Failed to read ${file.name}.`);
        return;
      }

      setSelectedFile({ name: file.name, dataUrl: reader.result });
      setSourceText("");
      setShowSourceText(false);
      setSelectedAgentId(
        extension === "pdf" ? "pdf" : extension === "pptx" ? "ppt" : "auto"
      );
      setFileError("");
    };
    reader.onerror = () => {
      setSelectedFile(null);
      setFileError(`Failed to read ${file.name}.`);
    };
    reader.readAsDataURL(file);
  };

  // ---------------------------------------
  // SUBMIT
  // ---------------------------------------

  const handleSubmit = async (e) => {
    e.preventDefault();
    recognitionRef.current?.stop();

    const trimmedValue = value.trim();
    const cleanSourceText = sourceText.trim();

    if (!trimmedValue && !selectedFile && !cleanSourceText) return;
    if (transformationSettings.mode === "translate" && !transformationSettings.language.trim()) {
      setFileError("Choose a target language for translation.");
      return;
    }

    try {
      const sentAttachment = Boolean(selectedFile);
      // Send request to parent
      const result = await onSend(
        trimmedValue,
        selectedConversation,
        selectedAgentId,
        selectedFile,
        cleanSourceText,
        transformationSettings
      );

      // ---------------------------------------
      // SET ARTIFACTS IN REDUX
      // ---------------------------------------

      if (result?.artifacts) {
        dispatch(setArtifacts(result.artifacts));
      } else {
        dispatch(setArtifacts([]));
      }

      // Clear input after successful request
      setValue("");
      setSelectedFile(null);
      setSourceText("");
      setShowSourceText(false);
      setFileError("");
      if (sentAttachment) setSelectedAgentId("auto");
    } catch (error) {
      console.error(
        "Failed to send message:",
        error
      );
    }
  };

  // ---------------------------------------
  // UI
  // ---------------------------------------

  return (
    <div className="border-t border-white/[0.06] bg-[#0d0f14] px-4 pb-4 pt-3">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-3">

        {/* AGENTS */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {AGENTS.map(
            ({ id, label, icon: Icon, accent }) => {
              const isSelected =
                selectedAgentId === id;

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setSelectedAgentId(id);
                  }}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-all duration-200 ${
                    isSelected
                      ? "border-indigo-500/40 bg-indigo-500/10 text-white shadow-lg shadow-indigo-950/30"
                      : "border-white/10 bg-[#111827] text-slate-300 hover:border-white/15 hover:bg-white/[0.04] hover:text-white"
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br ${accent} text-white`}
                  >
                    <Icon size={12} />
                  </span>

                  {label}
                </button>
              );
            }
          )}
        </div>

        {selectedFile && (
          <div className="flex items-center gap-2 self-start rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
            {selectedFile.name.toLowerCase().endsWith(".pptx")
              ? <Presentation size={16} />
              : <FileText size={16} />}
            <span className="max-w-xs truncate">{selectedFile.name}</span>
            <button
              type="button"
              aria-label={`Remove ${selectedFile.name}`}
              onClick={() => setSelectedFile(null)}
              className="ml-1 rounded-full p-1 text-amber-100/80 transition hover:bg-white/10 hover:text-white"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {fileError && (
          <p role="alert" className="text-sm text-red-300">{fileError}</p>
        )}
        {voiceError && (
          <p role="alert" className="text-sm text-red-300">{voiceError}</p>
        )}

        <div className="flex flex-col items-start gap-2">
          <button
            type="button"
            aria-expanded={showSourceText}
            onClick={() => {
              setShowSourceText((visible) => !visible);
              if (!showSourceText) setSelectedFile(null);
            }}
            className="text-xs font-medium text-indigo-300 transition hover:text-indigo-200"
          >
            {showSourceText
              ? "Hide pasted content"
              : sourceText.trim()
                ? "Edit pasted content"
                : "Paste content to transform"}
          </button>
          {showSourceText && (
            <div className="w-full">
              <textarea
                value={sourceText}
                onChange={(event) => {
                  setSourceText(event.target.value);
                  setSelectedFile(null);
                }}
                maxLength={50000}
                rows={4}
                aria-label="Content to transform"
                placeholder="Paste notes, article text, transcript, or other content here (up to 50,000 characters)."
                className="w-full resize-y rounded-xl border border-white/10 bg-[#111827] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400/50 focus:outline-none"
              />
              <p className="mt-1 text-right text-[11px] text-slate-500">
                {sourceText.length.toLocaleString()} / 50,000
              </p>
            </div>
          )}
        </div>

        <details className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2">
          <summary className="cursor-pointer text-xs font-medium text-slate-300">
            Transformation settings
          </summary>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex flex-col gap-1 text-[11px] text-slate-400">
              Mode
              <select
                value={transformationSettings.mode}
                onChange={(event) => setTransformationSettings((current) => ({ ...current, mode: event.target.value }))}
                className="rounded-lg border border-white/10 bg-[#111827] px-2 py-2 text-xs text-slate-100"
              >
                <option value="transform">Transform as requested</option>
                <option value="summarize">Summarize</option>
                <option value="simplify">Simplify</option>
                <option value="professional">Professional writing</option>
                <option value="educational">Educational material</option>
                <option value="research">Research structure</option>
                <option value="creative">Creative transformation</option>
                <option value="translate">Translate</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-slate-400">
              Output
              <select
                value={transformationSettings.outputFormat}
                onChange={(event) => setTransformationSettings((current) => ({ ...current, outputFormat: event.target.value }))}
                className="rounded-lg border border-white/10 bg-[#111827] px-2 py-2 text-xs text-slate-100"
              >
                <option value="auto">Choose automatically</option>
                <option value="pdf">PDF</option>
                <option value="pptx">PowerPoint (.pptx)</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-slate-400">
              Length
              <select
                value={transformationSettings.length}
                onChange={(event) => setTransformationSettings((current) => ({ ...current, length: event.target.value }))}
                className="rounded-lg border border-white/10 bg-[#111827] px-2 py-2 text-xs text-slate-100"
              >
                <option value="short">Short</option>
                <option value="standard">Standard</option>
                <option value="detailed">Detailed</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-slate-400">
              Complexity
              <select
                value={transformationSettings.complexity}
                onChange={(event) => setTransformationSettings((current) => ({ ...current, complexity: event.target.value }))}
                className="rounded-lg border border-white/10 bg-[#111827] px-2 py-2 text-xs text-slate-100"
              >
                <option value="auto">Automatic</option>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-slate-400">
              Language
              <input
                value={transformationSettings.language}
                onChange={(event) => {
                  setTransformationSettings((current) => ({ ...current, language: event.target.value }));
                  setFileError("");
                }}
                maxLength={50}
                placeholder="Auto"
                className="rounded-lg border border-white/10 bg-[#111827] px-2 py-2 text-xs text-slate-100 placeholder:text-slate-500"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-slate-400">
              Tone
              <input
                value={transformationSettings.tone}
                onChange={(event) => setTransformationSettings((current) => ({ ...current, tone: event.target.value }))}
                maxLength={40}
                placeholder="e.g. friendly, academic"
                className="rounded-lg border border-white/10 bg-[#111827] px-2 py-2 text-xs text-slate-100 placeholder:text-slate-500"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-slate-400 sm:col-span-2">
              Target audience
              <input
                value={transformationSettings.audience}
                onChange={(event) => setTransformationSettings((current) => ({ ...current, audience: event.target.value }))}
                maxLength={100}
                placeholder="e.g. first-year university students"
                className="rounded-lg border border-white/10 bg-[#111827] px-2 py-2 text-xs text-slate-100 placeholder:text-slate-500"
              />
            </label>
          </div>
        </details>

        {/* INPUT */}
        <form
          onSubmit={handleSubmit}
          className="flex items-end gap-3 rounded-2xl border border-indigo-500/20 bg-[#111827] p-2.5 shadow-inner shadow-indigo-950/30"
        >

          {/* BUTTONS */}
          <div className="flex items-center gap-2">

            {/* FILE INPUT */}
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.docx,application/vnd.openxmlformats-officedocument.presentationml.presentation,.pptx,text/plain,.txt"
              className="hidden"
              onChange={handleFileSelect}
            />

            {/* ATTACH */}
            <button
              type="button"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.03] text-slate-300 transition hover:bg-white/[0.07] hover:text-white"
              aria-label="Attach PDF, DOCX, PPTX, or TXT"
              onClick={() =>
                fileInputRef.current?.click()
              }
            >
              <Paperclip size={16} />
            </button>

            {/* MIC */}
            <button
              type="button"
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${
                isListening
                  ? "bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
                  : "bg-white/[0.03] text-slate-300 hover:bg-white/[0.07] hover:text-white"
              }`}
              aria-label={isListening ? "Stop voice input" : "Start voice input"}
              aria-pressed={isListening}
              title={isListening ? "Stop voice input" : "Start voice input"}
              onClick={handleVoiceInput}
            >
              <Mic size={16} className={isListening ? "animate-pulse" : ""} />
            </button>
          </div>

          {/* TEXTAREA */}
          <textarea
            value={value}
            onChange={(e) =>
              setValue(e.target.value)
            }
            maxLength={6000}
            rows={1}
            placeholder={
              selectedFile
                ? value.trim()
                  ? `Ask about ${selectedFile.name} or transform it...`
                  : `Describe how to transform ${selectedFile.name}...`
                : selectedAgentId === "auto"
                  ? "Describe your task — Cortex will choose an agent..."
                  : selectedAgentId === "chat"
                  ? "Ask anything..."
                  : `Ask ${selectedAgent.label.toLowerCase()} anything...`
            }
            className="max-h-32 min-h-[44px] flex-1 resize-none border-none bg-transparent px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none"
          />

          {/* SEND */}
          <button
            type="submit"
            disabled={
              isLoading ||
              !value.trim() &&
              !selectedFile &&
              !sourceText.trim()
            }
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
            aria-label={`Send message with ${selectedAgent.label} agent`}
          >
            {isLoading ? <LoaderCircle size={18} className="animate-spin" /> : <ArrowUp size={18} />}
          </button>
        </form>
      </div>
    </div>
  );
};

export default ChatInput;
