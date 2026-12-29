"use client";

import { useEffect, useState } from "react";

const PAIRS = [["navy", "Navy on beige", "#dcd5c7", "#191f38"], ["brown", "Dark brown on warm gray", "#d4d0c8", "#2f1d14"], ["black", "Black on gray", "#d0cfcb", "#151515"]] as const;

/** Draft only: tries the 3 ink and paper pairs on the live page. */
export default function Palettes() {
  const [pick, setPick] = useState<string>("navy");
  useEffect(() => {
    document.documentElement.dataset.palette = pick;
    dispatchEvent(new Event("v3-palette"));
    return () => { delete document.documentElement.dataset.palette; };
  }, [pick]);
  return (
    <div className="v3-palettes" role="group" aria-label="Ink and paper">
      {PAIRS.map(([name, label, paper, ink]) => (
        <button key={name} type="button" title={label} aria-label={label} aria-pressed={pick === name} onClick={() => setPick(name)} style={{ "--a": ink, "--b": paper } as React.CSSProperties} />
      ))}
    </div>
  );
}
