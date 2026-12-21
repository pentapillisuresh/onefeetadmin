import React, {
  useRef,
  useState,
} from 'react';

import {
  Building2,
  Eye,
  Edit3,
  Plus,
  RefreshCcw,
  ShieldCheck,
} from 'lucide-react';

import api, {
  message,
} from '../api.js';

import {
  toast,
} from 'sonner';

import {
  Status,
  Button,
  Field,
  ErrorBox,
  Loading,
  Modal,
  useFetch,
  act,
  Header,
  Table,
  SearchField,
  human,
} from '../components/ui.jsx';

// ============================================
// DEFAULT COMPANY FORM
// ============================================

const blank = {
  companyName: '',
  email: '',
  phone: '',
  website: '',
  registrationNo: '',
  address: '',

  status: 'pending',
  notes: '',

  createAccount: false,
  contactName: '',
  password: '',
  confirmPassword: '',
};

// ============================================
// ADD COMPANY FORM COMPONENT
// ============================================

function CompanyForm({
  onClose,
  onCreated,
}) {
  const [form, setForm] = useState({
    ...blank,
  });

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState('');

  const submitting = useRef(false);

  // Update individual form fields.

  const edit = (key, value) => {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  // Prevent closing while saving.

  const close = () => {
    if (!submitting.current) {
      onClose();
    }
  };

  // ==========================================
  // CREATE COMPANY API
  // ==========================================

  async function submit(event) {
    event.preventDefault();

    if (submitting.current) return;

    setError('');

    if (
      !form.companyName.trim() ||
      !form.email.trim()
    ) {
      setError(
        'Company name and email are required.'
      );

      return;
    }

    // Validate optional company login.

    if (
      form.createAccount &&
      (
        form.password !== form.confirmPassword ||
        form.password.length < 10 ||
        new TextEncoder().encode(form.password).length > 72
      )
    ) {
      setError(
        'Use a password of at least 10 characters and at most 72 bytes, and confirm it correctly.'
      );

      return;
    }

    const {
      confirmPassword,
      password,
      contactName,
      ...fields
    } = form;

    const body = {
      ...fields,

      ...(form.createAccount
        ? {
            password,
            contactName: contactName.trim(),
          }
        : {}),
    };

    submitting.current = true;

    setBusy(true);

    try {
      const result = await api.post(
        '/manage/companies',
        body
      );

      toast.success(
        result.data.message ||
          'Company created successfully'
      );

      onCreated(result.data);

    } catch (e) {
      setError(message(e));

    } finally {
      submitting.current = false;

      setBusy(false);
    }
  }

  // ==========================================
  // REUSABLE INPUT FIELD
  // ==========================================

  function input(
    key,
    label,
    options = {}
  ) {
    return (
      <Field label={label}>
        <input
          className="input"
          {...options}
          value={form[key]}
          onChange={(e) =>
            edit(key, e.target.value)
          }
        />
      </Field>
    );
  }

  // ==========================================
  // ADD COMPANY POPUP
  // ==========================================

  return (
    <Modal
      title="Add developer company"
      wide
      onClose={close}
    >
      <form
        onSubmit={submit}
        className="space-y-5"
      >

        {/* Header information */}

        <div
          className="
            flex gap-3 items-start
            rounded-xl
            border border-emerald-100
            bg-emerald-50
            p-4 text-emerald-900
          "
        >
          <Building2
            size={22}
            className="shrink-0"
          />

          <p className="text-sm">
            Register a developer directly in
            1Feet. Approved companies can be
            selected when creating ventures.
          </p>
        </div>

        <fieldset
          disabled={busy}
          className="space-y-4"
        >

          {/* Company details */}

          <div className="grid sm:grid-cols-2 gap-4">

            {input(
              'companyName',
              'Company name *',
              {
                required: true,
                maxLength: 200,
                placeholder: 'Developer / company name',
              }
            )}

            {input(
              'registrationNo',
              'Registration number',
              {
                maxLength: 100,
              }
            )}

            {input(
              'email',
              'Company email *',
              {
                required: true,
                type: 'email',
                maxLength: 190,
                autoComplete: 'email',
              }
            )}

            {input(
              'phone',
              'Contact number',
              {
                type: 'tel',
                maxLength: 35,
                autoComplete: 'tel',
              }
            )}

            <div className="sm:col-span-2">

              {input(
                'website',
                'Website',
                {
                  type: 'url',
                  maxLength: 255,
                  placeholder: 'https://example.com',
                }
              )}

            </div>

            <div className="sm:col-span-2">

              <Field label="Registered address">

                <textarea
                  className="input min-h-20"
                  maxLength={4000}
                  value={form.address}
                  onChange={(e) =>
                    edit(
                      'address',
                      e.target.value
                    )
                  }
                />

              </Field>

            </div>

          </div>

          {/* Company approval */}

          <div
            className="
              rounded-xl
              border border-slate-200
              p-4 space-y-3
            "
          >

            <div
              className="
                flex items-center gap-2
                font-bold
              "
            >
              <ShieldCheck size={18} />

              Company approval
            </div>

            <Field label="Initial status">

              <select
                className="input"
                value={form.status}
                onChange={(e) =>
                  edit(
                    'status',
                    e.target.value
                  )
                }
              >

                <option value="pending">
                  Pending review
                </option>

                <option value="approved">
                  Approved
                </option>

              </select>

            </Field>

            <p className="text-xs text-slate-500">

              {
                form.status === 'approved'
                  ? 'Only approve a company after verifying its details.'
                  : 'Review and approve this company before adding or publishing its ventures.'
              }

            </p>

            <Field label="Review notes (optional)">

              <textarea
                className="input min-h-16"
                maxLength={2000}
                value={form.notes}
                onChange={(e) =>
                  edit(
                    'notes',
                    e.target.value
                  )
                }
              />

            </Field>

          </div>

          {/* Optional developer account */}

          <div
            className="
              rounded-xl
              border border-slate-200
              p-4 space-y-4
            "
          >

            <label
              className="
                flex gap-3 items-start
                cursor-pointer
              "
            >

              <input
                className="
                  mt-1 accent-emerald-700
                "
                type="checkbox"
                checked={form.createAccount}
                onChange={(e) => {
                  edit(
                    'createAccount',
                    e.target.checked
                  );

                  if (!e.target.checked) {
                    edit('password', '');
                    edit('confirmPassword', '');
                    edit('contactName', '');
                  }
                }}
              />

              <span>

                <span
                  className="
                    block font-semibold
                    text-sm
                  "
                >
                  Create a company login account
                </span>

                <span
                  className="
                    block text-xs
                    text-slate-500 mt-1
                  "
                >
                  Optional. Allow the developer
                  to sign in using the company
                  email. Leave unchecked if
                  Super Admin will manage all
                  ventures.
                </span>

              </span>

            </label>

            {form.createAccount && (

              <div className="grid sm:grid-cols-2 gap-4">

                <div className="sm:col-span-2">

                  {input(
                    'contactName',
                    'Contact person *',
                    {
                      required: true,
                      maxLength: 160,
                    }
                  )}

                </div>

                {input(
                  'password',
                  'Password *',
                  {
                    type: 'password',
                    required: true,
                    minLength: 10,
                    maxLength: 72,
                    autoComplete: 'new-password',
                  }
                )}

                {input(
                  'confirmPassword',
                  'Confirm password *',
                  {
                    type: 'password',
                    required: true,
                    minLength: 10,
                    maxLength: 72,
                    autoComplete: 'new-password',
                  }
                )}

                <p
                  className="
                    sm:col-span-2 text-xs
                    text-slate-500
                  "
                >
                  Use a unique password and
                  share it securely with the
                  developer. No credentials
                  are sent automatically.
                </p>

              </div>

            )}

          </div>

        </fieldset>

        {/* API error message */}

        {error && (

          <div
            role="alert"
            className="
              rounded-xl
              bg-rose-50
              text-rose-700
              p-3 text-sm
            "
          >
            {error}
          </div>

        )}

        {/* Footer buttons */}

        <div
          className="
            flex flex-wrap justify-end
            gap-2 border-t
            border-slate-100 pt-4
          "
        >

          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={close}
          >
            Cancel
          </Button>

          <Button
            type="submit"
            loading={busy}
            disabled={busy}
          >
            <Plus size={16} />

            Create company
          </Button>

        </div>

      </form>

    </Modal>
  );
}

// ============================================
// MAIN COMPANIES PAGE
// ============================================

export default function Companies() {

  const q = useFetch(
    '/manage/companies'
  );

  const [search, setSearch] = useState('');

  const [view, setView] = useState(null);

  const [review, setReview] = useState(null);

  const [creating, setCreating] =
    useState(false);

  const [busy, setBusy] = useState(false);

  const [notes, setNotes] = useState('');

  // ==========================================
  // SEARCH COMPANIES
  // ==========================================

  const filtered = (
    q.data?.data || []
  ).filter((company) =>
    [
      company.name,
      company.email,
      company.phone,
      company.registration_no,
    ].some((value) =>
      String(value || '')
        .toLowerCase()
        .includes(search.toLowerCase())
    )
  );

  // ==========================================
  // UPDATE COMPANY APPROVAL STATUS
  // ==========================================

  async function save(status) {

    setBusy(true);

    const ok = await act(
      api.patch(
        `/manage/companies/${review.id}/review`,
        {
          status,
          notes,
        }
      ),
      'Company review saved'
    );

    setBusy(false);

    if (ok) {

      setReview(null);

      setNotes('');

      q.refresh();
    }
  }

  // ==========================================
  // VIEW COMPANY DETAILS
  // ==========================================

  async function openCompany(companyId) {

    try {

      const result = await api.get(
        `/manage/companies/${companyId}`
      );

      setView(result.data);

    } catch (e) {

      toast.error(message(e));

    }
  }

  // ==========================================
  // PAGE UI
  // ==========================================

  return (

    <>

      {/* Page header */}

      <Header

        title="Developer companies"

        subtitle="Register developers, review applications, verify companies and control access."

        action={

          <div className="flex flex-wrap gap-2">

            <Button
              variant="outline"
              onClick={q.refresh}
            >
              <RefreshCcw size={15} />

              Refresh
            </Button>

            <Button
              onClick={() =>
                setCreating(true)
              }
            >
              <Plus size={16} />

              Add company
            </Button>

          </div>

        }

      />

      {/* Search and company count */}

      <div
        className="
          flex gap-3 flex-wrap mb-5
        "
      >

        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Search companies..."
        />

        <div
          className="
            px-4 py-2.5 bg-white
            border border-slate-200
            rounded-xl text-sm
            text-slate-500
          "
        >
          {filtered.length} companies
        </div>

      </div>

      {/* Company inventory table */}

      {q.loading ? (

        <Loading />

      ) : q.error ? (

        <ErrorBox
          error={q.error}
          retry={q.refresh}
        />

      ) : (

        <Table

          headers={[
            'Company',
            'Registration',
            'Contact',
            'Ventures',
            'Status',
            'Actions',
          ]}

          rows={filtered.map((company) => (

            <tr key={company.id}>

              {/* Company name */}

              <td className="td">

                <div className="font-bold text-ink">

                  {company.name}

                </div>

                <div
                  className="
                    text-xs text-slate-400 mt-1
                  "
                >
                  ID #{company.id}
                </div>

              </td>

              {/* Registration */}

              <td className="td">

                {company.registration_no || '—'}

              </td>

              {/* Email and mobile */}

              <td className="td">

                <div>

                  {company.email || '—'}

                </div>

                {company.phone && (

                  <div
                    className="
                      text-xs text-slate-500
                    "
                  >
                    {company.phone}
                  </div>

                )}

              </td>

              {/* Company ventures */}

              <td className="td">

                {company.venture_count ?? 0}

              </td>

              {/* Company approval status */}

              <td className="td">

                <Status
                  value={company.status}
                />

              </td>

              {/* Actions */}

              <td className="td">

                <div className="flex gap-2">

                  <Button

                    variant="outline"

                    onClick={() =>
                      openCompany(company.id)
                    }

                  >
                    <Eye size={14} />

                    View

                  </Button>

                  <Button

                    variant="light"

                    onClick={() => {

                      setReview(company);

                      setNotes(
                        company.review_notes || ''
                      );

                    }}

                  >
                    <Edit3 size={14} />

                    Review

                  </Button>

                </div>

              </td>

            </tr>

          ))}

          empty="No companies registered"

        />

      )}

      {/* =====================================
          ADD COMPANY MODAL
      ====================================== */}

      {creating && (

        <CompanyForm

          onClose={() =>
            setCreating(false)
          }

          onCreated={() => {

            setCreating(false);

            setSearch('');

            q.refresh();

          }}

        />

      )}

      {/* =====================================
          VIEW COMPANY DETAILS MODAL
      ====================================== */}

      {view && (

        <Modal

          title="Company details"

          onClose={() =>
            setView(null)
          }

        >

          <div className="space-y-3">

            {Object.entries(view.data || {})

              .filter(
                ([key]) =>
                  !['password_hash'].includes(key)
              )

              .map(([key, value]) => (

                <div

                  key={key}

                  className="
                    flex justify-between
                    gap-5 border-b
                    border-slate-100
                    py-2 text-sm
                  "

                >

                  <span
                    className="
                      text-slate-500 capitalize
                    "
                  >

                    {human(key)}

                  </span>

                  <span
                    className="
                      font-medium
                      text-right break-all
                    "
                  >

                    {
                      value === null
                        ? '—'
                        : typeof value === 'object'
                        ? JSON.stringify(value)
                        : String(value)
                    }

                  </span>

                </div>

              ))}

            {/* Company's projects */}

            <h4 className="font-bold mt-5">

              Company ventures (
              {view.ventures?.length || 0}
              )

            </h4>

            {view.ventures?.map((venture) => (

              <div

                key={venture.id}

                className="
                  flex justify-between
                  text-sm p-3
                  bg-slate-50 rounded-lg
                "

              >

                {venture.name}

                <Status
                  value={
                    venture.submission_status
                  }
                />

              </div>

            ))}

          </div>

        </Modal>

      )}

      {/* =====================================
          REVIEW COMPANY MODAL
      ====================================== */}

      {review && (

        <Modal

          title={`Review ${review.name}`}

          onClose={() => {

            if (!busy) {

              setReview(null);

            }

          }}

        >

          <p
            className="
              text-sm text-slate-500 mb-4
            "
          >
            Changes to company access are
            saved immediately and audited
            by the backend.
          </p>

          <Field label="Review notes">

            <textarea

              className="input min-h-24"

              value={notes}

              onChange={(e) =>
                setNotes(e.target.value)
              }

              placeholder="Reason or notes"

            />

          </Field>

          <div
            className="
              grid grid-cols-2 gap-2 mt-5
            "
          >

            {[
              'approved',
              'pending',
              'rejected',
              'suspended',
            ].map((status) => (

              <Button

                key={status}

                variant={
                  status === 'approved'
                    ? 'primary'
                    : 'outline'
                }

                disabled={busy}

                onClick={() =>
                  save(status)
                }

              >

                {human(status)}

              </Button>

            ))}

          </div>

        </Modal>

      )}

    </>

  );
}