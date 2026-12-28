"use client";
import { supabase } from "@/lib/supabase/client";
export type LessonFolder = { id: string; name: string; count: number };
export type FolderSummary = { folders: LessonFolder[]; favorites: number; unfiled: number };
export const FOLDERS_CHANGED = "classendo-folders-changed";
export function notifyFoldersChanged() { window.dispatchEvent(new Event(FOLDERS_CHANGED)); }
export async function folderRequest(path: string, method = "GET", body?: unknown) {
  const { data: { session } } = await supabase.auth.getSession();
  const response = await fetch(path, { method, cache: "no-store", headers: {
    ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
    ...(body === undefined ? {} : { "Content-Type": "application/json" }),
  }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Folder operation failed.");
  return data;
}
export const getFolders = () => folderRequest("/api/dashboard/folders") as Promise<FolderSummary>;
export async function changeFolder(method: "POST" | "PATCH" | "DELETE", body: { id?: string; name?: string }) {
  const result = await folderRequest("/api/dashboard/folders", method, body);
  notifyFoldersChanged();
  return result.folder as LessonFolder;
}
export async function assignFolder(lessonId: string, folderId: string | null) {
  await folderRequest("/api/dashboard/folder-assignment", "PUT", { lessonId, folderId });
  notifyFoldersChanged();
}
export function requestMoveLesson(lessonId: string, folderId: string | null) {
  window.dispatchEvent(new CustomEvent("classendo-move-lesson", { detail: { lessonId, folderId } }));
}
