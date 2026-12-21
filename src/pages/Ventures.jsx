import React, {
  useState
} from 'react';

import {
  useNavigate
} from 'react-router-dom';

import {
  Plus,
  RefreshCcw,
  Eye,
  Edit3
} from 'lucide-react';

import api from '../api.js';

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
  num,
  human
} from '../components/ui.jsx';

import {
  CategoryManager,
  CategorySelect
} from '../components/PropertyCategories.jsx';


// ==========================================
// DEFAULT VENTURE FORM
// ==========================================

const blankVenture = {

  category: '',
  name: '',
  description: '',
  companyId: '',
  state: '',
  district: '',
  city: '',
  locality: '',
  address: '',
  latitude: '',
  longitude: '',
  areaAcres: '',
  startingPrice: '',
  approvalType: '',
  approvalNumber: '',
  reraNumber: '',
  amenities: ''

};


const ventureFields = [

  ['name', 'Venture name'],

  ['state', 'State'],

  ['district', 'District'],

  ['city', 'City'],

  ['locality', 'Locality'],

  ['address', 'Address'],

  ['latitude', 'Latitude'],

  ['longitude', 'Longitude'],

  ['areaAcres', 'Area (acres)'],

  ['startingPrice', 'Starting price (₹)'],

  ['approvalType', 'Approval type'],

  ['approvalNumber', 'Approval number'],

  ['reraNumber', 'RERA number']

];


// ==========================================
// VENTURE FORM
// ==========================================

function VentureForm({
  initial,
  companies,
  onSave,
  onClose,
  busy,
  categories
}) {

  const [f, setF] = useState({

    ...blankVenture,

    ...(initial || {}),

    areaAcres:
      initial?.area_acres ?? '',

    startingPrice:
      initial?.starting_price ?? '',

    approvalType:
      initial?.approval_type ?? '',

    approvalNumber:
      initial?.approval_number ?? '',

    reraNumber:
      initial?.rera_number ?? '',

    amenities:

      Array.isArray(initial?.amenities)

        ? initial.amenities.join(', ')

        : typeof initial?.amenities === 'string'

          ? (() => {

              try {

                const parsed = JSON.parse(
                  initial.amenities
                );

                return Array.isArray(parsed)

                  ? parsed.join(', ')

                  : initial.amenities;

              } catch {

                return initial.amenities;

              }

            })()

          : ''

  });


  function edit(k, v) {

    setF(p => ({

      ...p,

      [k]: v

    }));

  }


  function submit(e) {

    e.preventDefault();


    const b = {

      ...f,

      latitude:
        f.latitude === ''
          ? null
          : Number(f.latitude),

      longitude:
        f.longitude === ''
          ? null
          : Number(f.longitude),

      areaAcres:
        f.areaAcres === ''
          ? null
          : Number(f.areaAcres),

      startingPrice:
        f.startingPrice === ''
          ? null
          : Number(f.startingPrice),

      amenities:
        f.amenities
          .split(',')
          .map(x => x.trim())
          .filter(Boolean)

    };


    onSave(b);

  }


  return (

    <form
      onSubmit={submit}
      className="space-y-5"
    >


      {/* Company selection */}

      {!initial && (

        <Field label="Developer company *">

          <select

            required

            className="input"

            value={f.companyId}

            onChange={
              e => edit('companyId', e.target.value)
            }

          >

            <option value="">
              Select company
            </option>


            {companies

              .filter(c => c.status === 'approved')

              .map(c => (

                <option
                  value={c.id}
                  key={c.id}
                >
                  {c.name}
                </option>

              ))

            }

          </select>

        </Field>

      )}


      {/* Dynamic category selection */}

      <Field label="Property category *">

        <CategorySelect

          categories={categories}

          value={f.category}

          onChange={
            v => edit('category', v)
          }

          disabled={busy}

        />

      </Field>


      {/* Venture information */}

      <div className="grid sm:grid-cols-2 gap-4">

        {ventureFields.map(([k, label]) => (

          <Field

            key={k}

            label={
              `${label}${k === 'name' ? ' *' : ''}`
            }

          >

            <input

              required={k === 'name'}

              className="input"

              value={f[k] ?? ''}

              type={

                [

                  'latitude',

                  'longitude',

                  'areaAcres',

                  'startingPrice'

                ].includes(k)

                  ? 'number'

                  : 'text'

              }

              step={
                ['latitude', 'longitude'].includes(k)

                  ? 'any'

                  : undefined
              }

              onChange={
                e => edit(k, e.target.value)
              }

              placeholder={label}

            />

          </Field>

        ))}

      </div>


      <Field label="Amenities (comma-separated)">

        <input

          className="input"

          value={f.amenities}

          onChange={
            e => edit('amenities', e.target.value)
          }

          placeholder="Parks, Electricity, Roads"

        />

      </Field>


      <Field label="Description">

        <textarea

          className="input min-h-24"

          value={f.description ?? ''}

          onChange={
            e => edit('description', e.target.value)
          }

        />

      </Field>


      <div className="flex justify-end gap-2">

        <Button

          type="button"

          variant="outline"

          onClick={onClose}

        >

          Cancel

        </Button>


        <Button

          loading={busy}

          disabled={

            !f.category ||

            categories.loading ||

            !!categories.error

          }

          type="submit"

        >

          {initial
            ? 'Save venture'
            : 'Create venture'}

        </Button>

      </div>

    </form>

  );

}


// ==========================================
// MAIN VENTURES PAGE
// ==========================================

export default function Ventures() {

  const nav = useNavigate();


  const [page, setPage] = useState(1);

  const [search, setSearch] = useState('');

  const [editing, setEditing] = useState(undefined);

  const [busy, setBusy] = useState(false);


  const q = useFetch(
    `/manage/ventures?page=${page}&limit=30`
  );


  const companies = useFetch(
    '/manage/companies'
  );


  const categories = useFetch(
    '/manage/categories'
  );


  // Existing venture search.

  const data = (q.data?.data || []).filter(x =>

    [

      x.name,

      x.company_name,

      x.state,

      x.city,

      x.district

    ].some(s =>

      String(s || '')
        .toLowerCase()
        .includes(search.toLowerCase())

    )

  );


  // Create or update venture.

  async function save(v) {

    setBusy(true);


    const ok = await act(

      editing

        ? api.patch(
            `/manage/ventures/${editing.id}`,
            v
          )

        : api.post(
            '/manage/ventures',
            v
          ),

      editing

        ? 'Venture updated'

        : 'Venture created'

    );


    setBusy(false);


    if (ok) {

      setEditing(undefined);

      q.refresh();

    }

  }


  return (

    <>


      <Header

        title="Ventures"

        subtitle="Every development across your company portfolio."

        action={

          <Button
            onClick={() => setEditing(null)}
          >

            <Plus size={16} />

            Add venture

          </Button>

        }

      />


      {/* NEW CATEGORY MANAGEMENT */}

      <CategoryManager

        categories={categories}

        onSaved={q.refresh}

      />


      {/* Search and refresh */}

      <div className="
        flex flex-wrap items-center gap-3 mb-5
      ">

        <SearchField

          value={search}

          onChange={setSearch}

          placeholder="Search ventures..."

        />


        <Button

          variant="outline"

          onClick={q.refresh}

        >

          <RefreshCcw size={15} />

          Refresh

        </Button>

      </div>


      {/* Venture list */}

      {q.loading ? (

        <Loading />

      ) : q.error ? (

        <ErrorBox

          error={q.error}

          retry={q.refresh}

        />

      ) : (

        <>


          <Table

            headers={[

              'Venture / Developer',

              'Location',

              'Plots',

              'Submission',

              'Visibility',

              'Actions'

            ]}

            rows={data.map(v => (

              <tr key={v.id}>


                <td className="td">

                  <button

                    className="
                      font-bold text-ink
                      hover:text-emerald-700 text-left
                    "

                    onClick={
                      () => nav(`/ventures/${v.id}`)
                    }

                  >

                    {v.name}

                  </button>


                  <div className="text-xs text-slate-400 mt-1">

                    {v.company_name}

                    {' · '}

                    {
                      v.category_name ||
                      human(v.category || 'plot')
                    }

                  </div>

                </td>


                <td className="td">

                  {
                    [v.city, v.state]
                      .filter(Boolean)
                      .join(', ') || '—'
                  }

                </td>


                <td className="td">

                  <span className="font-bold">

                    {num(v.total_plots)}

                  </span>

                  <div className="text-xs text-emerald-700">

                    {num(v.available_plots)} available

                  </div>

                </td>


                <td className="td">

                  <Status
                    value={v.submission_status}
                  />

                </td>


                <td className="td">

                  <Status
                    value={v.publication_status}
                  />

                </td>


                <td className="td">

                  <div className="flex gap-2">

                    <Button

                      variant="outline"

                      onClick={
                        () => nav(`/ventures/${v.id}`)
                      }

                    >

                      <Eye size={14} />

                      Open

                    </Button>


                    <Button

                      variant="light"

                      onClick={() => setEditing(v)}

                    >

                      <Edit3 size={14} />

                    </Button>

                  </div>

                </td>

              </tr>

            ))}

            empty="No ventures created"

          />


          {/* Pagination */}

          <div className="
            flex items-center justify-between
            mt-4 text-sm text-slate-500
          ">

            <span>

              Total: {num(q.data?.total)}

            </span>


            <div className="flex items-center gap-2">

              <Button

                variant="outline"

                disabled={page === 1}

                onClick={() => setPage(x => x - 1)}

              >

                Previous

              </Button>


              <span>
                Page {page}
              </span>


              <Button

                variant="outline"

                disabled={
                  page * 30 >= Number(q.data?.total || 0)
                }

                onClick={() => setPage(x => x + 1)}

              >

                Next

              </Button>

            </div>

          </div>

        </>

      )}


      {/* Add / Edit Venture Modal */}

      {editing !== undefined && (

        <Modal

          title={
            editing
              ? 'Edit venture'
              : 'Create new venture'
          }

          wide

          onClose={() => setEditing(undefined)}

        >

          <VentureForm

            categories={categories}

            initial={editing}

            companies={companies.data?.data || []}

            onSave={save}

            onClose={() => setEditing(undefined)}

            busy={busy}

          />


          {!editing && companies.loading && (

            <p className="text-xs text-slate-400 mt-3">

              Loading approved companies...

            </p>

          )}


          {!editing && companies.error && (

            <ErrorBox

              error={companies.error}

              retry={companies.refresh}

            />

          )}

        </Modal>

      )}

    </>

  );

}


export { VentureForm };