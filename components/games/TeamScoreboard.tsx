"use client";

import type { ReactNode } from "react";
import styles from "./TeamScoreboard.module.css";

type Team = { id: string; name: string; score: number };

type CardsProps = {
  teams: Team[];
  activeIndex: number;
  onAdjust?: (id: string, delta: number) => void;
  compact?: boolean;
};

export function TeamScoreCards({ teams, activeIndex, onAdjust, compact = false }: CardsProps) {
  return (
    <div className={`${styles.cards} ${compact ? styles.compact : ""}`} style={{ gridTemplateColumns: `repeat(${teams.length}, minmax(0, 1fr))` }} role="group" aria-label="Team scores">
      {teams.map((team, index) => (
        <div key={team.id} className={`${styles.card} ${styles[`colour${index % 5}`]} ${index === activeIndex ? styles.active : ""}`} aria-label={`${team.name}, ${team.score} points${index === activeIndex ? ", active team" : ""}`}>
          <span className={styles.name} title={team.name}>{index === activeIndex && <span className={styles.dot} aria-hidden="true" />}{team.name}</span>
          <span className={styles.score}>{team.score}</span>
          {onAdjust && <span className={styles.adjust}>
            <button type="button" aria-label={`Remove a point from ${team.name}`} onClick={() => onAdjust(team.id, -1)}>−</button>
            <button type="button" aria-label={`Add a point to ${team.name}`} onClick={() => onAdjust(team.id, 1)}>+</button>
          </span>}
        </div>
      ))}
    </div>
  );
}

export function TeamScoreboard({ teams, activeIndex, onAdjust, detail, actions }: CardsProps & { detail?: ReactNode; actions?: ReactNode }) {
  return (
    <section className={styles.bar} aria-label="Scoreboard">
      <div className={styles.meta}><strong>Teams</strong>{detail && <small>{detail}</small>}</div>
      <TeamScoreCards teams={teams} activeIndex={activeIndex} onAdjust={onAdjust} />
      {actions && <div className={styles.actions}>{actions}</div>}
    </section>
  );
}
