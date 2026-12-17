"use client";

import { Maximize2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import styles from "./catalogue.module.css";

type PreviewVariant = { id: string; title: string; pages: string[] };

function PageStream({ pages, title, start = 1, onPage }: {
  pages: string[]; title: string; start?: number; onPage?: (page: number) => void;
}) {
  const viewer = useRef<HTMLOListElement>(null);
  const [current, setCurrent] = useState(start);
  const firstPage = useRef(start);

  useEffect(() => {
    const list = viewer.current;
    if (!list) return;
    const images = list.querySelectorAll<HTMLImageElement>("img[data-preview]");
    const load = (image: HTMLImageElement) => {
      const src = image.dataset.preview;
      if (src && !image.getAttribute("src")) image.src = src;
    };
    const initial = list.children[firstPage.current - 1] as HTMLElement | undefined;
    const first = list.firstElementChild as HTMLElement | null;
    if (initial && first) list.scrollTop = initial.offsetTop - first.offsetTop;
    if (typeof IntersectionObserver === "undefined") {
      // The fallback still leaves near-viewport loading to the browser.
      images.forEach(load);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        load(entry.target as HTMLImageElement);
        observer.unobserve(entry.target);
      }
    });
    images.forEach((image) => observer.observe(image));
    return () => observer.disconnect();
  }, [pages]);

  function pageOffset(index: number) {
    const list = viewer.current;
    const target = list?.children[index - 1] as HTMLElement | undefined;
    const first = list?.firstElementChild as HTMLElement | null;
    return target && first ? target.offsetTop - first.offsetTop : 0;
  }

  function updatePage() {
    const list = viewer.current;
    if (!list) return;
    const step = pageOffset(2);
    const atEnd = list.scrollTop > 0 && list.scrollHeight - list.scrollTop - list.clientHeight < 2;
    const page = atEnd ? pages.length
      : step ? Math.min(pages.length, Math.floor((list.scrollTop + step * .3) / step) + 1) : 1;
    setCurrent(page);
    onPage?.(page);
  }

  return (
    <>
      {pages.length > 1 && (
        <label className={styles.previewPagePicker}>
          Go to page
          <select value={current} onChange={(event) => {
            const page = Number(event.target.value);
            if (viewer.current) viewer.current.scrollTop = pageOffset(page);
            setCurrent(page);
            onPage?.(page);
          }}>
            {pages.map((_, index) =>
              <option key={index} value={index + 1}>{index + 1} of {pages.length}</option>
            )}
          </select>
        </label>
      )}
      <ol className={`${styles.previewPages} ${pages.length > 1 ? styles.previewScroll : ""}`}
        ref={viewer} tabIndex={pages.length > 1 ? 0 : undefined} aria-label={`${title} pages`} onScroll={updatePage}>
        {pages.map((src, index) => (
          <li key={index}>
            {/* Pre-rendered worksheet WebP. Only the starting page has a source before intersection. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={index + 1 === start ? src : undefined} data-preview={src} width={864} height={1222}
              loading={index + 1 === start ? "eager" : "lazy"} decoding="async"
              alt={`Page ${index + 1} of ${title}`} />
            {pages.length > 1 && <span aria-hidden="true">Page {index + 1} of {pages.length}</span>}
          </li>
        ))}
      </ol>
    </>
  );
}

export default function WorksheetPreview({ title, variants }: { title: string; variants: PreviewVariant[] }) {
  const modal = useRef<HTMLDialogElement>(null);
  const current = useRef(1);
  const [selected, setSelected] = useState(variants[0].id);
  const [expandedAt, setExpandedAt] = useState<number | null>(null);
  const active = variants.find((variant) => variant.id === selected) ?? variants[0];
  const count = active.pages.length;
  const selectedTitle = active.id === "complete" ? title : active.title;

  useEffect(() => {
    if (expandedAt === null) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = original; };
  }, [expandedAt]);

  return (
    <section className={styles.preview} aria-labelledby="resource-preview">
      <h2 id="resource-preview">Worksheet preview</h2>
      <figure>
        <div className={styles.previewTools}>
          {variants.length > 1 && (
            <label>Preview
              <select value={selected} onChange={(event) => { current.current = 1; setSelected(event.target.value); }}>
                {variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.title}</option>)}
              </select>
            </label>
          )}
          <button type="button" onClick={() => {
            if (!modal.current) return;
            modal.current.showModal();
            setExpandedAt(current.current);
          }}><Maximize2 size={15} aria-hidden="true" /> Expand preview</button>
        </div>
        <figcaption>{count === 1 ? "1 page" : `${count} pages · Scroll to see every page`}</figcaption>
        <PageStream key={active.id} title={selectedTitle} pages={active.pages} onPage={(page) => { current.current = page; }} />
      </figure>
      <dialog className={styles.previewDialog} ref={modal} aria-labelledby="expanded-preview-title"
        onClose={() => setExpandedAt(null)}>
        <div className={styles.previewDialogHeader}>
          <div><h2 id="expanded-preview-title">{selectedTitle}</h2><p>{count === 1 ? "1 page" : `${count} pages · Scroll to see every page`}</p></div>
          <button type="button" onClick={() => modal.current?.close()}><X size={18} aria-hidden="true" /> Close preview</button>
        </div>
        {expandedAt !== null && <PageStream pages={active.pages} title={selectedTitle} start={expandedAt} />}
      </dialog>
    </section>
  );
}
