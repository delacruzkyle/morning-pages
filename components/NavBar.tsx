"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Write" },
  { href: "/entries", label: "Archive" },
  { href: "/patterns", label: "Patterns" },
  { href: "/settings", label: "Settings" },
];

export default function NavBar() {
  const pathname = usePathname();
  if (pathname === "/login") return null;

  return (
    <nav className="border-b border-stone-200 bg-stone-50">
      <div className="mx-auto flex max-w-3xl items-center gap-6 px-4 py-3 text-sm">
        {LINKS.map((link) => {
          const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={active ? "font-medium text-stone-900" : "text-stone-500 hover:text-stone-800"}
            >
              {link.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
