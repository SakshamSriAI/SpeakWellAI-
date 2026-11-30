"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { AccountControl } from "@/components/auth/AccountControl";
import { ThemeToggle } from "@/components/landing/ThemeToggle";

interface PracticeHeaderProps {
  backHref?: string;
  backLabel?: string;
}

const NAV_ITEMS = [
  { label: "Dashboard", href: "/progress" },
  { label: "Practice", href: "/practice" },
  { label: "Profile", href: "/profile" },
] as const;

export function PracticeHeader(_props: PracticeHeaderProps) {
  void _props;
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border-paper/70 bg-bg/92 backdrop-blur-md transition-colors duration-300">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6 md:grid md:grid-cols-[1fr_auto_1fr] md:gap-4 lg:px-8">
        {/* LEFT SECTION — Brand */}
        <div className="flex items-center justify-self-start">
          <Link
            href="/"
            className="group inline-flex shrink-0 items-center gap-2 rounded-md py-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-deep-green"
          >
            <span
              className="flex h-7 w-7 items-center justify-center rounded-full border border-olive/45 bg-surface text-deep-green transition-transform duration-200 group-hover:scale-105"
              aria-hidden="true"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none">
                <path
                  d="M4 12h2M8 7v10M12 4v16M16 8v8M20 11v2"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span className="font-display text-base font-semibold tracking-tight text-ink sm:text-lg">
              SpeakWell<span className="text-terracotta">AI</span>
            </span>
          </Link>
        </div>

        {/* CENTRE SECTION — Navigation Links (Desktop & Tablet) */}
        <nav
          aria-label="Primary application navigation"
          className="hidden items-center justify-center gap-1 justify-self-center md:flex lg:gap-2"
        >
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green lg:px-4 ${
                  active
                    ? "bg-deep-green/12 text-deep-green"
                    : "text-ink-secondary hover:bg-surface/65 hover:text-ink"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* RIGHT SECTION — Theme Toggle, Account & Mobile Menu */}
        <div className="flex items-center justify-end gap-2 justify-self-end">
          <ThemeToggle />
          <AccountControl />

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="app-mobile-nav"
            aria-label={
              mobileOpen ? "Close navigation menu" : "Open navigation menu"
            }
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border-paper bg-surface-elevated/85 text-ink transition-colors hover:border-olive hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green md:hidden cursor-pointer"
          >
            {mobileOpen ? (
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            ) : (
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M4 7h16" />
                <path d="M4 12h16" />
                <path d="M4 17h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div
          id="app-mobile-nav"
          className="border-t border-border-paper bg-bg-secondary/95 px-4 py-3 backdrop-blur-md md:hidden"
        >
          <nav
            className="flex flex-col gap-1"
            aria-label="Mobile application navigation"
          >
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-xl px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green ${
                    active
                      ? "bg-deep-green/12 text-deep-green"
                      : "text-ink-secondary hover:bg-surface hover:text-ink"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
