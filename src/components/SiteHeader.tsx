import Link from "next/link";

/** The thin bar across the top of every page: the mark, and where to go. */
export default function SiteHeader({ current }: { current: "home" | "play" | "rules" | "cards" }) {
  return (
    <header className="siteHeader">
      <Link href="/" className="siteMark" aria-label="GRAIL home">
        Grail
      </Link>
      <nav className="siteNav">
        <Link href="/play/" aria-current={current === "play" ? "page" : undefined}>
          Play
        </Link>
        <Link href="/cards/" aria-current={current === "cards" ? "page" : undefined}>
          Cards
        </Link>
        <Link href="/rules/" aria-current={current === "rules" ? "page" : undefined}>
          Rules
        </Link>
      </nav>
    </header>
  );
}
