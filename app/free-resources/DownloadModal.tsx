"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import styles from "./download-modal.module.css";

export default function DownloadModal({ title, children, onClose, preparing = false, statusLabel }: { title: string; children: ReactNode; onClose: () => void; preparing?: boolean; statusLabel?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);
  return <dialog ref={ref} className={styles.modal} aria-labelledby={heading} onCancel={event => { event.preventDefault(); onClose(); }}>
    <button type="button" className={styles.close} onClick={onClose} aria-label="Close">×</button>
    <div className={`${styles.animation} ${preparing ? styles.preparing : ""}`} aria-hidden="true">
      <svg viewBox="0 0 72 72" fill="none"><circle className={styles.track} cx="36" cy="36" r="28" /><circle className={styles.ring} cx="36" cy="36" r="28" />
        <path className={styles.arrow} d="M36 20v23m-9-9 9 9 9-9M25 49h22" />
        <path className={styles.check} d="m25 36 8 8 15-17" />
      </svg>
    </div>
    <p className={styles.eyebrow}>{statusLabel ?? (preparing ? "PREPARING YOUR DOWNLOAD" : "DOWNLOAD STARTED")}</p>
    <h2 id={heading} className={styles.title}>{title}</h2>
    {children}
  </dialog>;
}
