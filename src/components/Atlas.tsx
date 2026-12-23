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
import { NEIGHBORS, SHARE, nearest } from "@/world/geometry";
import Cutaway from "./Cutaway";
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

const KEY = DOMAINS.map((domain, index) => ({ domain, index }));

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
  const [flat, setFlat] = useState(false);
  const [onGlobe, setOnGlobe] = useState(false);
  const [query, setQuery] = useState("");
  const [listOpen, setListOpen] = useState(false);
  const about = useRef<HTMLDialogElement>(null);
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
      if (e.key !== "Escape" || about.current?.open) return;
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
  const matches = KEY.filter(({ domain, index }) =>
    `${index + 1} ${domain.name} ${domain.ruler} ${TERRAIN_NAMES[domain.terrain]}`
      .toLowerCase()
      .includes(words),
  );

  const insets: Insets = narrow
    ? { left: 0, right: 0, bottom: selected === null ? 0 : 300 }
    : { left: 300, right: selected === null ? 0 : 380, bottom: 0 };

  const current = selected === null ? null : DOMAINS[selected];
  const island = selected !== null && NEIGHBORS[selected].length === 0;
  const onward = selected === null ? [] : island ? nearest(selected) : NEIGHBORS[selected];

  return (
    <main className="atlas">
      <div className={`stage${hovered !== null && onGlobe ? " is-pointing" : ""}`}>
        <GlobeBoundary>
          <Globe
            selected={selected}
            hovered={hovered}
            flat={flat}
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
          <label htmlFor="search">Search all 41 regions</label>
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
                    <span className="number">{index + 1}</span>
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
              {current.name} <small>{selected + 1}</small>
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
            {current.id === "undernought" && <Cutaway />}
            <h3>{island ? "Nearest across the water" : "Shares a border with"}</h3>
            <ul className="neighbors">
              {onward.map((n) => (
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

      <div className="tools">
        <button type="button" onClick={() => setFlat((v) => !v)}>
          {flat ? "Show globe" : "Show flat map"}
        </button>
        <button type="button" onClick={() => about.current?.showModal()}>
          About
        </button>
      </div>

      <dialog ref={about} className="about" aria-labelledby="about-title">
        <h2 id="about-title">About this world</h2>
        <p>
          Inspired by the patchwork-planet idea in Marvel’s <cite>Secret Wars</cite>{" "}
          (2015). This is an unofficial fan-made project with its own world,
          regions and artwork. It is not affiliated with or endorsed by Marvel.
        </p>
        <p>
          To read about the original, visit{" "}
          <a href="https://marvel.fandom.com/wiki/Battleworld_(Latverion)">
            Battleworld on the Marvel Database wiki
          </a>
          .
        </p>
        <form method="dialog">
          <button type="submit">Close</button>
        </form>
      </dialog>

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
