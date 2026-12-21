import React, { useState } from "react";

// ============================================
// CAD FEATURE COLORS
// ============================================

export const regionColors = {
  boundary: "#52615a",
  road: "#414545",
  park: "#9bc66a",
  utility: "#f5e8c8",
  other: "#a1a1aa",
};

// ============================================
// CAD VISUAL REVIEW COMPONENT
// ============================================

export default function CadVisualReview({
  report,
  review,
  setReview,
  busy,
  chosen,
  onSave,
}) {

  // ==========================================
  // COMPONENT STATES
  // ==========================================

  const [filter, setFilter] =
    useState("suggested");

  const [focus, setFocus] =
    useState("");

  // ==========================================
  // EXTRACTED CAD FEATURES
  // ==========================================

  const regions =
    report.visualRegions || [];

  const labels =
    report.visualLabels || [];

  const types =
    Object.keys(regionColors);

  const selected = new Map(
    review.regions.map(
      (r) => [r.id, r.kind]
    )
  );

  // Prevent saleable plots from being
  // classified as roads or parks.

  const prohibited = new Set(
    chosen.map((p) => p.id)
  );

  // ==========================================
  // FILTER REGIONS
  // ==========================================

  const options = regions.filter(

    (r) =>

      filter === "all" ||

      r.suggested !== "none" ||

      selected.has(r.id)
  );

  // Currently selected region.

  const current = regions.find(

    (r) => r.id === focus
  );

  // ==========================================
  // ASSIGN VISUAL FEATURE TYPE
  // ==========================================

  function choose(id, kind) {

    setReview((old) => ({

      ...old,

      regions: [

        ...old.regions.filter(

          (r) => r.id !== id
        ),

        ...(
          kind
            ? [{ id, kind }]
            : []
        ),
      ],
    }));
  }

  // ==========================================
  // CAD DRAWING COORDINATES
  // ==========================================

  const [x0, y0, x1, y1] =

    report.displayBounds ||
    report.bounds;

  const w = x1 - x0;

  const h = y1 - y0;

  // Convert original CAD coordinates
  // for SVG preview.

  const pt = ([x, y]) =>

    [
      x - x0,
      y1 - y,
    ].join(",");

  // Generate a closed polygon path.

  const ring = (r) =>

    "M" +

    r.map(pt).join(" L") +

    "Z";

  // ==========================================
  // RENDER COMPONENT
  // ==========================================

  return (

    <section className="panel p-5 mt-5 space-y-4">

      {/* =====================================
          SECTION HEADER
      ====================================== */}

      <div>

        <h2 className="font-bold text-lg">

          Layout design — review CAD features

        </h2>

        <p className="text-sm text-slate-600">

          Approve only genuine road, park, utility
          and boundary shapes. Suggestions use CAD
          text positions and may be incorrect.

          A boundary fill is a neutral site
          background, not proof of a road.
          Labels are copied from the DXF,
          not estimated.

        </p>

      </div>

      {/* =====================================
          OLD IMPORT MESSAGE
      ====================================== */}

      {!regions.length && !labels.length ? (

        <p className="text-sm text-amber-700">

          Older import: run the CAD context
          repair command, then resume this job.

        </p>

      ) : (

        <>

          {/* =================================
              PREVIEW AND INSPECTOR
          ================================== */}

          <div className="grid lg:grid-cols-[1fr_340px] gap-4">

            {/* ===============================
                SVG CAD PREVIEW
            ================================ */}

            <svg

              className="
                w-full
                h-[440px]
                rounded-xl
                bg-[#142820]
              "

              viewBox={`
                ${-w * 0.04}
                ${-h * 0.04}
                ${w * 1.08}
                ${h * 1.08}
              `}

            >

              {/* =============================
                  APPROVED FEATURE POLYGONS
              ============================== */}

              {regions

                .filter(
                  (r) => selected.has(r.id)
                )

                .sort(

                  (a, b) =>

                    Number(
                      selected.get(b.id) ===
                        "boundary"
                    ) -

                    Number(
                      selected.get(a.id) ===
                        "boundary"
                    )
                )

                .map((r) => (

                  <path

                    key={r.id}

                    d={r.geometry.coordinates
                      .map(ring)
                      .join(" ")}

                    fillRule="evenodd"

                    fill={
                      regionColors[
                        selected.get(r.id)
                      ]
                    }

                    fillOpacity={
                      selected.get(r.id) ===
                      "boundary"
                        ? 0.25
                        : 0.95
                    }

                    stroke="#eee"

                    strokeWidth={w / 900}

                  />
                ))
              }

              {/* =============================
                  ORIGINAL CAD LINEWORK
              ============================== */}

              <g

                fill="none"

                stroke="#afc3b6"

                strokeWidth={w / 1500}

              >

                {report.lines.map((l, i) => (

                  <polyline

                    key={i}

                    points={
                      l.map(pt).join(" ")
                    }

                  />

                ))}

              </g>

              {/* =============================
                  HIGHLIGHT INSPECTED REGION
              ============================== */}

              {current && (

                <path

                  d={
                    current.geometry.coordinates
                      .map(ring)
                      .join(" ")
                  }

                  fillRule="evenodd"

                  fill="#facc15"

                  fillOpacity=".35"

                  stroke="#facc15"

                  strokeWidth={w / 350}

                />

              )}

              {/* =============================
                  APPROVED CAD LABELS
              ============================== */}

              {labels

                .filter(
                  (l) =>
                    review.labels.includes(l.id)
                )

                .map((l) => (

                  <text

                    key={l.id}

                    x={l.point[0] - x0}

                    y={y1 - l.point[1]}

                    fontSize={w / 110}

                    fill="white"

                    stroke="#263a2d"

                    strokeWidth={w / 1800}

                    paintOrder="stroke"

                    textAnchor="middle"

                  >

                    {l.text}

                  </text>

                ))
              }

            </svg>

            {/* ===============================
                RIGHT SIDE REGION INSPECTOR
            ================================ */}

            <div className="space-y-3">

              {/* =============================
                  REGION FILTER
              ============================== */}

              <label className="block text-sm">

                Show

                <select

                  className="input"

                  value={filter}

                  onChange={(e) =>
                    setFilter(e.target.value)
                  }

                >

                  <option value="suggested">

                    Suggested / reviewed regions

                  </option>

                  <option value="all">

                    All closed regions

                  </option>

                </select>

              </label>

              {/* =============================
                  REGION SELECTION
              ============================== */}

              <label className="block text-sm">

                Inspect region

                <select

                  className="input"

                  value={focus}

                  onChange={(e) =>
                    setFocus(e.target.value)
                  }

                >

                  <option value="">

                    Choose region

                  </option>

                  {options.map((r) => (

                    <option

                      key={r.id}

                      value={r.id}

                    >

                      {r.id}

                      {" · "}

                      {r.label ||
                        r.suggested ||
                        r.source}

                    </option>

                  ))}

                </select>

              </label>

              {/* =============================
                  SELECTED REGION DETAILS
              ============================== */}

              {current && (

                <div className="
                  border
                  rounded-xl
                  p-3
                  space-y-2
                ">

                  <p className="
                    text-xs
                    text-slate-500
                  ">

                    {current.source}

                    {" · "}

                    {current.label ||
                      "No source label"}

                  </p>

                  <label className="block text-sm">

                    Approved feature type

                    <select

                      className="input"

                      disabled={

                        busy ||

                        prohibited.has(
                          current.candidateId
                        )
                      }

                      value={
                        selected.get(current.id) ||
                        ""
                      }

                      onChange={(e) =>

                        choose(
                          current.id,
                          e.target.value
                        )
                      }

                    >

                      <option value="">

                        Do not render

                      </option>

                      {types.map((t) => (

                        <option key={t}>

                          {t}

                        </option>

                      ))}

                    </select>

                  </label>

                  {/* Prevent classification
                      of saleable inventory */}

                  {prohibited.has(
                    current.candidateId
                  ) && (

                    <p className="
                      text-amber-700
                      text-xs
                    ">

                      Exclude this candidate from
                      inventory before
                      classifying it.

                    </p>

                  )}

                </div>

              )}

              {/* =============================
                  APPROVED REGION COUNT
              ============================== */}

              <p className="
                text-sm
                font-semibold
              ">

                {review.regions.length}
                {" "}approved regions

              </p>

              {/* =============================
                  APPROVED REGIONS LIST
              ============================== */}

              <div className="
                max-h-44
                overflow-auto
                border
                rounded-lg
                p-2
                space-y-1
              ">

                {review.regions.map((r) => (

                  <div

                    key={r.id}

                    className="
                      flex
                      justify-between
                      text-xs
                    "

                  >

                    <button

                      onClick={() =>
                        setFocus(r.id)
                      }

                    >

                      {r.id}
                      {" · "}
                      {r.kind}

                    </button>

                    <button

                      disabled={busy}

                      onClick={() =>
                        choose(r.id, "")
                      }

                      className="text-red-700"

                    >

                      Remove

                    </button>

                  </div>

                ))}

              </div>

            </div>

          </div>

          {/* =================================
              ORIGINAL CAD LABELS HEADER
          ================================== */}

          <div className="
            flex
            items-center
            justify-between
          ">

            <h3 className="font-semibold">

              Original CAD labels

              {" ("}

              {review.labels.length}

              {" approved)"}

            </h3>

            <button

              disabled={busy}

              className="
                text-sm
                underline
              "

              onClick={() =>

                setReview((o) => ({

                  ...o,

                  labels: [],
                }))
              }

            >

              Clear labels

            </button>

          </div>

          {/* =================================
              ORIGINAL CAD LABELS SELECTION
          ================================== */}

          <div className="
            max-h-52
            overflow-auto
            grid
            sm:grid-cols-2
            gap-2
          ">

            {labels.map((l) => (

              <label

                key={l.id}

                className="
                  flex
                  items-start
                  gap-2
                  text-xs
                  border
                  rounded
                  p-2
                "

              >

                <input

                  type="checkbox"

                  disabled={busy}

                  checked={
                    review.labels.includes(l.id)
                  }

                  onChange={(e) =>

                    setReview((o) => ({

                      ...o,

                      labels:
                        e.target.checked

                          ? [
                              ...o.labels,
                              l.id,
                            ]

                          : o.labels.filter(
                              (id) => id !== l.id
                            ),
                    }))
                  }

                />

                {l.text}

                {" · "}

                {l.kind}

              </label>

            ))}

          </div>

          {/* =================================
              SAVE VISUAL DESIGN
          ================================== */}

          {report.jobStatus === "completed" ? (

            <button

              disabled={busy}

              onClick={onSave}

              className="
                bg-emerald-900
                text-white
                rounded-xl
                px-4
                py-3
              "

            >

              Save design only
              (keep existing plots)

            </button>

          ) : (

            <p className="
              text-xs
              text-slate-500
            ">

              Approved features will be included
              when you save the reviewed plots
              as a draft.

            </p>

          )}

        </>

      )}

    </section>
  );
}