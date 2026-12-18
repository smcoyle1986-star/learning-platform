import { ClassWeekControl } from "@/app/dashboard/classes/ClassProgress";
import Link from "next/link";
import { ArrowLeft, ArrowRight, FileText } from "lucide-react";
import {
  downloadId, getCollectionResources, levelPath, type CatalogueResource,
} from "@/lib/free-resources/resource-catalogue";
import { getDownloadAsset } from "@/lib/free-resources/resource-catalogue/download-assets";
import ResourceDownloadButton, { ResourceDownloadFeedback } from "./ResourceDownloadButton";
import ResourceFavourite from "./ResourceFavourite";
import { resourceLibraryEnabledOnServer } from "@/lib/free-resources/resource-catalogue/library-feature-server";
import { minimumDownloadAudience } from "@/lib/free-resources/resource-catalogue/download-policy";
import { isLibraryCollection, resourceLabel } from "@/lib/free-resources/resource-catalogue/browse";
import { LevelNavigation, LibraryBreadcrumbs, LibraryNavigation } from "./CatalogueView";
import { collections } from "./library-content";
import home from "./library.module.css";
import styles from "./catalogue.module.css";
import WorksheetPreview from "./WorksheetPreview";
import previewPages from "@/lib/free-resources/resource-catalogue/preview-pages.json";
import { resourceCopy } from "@/lib/free-resources/resource-catalogue/resource-copy";

function TeachingNotes({ resource }: { resource: CatalogueResource }) {
  const { details } = resource;
  const copy = resourceCopy(resource);
  if (!copy) return null;
  return (
    <section aria-labelledby="about-resource" className={styles.teaching}>
      <h2 id="about-resource">{copy.heading}</h2>
      {copy.paragraphs.map((text) => <p key={text}>{text}</p>)}
      {(details.target || details.grammar) && <dl>
        {details.target && <div><dt>Writing target</dt><dd>{details.target}</dd></div>}
        {details.grammar && <div><dt>Language focus</dt><dd>{details.grammar}</dd></div>}
      </dl>}
      {details.instructions && <blockquote>{details.instructions.split(/\n/).join(" ")}</blockquote>}
      {details.words && (
        <>
          <h3>Word list</h3>
          <ul className={styles.words}>{details.words.map((word, index) => <li key={`${word}-${index}`}>{word}</li>)}</ul>
        </>
      )}
    </section>
  );
}

function Downloads({ resource }: { resource: CatalogueResource }) {
  const hasDownloads = resource.variants.some((variant) =>
    variant.formats.some((format) => getDownloadAsset(downloadId(resource, variant, format)))
  );
  return (
    <section className={styles.downloadPanel} aria-labelledby="resource-downloads">
      <div className={styles.downloadHeading}>
        <h2 id="resource-downloads">Download options</h2>
        {resourceLibraryEnabledOnServer() && <ResourceFavourite resourceId={resource.id} />}
      </div>
      <p id="staging-download-note" className={styles.downloadStatus}>
        {hasDownloads ? "PDFs are free. Editable Word files are marked Free or Premium."
          : "Downloads for this resource are unavailable on staging."}
      </p>
      <ResourceDownloadFeedback resourceId={resource.id} weekly={resource.kind === "weekly-pack" && Boolean(resource.week && resource.level) && (resource.collection === "spelling" || resource.collection === "guided-writing")}>
      {resourceLibraryEnabledOnServer() && resource.kind === "weekly-pack" && resource.week && resource.level &&
        (resource.collection === "spelling" || resource.collection === "guided-writing") &&
        <ClassWeekControl programme={resource.collection} level={resource.level} week={resource.week} resourceId={resource.id} />}
      {resource.variants.map((variant) => (
        <div key={variant.id} className={styles.downloadRow}>
          <div>
            <h3>{variant.title}</h3>
            <p>{variant.pages} {variant.pages === 1 ? "page" : "pages"}</p>
          </div>
          <div className={styles.downloadChoices}>
            {variant.formats.map((format) => {
              const label = format === "pdf" ? "PDF" : "Editable Word";
              const access = minimumDownloadAudience(resource, variant.id, format) === "premium" ? "Premium" : "Free";
              const file = downloadId(resource, variant, format);
              return getDownloadAsset(file)
                ? <ResourceDownloadButton key={format} endpoint={`/api/resource-downloads/${file}`}
                    label={label} access={access} resourceId={resource.id} />
                : <button type="button" disabled key={format} aria-describedby="staging-download-note">
                    <span>{label}</span><small>{access}</small>
                    {hasDownloads && <small>Unavailable on staging</small>}
                  </button>;
            })}
          </div>
        </div>
      ))}
      </ResourceDownloadFeedback>
    </section>
  );
}

export default function ResourcePage({ resource }: { resource: CatalogueResource }) {
  const { collection: id, level, week } = resource;
  if (!isLibraryCollection(id) || level === undefined) return null;
  const info = collections.find((item) => item.id === id)!;
  const path = levelPath(id, level);
  const title = resourceLabel(resource);
  const siblings = getCollectionResources(id, level);
  const answerKey = week && siblings.find((item) => item.kind === "answer-key");
  const previous = week && siblings.find((item) => item.week === week - 1);
  const next = week && siblings.find((item) => item.week === week + 1);
  const editions = resource.sourceTemplateId ? siblings.filter((item) =>
    item.id !== resource.id && item.sourceTemplateId === resource.sourceTemplateId
  ) : [];
  const related = [answerKey, ...editions].filter((item): item is CatalogueResource => Boolean(item));
  const images: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>> = previewPages;
  const variants = resource.variants.map((variant) => ({
    id: variant.id,
    title: variant.title,
    pages: images[resource.id][variant.id].map((filename) => `/resources/catalogue-preview/v1/${filename}`),
  }));

  return (
    <main className={`${home.library} ${styles.libraryPage}`}>
      <div className={styles.shell}>
        <LibraryBreadcrumbs trail={[
          { title: info.title, path: info.href }, { title: `Level ${level}`, path }, { title, path: resource.path },
        ]} />
        <LibraryNavigation current={id} />
        <header className={`${styles.heading} ${home[info.tone]}`}>
          <p className={styles.caption}>{info.title} · Level {level}{week && ` · Week ${week}`}</p>
          <h1>{title}</h1>
          <LevelNavigation id={id} active={level} />
        </header>
        <div className={styles.detailGrid}>
          <WorksheetPreview title={title} variants={variants} />
          <div className={styles.detailContent}>
            <TeachingNotes resource={resource} />
            <Downloads resource={resource} />
            {related.length > 0 && <section aria-labelledby="related-resources">
              <h2 id="related-resources">Related resources</h2>
              <ul className={styles.related}>{related.map((item) => <li key={item.id}>
                <Link href={item.path}><FileText size={16} aria-hidden="true" /> {resourceLabel(item)} <ArrowRight size={16} aria-hidden="true" /></Link>
              </li>)}</ul>
            </section>}
          </div>
        </div>
        <nav className={styles.neighbours} aria-label={week ? "Weekly pack navigation" : "Level catalogue"}>
          {previous && <Link href={previous.path}><ArrowLeft size={17} aria-hidden="true" /> <span>Week {previous.week}<small>{previous.title}</small></span></Link>}
          <Link href={path}>All Level {level} resources</Link>
          {next && <Link href={next.path}><span>Week {next.week}<small>{next.title}</small></span> <ArrowRight size={17} aria-hidden="true" /></Link>}
        </nav>
      </div>
    </main>
  );
}
