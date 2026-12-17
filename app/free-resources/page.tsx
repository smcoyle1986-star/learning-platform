import ResourceMembership from "./ResourceMembership";
import { MyClassesShortcut } from "@/app/dashboard/classes/ClassProgress";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpen, FileText } from "lucide-react";
import LibrarySearch from "./LibrarySearch";
import { collections, featuredPreviews, lessonPlans, previewDirectory } from "./library-content";
import styles from "./library.module.css";

const title = "Free English Teaching Resources";
const description = "Find free ESL worksheets and printable lesson packs, plus previews of English spelling, vocabulary, writing and reading comprehension resources.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/free-resources" },
  openGraph: { title, description, url: "/free-resources" },
};

export default function FreeResourcesPage() {
  return (
    <main className={styles.library}>
      <section className={styles.hero} aria-labelledby="resources-title">
        <div className={styles.heroInner}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}><BookOpen size={16} aria-hidden="true" /> Classendo Teaching Library</p>
            <h1 id="resources-title">Free English<br className={styles.heroBreak} /> Teaching Resources</h1>
            <p className={styles.intro}>Find inspiration for your next English lesson with our growing collection of free lesson packs, spelling worksheets, writing activities and reading comprehension worksheets.</p>
            <p className={styles.downloadNote}>Free printable PDFs. No account needed to get started.</p>
          </div>

          <div className={styles.heroArt} aria-hidden="true">
            <Image src={`${previewDirectory}/read-and-draw.webp`} alt="" width={834} height={1179} sizes="(max-width: 600px) 30vw, 260px" loading="eager" className={styles.heroReading} />
            <Image src={`${previewDirectory}/daily-routines.webp`} alt="" width={857} height={1109} sizes="(max-width: 600px) 30vw, 250px" loading="eager" className={styles.heroLesson} />
            <Image src={`${previewDirectory}/all-about-me.webp`} alt="" width={834} height={1179} sizes="(max-width: 600px) 30vw, 245px" loading="eager" className={styles.heroWriting} />
          </div>
        </div>
      </section>

      <div className={styles.sections}>
        <section id="explore-library" className={styles.explore} aria-labelledby="explore-title">
          <div className={styles.exploreHeader}>
            <div className={styles.headingRow}>
              <h2 id="explore-title">Explore our free teaching resources</h2>
              <p>Whether you&apos;re planning a lesson, preparing homework or looking for extra practice, there&apos;s something here for your students.</p>
            </div>
            <LibrarySearch />
            <MyClassesShortcut />
          </div>

          <div className={styles.collections}>
            {collections.map((collection) => (
              <Link key={collection.id} href={collection.href} className={`${styles.collection} ${styles[collection.tone]}`}>
                <div className={styles.collectionCopy}>
                  <h3>{collection.title}</h3>
                  <p>{collection.description}</p>
                  <span className={styles.collectionMeta}>{collection.count}</span>
                  <span className={styles.circleArrow} aria-hidden="true"><ArrowRight size={15} /></span>
                </div>
                <Image src={`${previewDirectory}/${collection.image}.webp`} alt="" width={220} height={310} sizes="130px" className={styles.collectionSheet} />
              </Link>
            ))}
          </div>
        </section>

        <section className={`${styles.lessonBand} ${styles.lessonPlanBand}`} aria-labelledby="lesson-plans-title">
          <div className={styles.headingRow}>
            <h2 id="lesson-plans-title">{lessonPlans.title}</h2>
            <p>{lessonPlans.description}</p>
          </div>
          <Link href={lessonPlans.href} className={styles.outlineButton}>Open Lesson Plans <ArrowRight size={17} aria-hidden="true" /></Link>
        </section>

        <section className={styles.featured} aria-labelledby="featured-title">
          <div className={styles.headingRow}>
            <h2 id="featured-title">Something to try in your next lesson</h2>
            <p>Not sure where to start? Here are a few of our favourite worksheets to use in class or send home for extra practice.</p>
          </div>
          <div className={styles.featureGrid}>
            {featuredPreviews.map((preview) => (
              <Link key={preview.id} id={preview.id} href={preview.featuredHref} className={styles.feature}>
                <div className={styles.featureArt}>
                  <Image src={`${previewDirectory}/${preview.image}.webp`} alt="" width={132} height={186} sizes="115px" />
                </div>
                <div className={styles.featureCopy}>
                  <span className={`${styles.featureTag} ${styles[preview.tone]}`}>{preview.title}</span>
                  <h3>{preview.sampleTitle}</h3>
                  <p>{preview.sampleDescription}</p>
                  <span className={styles.featureMeta}><FileText size={13} aria-hidden="true" /> Worksheet preview</span>
                </div>
                <ArrowRight size={15} className={styles.featureOpen} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>

        <ResourceMembership />

        <section className={styles.teacherNote} aria-labelledby="teacher-note-title">
          <h2 id="teacher-note-title">Made by a teacher, for teachers</h2>
          <p>As an English teacher, I know how much time goes into preparing lessons, finding suitable worksheets and creating homework that helps students remember what they&apos;ve learned.</p>
          <p>I created Classendo to make that part of teaching a little easier.</p>
          <p>Our free teaching resources are designed to work alongside your own lessons, textbooks and teaching methods. Whether you&apos;re teaching a small group, a whole classroom or an individual student, you can choose the materials that work best for you.</p>
          <p>Spend less time preparing and more time teaching.</p>
        </section>
      </div>
    </main>
  );
}
