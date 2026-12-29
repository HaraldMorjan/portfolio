import { useEffect, useMemo, useRef, useState } from "react";
import { createBoard, laptopSpots } from "./stickerBoard.js";
import css from "./StickerStack.module.css";

const luminance = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
};
// Black brands get a light cable, or it would vanish on the dark panel.
const cableColor = (hex) => (luminance(hex) < 0.05 ? "#e9f2ea" : hex);

function Sticker({ item }) {
  if (!item.icon) {
    const color = luminance(item.color) > 0.2 ? "#111" : "#fff";
    return (
      <span className={css.word} style={{ background: item.color, color }}>
        {item.name}
      </span>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={item.icon} fill="#fff" stroke="#fff" strokeWidth="3.4" strokeLinejoin="round" />
      {item.back && <path d="M1 1h22v22H1z" fill={item.back} />}
      <path d={item.icon} fill={item.color} />
    </svg>
  );
}

const Linked = ({ url, children }) =>
  url ? (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ) : (
    children
  );

/**
 * items: [{ name, category, description, icon, back, color, side, rank }]
 * ends:  [{ label, years, title, kind, url }]
 * cables: [{ item, end }] (positions in the two lists)
 */
export default function StickerStack({ items, ends, cables, counts, strings: t }) {
  const [view, setView] = useState("laptop");
  const [selected, setSelected] = useState(null); // { type: "item" | "end", index }
  const refs = useRef({ stickers: [], names: [], sockets: [], cables: [] });
  const board = useRef(null);

  // The server draws the laptop with these, before the board takes over.
  const spots = useMemo(() => [laptopSpots(items, false), laptopSpots(items, true)], [items]);

  useEffect(() => {
    board.current = createBoard({ items, ends: ends.length, cables, els: refs.current });
    refs.current.panel.dataset.ready = "";
    return () => board.current.destroy();
  }, [items, ends, cables]);

  useEffect(() => board.current.show(view, selected), [view, selected]);

  const backToLaptop = () => {
    const index = selected?.type === "item" ? selected.index : 0;
    setView("laptop");
    setSelected(null);
    refs.current.stickers[index].focus({ preventScroll: true });
  };

  useEffect(() => {
    if (view !== "cables") return;
    const onKey = (e) => e.key === "Escape" && backToLaptop();
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  const pickItem = (index) => {
    if (board.current.wasDragged()) return;
    setView("cables");
    setSelected({ type: "item", index });
  };

  const onCables = view === "cables";
  const isOn = (type, index) => selected?.type === type && selected.index === index;
  const lit = cables.filter((c) => !selected || c[selected.type] === selected.index);

  let info;
  if (!onCables) {
    info = (
      <>
        <h3>{`${items.length} ${t.technologies}`}</h3>
        <p>{t.pick}</p>
      </>
    );
  } else if (!selected) {
    info = (
      <>
        <h3>{`${cables.length} ${t.cables}`}</h3>
        <p>{counts}</p>
      </>
    );
  } else if (selected.type === "item") {
    const item = items[selected.index];
    info = (
      <>
        <h3>{item.name}</h3>
        <p>{`${item.category}. ${item.description}`}</p>
        <ul>
          {lit.map((c) => {
            const end = ends[c.end];
            return (
              <li key={c.end}>
                <Linked url={end.url}>{end.years ? `${end.title}, ${end.years}` : end.title}</Linked>
              </li>
            );
          })}
        </ul>
      </>
    );
  } else {
    const end = ends[selected.index];
    info = (
      <>
        <h3>
          <Linked url={end.url}>{end.title}</Linked>
        </h3>
        <p>{end.years ?? end.kind}</p>
        <ul>
          {lit.map((c) => (
            <li key={c.item}>{items[c.item].name}</li>
          ))}
        </ul>
      </>
    );
  }

  return (
    <div className={css.root}>
      <div className={css.panel} data-view={view} ref={(e) => void (refs.current.panel = e)}>
        {items.map((item, i) => {
          const [wide, small] = [spots[0][i], spots[1][i]];
          return (
            <button
              key={item.name}
              type="button"
              className={css.sticker}
              aria-label={item.name}
              aria-pressed={isOn("item", i)}
              onClick={() => pickItem(i)}
              ref={(e) => void (refs.current.stickers[i] = e)}
              style={{
                "--x": `${(wide.x * 100).toFixed(2)}%`,
                "--y": `${(wide.y * 100).toFixed(2)}%`,
                "--s": wide.scale.toFixed(3),
                "--x-small": `${(small.x * 100).toFixed(2)}%`,
                "--y-small": `${(small.y * 100).toFixed(2)}%`,
                "--s-small": small.scale.toFixed(3),
                "--a": `${wide.angle.toFixed(1)}deg`,
              }}
            >
              <span>
                <Sticker item={item} />
              </span>
            </button>
          );
        })}

        {items.map((item, i) => (
          <span
            key={item.name}
            aria-hidden="true"
            className={css.name}
            data-off={(onCables && !lit.some((c) => c.item === i)) || undefined}
            ref={(e) => void (refs.current.names[i] = e)}
          >
            {item.icon && item.name}
          </span>
        ))}

        <svg className={css.cables} aria-hidden="true">
          {cables.map((c, n) => {
            const color = cableColor(items[c.item].color);
            return (
              <g key={`${c.item}-${c.end}`} style={{ display: "none" }} ref={(e) => void (refs.current.cables[n] = e)}>
                <path stroke="#0b110d" strokeWidth="8" pathLength="1" />
                <path stroke={color} strokeWidth="5" pathLength="1" />
                <circle r="5" fill={color} stroke="#0b110d" strokeWidth="2" />
              </g>
            );
          })}
        </svg>

        {ends.map((end, j) => (
          <button
            key={end.label}
            type="button"
            className={css.socket}
            disabled={!onCables}
            aria-pressed={isOn("end", j)}
            data-off={!lit.some((c) => c.end === j) || undefined}
            onClick={() => setSelected({ type: "end", index: j })}
            ref={(e) => void (refs.current.sockets[j] = e)}
          >
            <i />
            <span>
              {end.label}
              {end.years && (
                <>
                  {" "}
                  <br />
                  {end.years}
                </>
              )}
            </span>
            <i />
          </button>
        ))}
        <span className={css.tip} aria-hidden="true" ref={(e) => void (refs.current.tip = e)} />
      </div>
      <div className={css.hinge} data-view={view} />

      <div className={css.under}>
        <div className={css.info} aria-live="polite">
          {info}
        </div>
        {onCables && (
          <div className={css.buttons}>
            <button type="button" onClick={backToLaptop}>
              {t.back}
            </button>
            {selected && (
              <button type="button" onClick={() => setSelected(null)}>
                {t.showAll}
              </button>
            )}
          </div>
        )}
      </div>
      <p className={css.by}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={items.find((item) => item.name === "React")?.icon} />
        </svg>
        {t.builtWith}
      </p>
    </div>
  );
}
