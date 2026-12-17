"use client";
import { TaskBoard } from "@/components/tasks";
export default function AdminTasks() {
  return <TaskBoard base="/admin" canAssign />;
}
