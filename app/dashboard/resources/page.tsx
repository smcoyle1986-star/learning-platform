import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { readResourceActivity } from "@/lib/free-resources/resource-catalogue/activity-server";
import { getResource, collectionPath, getCollectionResources } from "@/lib/free-resources/resource-catalogue";
import { collections } from "@/app/free-resources/library-content";
import ProgrammeProgress from "@/app/free-resources/ProgrammeProgress";
import { resourceLibraryEnabledOnServer } from "@/lib/free-resources/resource-catalogue/library-feature-server";
import { createPrivateMetadata } from "@/lib/seo/page-content";
import ResourceFavourite from "@/app/free-resources/ResourceFavourite";

export const metadata = createPrivateMetadata("My Resources", "Find your saved and recently downloaded Classendo resources.");

const panel = "rounded-2xl border border-[#dae5d8] bg-white p-5 sm:p-7";
const resourceLink = "font-semibold text-[#25548b] underline-offset-2 hover:underline";

export default async function MyResourcesPage({ searchParams }: PageProps<"/dashboard/resources">) {
  if (!resourceLibraryEnabledOnServer()) notFound();
  const session = await createServerSupabaseClient();
  const { data: { user } } = await session.auth.getUser();
  if (!user) redirect("/login?next=%2Fdashboard%2Fresources");

  const params = await searchParams;
  const activity = await readResourceActivity(user.id).catch(() => null);
  const collection = collections.find(item => item.id === params.collection)?.id ?? "";
  const level = typeof params.level === "string" && /^[1-6]$/.test(params.level) ? params.level : "";
  const favourites = [...(activity?.saved ?? [])].flatMap(id => {
    const resource = getResource(id);
    return resource ? [resource] : [];
  });
  const saved = favourites.filter(resource =>
    (!collection || resource.collection === collection) && (!level || resource.level === Number(level))
  );
  const full = params.history === "all";
  const pages = Math.max(1, Math.ceil((activity?.history.length ?? 0) / 20));
  const page = full ? Math.max(1, Math.min(pages, Number.parseInt(String(params.page ?? "1"), 10) || 1)) : 1;
  function historyLink(full: boolean, page = 1) {
    const query = new URLSearchParams();
    if (collection) query.set("collection", collection);
    if (level) query.set("level", level);
    if (full) { query.set("history", "all"); query.set("page", String(page)); }
    return `/dashboard/resources?${query}#resource-history`;
  }
  const history = (activity?.history ?? []).slice((page - 1) * 20, page * 20).flatMap(({ resource_id, file_id, requested_at }) => {
    const resource = getResource(resource_id);
    const [, variantId, format] = file_id.split("/");
    const variant = resource?.variants.find(item => item.id === variantId);
    return resource && variant ? [{ resource, variant, format, file_id, requested_at }] : [];
  });
  const requestedResources = new Set(activity?.history.map(row => row.resource_id));
  const programmes = (["spelling", "guided-writing"] as const).flatMap(collection =>
    [1, 2, 3, 4, 5, 6].flatMap(level =>
      getCollectionResources(collection, level).some(resource => resource.kind === "weekly-pack" &&
        (requestedResources.has(resource.id) || activity?.saved.has(resource.id)))
        ? [{ collection, level }] : []
    )
  );

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 pb-16 pt-6 text-[#283529] sm:px-6">
      <header className="rounded-2xl bg-[#eef5ed] p-5 sm:p-8">
        <h1 className="text-3xl font-bold tracking-tight">My Resources</h1>
        <p className="mt-2">Find your favourite resources, downloads and weekly programme progress.</p>
        <Link href="/free-resources" className={`${resourceLink} mt-3 inline-block`}>Browse Free Resources</Link>
      </header>
      <section className={panel} aria-labelledby="programme-progress">
        <h2 id="programme-progress" className="text-xl font-semibold">Weekly programme progress</h2>
        <p className="text-sm text-[#526554]">Progress shows full weekly packs downloaded.</p>
        {activity && programmes.length > 0
          ? <div className="grid gap-x-4 sm:grid-cols-2">{programmes.map(({ collection, level }) =>
            <ProgrammeProgress key={collection + level} collection={collection} level={level} downloaded={activity.downloaded} />
          )}</div>
          : <p className="mt-2 text-sm">Choose a programme to get started.</p>}
        <div className="mt-3 flex flex-wrap gap-4">
          <Link className={resourceLink} href={collectionPath("spelling")}>Spelling &amp; Vocabulary</Link>
          <Link className={resourceLink} href={collectionPath("guided-writing")}>Guided English Writing</Link>
        </div>
      </section>
      <div className="grid gap-5 md:grid-cols-2">
        <section className={panel} aria-labelledby="resource-favourites">
          <h2 id="resource-favourites" className="mb-3 text-xl font-semibold">Favourites</h2>
          {favourites.length > 0 && <form className="mb-3 flex flex-wrap items-end gap-2" action="/dashboard/resources">
            <label className="flex flex-col text-sm">Collection
              <select name="collection" defaultValue={collection} className="rounded-lg border border-[#dae5d8] p-2">
                <option value="">All collections</option>
                {collections.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
              </select>
            </label>
            <label className="flex flex-col text-sm">Level
              <select name="level" defaultValue={level} className="rounded-lg border border-[#dae5d8] p-2">
                <option value="">All levels</option>
                {[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>Level {n}</option>)}
              </select>
            </label>
            <button className="btn btn-secondary" type="submit">Filter</button>
          </form>}
          {!activity ? <p>Could not load your favourites. Try refreshing.</p>
            : saved.length === 0 ? <p>{collection || level ? "No favourites match these filters." : "Save a resource to find it here next time."}</p>
            : <ul className="divide-y divide-[#e7eee6]">
              {saved.map(resource => <li key={resource.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <Link className={resourceLink} href={resource.path}>{resource.title}<span className="block text-sm font-normal text-[#526554]">{resource.level ? `Level ${resource.level}` : "ESL Lesson Pack"}{resource.week ? ` · Week ${resource.week}` : ""}</span></Link>
                <ResourceFavourite resourceId={resource.id} initiallySaved />
              </li>)}
            </ul>}
        </section>
        <section className={panel} aria-labelledby="resource-history">
          <h2 id="resource-history" className="mb-3 text-xl font-semibold">{full ? "Download history" : "Recent downloads"}</h2>
          {Boolean(activity?.history.length) && <Link className={resourceLink} href={historyLink(!full)}>{full ? "Show recent downloads" : "View download history"}</Link>}
          {!activity ? <p>Could not load your recent downloads. Try refreshing.</p>
            : history.length === 0 ? <p>Request a download while signed in to see it here.</p>
            : <ul className="divide-y divide-[#e7eee6]">
              {history.map(({resource, variant, format, file_id, requested_at}) => <li key={file_id} className="py-3">
                <Link className={resourceLink} href={resource.path}>{resource.title}</Link>
                <span className="block text-sm text-[#526554]">{resource.level ? `Level ${resource.level}` : "ESL Lesson Pack"}{resource.week ? ` · Week ${resource.week}` : ""} · {variant.title} · {format === "pdf" ? "PDF" : "Word"}</span>
                <time dateTime={requested_at} className="text-xs text-[#526554]">
                  {new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(requested_at))}
                </time>
              </li>)}
            </ul>}
          {full && pages > 1 && <nav aria-label="Download history pages" className="mt-3 flex justify-between">
            {page > 1 && <Link className={resourceLink} href={historyLink(true, page - 1)}>Previous</Link>}
            <span>Page {page} of {pages}</span>
            {page < pages && <Link className={resourceLink} href={historyLink(true, page + 1)}>Next</Link>}
          </nav>}
        </section>
      </div>
      <aside className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#f5f3ec] p-5">
        <div><h2 className="font-semibold">Bring the vocabulary into class</h2>
          <p className="mt-1 text-sm">Build a flashcard set from the words your students are practising, then use it in Classroom or a game.</p></div>
        <Link href="/flashcards" className={resourceLink}>Build a lesson</Link>
      </aside>
    </main>
  );
}
