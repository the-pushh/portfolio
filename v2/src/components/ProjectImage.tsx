"use client";

import { useState } from "react";

export default function ProjectImage({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="project-entry-image" aria-hidden="true">
      {!failed && (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}
