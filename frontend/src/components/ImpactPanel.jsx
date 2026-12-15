import React from "react";
import { BarChart, EmptyState, SkeletonBlock } from "./ui";
import { CountUp } from "./motion";
import { fmtKg, MATERIALS, CO2E_KG_PER_KG } from "../lib/impact";

/* ── Environmental impact (recorded vs estimated) ──────────── */
export default function ImpactPanel({
  summary, loading,
  title = "Your environmental impact",
  description = "Counts and weights come from your item records. Carbon and materials are estimates.",
  emptyBody = "Once a collector picks up one of your items, its recorded weight and estimated impact appear here.",
}) {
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
                <dd><CountUp value={summary.collectedKg} format={fmtKg} />
                  {summary.missingWeight > 0 && <span className="note">{summary.missingWeight === 1 ? "1 item has no recorded weight, so it's left out" : `${summary.missingWeight} items have no recorded weight, so they're left out`}</span>}
                </dd>
              </div>
              <div>
                <dt>Weight recycled <span className="provenance provenance-recorded">Recorded</span></dt>
                <dd><CountUp value={summary.recycledKg} format={fmtKg} /><span className="note">Received by a recycling partner</span></dd>
              </div>
              <div>
                <dt>CO₂e avoided <span className="provenance provenance-estimate">Estimate</span></dt>
                <dd><CountUp value={summary.co2eKg} format={fmtKg} /><span className="note">Indicative, not certified</span></dd>
              </div>
            </dl>

            <div className="stack-2">
              <p className="small" id="materials-title">
                Materials recoverable <span className="provenance provenance-estimate">Estimate</span>
              </p>
              <BarChart
                labelledBy="materials-title"
                format={fmtKg}
                items={MATERIALS.filter((m) => summary.materials[m] > 0).map((m) => ({
                  key: m,
                  label: m,
                  value: summary.materials[m],
                  detail: `${Math.round((summary.materials[m] / summary.collectedKg) * 100)}% of the collected weight`,
                }))}
              />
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
