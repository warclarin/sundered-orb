"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { DOMAINS } from "@/world/domains";
import { NEIGHBORS, SHARE } from "@/world/geometry";
import Globe, { type Insets } from "./Globe";
import GlobeBoundary from "./GlobeBoundary";

const TERRAIN_NAMES = {
  ice: "Ice",
  dunes: "Dunes",
  jungle: "Jungle",
  sea: "Sea",
  machine: "Machinery",
  volcanic: "Volcanic",
  crystal: "Crystal",
  city: "City",
  plains: "Plains",
  void: "Void",
} as const;

const ALPHABETICAL = DOMAINS.map((domain, index) => ({ domain, index })).sort(
  (a, b) => a.domain.name.localeCompare(b.domain.name),
);

function useMedia(query: string) {
  return useSyncExternalStore(
    useCallback(
      (notify) => {
        const m = window.matchMedia(query);
        m.addEventListener("change", notify);
        return () => m.removeEventListener("change", notify);
      },
      [query],
    ),
    () => window.matchMedia(query).matches,
    () => false,
  );
}

const tint = (index: number) =>
  ({
    "--dark": DOMAINS[index].colors[0],
    "--light": DOMAINS[index].colors[1],
  }) as CSSProperties;

export default function Atlas() {
  const [selected, setSelected] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [onGlobe, setOnGlobe] = useState(false);
  const [query, setQuery] = useState("");
  const [listOpen, setListOpen] = useState(false);
  const tag = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);

  const narrow = useMedia("(max-width: 820px)");
  const reducedMotion = useMedia("(prefers-reduced-motion: reduce)");

  const select = useCallback((index: number) => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active.closest(".index")) {
      returnTo.current = active;
    }
    setSelected(index);
    setOnGlobe(false);
    setListOpen(false);
  }, []);

  const close = useCallback(() => {
    setSelected(null);
    returnTo.current?.focus();
    returnTo.current = null;
  }, []);

  useEffect(() => {
    if (selected !== null) heading.current?.focus({ preventScroll: true });
  }, [selected]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (listOpen) setListOpen(false);
      else close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close, listOpen]);

  const hoverGlobe = useCallback((index: number | null, x: number, y: number) => {
    setHovered(index);
    setOnGlobe(index !== null);
    if (index !== null && tag.current) {
      tag.current.style.transform = `translate(${x + 16}px, ${y + 18}px)`;
    }
  }, []);

  const words = query.trim().toLowerCase();
  const matches = ALPHABETICAL.filter(({ domain }) =>
    `${domain.name} ${domain.ruler} ${TERRAIN_NAMES[domain.terrain]}`
      .toLowerCase()
      .includes(words),
  );

  const insets: Insets = narrow
    ? { left: 0, right: 0, bottom: selected === null ? 0 : 300 }
    : { left: 300, right: selected === null ? 0 : 380, bottom: 0 };

  const current = selected === null ? null : DOMAINS[selected];

  return (
    <main className="atlas">
      <div className={`stage${hovered !== null && onGlobe ? " is-pointing" : ""}`}>
        <GlobeBoundary>
          <Globe
            selected={selected}
            hovered={hovered}
            insets={insets}
            reducedMotion={reducedMotion}
            onSelect={select}
            onHover={hoverGlobe}
          />
        </GlobeBoundary>
      </div>

      <header className="masthead">
        <h1>The Sundered Orb</h1>
        <p>
          Forty-one countries fell out of forty-one skies and stuck to the same
          rock. Spin it and pick one.
        </p>
      </header>

      <nav className={`index${listOpen ? " is-open" : ""}`} aria-label="Regions">
        <button
          type="button"
          className="index-toggle"
          aria-expanded={listOpen}
          aria-controls="region-list"
          onClick={() => setListOpen((v) => !v)}
        >
          {listOpen ? "Close list" : "List all regions"}
        </button>
        <div className="index-body" id="region-list">
          <label htmlFor="search">Find a region, ruler or terrain</label>
          <input
            id="search"
            type="search"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <p className="sr-only" role="status">
            {words ? `${matches.length} regions found` : ""}
          </p>
          {matches.length === 0 ? (
            <p className="empty">
              Nothing matches “{query.trim()}”. Try a terrain, such as sea or
              crystal.
            </p>
          ) : (
            <ul>
              {matches.map(({ domain, index }) => (
                <li key={domain.id}>
                  <button
                    type="button"
                    style={tint(index)}
                    aria-current={index === selected || undefined}
                    onClick={() => select(index)}
                    onPointerEnter={() => setHovered(index)}
                    onPointerLeave={() => setHovered(null)}
                  >
                    <span className="swatch" aria-hidden="true" />
                    {domain.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </nav>

      {current && selected !== null && (
        <article
          key={current.id}
          className="detail"
          style={tint(selected)}
          aria-labelledby="region-name"
        >
          <div className="detail-top">
            <h2 id="region-name" ref={heading} tabIndex={-1}>
              {current.name}
            </h2>
            <button type="button" className="close" onClick={close}>
              Close
            </button>
          </div>
          <div className="detail-body">
            <p className="lore">{current.lore}</p>
            <dl>
              <div>
                <dt>Ruled by</dt>
                <dd>{current.ruler}</dd>
              </div>
              <div>
                <dt>Terrain</dt>
                <dd>{TERRAIN_NAMES[current.terrain]}</dd>
              </div>
              <div>
                <dt>Share of the Orb</dt>
                <dd>{(SHARE[selected] * 100).toFixed(1)}%</dd>
              </div>
            </dl>
            <h3>Shares a border with</h3>
            <ul className="neighbors">
              {NEIGHBORS[selected].map((n) => (
                <li key={n}>
                  <button
                    type="button"
                    style={tint(n)}
                    onClick={() => {
                      setHovered(null);
                      select(n);
                    }}
                    onPointerEnter={() => setHovered(n)}
                    onPointerLeave={() => setHovered(null)}
                  >
                    <span className="swatch" aria-hidden="true" />
                    {DOMAINS[n].name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </article>
      )}

      <div
        ref={tag}
        className="tag"
        aria-hidden="true"
        hidden={!onGlobe || hovered === null}
      >
        {hovered !== null && DOMAINS[hovered].name}
      </div>
    </main>
  );
}
