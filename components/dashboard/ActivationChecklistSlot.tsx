"use client";
import { useAuth } from "@/components/AuthProvider";
import ActivationChecklist from "./ActivationChecklist";

export default function ActivationChecklistSlot() {
  const { user } = useAuth();
  return user ? <div className="mx-auto max-w-7xl px-4 pt-3 sm:px-6"><ActivationChecklist key={user.id} userId={user.id} compact /></div> : null;
}
