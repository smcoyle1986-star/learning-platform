import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { collections, previewDirectory } from "@/app/free-resources/library-content";

export default function TeachingLibraryShowcase() {
  return (
    <section aria-labelledby="homepage-library-title" className="border-y border-[#dbe6f1] bg-[#edf5fc] px-4 py-12 sm:px-6 md:py-16">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-2xl">
            <h2 id="homepage-library-title" className="text-3xl font-semibold tracking-tight text-[#173553] sm:text-4xl">Free English teaching resources</h2>
            <p className="mt-3 leading-7 text-[#435970]">Find printable lesson packs, weekly practice and reusable worksheets to use alongside your live lessons or send home for extra practice.</p>
          </div>
          <Link href="/free-resources" className="inline-flex items-center gap-2 rounded-full bg-[#174776] px-5 py-3 font-semibold text-white hover:bg-[#10385f]">
            Explore Free Resources <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
        <ul className="mt-7 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
          {collections.map(collection => (
            <li key={collection.id} className="min-w-0">
              <Link href={collection.href} className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#d8e5f1] bg-white hover:border-[#7298bf]">
                <div className="flex h-32 items-start justify-center overflow-hidden bg-[#f5f9fd] px-2 pt-3 sm:h-40">
                  <Image src={`${previewDirectory}/${collection.image}.webp`} width={160} height={226}
                    sizes="(max-width: 640px) 38vw, 160px" alt={`Printable ${collection.title} preview`} className="h-auto w-36 max-w-full rounded-t-lg shadow-sm sm:w-40" />
                </div>
                <div className="p-3 sm:p-4">
                  <h3 className="text-sm font-semibold text-[#173553] sm:text-base">{collection.title}</h3>
                  <p className="mt-1 text-sm text-[#4f657a]">{collection.count}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
