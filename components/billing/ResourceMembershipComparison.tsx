import Link from "next/link";
import { freeResourceBenefits, premiumResourceBenefits } from "@/lib/free-resources/membership-copy";

const tiers = [
  { title: "Guest", benefits: [
    "Browse the library and preview complete worksheets.",
    "Download up to three different catalogue resources per 24 hours.",
    "Use free teaching tools and download the existing free ESL lesson packs.",
  ] },
  { title: "Free account", benefits: [
    ...freeResourceBenefits,
    "Open My Page to manage saved teaching materials and My Resources.",
  ] },
  { title: "Premium", benefits: premiumResourceBenefits },
];

export default function ResourceMembershipComparison() {
  return <section aria-labelledby="pricing-library-title" className="mx-auto mt-8 max-w-5xl rounded-[2rem] border border-[#dce4d5] bg-white p-5 sm:p-7">
    <h2 id="pricing-library-title" className="text-2xl font-semibold">Teaching resources by membership</h2>
    <div className="mt-5 grid gap-5 md:grid-cols-3">
      {tiers.map(tier => <div key={tier.title} className="rounded-2xl bg-[#f5f8f2] p-4">
        <h3 className="font-semibold">{tier.title}</h3>
        <ul className="mt-2 list-disc space-y-2 pl-4 text-sm leading-6 text-[#536251]">
          {tier.benefits.map(benefit => <li key={benefit}>{benefit}</li>)}
        </ul>
      </div>)}
    </div>
    <details className="mt-5 rounded-xl border border-[#dce4d5] px-4 py-3 text-sm leading-6">
      <summary className="cursor-pointer font-semibold">Interactive teaching tools by membership</summary>
      <dl className="mt-2 space-y-2 text-[#536251]">
        <div><dt className="font-semibold">Guest</dt><dd>Play classroom games with ready-made topics.</dd></div>
        <div><dt className="font-semibold">Free account</dt><dd>Build flashcards, teach in Classroom Mode, plan lessons and make printables. Save up to six lessons and use your own words in the featured game. The featured worksheet is also included.</dd></div>
        <div><dt className="font-semibold">Premium</dt><dd>Use your own vocabulary in every game. Access all worksheet types, advanced printables, image variations, editing and classroom annotation tools, Creator uploads and Community, with unlimited lesson saves.</dd></div>
      </dl>
    </details>
    <Link href="/free-resources" className="mt-4 inline-block text-sm font-semibold underline">Browse Free Resources</Link>
  </section>;
}
