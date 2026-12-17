import ClassProgressSelector from "./ClassProgressSelector";
import { currentResourceActivity } from "@/lib/free-resources/resource-catalogue/activity-server";
import { matchesActivity, type ResourceActivity } from "@/lib/free-resources/resource-catalogue/activity";
import ActivityFilter from "./ActivityFilter";
import ProgrammeProgress from "./ProgrammeProgress";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, FileText, Search } from "lucide-react";
import {
  catalogueResources, collectionPath, getCollectionLevels, getCollectionResources, levelPath,
  type CatalogueResource,
} from "@/lib/free-resources/resource-catalogue";
import {
  field, isLibraryCollection, levelQuery, listingResources, listUrl, pageOf, previewUrl, resourceLabel,
  searchResources, type LibraryCollection, type LibraryQuery,
} from "@/lib/free-resources/resource-catalogue/browse";
import { collections, lessonPlans, previewDirectory } from "./library-content";
import home from "./library.module.css";
import styles from "./catalogue.module.css";

const library = "/free-resources";
const searchPath = `${library}/search`;
const site = "https://classendo.com";

function getCollection(id: LibraryCollection) {
  return collections.find((item) => item.id === id)!;
}

const levelIntroductions: Record<LibraryCollection, readonly string[]> = {
  spelling: [
    "Practise short vowels, common letter patterns and everyday words.",
    "Build on familiar spelling patterns and practise using words in context.",
    "Work on more varied spelling patterns, vocabulary and sentence writing.",
    "Use vocabulary in longer sentences and build confidence with less familiar words.",
    "Explore how related words are formed and use new vocabulary in independent writing.",
    "Practise academic vocabulary, word families and reading in context.",
  ],
  "guided-writing": [
    "Help students build their first short pieces of writing with pictures and sentence frames.",
    "Help students write short pieces with guided prompts and room to revise.",
    "Help students plan, write and improve a longer piece on a familiar topic.",
    "Support students as they organise and develop their ideas in a longer piece.",
    "Help students explain and develop their ideas with less support.",
    "Give students practice planning, writing and revising extended responses.",
  ],
  "blank-writing": [
    "Give students room to draw and write their first sentences.",
    "Use the writing template and extra page with a topic from your own lesson.",
    "Give students more room to develop the writing they start in class.",
    "Use these pages for a longer response to a prompt you choose.",
    "Give students space for independent writing on their own topic.",
    "Use these pages for extended writing on a topic from your lesson.",
  ],
  reading: [
    "Read, draw, discover new words and practise one text through the week.",
    "Help students discuss a text, find new words and answer short questions.",
    "Help students sequence events, retell stories and summarise information.",
    "Ask students to explain ideas from fiction and non-fiction using the text.",
    "Help students read closely, explain inferences and support their ideas.",
    "Practise academic reading, summarising and evaluating arguments.",
  ],
};

export function collectionListingMetadata(id: LibraryCollection, level?: number, params: LibraryQuery = {}): Metadata {
  const collection = getCollection(id);
  const title = level === undefined ? collection.title : `Level ${level} ${collection.title}`;
  const description = level === undefined ? collection.description : levelIntroductions[id][level - 1];
  const path = level === undefined ? collectionPath(id) : levelPath(id, level);
  const filtered = ["q", "week", "genre", "activity"].some((key) => Boolean(field(params, key))) ||
    ["24", "all"].includes(field(params, "size"));
  const page = level === undefined ? 1 : pageOf(listingResources(id, level), { page: field(params, "page"), size: "" }, true).page;
  const numbered = !filtered && page > 1;
  const canonical = numbered ? listUrl(path, { page }) : path;
  return {
    title: numbered ? `${title} – Page ${page}` : title,
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical },
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

type Crumb = { title: string; path: string };

export function LibraryBreadcrumbs({ trail }: { trail: Crumb[] }) {
  const items = [{ title: "Free Resources", path: library }, ...trail];
  const structured = {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem", position: index + 1, name: item.title, item: site + item.path,
    })),
  };
  return (
    <>
      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <ol>{items.map((item, index) => (
          <li key={item.path}>
            {index === items.length - 1 ? <span aria-current="page">{item.title}</span> : <Link href={item.path}>{item.title}</Link>}
          </li>
        ))}</ol>
      </nav>
      <script type="application/ld+json" dangerouslySetInnerHTML={{
        __html: JSON.stringify(structured).replaceAll("<", "\\u003c"),
      }} />
    </>
  );
}

export function LibraryNavigation({ current }: { current?: string }) {
  return (
    <nav aria-label="Resource collections" className={styles.collectionNav}>
      {collections.map((item) => (
        <Link key={item.id} href={item.href} aria-current={current === item.id ? "true" : undefined}>{item.title}</Link>
      ))}
    </nav>
  );
}

export function LevelNavigation({ id, active, filters = {} }: {
  id: LibraryCollection; active?: number; filters?: Record<string, string>;
}) {
  return (
    <nav aria-label="Difficulty levels" className={styles.levelNav}>
      {getCollectionLevels(id).map((level) => (
        <Link key={level} href={listUrl(levelPath(id, level), filters)} aria-current={active === level ? "true" : undefined}>
          Level {level}
        </Link>
      ))}
    </nav>
  );
}

export function WorksheetImage({ resource, large = false }: { resource: CatalogueResource; large?: boolean }) {
  const src = previewUrl(resource, large ? 864 : 320);
  if (!src) return <div className={styles.cardPlaceholder} aria-hidden="true"><BookOpen size={32} /></div>;
  return (
    // Both dimensions are prepared from the approved PDFs before deployment.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} width={large ? 864 : 320} height={large ? 1222 : 453}
      alt={large ? `First page of ${resourceLabel(resource)}` : ""}
      loading={large ? "eager" : "lazy"} decoding="async" />
  );
}

function ResourceCard({ resource, showCollection, activity }: { resource: CatalogueResource; showCollection?: boolean; activity?: ResourceActivity | null }) {
  const collection = collections.find((item) => item.id === resource.collection)!;
  const pages = resource.variants[0]?.pages;
  const format = resource.kind === "lesson-pack" ? "PDF" : "PDF & Word";
  return (
    <li className={styles.card}>
      <Link href={resource.path} prefetch={false}>
        <div className={`${styles.cardArt} ${home[collection.tone]}`}><WorksheetImage resource={resource} /></div>
        <div className={styles.cardCopy}>
          {showCollection && <p className={styles.caption}>{collection.title}</p>}
          {(resource.level || resource.week) && <p className={styles.caption}>Level {resource.level}{resource.week && ` · Week ${resource.week}`}</p>}
          <h3>{resourceLabel(resource)}</h3>
          {activity?.downloaded.has(resource.id) && <p className={styles.caption}>Downloaded</p>}
          {activity?.saved.has(resource.id) && <p className={styles.caption}>Favourite</p>}
          <p>{resource.details.skill ?? resource.details.target ?? resource.details.category}</p>
          <span className={styles.cardMeta}><FileText size={14} aria-hidden="true" /> {format}{pages && ` · ${pages} ${pages === 1 ? "page" : "pages"}`}</span>
        </div>
      </Link>
    </li>
  );
}

export function ResourceCards({ resources, showCollection, activity }: { resources: CatalogueResource[]; showCollection?: boolean; activity?: ResourceActivity | null }) {
  return <ul className={styles.cards}>{resources.map((resource) => <ResourceCard key={resource.id} resource={resource} showCollection={showCollection} activity={activity} />)}</ul>;
}

function PageNavigation({ path, values, page, pages }: {
  path: string; values: Record<string, string | number>; page: number; pages: number;
}) {
  if (pages <= 1) return null;
  const choices = [...new Set([1, page - 1, page, page + 1, pages])].filter((number) => number >= 1 && number <= pages);
  return (
    <nav aria-label="Result pages" className={styles.pagination}>
      {page > 1 && <Link href={listUrl(path, { ...values, page: page - 1 })}>Previous</Link>}
      {choices.map((number, index) => (
        <span key={number}>
          {number - (choices[index - 1] ?? number) > 1 && <span className={styles.ellipsis}>…</span>}
          <Link aria-label={`Page ${number}`} aria-current={page === number ? "page" : undefined}
            href={listUrl(path, { ...values, page: number })}>{number}</Link>
        </span>
      ))}
      {page < pages && <Link href={listUrl(path, { ...values, page: page + 1 })}>Next</Link>}
    </nav>
  );
}

export function CollectionOverview({ id }: { id: LibraryCollection }) {
  const collection = getCollection(id);
  return (
    <main className={`${home.library} ${styles.libraryPage}`}>
      <div className={styles.shell}>
        <LibraryBreadcrumbs trail={[{ title: collection.title, path: collection.href }]} />
        <LibraryNavigation current={id} />
        <header className={`${styles.cover} ${home[collection.tone]}`}>
          <div>
            <h1>{collection.title}</h1>
            <p>{collection.description}</p>
            <p className={styles.caption}>{collection.count}</p>
          </div>
          {/* Existing approved homepage artwork is already a lightweight WebP. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${previewDirectory}/${collection.image}.webp`} width={148} height={209} alt="" decoding="async" />
        </header>
        <section aria-labelledby="choose-level">
          <h2 id="choose-level">Choose a level</h2>
          <ul className={styles.levelCards}>
            {getCollectionLevels(id).map((level) => {
              const count = listingResources(id, level).length;
              const unit = id === "spelling" || id === "guided-writing" ? "weekly packs" : "templates";
              return (
                <li key={level}>
                  <Link href={levelPath(id, level)}>
                    <span className={styles.caption}>{count} {unit}</span>
                    <h3>Level {level}</h3>
                    <p>{levelIntroductions[id][level - 1]}</p>
                    <ArrowRight size={18} aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </main>
  );
}

function SizeField({ size, all }: { size: number | "all"; all: boolean }) {
  return <label className={styles.compactField}>Per page
    <select name="size" defaultValue={size}>
      <option value="12">12</option><option value="24">24</option>{all && <option value="all">All</option>}
    </select>
  </label>;
}

export async function LevelCatalogue({ id, level, params }: { id: LibraryCollection; level: number; params: LibraryQuery }) {
  const info = getCollection(id);
  const path = levelPath(id, level);
  const weekly = id === "spelling" || id === "guided-writing";
  const filters = levelQuery(params, weekly);
  const genre = id === "reading" ? filters.genre : "";
  const activity = await currentResourceActivity();
  const status = activity ? field(params, "activity") : "";
  const all = listingResources(id, level);
  const matched = searchResources(all, filters.q).filter((resource) =>
    (!filters.week || resource.week === Number(filters.week)) &&
    (!genre || (resource.details.textType ?? "Any") === genre) && matchesActivity(resource, activity, status)
  );
  const paginated = pageOf(matched, filters, true);
  const values = { q: filters.q, week: filters.week, genre, activity: status, size: paginated.size };
  const extras = getCollectionResources(id, level).filter((resource) => resource.kind === "answer-key" || resource.kind === "level-collection");
  return (
    <main className={`${home.library} ${styles.libraryPage}`}>
      <div className={styles.shell}>
        <LibraryBreadcrumbs trail={[{ title: info.title, path: info.href }, { title: `Level ${level}`, path }]} />
        <LibraryNavigation current={id} />
        <header className={`${styles.heading} ${home[info.tone]}`}>
          <p className={styles.caption}>{info.title}</p>
          <h1>Level {level} {info.title}</h1>
          <p>{levelIntroductions[id][level - 1]}</p>
          <LevelNavigation id={id} active={level} filters={{ q: filters.q, genre }} />
        </header>
        {extras.length > 0 && (
          <div className={styles.extras}>
            {extras.map((item) => (
              <Link className={home.outlineButton} href={item.path} key={item.id}>
                {item.kind === "level-collection" && id !== "blank-writing" ? "View complete level collection" : item.title} <ArrowRight size={16} aria-hidden="true" />
              </Link>
            ))}
          </div>
        )}
        {weekly && activity && <ClassProgressSelector programme={id} level={level}><ProgrammeProgress collection={id} level={level} downloaded={activity.downloaded} /></ClassProgressSelector>}
        <section aria-labelledby="level-resources">
          <h2 id="level-resources">{weekly ? "Weekly packs" : "Templates"}</h2>
          {(all.length > 3 || activity) && (
            <form action={path} role="search" aria-label="Filter this level" className={styles.filters} key={listUrl(path, values)}>
              <label className={styles.queryField}>Search this level
                <input type="search" name="q" placeholder={weekly ? "Search by topic or word" : "Search by topic or skill"}
                  defaultValue={filters.q} maxLength={120} />
              </label>
              {weekly && <label className={styles.compactField}>Jump to week
                <select name="week" defaultValue={filters.week}>
                  <option value="">All weeks</option>
                  {all.map((item) => <option key={item.id} value={item.week}>Week {item.week}</option>)}
                </select>
              </label>}
              {id === "reading" && <label className={styles.compactField}>Text type
                <select name="genre" defaultValue={genre}>
                  <option value="">All types</option><option value="Fiction">Fiction</option>
                  <option value="Nonfiction">Non-fiction</option><option value="Any">Works with any text</option>
                </select>
              </label>}
              {activity && <ActivityFilter value={status} />}
              {all.length > 12 && <SizeField size={paginated.size} all />}
              <button className={home.primaryButton} type="submit">Apply filters</button>
              {Boolean(filters.q || filters.week || genre || status || paginated.size !== 12) && <Link href={path} className={styles.clear}>Clear</Link>}
            </form>
          )}
          <p className={styles.resultCount}>{matched.length} {matched.length === 1 ? "resource" : "resources"}</p>
          {matched.length ? <ResourceCards resources={paginated.items} activity={activity} /> : <p>No resources match. Try another search or clear the filters.</p>}
          <PageNavigation path={path} values={values} {...paginated} />
        </section>
      </div>
    </main>
  );
}

export async function LibraryResults({ params }: { params: LibraryQuery }) {
  const q = field(params, "q");
  const raw = field(params, "collection");
  const collection = isLibraryCollection(raw) || raw === "lesson-packs" ? raw : "";
  const activity = await currentResourceActivity();
  const status = activity ? field(params, "activity") : "";
  const results = q || collection || status ? searchResources(
    collection ? getCollectionResources(collection) : catalogueResources, q,
  ).filter(resource => matchesActivity(resource, activity, status)) : [];
  const paginated = pageOf(results, { page: field(params, "page"), size: field(params, "size") }, false);
  const queryLower = q.toLowerCase();
  const tools = q && !collection ? [...collections, lessonPlans].filter((entry) =>
    queryLower.split(/\s+/).every((word) => `${entry.title} ${entry.description}`.toLowerCase().includes(word))
  ) : [];
  return (
    <main className={`${home.library} ${styles.libraryPage}`}>
      <div className={styles.shell}>
        <LibraryBreadcrumbs trail={[{ title: "Search", path: searchPath }]} />
        <LibraryNavigation />
        <header className={`${styles.heading} ${home.blue}`}><h1>Search the teaching library</h1></header>
        <form action={searchPath} role="search" aria-label="Search the full catalogue" className={styles.filters}>
          <label className={styles.queryField}>Search packs, collections and tools
            <input name="q" type="search" defaultValue={q} maxLength={120} />
          </label>
          <label className={styles.compactField}>Collection
            <select name="collection" defaultValue={collection}>
              <option value="">All collections</option>
              {collections.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
          </label>
          {activity && <ActivityFilter value={status} />}
          {results.length > 12 && <SizeField size={paginated.size} all={false} />}
          <button className={home.primaryButton} type="submit"><Search size={16} aria-hidden="true" /> Search</button>
        </form>
        {tools.length > 0 && <div className={styles.extras}>{tools.map((item) => (
          <Link className={home.outlineButton} href={item.href} key={item.href}>{item.title} <ArrowRight size={16} aria-hidden="true" /></Link>
        ))}</div>}
        <p className={styles.resultCount}>
          {q || collection || status ? `${results.length} ${results.length === 1 ? "resource" : "resources"}${q ? ` matching “${q}”` : ""}` : "Enter a search or choose a collection."}
        </p>
        {results.length > 0 && <ResourceCards resources={paginated.items} activity={activity} showCollection />}
        <PageNavigation path={searchPath} values={{ q, collection, activity: status, size: paginated.size }} {...paginated} />
      </div>
    </main>
  );
}
