"use client";

/* eslint-disable @next/next/no-img-element -- The preview is a browser-local object URL. */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { GameFlowDialog } from "@/components/games/GameFlowDialog";
import { createCreatorCard, uploadCreatorImage } from "@/lib/creator/client";
import type { CreatorCardType, CreatorFlashcardDto, CreatorImageDto } from "@/lib/creator/types";

const accepted = new Set(["image/jpeg", "image/png", "image/webp"]);

export default function InlineCreatorDialog({ term, canCreate, accessLoading, accessError, onRetryAccess, onClose, onCreated }: {
  term: string;
  canCreate: boolean;
  accessLoading: boolean;
  accessError: string | null;
  onRetryAccess: () => Promise<void>;
  onClose: () => void;
  onCreated: (card: CreatorFlashcardDto) => void;
}) {
  const [text, setText] = useState(term);
  const [type, setType] = useState<CreatorCardType>("noun");
  const [file, setFile] = useState<File | null>(null);
  const [uploaded, setUploaded] = useState<CreatorImageDto | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (inFlight.current) return;
    if (!text.trim()) { setError("Add the text for your card."); return; }
    if (!uploaded && !file) { setError("Choose an image first."); return; }
    if (file && !accepted.has(file.type)) { setError("Choose a JPEG, PNG or WebP image."); return; }
    if (file && file.size > 10 * 1024 * 1024) { setError("Choose an image up to 10 MB."); return; }
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const image = uploaded ?? await uploadCreatorImage(file!);
      if (!uploaded) setUploaded(image);
      const card = await createCreatorCard({ creatorImageId: image.id, front: text.trim(), cardType: type });
      onCreated(card);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create your card. Please try again.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  if (accessLoading || accessError) return <GameFlowDialog title="Create your own flashcards" onClose={onClose} compact>
    <p role={accessError ? "alert" : "status"} className="text-sm text-[#5f6f60]">{accessError ? "We couldn't check your membership. Please try again." : "Checking your membership…"}</p>
    {accessError ? <button type="button" className="btn btn-secondary mt-4" onClick={() => void onRetryAccess()}>Retry</button> : null}
  </GameFlowDialog>;

  if (!canCreate) return <GameFlowDialog title="Create your own flashcards" onClose={onClose} compact>
    <p className="leading-7 text-[#5f6f60]">With Premium, upload your own images, save them to My Uploads and use them across your lessons.</p>
    <div className="mt-6 flex flex-wrap gap-3"><Link href="/upgrade" className="btn btn-primary px-5 py-2.5">Explore Premium</Link><button type="button" className="btn btn-secondary px-5 py-2.5" onClick={onClose}>Back to results</button></div>
  </GameFlowDialog>;

  return <GameFlowDialog title="Create your own image" onClose={onClose} preventClose={busy} compact>
    <p className="text-sm leading-6 text-[#657366]">Save this card to My Uploads and return to your search.</p>
    <form onSubmit={submit} className="mt-5 space-y-4">
      <label className="block text-sm font-semibold">Card text<input value={text} maxLength={200} onChange={(event) => setText(event.target.value)} disabled={busy} className="mt-1 block w-full rounded-xl border border-black/15 px-3 py-2" /></label>
      <label className="block text-sm font-semibold">Content type<select value={type} onChange={(event) => setType(event.target.value as CreatorCardType)} disabled={busy} className="mt-1 block w-full rounded-xl border border-black/15 bg-white px-3 py-2">{(["noun", "verb", "adjective", "preposition", "phonics"] as const).map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
      <div className="rounded-2xl border-2 border-dashed border-[#b9cbb1] bg-[#f8fbf6] p-4" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); if (!busy && !uploaded) { const next = event.dataTransfer.files?.[0] ?? null; setFile(next); if (!next) setPreview(null); setError(""); } }}>
        {preview ? <img src={preview} alt="Selected image preview" className="mx-auto mb-3 h-32 w-full rounded-xl bg-white object-contain" /> : <p className="mb-3 text-center text-sm text-[#667668]">Drag an image here or choose a file.</p>}
        {uploaded ? <p className="text-sm">Image uploaded: {uploaded.originalFilename}. If card creation failed, retry without uploading it again.</p> : <label className="block text-sm font-semibold">Choose an image<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(event) => { const next = event.target.files?.[0] ?? null; setFile(next); if (!next) setPreview(null); setError(""); }} className="mt-2 block w-full text-sm font-normal" /><span className="mt-2 block text-xs font-normal text-[#6b756b]">JPEG, PNG or WebP · up to 10 MB</span></label>}
      </div>
      {error ? <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
      <div className="flex flex-wrap justify-end gap-2"><button type="button" disabled={busy} onClick={onClose} className="btn btn-secondary px-4 py-2">Cancel</button><button type="submit" disabled={busy} className="btn btn-primary px-4 py-2">{busy ? "Saving…" : uploaded ? "Retry creating card" : "Create card"}</button></div>
    </form>
  </GameFlowDialog>;
}
