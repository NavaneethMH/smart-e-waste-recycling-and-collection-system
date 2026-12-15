import React, { useEffect, useRef } from "react";
import { Check } from "lucide-react";
import { scrollBehavior } from "./motion";

/* Shown while an item is being submitted. The API reports no progress, so the
   panel names the request that is running and never shows a percentage. */
export default function AssessmentScan({ photos, saved }) {
  const panel = useRef(null);

  useEffect(() => {
    panel.current?.scrollIntoView({ block: "center", behavior: scrollBehavior() });
  }, []);

  return (
    <div ref={panel} className="scan">
      <ul className="scan-photos" aria-hidden="true">
        {photos.map((p) => (
          <li key={p.id} className="scan-photo">
            <img src={p.url} alt="" />
          </li>
        ))}
      </ul>
      <ol className="scan-steps">
        <li className={saved ? "done" : "current"}>
          <span className="scan-mark" aria-hidden="true">{saved && <Check size={14} strokeWidth={2.5} />}</span>
          {saved ? "Item details saved" : "Saving the item details"}
        </li>
        <li className={saved ? "current" : ""}>
          <span className="scan-mark" aria-hidden="true" />
          Uploading photos and assessing
        </li>
      </ol>
      <p className="scan-note" role="status">
        {saved ? "The AI is checking your photos. Keep this page open." : "Saving your item. Keep this page open."}
      </p>
    </div>
  );
}
