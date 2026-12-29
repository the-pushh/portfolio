"use client";

import { jobs } from "./jobs";

/** The folders below, listed. Each line scrolls to its folder. */
export default function Contents() {
  return (
    <ol className="v3-index" aria-label="Work">
      {jobs.map((job, i) => (
        <li key={job.slug}>
          <button type="button" onClick={() => dispatchEvent(new CustomEvent("v3-folder", { detail: i }))}>
            {job.company}<span>{job.role}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}
