import Link from "next/link";

/** The thin bar across the top of every page: the mark, and where to go. */
export default function SiteHeader({ current }: { current: "home" | "rules" }) {
  return (
    <header className="siteHeader">
      <Link href="/" className="siteMark" aria-label="GRAIL home">
        Grail
      </Link>
      <nav className="siteNav">
        <Link href="/" aria-current={current === "home" ? "page" : undefined}>
          Play
        </Link>
        <Link href="/rules/" aria-current={current === "rules" ? "page" : undefined}>
          Rules
        </Link>
      </nav>
    </header>
  );
}
