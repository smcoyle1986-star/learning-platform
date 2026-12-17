"use client";

import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { useBillingAccess } from "@/lib/billing/useBillingAccess";
import { resourceLibraryEnabled } from "@/lib/free-resources/resource-catalogue/library-feature";
import { freeResourceBenefits, premiumResourceBenefits } from "@/lib/free-resources/membership-copy";
import styles from "./library.module.css";

export default function ResourceMembership() {
  const { user, loading: checkingAccount } = useAuth();
  const { access, loading: checkingPlan } = useBillingAccess();
  if (!resourceLibraryEnabled()) return null;
  const premium = Boolean(user && access?.isPremium);
  const ready = !checkingAccount && (!user || !checkingPlan);
  return (
    <section className={styles.membership} aria-labelledby="resource-membership-title">
      <div className={styles.headingRow}>
        <h2 id="resource-membership-title">Keep your teaching resources together</h2>
        <p>Use My Page to pick up where you left off when you plan your next lesson.</p>
      </div>
      <div className={styles.membershipGrid}>
        <div>
          <h3>With a free account</h3>
          <ul>{freeResourceBenefits.map(benefit => <li key={benefit}>{benefit}</li>)}</ul>
          {ready && <Link className={styles.outlineButton} href={user ? "/dashboard/resources" : "/signup?next=%2Ffree-resources"}>
            {user ? "Open My Resources" : "Create a free account"}
          </Link>}
        </div>
        <div>
          <h3>With Premium</h3>
          <ul>{premiumResourceBenefits.map(benefit => <li key={benefit}>{benefit}</li>)}</ul>
          {ready && <Link className={styles.outlineButton} href={premium ? "/dashboard/classes" : "/upgrade"}>
            {premium ? "Open My Classes" : user ? "Explore Premium options" : "See Premium benefits"}
          </Link>}
        </div>
      </div>
    </section>
  );
}
