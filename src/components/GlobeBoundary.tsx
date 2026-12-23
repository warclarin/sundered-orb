"use client";

import { Component, type ReactNode } from "react";

/** Keeps the index and details usable when the browser cannot draw 3D. */
export default class GlobeBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <p className="globe-failed" role="status">
        The globe needs WebGL, which this browser has turned off. Turn on
        hardware acceleration and reload. The list of regions still works.
      </p>
    );
  }
}
