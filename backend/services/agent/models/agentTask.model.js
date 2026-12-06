import mongoose from "mongoose";

const taskStepSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    agentId: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "running", "completed", "failed"],
      default: "pending",
    },
    startedAt: Date,
    completedAt: Date,
    error: String,
  },
  { _id: false }
);

const agentTaskSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    conversationId: { type: String, required: true },
    agentId: { type: String, required: true },
    status: {
      type: String,
      enum: ["queued", "running", "completed", "failed"],
      default: "queued",
      index: true,
    },
    currentStepId: { type: String, default: "" },
    steps: { type: [taskStepSchema], default: [] },
    settings: { type: mongoose.Schema.Types.Mixed, default: {} },
    input: { type: mongoose.Schema.Types.Mixed, select: false },
    result: { type: mongoose.Schema.Types.Mixed, default: null },
    error: { type: String, default: "" },
  },
  { timestamps: true, versionKey: false }
);

agentTaskSchema.index({ userId: 1, updatedAt: -1 });

const AgentTask = mongoose.model("AgentTask", agentTaskSchema);

export default AgentTask;
