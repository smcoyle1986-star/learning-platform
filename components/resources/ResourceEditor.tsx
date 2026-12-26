"use client";

import type { ReactNode } from "react";
import styles from "./ResourceEditor.module.css";

export { styles as resourceEditorStyles };

export function ResourceEditor({ settings, children }: { settings: ReactNode; children: ReactNode }) {
  return <div className={styles.workspace}>
    <aside className={styles.settings}>{settings}</aside>
    <section className={styles.preview}>{children}</section>
  </div>;
}

export function ResourcePreviewToolbar({ children }: { children: ReactNode }) {
  return <div className={styles.toolbar}>
    <h2 className="text-sm font-bold text-[#31553a]">Print preview</h2>
    <div className={styles.actions}>{children}</div>
  </div>;
}

export function ResourceOutputButtons({ onPrint, onExport, printing, exporting, disabled = false }: {
  onPrint: () => void; onExport: () => void; printing: boolean; exporting: boolean; disabled?: boolean;
}) {
  return <>
    <button type="button" onClick={onExport} disabled={disabled || exporting} className="btn btn-secondary px-4 py-2 text-sm disabled:opacity-50">{exporting ? "Exporting…" : "Export PDF"}</button>
    <button type="button" onClick={onPrint} disabled={disabled || printing} className="btn btn-primary px-4 py-2 text-sm disabled:opacity-50">{printing ? "Printing…" : "Print Now"}</button>
  </>;
}
