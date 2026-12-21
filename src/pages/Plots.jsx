import React, {
  useState,
  useEffect,
} from "react";

import { useLocation } from "react-router-dom";

import {
  Plus,
  RefreshCcw,
  Edit3,
} from "lucide-react";

import api, { message } from "../api.js";

import { toast } from "sonner";

import {
  Status,
  Button,
  Field,
  Empty,
  ErrorBox,
  Loading,
  Modal,
  useFetch,
  act,
  Header,
  Table,
  SearchField,
  money,
  human,
} from "../components/ui.jsx";

// ==========================================
// PLOT STATUS OPTIONS
// ==========================================

const STATUS_OPTIONS = [
  "available",
  "held",
  "booked",
  "sold",
  "blocked",
];

// ==========================================
// INITIAL FORM
// ==========================================

const initialForm = {
  plotNumber: "",
  areaSqYards: "",
  facing: "",
  pricePerSqYard: "",
  totalPrice: "",
  status: "available",
  layoutVersionId: "",
};

// ==========================================
// PLOTS INVENTORY PAGE
// ==========================================

export default function Plots() {
  const location = useLocation();

  const param = new URLSearchParams(
    location.search
  ).get("venture");

  // ==========================================
  // PAGE STATES
  // ==========================================

  const [venture, setVenture] = useState(
    param || ""
  );

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");

  const [edit, setEdit] = useState(undefined);

  const [statusModal, setStatusModal] =
    useState(null);

  const [reason, setReason] = useState("");

  const [nextStatus, setNextStatus] =
    useState("available");

  const [confirmSale, setConfirmSale] =
    useState(false);

  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState(initialForm);

  // ==========================================
  // FETCH VENTURES
  // ==========================================

  const ventures = useFetch(
    "/manage/ventures?limit=100"
  );

  // ==========================================
  // FETCH PLOT INVENTORY
  // ==========================================

  const q = useFetch(
    venture
      ? `/manage/ventures/${venture}/plots`
      : ""
  );

  // ==========================================
  // SEARCH AND STATUS FILTER
  // ==========================================

  const filtered = (q.data?.data || []).filter(
    (p) =>
      (!status || p.status === status) &&
      (
        !search ||
        String(p.plot_number)
          .toLowerCase()
          .includes(search.trim().toLowerCase())
      )
  );

  // ==========================================
  // POPULATE EDIT FORM
  // ==========================================

  useEffect(() => {
    setForm(
      edit
        ? {
            plotNumber: edit.plot_number,

            areaSqYards:
              edit.area_sq_yards ?? "",

            facing:
              edit.facing ?? "",

            pricePerSqYard:
              edit.price_per_sq_yard ?? "",

            totalPrice:
              edit.total_price ?? "",

            status:
              edit.status,

            layoutVersionId:
              edit.layout_version_id ?? "",
          }
        : { ...initialForm }
    );
  }, [edit]);

  // ==========================================
  // UPDATE FORM FIELD
  // ==========================================

  function update(key, value) {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  // ==========================================
  // ADD OR EDIT PLOT DETAILS
  // ==========================================

  async function savePlot(e) {
    e.preventDefault();

    if (busy) return;

    if (!venture) {
      toast.error("Please select a venture");
      return;
    }

    setBusy(true);

    try {
      const body = {
        ...form,

        areaSqYards:
          form.areaSqYards === ""
            ? null
            : Number(form.areaSqYards),

        pricePerSqYard:
          form.pricePerSqYard === ""
            ? null
            : Number(form.pricePerSqYard),

        totalPrice:
          form.totalPrice === ""
            ? null
            : Number(form.totalPrice),
      };

      if (!edit && body.layoutVersionId) {
        body.layoutVersionId = Number(
          body.layoutVersionId
        );
      } else {
        delete body.layoutVersionId;
      }

      // Existing plot availability is updated
      // through the dedicated status API.

      if (edit) {
        delete body.status;
      }

      const ok = await act(
        edit
          ? api.patch(
              `/manage/plots/${edit.id}`,
              body
            )
          : api.post(
              `/manage/ventures/${venture}/plots`,
              body
            )
      );

      if (ok) {
        setEdit(undefined);

        await q.refresh();
      }

    } catch (error) {
      toast.error(message(error));

    } finally {
      setBusy(false);
    }
  }

  // ==========================================
  // OPEN STATUS MODAL
  // ==========================================

  function openStatusModal(plot) {
    if (busy) return;

    setStatusModal(plot);

    setNextStatus(
      STATUS_OPTIONS.includes(plot.status)
        ? plot.status
        : "available"
    );

    // Reset previous modal values.

    setReason("");
    setConfirmSale(false);
  }

  // ==========================================
  // CLOSE STATUS MODAL
  // ==========================================

  function closeStatusModal() {
    if (busy) return;

    setStatusModal(null);
    setReason("");
    setConfirmSale(false);
  }

  // ==========================================
  // CHANGE PLOT AVAILABILITY
  // ==========================================

  async function changeStatus() {
    if (busy || !statusModal) {
      return;
    }

    const plotId = statusModal.id;

    const plotNumber =
      statusModal.plot_number;

    const requestedStatus = nextStatus;

    // Validate selected status.

    if (!STATUS_OPTIONS.includes(requestedStatus)) {
      toast.error("Please select a valid status");
      return;
    }

    // Validate change reason.

    if (reason.trim().length < 3) {
      toast.error(
        "Enter a valid reason for changing the status"
      );
      return;
    }

    // Avoid unnecessary status updates.

    if (requestedStatus === statusModal.status) {
      toast.info(
        `Plot ${plotNumber} is already ${human(requestedStatus)}`
      );

      return;
    }

    setBusy(true);

    try {
      // ==========================================
      // UPDATE STATUS IN MYSQL THROUGH BACKEND
      // ==========================================

      const response = await api.patch(
        `/manage/plots/${plotId}/status`,
        {
          status: requestedStatus,

          reason: reason.trim(),

          confirmedSale: confirmSale,
        }
      );

      const data = response.data;

      // ==========================================
      // VERIFY BACKEND RESPONSE
      // ==========================================

      if (
        String(data?.id) !== String(plotId) ||
        data?.status !== requestedStatus
      ) {
        await q.refresh();

        throw new Error(
          "Unexpected status API response. Verify the current plot status and backend response."
        );
      }

      // ==========================================
      // IMMEDIATELY UPDATE INVENTORY TABLE
      // ==========================================

      q.setData((previous) => {
        if (!previous) return previous;

        return {
          ...previous,

          data: (previous.data || []).map(
            (plot) =>
              String(plot.id) === String(plotId)
                ? {
                    ...plot,
                    status: data.status,
                  }
                : plot
          ),
        };
      });

      // ==========================================
      // RESET FILTER AND CLOSE MODAL
      // ==========================================

      setStatus("");

      setStatusModal(null);

      setReason("");

      setConfirmSale(false);

      // ==========================================
      // SUCCESS MESSAGE
      // ==========================================

      toast.success(
        `Plot ${plotNumber} is now ${human(data.status)}`
      );

      // ==========================================
      // REFRESH ACTUAL MYSQL INVENTORY
      // ==========================================

      await q.refresh();

    } catch (error) {
      console.error(
        "Plot status update failed:",
        error.response?.status,
        message(error)
      );

      toast.error(
        message(error) ||
        "Unable to update plot status"
      );

    } finally {
      setBusy(false);
    }
  }

  // ==========================================
  // PAGE UI
  // ==========================================

  return (
    <>
      {/* PAGE HEADER */}

      <Header
        title="Plot inventory"
        subtitle="Edit plot details, update status and maintain accurate availability."
        action={
          venture && (
            <Button
              disabled={busy}
              onClick={() => setEdit(null)}
            >
              <Plus size={15} />

              Add plot
            </Button>
          )
        }
      />

      {/* VENTURE, SEARCH AND STATUS FILTER */}

      <div className="flex flex-wrap gap-3 mb-5">

        {/* SELECT VENTURE */}

        <select
          className="input sm:w-[260px]"
          value={venture}
          disabled={busy}
          onChange={(e) => {
            setVenture(e.target.value);
            setStatus("");
            setSearch("");
          }}
        >
          <option value="">
            Select venture
          </option>

          {(ventures.data?.data || []).map(
            (v) => (
              <option
                key={v.id}
                value={v.id}
              >
                {v.name}
              </option>
            )
          )}
        </select>

        {/* SEARCH */}

        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Plot number..."
        />

        {/* STATUS FILTER */}

        <select
          value={status}
          onChange={(e) =>
            setStatus(e.target.value)
          }
          className="input sm:w-[165px]"
        >
          <option value="">
            All statuses
          </option>

          {STATUS_OPTIONS.map((s) => (
            <option
              key={s}
              value={s}
            >
              {human(s)}
            </option>
          ))}
        </select>

        {/* REFRESH INVENTORY */}

        {venture && (
          <Button
            variant="outline"
            disabled={busy || q.loading}
            onClick={q.refresh}
          >
            <RefreshCcw size={15} />
          </Button>
        )}
      </div>

      {/* PLOT INVENTORY TABLE */}

      {!venture ? (
        <div className="panel">
          <Empty
            title="Select a venture"
            description="Choose a venture to load its real plot inventory from MySQL."
          />
        </div>

      ) : q.loading ? (
        <Loading />

      ) : q.error ? (
        <ErrorBox
          error={q.error}
          retry={q.refresh}
        />

      ) : (
        <Table
          headers={[
            "Plot",
            "Area (sq yd)",
            "Facing",
            "Rate",
            "Total price",
            "Availability",
            "Actions",
          ]}
          rows={filtered.map((p) => (
            <tr key={p.id}>

              {/* PLOT NUMBER */}

              <td className="td font-bold">
                {p.plot_number}
              </td>

              {/* AREA */}

              <td className="td">
                {p.area_sq_yards ?? "—"}
              </td>

              {/* FACING */}

              <td className="td">
                {p.facing || "—"}
              </td>

              {/* PRICE PER SQ YARD */}

              <td className="td">
                {money(p.price_per_sq_yard)}
              </td>

              {/* TOTAL PRICE */}

              <td className="td font-semibold">
                {money(p.total_price)}
              </td>

              {/* ACTUAL DATABASE STATUS */}

              <td className="td">
                <Status value={p.status} />
              </td>

              {/* ACTION BUTTONS */}

              <td className="td">
                <div className="flex gap-2">

                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => setEdit(p)}
                  >
                    <Edit3 size={14} />

                    Edit
                  </Button>

                  <Button
                    variant="light"
                    disabled={busy}
                    onClick={() =>
                      openStatusModal(p)
                    }
                  >
                    Status
                  </Button>

                </div>
              </td>
            </tr>
          ))}
          empty="No matching plots"
        />
      )}

      {/* ==========================================
          ADD / EDIT PLOT MODAL
      ========================================== */}

      {edit !== undefined && (
        <Modal
          title={
            edit ? "Edit plot" : "Add plot"
          }
          onClose={() => {
            if (!busy) {
              setEdit(undefined);
            }
          }}
        >
          <form
            onSubmit={savePlot}
            className="grid grid-cols-2 gap-4"
          >
            {[
              [
                "plotNumber",
                "Plot number",
              ],
              [
                "areaSqYards",
                "Area (sq yd)",
              ],
              [
                "facing",
                "Facing",
              ],
              [
                "pricePerSqYard",
                "Rate (₹/sq yd)",
              ],
              [
                "totalPrice",
                "Total price (₹)",
              ],
            ].map(([key, label]) => (
              <Field
                key={key}
                label={label}
              >
                <input
                  className="input"

                  required={
                    key === "plotNumber"
                  }

                  value={form[key] ?? ""}

                  disabled={busy}

                  onChange={(e) =>
                    update(
                      key,
                      e.target.value
                    )
                  }

                  type={
                    [
                      "areaSqYards",
                      "pricePerSqYard",
                      "totalPrice",
                    ].includes(key)
                      ? "number"
                      : "text"
                  }

                  step="any"
                />
              </Field>
            ))}

            {/* LAYOUT VERSION */}

            {!edit && (
              <Field label="Layout version ID (optional)">
                <input
                  className="input"
                  type="number"

                  value={form.layoutVersionId}

                  disabled={busy}

                  onChange={(e) =>
                    update(
                      "layoutVersionId",
                      e.target.value
                    )
                  }
                />
              </Field>
            )}

            {/* INITIAL STATUS FOR NEW PLOTS */}

            {!edit && (
              <Field label="Plot availability">
                <select
                  className="input"
                  value={form.status}
                  disabled={busy}
                  onChange={(e) =>
                    update(
                      "status",
                      e.target.value
                    )
                  }
                >
                  <option value="available">
                    Available
                  </option>

                  <option value="blocked">
                    Blocked
                  </option>
                </select>
              </Field>
            )}

            {/* CURRENT STATUS FOR EXISTING PLOTS */}

            {edit && (
              <div className="col-span-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div className="flex items-center justify-between">

                  <span className="text-sm text-slate-600">
                    Current availability
                  </span>

                  <Status
                    value={edit.status}
                  />

                </div>

                <p className="text-xs text-slate-500 mt-2">
                  Use the Status action in the
                  inventory table to change plot
                  availability.
                </p>
              </div>
            )}

            {/* FORM ACTIONS */}

            <div className="col-span-2 flex justify-end gap-2">

              <Button
                variant="outline"
                type="button"
                disabled={busy}
                onClick={() =>
                  setEdit(undefined)
                }
              >
                Cancel
              </Button>

              <Button
                type="submit"
                loading={busy}
                disabled={busy}
              >
                Save plot
              </Button>

            </div>
          </form>
        </Modal>
      )}

      {/* ==========================================
          CHANGE STATUS MODAL
      ========================================== */}

      {statusModal && (
        <Modal
          title={`Change Plot ${statusModal.plot_number} status`}
          onClose={closeStatusModal}
        >
          <div className="space-y-4">

            {/* CURRENT STATUS */}

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">

              <div className="flex items-center justify-between">

                <div>
                  <p className="text-xs text-slate-500">
                    Plot Number
                  </p>

                  <h3 className="text-xl font-bold text-slate-900 mt-1">
                    {statusModal.plot_number}
                  </h3>
                </div>

                <div className="text-right">

                  <p className="text-xs text-slate-500 mb-2">
                    Current status
                  </p>

                  <Status
                    value={statusModal.status}
                  />

                </div>
              </div>

            </div>

            {/* NEW STATUS */}

            <Field label="New status">
              <select
                className="input"

                value={nextStatus}

                disabled={busy}

                onChange={(e) => {
                  setNextStatus(e.target.value);

                  setConfirmSale(false);
                }}
              >
                {STATUS_OPTIONS.map((s) => (
                  <option
                    key={s}
                    value={s}
                  >
                    {human(s)}
                  </option>
                ))}
              </select>
            </Field>

            {/* NEW STATUS PREVIEW */}

            {nextStatus !== statusModal.status && (
              <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3 flex items-center justify-between gap-3">

                <span className="text-xs font-medium text-emerald-900">
                  New availability
                </span>

                <div className="flex items-center gap-2">

                  <Status
                    value={statusModal.status}
                  />

                  <span className="text-slate-400">
                    →
                  </span>

                  <Status
                    value={nextStatus}
                  />

                </div>

              </div>
            )}

            {/* STATUS CHANGE REASON */}

            <Field label="Reason (required)">
              <textarea
                className="input min-h-24"

                value={reason}

                disabled={busy}

                onChange={(e) =>
                  setReason(e.target.value)
                }

                placeholder={
                  nextStatus === "available"
                    ? "Example: Plot released for sale"
                    : "Describe why this status is changing"
                }
              />
            </Field>

            {/* SALE CONFIRMATION */}

            {nextStatus === "sold" && (
              <label className="flex items-center gap-2 text-sm text-slate-600">

                <input
                  type="checkbox"

                  checked={confirmSale}

                  disabled={busy}

                  onChange={(e) =>
                    setConfirmSale(
                      e.target.checked
                    )
                  }
                />

                I confirm the sale is verified.

              </label>
            )}

            {/* SAVE STATUS ACTIONS */}

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">

              <Button
                variant="outline"
                disabled={busy}
                onClick={closeStatusModal}
              >
                Cancel
              </Button>

              <Button
                disabled={
                  busy ||
                  reason.trim().length < 3 ||
                  nextStatus === statusModal.status
                }

                loading={busy}

                onClick={changeStatus}
              >
                {busy
                  ? "Updating..."
                  : "Save status"}
              </Button>

            </div>

          </div>
        </Modal>
      )}
    </>
  );
}