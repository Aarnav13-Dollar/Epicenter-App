"use client";

import { Component, type ReactNode } from "react";
import { reportError } from "@/lib/report-error";

/** For secondary pieces of a screen: if one fails, it disappears and the page stays. */
export class SafeSlot extends Component<{ children: ReactNode; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { reportError(error, { tags: { boundary: "safe-slot" } }); }
  render() { return this.state.failed ? (this.props.fallback ?? null) : this.props.children; }
}
