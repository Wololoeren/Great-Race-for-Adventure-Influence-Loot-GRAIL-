"use client";

import { useEffect, useState, type ReactNode } from "react";

export interface CardTab {
  id: string;
  label: string;
  /** A count or note beside the label. */
  note?: string;
  content: ReactNode;
}

/**
 * The cards page's tabs: one kind of card at a time. The open tab is kept in
 * the address (#golden), so a link can open it.
 */
export default function CardTabs({ tabs }: { tabs: CardTab[] }) {
  const [open, setOpen] = useState(tabs[0].id);

  useEffect(() => {
    const fromHash = () => {
      const id = window.location.hash.slice(1);
      if (tabs.some((t) => t.id === id)) setOpen(id);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [tabs]);

  const choose = (id: string) => {
    setOpen(id);
    window.history.replaceState(null, "", `#${id}`);
  };

  return (
    <>
      <div className="cardTabs filterRow" role="tablist" aria-label="Kinds of cards">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            className="chip"
            aria-selected={open === t.id}
            aria-controls={`panel-${t.id}`}
            onClick={() => choose(t.id)}
          >
            {t.label}
            {t.note && <small>{t.note}</small>}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div
          key={t.id}
          role="tabpanel"
          id={`panel-${t.id}`}
          aria-labelledby={`tab-${t.id}`}
          hidden={open !== t.id}
        >
          {t.content}
        </div>
      ))}
    </>
  );
}
