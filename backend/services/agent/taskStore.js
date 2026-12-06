import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import AgentTask from "./models/agentTask.model.js";

const inMemoryTasks = new Map();
const isDbConnected = () => mongoose.connection.readyState === 1;

const toPlainTask = (task) => {
  if (!task) return null;
  return typeof task.toObject === "function" ? task.toObject() : task;
};

export const createTask = async (task) => {
  if (isDbConnected()) {
    return toPlainTask(await AgentTask.create(task));
  }

  const now = new Date();
  const id = `local-${randomUUID()}`;
  const inMemoryTask = { ...task, _id: id, createdAt: now, updatedAt: now };
  inMemoryTasks.set(id, inMemoryTask);
  return inMemoryTask;
};

export const getTask = async (taskId, userId) => {
  const memoryTask = inMemoryTasks.get(String(taskId));
  if (memoryTask) return memoryTask.userId === userId ? memoryTask : null;
  if (isDbConnected()) {
    if (!mongoose.isValidObjectId(taskId)) return null;
    const task = await AgentTask.findOne({ _id: taskId, userId }).select("+input");
    return toPlainTask(task);
  }

  return null;
};

export const updateTask = async (taskId, userId, update) => {
  const memoryTask = inMemoryTasks.get(String(taskId));
  if (memoryTask) {
    if (memoryTask.userId !== userId) return null;
    if (update.$set) Object.assign(memoryTask, update.$set);
    if (update.$unset) {
      for (const key of Object.keys(update.$unset)) delete memoryTask[key];
    }
    memoryTask.updatedAt = new Date();
    return memoryTask;
  }

  if (isDbConnected()) {
    if (!mongoose.isValidObjectId(taskId)) return null;
    const task = await AgentTask.findOneAndUpdate(
      { _id: taskId, userId },
      update,
      { new: true, runValidators: true }
    ).select("+input");
    return toPlainTask(task);
  }
  return null;
};
