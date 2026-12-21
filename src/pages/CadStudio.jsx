import {useLocation} from "react-router-dom";
import {CategorySelect,useCategoryVentures} from "../components/PropertyCategories.jsx";
import React, { useState, useMemo, useEffect } from "react";

import api, { message } from "../api.js";

import {
  Header,
  useFetch,
} from "../components/ui.jsx";

import { toast } from "sonner";

import CadVisualReview from "../components/CadVisualReview.jsx";

// ==========================================
// PLOT STATUS COLORS
// ==========================================

const colors = {
  available: "#65bf8b",
  blocked: "#a1a1aa",
sold: "#EF4444",
  booked: "#e4b548",
  held: "#4299e1",
};

const statusOptions = [
  "available",
  "blocked",
  "sold",
  "booked",
  "held",
];

const buttonClass =
  "rounded-xl px-4 py-3 text-sm font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed";

// ==========================================
// CAD IMPORT STUDIO
// ==========================================

export default function CadStudio() {
  const params = new URLSearchParams(useLocation().search);
  const [category,setCategory] = useState(params.get("category") || "all");
  const categories = useFetch("/manage/categories");
  const ventures = useCategoryVentures(category);

  // ==========================================
  // VENTURE AND FILE STATES
  // ==========================================

  const [venture, setVenture] = useState(params.get("venture") || "");
  const [file, setFile] = useState(null);

  const [layer, setLayer] = useState("PLOTS");

  const [extraLayers, setExtraLayers] =
    useState("");

  const [report, setReport] = useState(null);

  const [visualReview, setVisualReview] =
    useState({
      regions: [],
      labels: [],
    });

  const [items, setItems] = useState([]);
  const [focus, setFocus] = useState(null);

  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(null);

  const [job, setJob] = useState("");

  // ==========================================
  // MAP LOCATION STATES
  // ==========================================

  const [lat, setLat] = useState("17.6868");
  const [lng, setLng] = useState("83.2185");

  const [rotation, setRotation] = useState(0);
  const [span, setSpan] = useState(500);

  // ==========================================
  // DRAWING PREVIEW STATES
  // ==========================================

  const [zoom, setZoom] = useState(1);

  const [showNumbers, setShowNumbers] =
    useState(true);

  const [showLinework, setShowLinework] =
    useState(true);

  const [search, setSearch] = useState("");

  const [filter, setFilter] =
    useState("all");

  // ==========================================
  // BULK UPDATE STATES
  // ==========================================

  const [bulkArea, setBulkArea] =
    useState("");

  const [bulkRate, setBulkRate] =
    useState("");

  const [bulkStatus, setBulkStatus] =
    useState("blocked");

  // ==========================================
  // PROTECT EXISTING SAVED INVENTORY
  // ==========================================

  const inventoryLocked =
    Boolean(saved) ||
    report?.jobStatus === "completed";

  const current = items.find(
    (p) => p.id === focus
  );

  const chosen = useMemo(
    () => items.filter((p) => p.include),
    [items]
  );

  // ==========================================
  // PLOT STATISTICS
  // ==========================================

  const numberedCount = items.filter((p) =>
    String(p.number || "").trim()
  ).length;

  const sourceNumberedCount =
    items.filter(
      (p) => p.sourceNumber
    ).length;

  const unnumberedCount =
    items.length - numberedCount;

  const statusCounts = useMemo(() => {
    return chosen.reduce(
      (result, plot) => {
        result[plot.status] =
          (result[plot.status] || 0) + 1;

        return result;
      },
      {
        available: 0,
        blocked: 0,
        sold: 0,
        booked: 0,
        held: 0,
      }
    );
  }, [chosen]);

  // ==========================================
  // SEARCH AND FILTER
  // ==========================================

  const filteredItems = useMemo(() => {
    const keyword =
      search.trim().toLowerCase();

    return items.filter((p) => {
      const matchesSearch =
        !keyword ||
        String(p.id).includes(keyword) ||
        String(p.number || "")
          .toLowerCase()
          .includes(keyword);

      const matchesFilter =
        filter === "all" ||
        (
          filter === "selected" &&
          p.include
        ) ||
        (
          filter === "unselected" &&
          !p.include
        ) ||
        (
          filter === "unnumbered" &&
          !p.number
        ) ||
        (
          filter === "suggested" &&
          p.isSuggested
        ) ||
        (
          filter === "source" &&
          p.sourceNumber
        );

      return matchesSearch && matchesFilter;
    });
  }, [items, search, filter]);

  // ==========================================
  // DUPLICATE NUMBER DETECTION
  // ==========================================

  const duplicateNumbers = useMemo(() => {
    const seen = new Set();
    const duplicates = new Set();

    chosen.forEach((p) => {
      const number = String(p.number || "")
        .trim()
        .toUpperCase();

      if (!number) return;

      if (seen.has(number)) {
        duplicates.add(number);
      }

      seen.add(number);
    });

    return [...duplicates];
  }, [chosen]);

  // ==========================================
  // APPLY EXTRACTED CAD REPORT
  // ==========================================

  function apply(r) {
    // Completed imports must contain actual
    // inventory data from the updated backend.

    if (
      r.jobStatus === "completed" &&
      (
        !r.inventoryByCandidate ||
        typeof r.inventoryByCandidate !== "object"
      )
    ) {
      throw new Error(
        "Update the backend CAD controller before resuming completed imports"
      );
    }

    setReport(r);

    setVisualReview(
      r.visualReview || {
        regions: [],
        labels: [],
      }
    );

    // ==========================================
    // READ REAL SAVED PLOT INVENTORY
    // ==========================================

    setItems(
      (r.candidates || []).map((p) => {
        const existing =
          r.inventoryByCandidate?.[p.id];

        const completed =
          r.jobStatus === "completed";

        return {
          ...p,

          // Saved number takes priority over
          // the original AutoCAD source number.

          number: String(
            existing?.number ??
            p.number ??
            ""
          ),

          sourceNumber: String(
            p.number || ""
          ),

          isSuggested: false,

          // Include actual saved inventory
          // when resuming completed imports.

          include: completed
            ? Boolean(existing)
            : Boolean(p.number),

          // ACTUAL STATUS FROM MYSQL.

          status:
            existing?.status || "blocked",

          // ACTUAL SAVED AREA AND PRICE.

          area:
            existing?.area ?? "",

          rate:
            existing?.rate ?? "",
        };
      })
    );

    setFocus(null);
    setSaved(null);
    setZoom(1);
    setSearch("");
    setFilter("all");
  }

  // ==========================================
  // UPDATE SELECTED PLOT
  // ==========================================

  function patch(values) {
    setItems((old) =>
      old.map((p) =>
        p.id === focus
          ? {
              ...p,
              ...values,
            }
          : p
      )
    );
  }

  // ==========================================
  // CHANGE VENTURE
  // ==========================================

  useEffect(()=>{
    if(!venture || ventures.loading)return;
    const v=ventures.data.data.find(v=>String(v.id)===String(venture));
    if(v){setLat(v.latitude??"17.6868");setLng(v.longitude??"83.2185");}
  },[ventures.data,ventures.loading,venture]);

  function changeVenture(value) {
    setVenture(value);

    setReport(null);
    setVisualReview({regions:[],labels:[]});
    setItems([]);
    setFocus(null);
    setSaved(null);
    setZoom(1);

    const selectedVenture =
      ventures.data?.data?.find(
        (v) => String(v.id) === value
      );

    setLat(
      selectedVenture?.latitude ??
      "17.6868"
    );

    setLng(
      selectedVenture?.longitude ??
      "83.2185"
    );
  }

  // ==========================================
  // UPLOAD DXF
  // ==========================================

  async function upload() {
    if (!file || !venture || ventures.loading || !ventures.data.data.some(v=>String(v.id)===String(venture))) {
      toast.error(
        "Select venture and DXF file"
      );

      return;
    }

    setBusy(true);

    try {
      const formData = new FormData();

      formData.append("file", file);

      formData.append("layer", layer);

      formData.append(
        "extraLayers",
        extraLayers
      );

      const response = await api.post(
        `/manage/ventures/${venture}/cad-preview`,
        formData,
        {
          timeout: 150000,
        }
      );

      apply(response.data);

      toast.success(
        "CAD extracted successfully. Review candidate blocks."
      );

    } catch (error) {
      toast.error(message(error));

    } finally {
      setBusy(false);
    }
  }

  // ==========================================
  // RESUME PREVIOUS CAD IMPORT
  // ==========================================

  async function resume() {
    if (!job || !venture) {
      toast.error(
        "Select venture and enter import job ID"
      );

      return;
    }

    setBusy(true);

    try {
      const response = await api.get(
        `/manage/cad-preview/${job}`
      );

      if (
        String(response.data.ventureId) !==
        String(venture)
      ) {
        throw new Error(
          "This import job belongs to another venture"
        );
      }

      apply(response.data);

      toast.success(
        "Previous CAD import loaded"
      );

    } catch (error) {
      toast.error(message(error));

    } finally {
      setBusy(false);
    }
  }

  // ==========================================
  // SELECT ORIGINAL NUMBERED PLOTS
  // ==========================================

  function selectNumberedPlots() {
    setItems((old) =>
      old.map((p) => ({
        ...p,

        include:
          Boolean(p.sourceNumber),
      }))
    );

    toast.success(
      "Original numbered plots selected"
    );
  }

  // ==========================================
  // SELECT ALL CANDIDATES
  // ==========================================

  function selectAllCandidates() {
    const confirmed = window.confirm(
      "Select every candidate block? Roads, parks and non-saleable areas must be excluded before saving."
    );

    if (!confirmed) return;

    setItems((old) =>
      old.map((p) => ({
        ...p,
        include: true,
      }))
    );

    toast.success(
      "All candidates selected for review"
    );
  }

  // ==========================================
  // GENERATE TEMPORARY MISSING NUMBERS
  // ==========================================

  function suggestMissingNumbers() {
    const confirmed = window.confirm(
      "Generate temporary identifiers for unnumbered blocks? These are not official plot numbers."
    );

    if (!confirmed) return;

    setItems((old) => {
      const used = new Set(
        old
          .filter((p) => p.number)
          .map((p) =>
            String(p.number)
              .trim()
              .toUpperCase()
          )
      );

      return old.map((p) => {
        if (
          String(p.number || "").trim()
        ) {
          return p;
        }

        let suggested = `TEMP-${p.id}`;
        let suffix = 1;

        while (
          used.has(
            suggested.toUpperCase()
          )
        ) {
          suggested =
            `TEMP-${p.id}-${suffix++}`;
        }

        used.add(
          suggested.toUpperCase()
        );

        return {
          ...p,
          number: suggested,
          isSuggested: true,
        };
      });
    });

    toast.success(
      "Temporary numbers generated. Verify official numbers before publication."
    );
  }

  // ==========================================
  // RESTORE ORIGINAL CAD NUMBERS
  // ==========================================

  function restoreOriginalNumbers() {
    if (
      !window.confirm(
        "Restore numbers from the original CAD file? Manually edited numbers will be removed."
      )
    ) {
      return;
    }

    setItems((old) =>
      old.map((p) => ({
        ...p,

        number:
          p.sourceNumber || "",

        isSuggested: false,
      }))
    );

    toast.success(
      "Original CAD numbers restored"
    );
  }

  // ==========================================
  // CLEAR SELECTIONS
  // ==========================================

  function clearSelections() {
    setItems((old) =>
      old.map((p) => ({
        ...p,
        include: false,
      }))
    );

    toast.success(
      "All selections cleared"
    );
  }

  // ==========================================
  // BULK STATUS UPDATE
  // ==========================================

  function applyBulkStatus() {
    if (!chosen.length) {
      toast.error(
        "Select plot blocks first"
      );

      return;
    }

    if (
      !window.confirm(
        `Set ${chosen.length} selected blocks to ${bulkStatus}? Confirm this reflects actual inventory or local demo data.`
      )
    ) {
      return;
    }

    setItems((old) =>
      old.map((p) =>
        p.include
          ? {
              ...p,
              status: bulkStatus,
            }
          : p
      )
    );

    toast.success(
      `${chosen.length} plots updated to ${bulkStatus}`
    );
  }

  // ==========================================
  // BULK AREA AND PRICE UPDATE
  // ==========================================

  function applyBulkPrice() {
    if (!chosen.length) {
      toast.error(
        "Select plot blocks first"
      );

      return;
    }

    if (
      bulkArea === "" &&
      bulkRate === ""
    ) {
      toast.error(
        "Enter area or price"
      );

      return;
    }

    if (
      bulkArea !== "" &&
      (
        !Number.isFinite(
          Number(bulkArea)
        ) ||
        Number(bulkArea) <= 0
      )
    ) {
      toast.error(
        "Enter a valid positive area"
      );

      return;
    }

    if (
      bulkRate !== "" &&
      (
        !Number.isFinite(
          Number(bulkRate)
        ) ||
        Number(bulkRate) < 0
      )
    ) {
      toast.error(
        "Enter a valid price"
      );

      return;
    }

    if (
      !window.confirm(
        `Apply these values to all ${chosen.length} selected plots?`
      )
    ) {
      return;
    }

    setItems((old) =>
      old.map((p) => {
        if (!p.include) return p;

        return {
          ...p,

          area:
            bulkArea !== ""
              ? bulkArea
              : p.area,

          rate:
            bulkRate !== ""
              ? bulkRate
              : p.rate,
        };
      })
    );

    toast.success(
      "Selected plot details updated"
    );
  }

  // ==========================================
  // VALIDATE CAD LAYOUT
  // ==========================================

  function validateLayout() {
    if (!report) {
      toast.error(
        "Extract a CAD file first"
      );

      return false;
    }

    if (!chosen.length) {
      toast.error(
        "Select at least one plot"
      );

      return false;
    }

    if (
      String(report.ventureId) !==
      String(venture)
    ) {
      toast.error(
        "CAD report does not match venture"
      );

      return false;
    }

    const missingNumbers = chosen.filter(
      (p) =>
        !String(p.number || "").trim()
    );

    if (missingNumbers.length) {
      toast.error(
        `${missingNumbers.length} selected blocks have no plot number`
      );

      setFocus(missingNumbers[0].id);

      return false;
    }

    if (duplicateNumbers.length) {
      toast.error(
        `Duplicate numbers: ${duplicateNumbers.join(", ")}`
      );

      return false;
    }

    const invalidArea = chosen.find(
      (p) =>
        p.area !== "" &&
        (
          !Number.isFinite(
            Number(p.area)
          ) ||
          Number(p.area) <= 0
        )
    );

    if (invalidArea) {
      toast.error(
        `Invalid area for plot ${invalidArea.number}`
      );

      setFocus(invalidArea.id);

      return false;
    }

    const invalidRate = chosen.find(
      (p) =>
        p.rate !== "" &&
        (
          !Number.isFinite(
            Number(p.rate)
          ) ||
          Number(p.rate) < 0
        )
    );

    if (invalidRate) {
      toast.error(
        `Invalid rate for plot ${invalidRate.number}`
      );

      setFocus(invalidRate.id);

      return false;
    }

    if (
      lat === "" ||
      lng === "" ||
      !Number.isFinite(Number(lat)) ||
      !Number.isFinite(Number(lng)) ||
      Number(lat) < -90 ||
      Number(lat) > 90 ||
      Number(lng) < -180 ||
      Number(lng) > 180
    ) {
      toast.error(
        "Enter valid latitude and longitude"
      );

      return false;
    }

    if (
      span === "" ||
      !Number.isFinite(Number(span)) ||
      Number(span) <= 0
    ) {
      toast.error(
        "Enter valid layout size"
      );

      return false;
    }

    if (
      rotation === "" ||
      !Number.isFinite(
        Number(rotation)
      )
    ) {
      toast.error(
        "Enter valid rotation"
      );

      return false;
    }

    return true;
  }

  // ==========================================
  // SAVE REVIEWED CAD LAYOUT
  // ==========================================

  async function save() {
    // Prevent duplicate saving or editing
    // already completed inventory.

    if (busy || inventoryLocked) {
      return;
    }

    if (!validateLayout()) {
      return;
    }

    const temporaryCount =
      chosen.filter(
        (p) => /^TEMP-/i.test(p.number)
      ).length;

    const confirmed = window.confirm(
      `Save ${chosen.length} reviewed blocks as draft?\n\n` +
      `Temporary numbers: ${temporaryCount}\n\n` +
      "Confirm that roads and open spaces are excluded. " +
      "Temporary numbers and demonstration placement must not be treated as verified property data."
    );

    if (!confirmed) return;

    setBusy(true);

    try {
      const response = await api.post(
        `/manage/ventures/${venture}/cad-commit`,
        {
          jobId: report.jobId,

          visualReview,

          latitude: lat,

          longitude: lng,

          rotation,

          span,

          plots: chosen.map(
            ({
              id,
              number,
              status,
              area,
              rate,
            }) => ({
              id,

              number:
                String(number).trim(),

              status,

              area,

              rate,
            })
          ),
        }
      );

      setSaved(response.data);

      toast.success(
        "CAD layout saved successfully into MySQL"
      );

    } catch (error) {
      toast.error(message(error));

    } finally {
      setBusy(false);
    }
  }

  // ==========================================
  // CAD COORDINATE CONVERSION
  // ==========================================

  const bounds =
    report?.displayBounds ||
    report?.bounds ||
    [0, 0, 1, 1];

  const [x0, y0, x1, y1] = bounds;

  const w = Math.max(x1 - x0, 1);

  const h = Math.max(y1 - y0, 1);

  const drawingSize = Math.max(w, h);

  const pt = ([x, y]) =>
    `${x - x0},${y1 - y}`;

  const ring = (coordinates) =>
    `M${coordinates.map(pt).join(" L")}Z`;

  // ==========================================
  // PAGE UI
  // ==========================================

  return (
    <>
      <Header
        eyebrow="1FEET / CAD WORKSPACE"
        title="CAD Import Studio"
        subtitle="Extract real CAD geometry, manage individual plot blocks and position layouts on the map."
      />

      {/* ==========================================
          UPLOAD SECTION
      ========================================== */}

      <div className="panel p-5 space-y-5">

        <div>
          <h2 className="font-bold text-lg text-slate-800">
            Import AutoCAD Layout
          </h2>

          <p className="text-sm text-slate-500 mt-1">
            Upload a DXF drawing to detect
            individual plot boundaries.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-4">

          <label className="text-sm font-medium">
            Property category
            <div className="mt-2"><CategorySelect categories={categories} value={category} all disabled={busy} onChange={v=>{changeVenture("");setCategory(v)}}/></div>
            {categories.error&&<span className="text-red-600 text-xs">{categories.error}</span>}
            {ventures.error&&<span className="text-red-600 text-xs">{ventures.error}</span>}
          </label>

          {/* SELECT VENTURE */}

          <label className="text-sm font-medium">
            Venture

            <select
              className="input mt-2"
              value={venture}
              disabled={busy||ventures.loading}
              onChange={(e) =>
                changeVenture(e.target.value)
              }
            >
              <option value="">
                Choose venture
              </option>

              {ventures.data?.data?.map((v) => (
                <option
                  key={v.id}
                  value={v.id}
                >
                  {v.name} · {v.category_name||v.category}
                </option>
              ))}
            </select>
          </label>

          {/* DXF FILE */}

          <label className="text-sm font-medium">
            DXF File

            <input
              className="input mt-2"
              type="file"
              accept=".dxf"
              disabled={busy}
              onChange={(e) =>
                setFile(
                  e.target.files?.[0] || null
                )
              }
            />
          </label>

          {/* CAD BOUNDARY LAYER */}

          <label className="text-sm font-medium">
            CAD Boundary Layer

            <input
              className="input mt-2"
              value={layer}
              disabled={busy}
              onChange={(e) =>
                setLayer(e.target.value)
              }
            />
          </label>
        </div>

        {/* EXTRA VISIBLE CAD LAYERS */}

        <label className="block text-sm font-medium">
          Extra visible CAD layers (optional)

          <input
            className="input mt-2"
            value={extraLayers}
            disabled={busy}
            onChange={(e) =>
              setExtraLayers(e.target.value)
            }
            placeholder="ROAD, BOUNDARY, PARK"
          />

          <span className="block text-xs text-slate-500 mt-1">
            Comma-separated exact DXF layer names.
            These are drawn as context only,
            never added as saleable plots.
            Avoid title-sheet layers.
          </span>
        </label>

        {/* SELECTED FILE INFORMATION */}

        {file && (
          <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4">

            <p className="text-sm font-semibold text-emerald-900">
              {file.name}
            </p>

            <p className="text-xs text-emerald-700 mt-1">
              {(file.size / 1024).toFixed(2)} KB ·
              AutoCAD DXF
            </p>

          </div>
        )}

        {/* EXTRACT CAD BUTTON */}

        <div className="flex flex-wrap gap-3">

          <button
            className={`${buttonClass} bg-emerald-900 text-white hover:bg-emerald-800`}
            disabled={
              busy ||
              !venture ||
              ventures.loading ||
              !ventures.data.data.some(v=>String(v.id)===String(venture)) ||
              !file
            }
            onClick={upload}
          >
            {busy
              ? "Processing CAD..."
              : "Extract Real CAD Geometry"}
          </button>

        </div>

        {/* RESUME PREVIOUS IMPORT */}

        <div className="flex flex-wrap gap-3 border-t pt-4">

          <input
            className="input max-w-xs"
            placeholder="Previous import job ID"
            value={job}
            onChange={(e) =>
              setJob(e.target.value)
            }
          />

          <button
            className={`${buttonClass} border bg-white`}
            disabled={
              busy ||
              !venture ||
              !job
            }
            onClick={resume}
          >
            Resume Import
          </button>

        </div>
      </div>

      {report && (
        <>
          {/* ==========================================
              CAD VISUAL DESIGN REVIEW
          ========================================== */}

          <CadVisualReview
            key={report.jobId}
            report={report}
            review={visualReview}
            setReview={setVisualReview}
            busy={busy}
            chosen={chosen}
            onSave={async () => {
              setBusy(true);

              try {
                await api.post(
                  `/manage/ventures/${venture}/cad-visuals`,
                  {
                    jobId: report.jobId,
                    visualReview,
                  }
                );

                toast.success(
                  "Layout design saved. Existing inventory unchanged."
                );

              } catch (e) {
                toast.error(message(e));

              } finally {
                setBusy(false);
              }
            }}
          />

          {/* ==========================================
              EXISTING INVENTORY INFORMATION
          ========================================== */}

          {report.jobStatus === "completed" && (
            <div className="panel p-4 mt-4 border border-emerald-200 bg-emerald-50">

              <h3 className="font-semibold text-emerald-900">
                Existing Plot Inventory
              </h3>

              <p className="text-sm text-emerald-800 mt-1">
                Plot numbers, availability,
                area and prices are loaded
                from MySQL.
              </p>

              <p className="text-xs text-emerald-700 mt-2">
                To change availability, open
                Plots &amp; Inventory. Resume this
                import again to refresh the CAD preview.
              </p>

            </div>
          )}

          {/* ==========================================
              PLOT STATISTICS
          ========================================== */}

          <div className="my-5 grid grid-cols-2 xl:grid-cols-5 gap-3">

            {[
              [
                "Candidate Blocks",
                items.length,
              ],
              [
                "Original Numbers",
                sourceNumberedCount,
              ],
              [
                "Numbered Blocks",
                numberedCount,
              ],
              [
                "Missing Numbers",
                unnumberedCount,
              ],
              [
                "Selected Inventory",
                chosen.length,
              ],
            ].map(([label, value]) => (
              <div
                key={label}
                className="panel p-5"
              >
                <p className="text-xs font-medium text-slate-500">
                  {label}
                </p>

                <h3 className="text-3xl font-bold text-emerald-950 mt-2">
                  {value}
                </h3>
              </div>
            ))}

          </div>

          {/* ==========================================
              BULK SELECTION
          ========================================== */}

          <div className="panel p-5 mb-5 space-y-4">

            <div className="flex flex-wrap items-center justify-between gap-3">

              <div>
                <h2 className="font-bold text-lg">
                  Plot Detection & Numbering
                </h2>

                <p className="text-sm text-slate-500 mt-1">
                  Import job #{report.jobId}
                </p>
              </div>

              <span className="px-3 py-2 bg-emerald-50 text-emerald-800 rounded-full text-xs font-semibold">
                {chosen.length} selected
              </span>

            </div>

            <div className="grid sm:grid-cols-2 xl:grid-cols-5 gap-3">

              <button
                disabled={
                  busy || inventoryLocked
                }
                className={`${buttonClass} bg-emerald-800 text-white`}
                onClick={selectNumberedPlots}
              >
                Select Numbered Plots
              </button>

              <button
                disabled={
                  busy || inventoryLocked
                }
                className={`${buttonClass} bg-blue-700 text-white`}
                onClick={suggestMissingNumbers}
              >
                Suggest Missing Numbers
              </button>

              <button
                disabled={
                  busy || inventoryLocked
                }
                className={`${buttonClass} bg-slate-800 text-white`}
                onClick={selectAllCandidates}
              >
                Select All Candidates
              </button>

              <button
                disabled={
                  busy || inventoryLocked
                }
                className={`${buttonClass} border border-slate-200 bg-white`}
                onClick={restoreOriginalNumbers}
              >
                Restore Original Numbers
              </button>

              <button
                disabled={
                  busy || inventoryLocked
                }
                className={`${buttonClass} border border-red-200 bg-red-50 text-red-700`}
                onClick={clearSelections}
              >
                Clear Selections
              </button>

            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs leading-relaxed text-amber-900">
              Temporary numbers are identifiers only.
              Confirm official plot numbers using the
              approved layout. Roads, parks and open
              spaces must not be included as saleable plots.
            </div>

          </div>

          {/* ==========================================
              ACTUAL STATUS SUMMARY
          ========================================== */}

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-5">

            {statusOptions.map((status) => (
              <div
                key={status}
                className="panel p-4 flex items-center gap-3"
              >
                <div
                  className="w-3 h-10 rounded-full"
                  style={{
                    backgroundColor:
                      colors[status],
                  }}
                />

                <div>
                  <p className="text-xs capitalize text-slate-500">
                    {status}
                  </p>

                  <p className="text-xl font-bold">
                    {statusCounts[status] || 0}
                  </p>
                </div>

              </div>
            ))}

          </div>

          {/* ==========================================
              CAD PREVIEW AND PLOT INSPECTOR
          ========================================== */}

          <div className="grid xl:grid-cols-[minmax(0,1fr)_350px] gap-4">

            {/* INTERACTIVE CAD DRAWING */}

            <div className="panel p-3 min-w-0">

              <div className="flex flex-wrap justify-between items-center gap-3 mb-4 px-2 pt-2">

                <div>
                  <h2 className="font-bold">
                    Interactive CAD Layout
                  </h2>

                  <p className="text-xs text-slate-500 mt-1">
                    Click any block to edit its details.
                  </p>
                </div>

                {/* ZOOM CONTROLS */}

                <div className="flex gap-2">

                  <button
                    className="border rounded-lg px-3 py-2"
                    onClick={() =>
                      setZoom((v) =>
                        Math.max(1, v - 0.5)
                      )
                    }
                  >
                    −
                  </button>

                  <button
                    className="border rounded-lg px-3 py-2"
                    onClick={() =>
                      setZoom(1)
                    }
                  >
                    Reset
                  </button>

                  <button
                    className="border rounded-lg px-3 py-2"
                    onClick={() =>
                      setZoom((v) =>
                        Math.min(5, v + 0.5)
                      )
                    }
                  >
                    +
                  </button>

                </div>
              </div>

              {/* DRAWING DISPLAY OPTIONS */}

              <div className="flex flex-wrap gap-4 items-center text-xs px-2 mb-3">

                <label className="flex items-center gap-2">

                  <input
                    type="checkbox"
                    checked={showNumbers}
                    onChange={(e) =>
                      setShowNumbers(
                        e.target.checked
                      )
                    }
                  />

                  Plot Numbers

                </label>

                <label className="flex items-center gap-2">

                  <input
                    type="checkbox"
                    checked={showLinework}
                    onChange={(e) =>
                      setShowLinework(
                        e.target.checked
                      )
                    }
                  />

                  Original CAD Lines

                </label>

                <label className="flex items-center gap-2">

                  Zoom

                  <input
                    type="range"
                    min="1"
                    max="5"
                    step=".2"
                    value={zoom}
                    onChange={(e) =>
                      setZoom(
                        Number(e.target.value)
                      )
                    }
                  />

                  {Math.round(zoom * 100)}%

                </label>

              </div>

              {/* ==========================================
                  REAL CAD SVG GEOMETRY
              ========================================== */}

              <div className="bg-[#10261e] rounded-xl overflow-auto h-[650px]">

                <svg
                  style={{
                    width: `${zoom * 100}%`,
                    height: `${zoom * 100}%`,
                    minHeight: "650px",
                  }}
                  viewBox={
                    `${-w * 0.025} ${-h * 0.025} ` +
                    `${w * 1.05} ${h * 1.05}`
                  }
                >

                  {/* ORIGINAL DXF LINEWORK */}

                  {showLinework && (
                    <g
                      fill="none"
                      stroke="#a7bdb0"
                      strokeWidth={
                        drawingSize / 1400
                      }
                    >
                      {(report.lines || []).map(
                        (line, index) => (
                          <polyline
                            key={index}
                            points={line
                              .map(pt)
                              .join(" ")}
                          />
                        )
                      )}
                    </g>
                  )}

                  {/* EXTRACTED PLOT POLYGONS */}

                  {items.map((p) => {
                    const selected =
                      focus === p.id;

                    const label =
                      p.number || `#${p.id}`;

                    return (
                      <g
                        key={p.id}
                        className="cursor-pointer"
                        onClick={() =>
                          setFocus(p.id)
                        }
                      >

                        {/* PLOT SHAPE AND STATUS COLOR */}

                        <path
                          d={
                            p.geometry.coordinates
                              .map(ring)
                              .join(" ")
                          }
                          fillRule="evenodd"
                          fill={
                            p.include
                              ? colors[p.status] ||
                                colors.blocked
                              : "#24483d"
                          }
                          fillOpacity={
                            p.include
                              ? 0.9
                              : 0.3
                          }
                          stroke={
                            selected
                              ? "#ffdf70"
                              : p.include
                              ? "#cce0d3"
                              : "#759b87"
                          }
                          strokeWidth={
                            drawingSize /
                            (
                              selected
                                ? 280
                                : 1100
                            )
                          }
                        />

                        {/* PLOT NUMBER LABEL */}

                        {showNumbers && (
                          <text
                            x={
                              p.point[0] - x0
                            }
                            y={
                              y1 - p.point[1]
                            }
                            fontSize={
                              drawingSize /
                              (
                                label.length > 6
                                  ? 210
                                  : 150
                              )
                            }
                            fill={
                              p.include
                                ? "#ffffff"
                                : "#b2c9bc"
                            }
                            fontWeight="600"
                            textAnchor="middle"
                            dominantBaseline="middle"
                            pointerEvents="none"
                          >
                            {label}
                          </text>
                        )}

                      </g>
                    );
                  })}

                </svg>

              </div>

              {/* MAP COLOR LEGEND */}

              <div className="flex flex-wrap gap-4 py-4 px-2">

                {statusOptions.map((status) => (
                  <div
                    key={status}
                    className="flex items-center gap-2"
                  >
                    <span
                      className="w-3 h-3 rounded-sm"
                      style={{
                        background:
                          colors[status],
                      }}
                    />

                    <span className="text-xs capitalize text-slate-600">
                      {status}
                    </span>

                  </div>
                ))}

                <div className="flex items-center gap-2">

                  <span className="w-3 h-3 rounded-sm bg-[#24483d]" />

                  <span className="text-xs text-slate-600">
                    Not included
                  </span>

                </div>

              </div>
            </div>

            {/* ==========================================
                PLOT INSPECTOR SIDEBAR
            ========================================== */}

            <div className="panel p-4 space-y-4">

              <div>
                <h2 className="text-lg font-bold">
                  Plot Inspector
                </h2>

                <p className="text-xs text-slate-500 mt-1">
                  Select, classify and manage CAD blocks.
                </p>
              </div>

              {/* SEARCH PLOTS */}

              <input
                className="input"
                placeholder="Search plot number..."
                value={search}
                onChange={(e) =>
                  setSearch(e.target.value)
                }
              />

              {/* CANDIDATE FILTER */}

              <select
                className="input"
                value={filter}
                onChange={(e) =>
                  setFilter(e.target.value)
                }
              >
                <option value="all">
                  All Candidates
                </option>

                <option value="selected">
                  Selected Plots
                </option>

                <option value="unselected">
                  Unselected Blocks
                </option>

                <option value="unnumbered">
                  Missing Numbers
                </option>

                <option value="suggested">
                  Temporary Numbers
                </option>

                <option value="source">
                  Original CAD Numbers
                </option>

              </select>

              {/* CANDIDATE SELECT */}

              <select
                className="input"
                value={focus ?? ""}
                onChange={(e) => {
                  const selected =
                    items.find(
                      (p) =>
                        String(p.id) ===
                        e.target.value
                    );

                  setFocus(
                    selected?.id ?? null
                  );
                }}
              >
                <option value="">
                  Choose candidate
                </option>

                {filteredItems.map((p) => (
                  <option
                    key={p.id}
                    value={p.id}
                  >
                    #{p.id} ·{" "}
                    {p.number || "Unnumbered"}
                    {p.include ? " ✓" : ""}
                  </option>
                ))}

              </select>

              <p className="text-xs text-slate-500">
                {filteredItems.length} matching blocks
              </p>

              {/* ==========================================
                  SELECTED PLOT DETAILS
              ========================================== */}

              {current ? (
                <div className="space-y-4 border-t pt-4">

                  {/* CANDIDATE INFORMATION */}

                  <div className="bg-slate-50 border rounded-xl p-4">

                    <p className="text-xs text-slate-500">
                      Candidate ID
                    </p>

                    <div className="flex justify-between items-center mt-1">

                      <h3 className="text-xl font-bold">
                        #{current.id}
                      </h3>

                      <span
                        className="w-4 h-4 rounded-full"
                        style={{
                          background:
                            colors[current.status],
                        }}
                      />

                    </div>

                  </div>

                  {/* INCLUDE AS SALEABLE PLOT */}

                  <label className="flex items-center gap-3 bg-emerald-50 rounded-xl p-3 text-sm font-medium">

                    <input
                      type="checkbox"
                      checked={current.include}
                      disabled={
                        busy ||
                        inventoryLocked
                      }
                      onChange={(e) =>
                        patch({
                          include:
                            e.target.checked,
                        })
                      }
                    />

                    Include as saleable plot

                  </label>

                  {/* PLOT NUMBER */}

                  <label className="block text-sm font-medium">

                    Plot Number

                    <input
                      className="input mt-2"
                      value={
                        current.number || ""
                      }
                      disabled={
                        busy ||
                        inventoryLocked
                      }
                      placeholder="Enter official number"
                      onChange={(e) =>
                        patch({
                          number:
                            e.target.value,

                          isSuggested:
                            /^TEMP-/i.test(
                              e.target.value
                            ),
                        })
                      }
                    />

                  </label>

                  {current.isSuggested && (
                    <p className="text-xs text-amber-700">
                      Temporary number — verify against
                      approved CAD layout.
                    </p>
                  )}

                  {/* APPROVED AREA */}

                  <label className="block text-sm font-medium">

                    Approved Area (sq yd)

                    <input
                      type="number"
                      min="0"
                      step="any"
                      className="input mt-2"
                      value={current.area}
                      disabled={
                        busy ||
                        inventoryLocked
                      }
                      onChange={(e) =>
                        patch({
                          area:
                            e.target.value,
                        })
                      }
                    />

                  </label>

                  {/* RATE PER SQUARE YARD */}

                  <label className="block text-sm font-medium">

                    Rate (₹/sq yd)

                    <input
                      type="number"
                      min="0"
                      className="input mt-2"
                      value={current.rate}
                      disabled={
                        busy ||
                        inventoryLocked
                      }
                      onChange={(e) =>
                        patch({
                          rate:
                            e.target.value,
                        })
                      }
                    />

                  </label>

                  {/* TOTAL PLOT PRICE */}

                  <div className="bg-emerald-950 text-white p-4 rounded-xl">

                    <p className="text-xs text-emerald-200">
                      Total Plot Price
                    </p>

                    <h3 className="text-2xl font-bold mt-2">
                      {current.area !== "" &&
                       current.rate !== ""
                        ? `₹${(
                            Number(current.area) *
                            Number(current.rate)
                          ).toLocaleString("en-IN")}`
                        : "Not assigned"}
                    </h3>

                  </div>

                  {/* ACTUAL PLOT STATUS */}

                  <label className="block text-sm font-medium">

                    Plot Status

                    <select
                      className="input mt-2"
                      value={current.status}
                      disabled={
                        busy ||
                        inventoryLocked
                      }
                      onChange={(e) =>
                        patch({
                          status:
                            e.target.value,
                        })
                      }
                    >
                      {statusOptions.map(
                        (status) => (
                          <option
                            key={status}
                            value={status}
                          >
                            {status
                              .charAt(0)
                              .toUpperCase() +
                              status.slice(1)}
                          </option>
                        )
                      )}
                    </select>

                  </label>

                  {/* ORIGINAL SOURCE LABELS */}

                  <p className="text-xs text-slate-500 leading-relaxed">
                    Original source labels:{" "}

                    {(current.labels || [])
                      .join(", ") || "None"}

                    . Approved area is not
                    automatically calculated from
                    unverified CAD units.
                  </p>

                  {/* EXCLUDE CANDIDATE */}

                  <button
                    disabled={
                      busy ||
                      inventoryLocked
                    }
                    className={`${buttonClass} w-full bg-red-50 border border-red-200 text-red-700`}
                    onClick={() =>
                      patch({
                        include: false,
                      })
                    }
                  >
                    Exclude This Block
                  </button>

                </div>
              ) : (
                <div className="bg-slate-50 rounded-xl p-6 text-center text-sm text-slate-500">
                  Select a block on the CAD drawing
                  to inspect its details.
                </div>
              )}

            </div>
          </div>

          {/* ==========================================
              BULK INVENTORY MANAGEMENT
          ========================================== */}

          <div className="panel p-5 mt-5 space-y-4">

            <div>

              <h2 className="font-bold text-lg">
                Bulk Inventory Management
              </h2>

              <p className="text-sm text-slate-500 mt-1">
                Apply common values to{" "}
                {chosen.length} selected plots.
              </p>

            </div>

            <div className="grid md:grid-cols-2 gap-5">

              {/* BULK AREA AND PRICE */}

              <div className="border rounded-xl p-4 space-y-4">

                <h3 className="font-semibold">
                  Bulk Area & Pricing
                </h3>

                <div className="grid sm:grid-cols-2 gap-3">

                  <label className="text-sm">

                    Area (sq yd)

                    <input
                      type="number"
                      min="0"
                      step="any"
                      className="input mt-2"
                      placeholder="Leave unchanged"
                      value={bulkArea}
                      onChange={(e) =>
                        setBulkArea(
                          e.target.value
                        )
                      }
                    />

                  </label>

                  <label className="text-sm">

                    Rate (₹/sq yd)

                    <input
                      type="number"
                      min="0"
                      className="input mt-2"
                      placeholder="Leave unchanged"
                      value={bulkRate}
                      onChange={(e) =>
                        setBulkRate(
                          e.target.value
                        )
                      }
                    />

                  </label>

                </div>

                <button
                  disabled={
                    busy ||
                    inventoryLocked ||
                    !chosen.length
                  }
                  className={`${buttonClass} bg-emerald-800 text-white w-full`}
                  onClick={applyBulkPrice}
                >
                  Apply to Selected Plots
                </button>

              </div>

              {/* BULK AVAILABILITY */}

              <div className="border rounded-xl p-4 space-y-4">

                <h3 className="font-semibold">
                  Bulk Availability
                </h3>

                <label className="text-sm block">

                  Select Status

                  <select
                    className="input mt-2"
                    value={bulkStatus}
                    onChange={(e) =>
                      setBulkStatus(
                        e.target.value
                      )
                    }
                  >
                    {statusOptions.map(
                      (status) => (
                        <option
                          key={status}
                          value={status}
                        >
                          {status.toUpperCase()}
                        </option>
                      )
                    )}
                  </select>

                </label>

                <button
                  disabled={
                    busy ||
                    inventoryLocked ||
                    !chosen.length
                  }
                  className={`${buttonClass} text-white w-full`}
                  style={{
                    backgroundColor:
                      colors[bulkStatus],
                  }}
                  onClick={applyBulkStatus}
                >
                  Update Selected Status
                </button>

              </div>
            </div>
          </div>

          {/* ==========================================
              CANDIDATE INVENTORY TABLE
          ========================================== */}

          <div className="panel p-5 mt-5">

            <div className="flex justify-between items-center mb-4">

              <h2 className="font-bold text-lg">
                Candidate Inventory
              </h2>

              <span className="text-xs text-slate-500">
                {filteredItems.length} blocks
              </span>

            </div>

            <div className="overflow-auto max-h-[450px]">

              <table className="w-full text-sm text-left">

                <thead className="bg-slate-50 sticky top-0">

                  <tr>
                    {[
                      "Include",
                      "Candidate",
                      "Plot Number",
                      "Area",
                      "Rate",
                      "Status",
                      "Action",
                    ].map((heading) => (
                      <th
                        key={heading}
                        className="px-4 py-3 whitespace-nowrap text-xs font-semibold text-slate-500"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>

                </thead>

                <tbody>

                  {filteredItems.map((p) => (
                    <tr
                      key={p.id}
                      className={`border-b hover:bg-slate-50 ${
                        focus === p.id
                          ? "bg-emerald-50"
                          : ""
                      }`}
                    >

                      {/* INCLUDE */}

                      <td className="px-4 py-3">

                        <input
                          type="checkbox"
                          checked={p.include}
                          disabled={
                            busy ||
                            inventoryLocked
                          }
                          onChange={(e) =>
                            setItems((old) =>
                              old.map(
                                (item) =>
                                  item.id === p.id
                                    ? {
                                        ...item,

                                        include:
                                          e.target.checked,
                                      }
                                    : item
                              )
                            )
                          }
                        />

                      </td>

                      {/* CANDIDATE ID */}

                      <td className="px-4 py-3">
                        #{p.id}
                      </td>

                      {/* PLOT NUMBER */}

                      <td className="px-4 py-3">

                        <span className="font-semibold">
                          {p.number || "Unnumbered"}
                        </span>

                        {p.isSuggested && (
                          <span className="block text-[10px] text-amber-700">
                            Temporary
                          </span>
                        )}

                      </td>

                      {/* AREA */}

                      <td className="px-4 py-3">
                        {p.area || "—"}
                      </td>

                      {/* RATE */}

                      <td className="px-4 py-3">
                        {p.rate !== ""
                          ? `₹${Number(
                              p.rate
                            ).toLocaleString("en-IN")}`
                          : "—"}
                      </td>

                      {/* ACTUAL STATUS FROM MYSQL */}

                      <td className="px-4 py-3">

                        <span
                          className="px-3 py-1 rounded-full text-xs capitalize text-white"
                          style={{
                            background:
                              colors[p.status] ||
                              colors.blocked,
                          }}
                        >
                          {p.status}
                        </span>

                      </td>

                      {/* INSPECT BUTTON */}

                      <td className="px-4 py-3">

                        <button
                          className="text-emerald-800 font-semibold"
                          onClick={() =>
                            setFocus(p.id)
                          }
                        >
                          Inspect
                        </button>

                      </td>

                    </tr>
                  ))}

                  {!filteredItems.length && (
                    <tr>

                      <td
                        colSpan={7}
                        className="p-8 text-center text-slate-500"
                      >
                        No matching candidate blocks.
                      </td>

                    </tr>
                  )}

                </tbody>

              </table>

            </div>
          </div>

          {/* ==========================================
              MAP LOCATION AND PLACEMENT
          ========================================== */}

          <div className="panel p-5 mt-5 space-y-4">

            <div>

              <h2 className="font-bold text-lg">
                Map Location & Placement
              </h2>

              <p className="text-sm text-slate-500 mt-1">
                Position the complete CAD drawing on
                geographic coordinates. This is
                demonstration placement, not a verified
                survey.
              </p>

            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">

              {[
                [
                  "Latitude",
                  lat,
                  setLat,
                ],
                [
                  "Longitude",
                  lng,
                  setLng,
                ],
                [
                  "Rotation °",
                  rotation,
                  setRotation,
                ],
                [
                  "Longest Side (m)",
                  span,
                  setSpan,
                ],
              ].map(
                ([label, value, setter]) => (
                  <label
                    key={label}
                    className="text-sm font-medium"
                  >

                    {label}

                    <input
                      type="number"
                      step="any"
                      className="input mt-2"
                      value={value}
                      disabled={
                        busy ||
                        inventoryLocked
                      }
                      onChange={(e) =>
                        setter(e.target.value)
                      }
                    />

                  </label>
                )
              )}

            </div>

            {/* DUPLICATE NUMBER WARNING */}

            {duplicateNumbers.length > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-800">

                Duplicate plot numbers:{" "}

                {duplicateNumbers.join(", ")}

              </div>
            )}

            {/* SAVE SUMMARY */}

            <div className="bg-slate-50 border rounded-xl p-4">

              <div className="grid sm:grid-cols-3 gap-3">

                <div>

                  <p className="text-xs text-slate-500">
                    Selected Blocks
                  </p>

                  <p className="font-bold text-xl">
                    {chosen.length}
                  </p>

                </div>

                <div>

                  <p className="text-xs text-slate-500">
                    Selected Without Numbers
                  </p>

                  <p className="font-bold text-xl">
                    {
                      chosen.filter(
                        (p) => !p.number
                      ).length
                    }
                  </p>

                </div>

                <div>

                  <p className="text-xs text-slate-500">
                    Temporary Numbers
                  </p>

                  <p className="font-bold text-xl">
                    {
                      chosen.filter(
                        (p) =>
                          /^TEMP-/i.test(
                            p.number
                          )
                      ).length
                    }
                  </p>

                </div>

              </div>
            </div>

            {/* ==========================================
                VALIDATE AND SAVE BUTTONS
            ========================================== */}

            <div className="flex flex-wrap gap-3">

              <button
                disabled={
                  busy ||
                  inventoryLocked
                }
                className={`${buttonClass} border border-emerald-800 text-emerald-800`}
                onClick={() => {
                  if (validateLayout()) {
                    toast.success(
                      "Basic layout data validation passed. Survey geometry and legal plot numbers still require review."
                    );
                  }
                }}
              >
                Validate Layout
              </button>

              <button
                disabled={
                  busy ||
                  !chosen.length ||
                  inventoryLocked ||
                  duplicateNumbers.length > 0 ||
                  String(report.ventureId) !==
                    String(venture)
                }
                onClick={save}
                className={`${buttonClass} bg-emerald-900 text-white`}
              >
                {busy
                  ? "Saving Layout..."
                  : "Save Reviewed Plots as Draft"}
              </button>

            </div>

            {/* SUCCESS MESSAGE */}

            {saved && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5">

                <h3 className="font-bold text-emerald-900">
                  Layout Saved Successfully
                </h3>

                <p className="text-sm text-emerald-800 mt-2">
                  Saved {saved.count} plots
                  in layout #{saved.layoutId}.
                </p>

                <p className="text-xs text-emerald-700 mt-2">
                  Open Layout & CAD to submit and
                  publish the layout. Then approve
                  and publish the venture.
                </p>

              </div>
            )}

          </div>
        </>
      )}
    </>
  );
}