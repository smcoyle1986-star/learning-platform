import { Search } from "lucide-react";
import styles from "./library.module.css";

export default function LibrarySearch() {
  return (
    <div className={styles.search}>
      <form action="/free-resources/search" role="search" aria-label="Teaching library" className={styles.searchField}>
        <button type="submit" aria-label="Search"><Search size={19} aria-hidden="true" /></button>
        <input type="search" name="q" aria-label="Search the teaching library" maxLength={120}
          placeholder="Search packs, collections and tools" required />
      </form>
    </div>
  );
}
