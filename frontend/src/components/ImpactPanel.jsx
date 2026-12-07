import React from "react";
import { EmptyState, SkeletonBlock } from "./ui";
import { fmtKg, MATERIALS, CO2E_KG_PER_KG } from "../lib/impact";

/* ── Environmental impact (recorded vs estimated) ──────────── */
export default function ImpactPanel({
  summary, loading,
  title = "Your environmental impact",
  description = "Counts and weights come from your item records. Carbon and materials are estimates.",
  emptyBody = "Once a collector picks up one of your items, its recorded weight and estimated impact appear here.",
}) {
  const maxMaterial = Math.max(...MATERIALS.map((m) => summary.materials[m]), 0);
  const hasWeight = summary.collectedKg > 0;
  return (
    <section className="section" aria-labelledby="impact-title">
      <div className="section-head">
        <div>
          <h2 id="impact-title" className="section-title">{title}</h2>
          <p className="section-desc">{description}</p>
        </div>
      </div>
      <div className="panel">
        {loading ? (
          <SkeletonBlock height={160} />
        ) : !hasWeight ? (
          <EmptyState
            compact
            title="No collected weight yet"
            body={summary.collected > 0
              ? `${summary.collected} collected item${summary.collected === 1 ? " has" : "s have"} no recorded weight, so no impact can be estimated yet.`
              : emptyBody}
          />
        ) : (
          <div className="impact">
            <dl className="impact-figures">
              <div>
                <dt>Weight collected <span className="provenance provenance-recorded">Recorded</span></dt>
                <dd>{fmtKg(summary.collectedKg)}
                  {summary.missingWeight > 0 && <span className="note">{summary.missingWeight === 1 ? "1 item has no recorded weight, so it's left out" : `${summary.missingWeight} items have no recorded weight, so they're left out`}</span>}
                </dd>
              </div>
              <div>
                <dt>Weight recycled <span className="provenance provenance-recorded">Recorded</span></dt>
                <dd>{fmtKg(summary.recycledKg)}<span className="note">Received by a recycling partner</span></dd>
              </div>
              <div>
                <dt>CO₂e avoided <span className="provenance provenance-estimate">Estimate</span></dt>
                <dd>{fmtKg(summary.co2eKg)}<span className="note">Indicative, not certified</span></dd>
              </div>
            </dl>

            <div className="stack-2">
              <p className="small" id="materials-title">
                Materials recoverable <span className="provenance provenance-estimate">Estimate</span>
              </p>
              <ul className="bar-chart" aria-labelledby="materials-title" style={{ listStyle: "none", padding: 0 }}>
                {MATERIALS.filter((m) => summary.materials[m] > 0).map((m) => (
                  <li key={m} className="bar-row">
                    <span>{m}</span>
                    <span className="bar-track" aria-hidden="true">
                      <span className="bar-fill" style={{ display: "block", width: `${(summary.materials[m] / maxMaterial) * 100}%` }} />
                    </span>
                    <span className="bar-value">{fmtKg(summary.materials[m])}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
        {!loading && hasWeight && (
          <details className="method">
            <summary>How we estimate this</summary>
            <p>
              Collected weight is the weight recorded on items that a collector has inspected. CO₂e avoided uses an
              indicative factor of {CO2E_KG_PER_KG} kg per kg of e-waste recycled instead of landfilled. Materials split
              that weight by the typical make-up of each category. Neither is a certified or measured figure.
            </p>
          </details>
        )}
      </div>
    </section>
  );
}
