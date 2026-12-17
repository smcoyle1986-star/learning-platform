"use client";

import { useState, type ReactNode } from "react";
import { ClassProgrammeProgress, useClassAccess, useTeachingClasses } from "@/app/dashboard/classes/ClassProgress";
import type { Programme } from "@/lib/free-resources/resource-catalogue/classes";

export default function ClassProgressSelector({ programme, level, children }: {
  programme: Programme; level: number; children: ReactNode;
}) {
  const { premium, user } = useClassAccess();
  const result = useTeachingClasses(premium, user?.id, programme, level);
  const [selected, setSelected] = useState("");
  const item = result?.items.find(candidate => candidate.id === selected);
  if (!result?.items.length) return children;
  return <section className="my-4 rounded-2xl border border-[#d1e0cc] bg-[#f5f9f3] p-4 text-[#36573b]">
    <label className="mb-2 flex flex-wrap items-center gap-2 text-sm font-semibold">View progress for
      <select className="rounded-lg border border-[#d1e0cc] bg-white px-2 py-1" value={item?.id ?? ""}
        onChange={event => setSelected(event.target.value)}>
        <option value="">My download progress</option>
        {result.items.map(candidate => <option key={candidate.id} value={candidate.id}>{candidate.name}</option>)}
      </select>
    </label>
    {item ? <ClassProgrammeProgress item={item} programme={programme} level={level} expandable /> : children}
  </section>;
}
