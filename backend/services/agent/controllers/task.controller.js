import { getTask } from "../taskStore.js";

const getUserId = (req) =>
  String(req.headers["x-user-id"] || req.user?.userId || req.user?.userID || "").trim();

export const getAgentTask = async (req, res) => {
  const userId = getUserId(req);
  if (!userId || userId === "anonymous") {
    return res.status(401).json({ message: "Sign in to view this task." });
  }

  try {
    const task = await getTask(req.params.taskId, userId);
    if (!task) {
      return res.status(404).json({ message: "Task not found." });
    }

    return res.status(200).json({
      taskId: String(task._id),
      status: task.status,
      currentStepId: task.currentStepId,
      steps: task.steps,
      agentId: task.agentId,
      settings: task.settings || {},
      conversationId: task.conversationId,
      error: task.error,
      result: task.result,
      updatedAt: task.updatedAt,
    });
  } catch (error) {
    console.error("Could not load agent task:", error);
    return res.status(500).json({ message: "Could not load task status." });
  }
};
