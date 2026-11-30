"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import {
  getClientSessionStatus,
  isRegisteredAuthenticatedSession,
} from "./session-status-cache";

interface StartPractisingLinkProps {
  className?: string;
  children?: ReactNode;
  destination?: string;
  onNavigate?: () => void;
}

export function StartPractisingLink({
  className,
  children,
  destination = "/progress",
  onNavigate,
}: StartPractisingLinkProps) {
  const signupHref = `/signup?next=${encodeURIComponent(destination)}`;
  const [href, setHref] = useState(signupHref);

  useEffect(() => {
    let cancelled = false;
    void getClientSessionStatus().then((session) => {
      if (!cancelled) {
        setHref(
          isRegisteredAuthenticatedSession(session) ? destination : signupHref,
        );
      }
    });

    return () => {
      cancelled = true;
    };
  }, [destination, signupHref]);

  return (
    <Link href={href} onClick={onNavigate} className={className}>
      {children ?? "Start Practising"}
    </Link>
  );
}
