"use client";

import { useEffect } from "react";

export function HashScroll() {
  useEffect(() => {
    const targetId = window.location.hash.slice(1);
    if (targetId) document.getElementById(targetId)?.scrollIntoView();
  }, []);

  return null;
}
