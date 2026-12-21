import React, {
  useState
} from 'react';

import {
  useLocation,
  NavLink
} from 'react-router-dom';

import {
  Plus,
  RefreshCcw,
  Edit3,
  AlertTriangle
} from 'lucide-react';

import api from '../api.js';

import {
  toast
} from 'sonner';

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
  displayDate

} from '../components/ui.jsx';

import {

  CategorySelect,

  useCategoryVentures

} from '../components/PropertyCategories.jsx';

import ImageLayoutUpload from '../components/ImageLayoutUpload.jsx';


// ==========================================
// LAYOUT & CAD PAGE
// ==========================================

export default function Layouts() {

  const pre = new URLSearchParams(

    useLocation().search

  ).get('venture');


  // Category selection.

  const [category, setCategory] = useState('all');


  const categories = useFetch(
    '/manage/categories'
  );


  const ventures = useCategoryVentures(category);


  const [venture, setVenture] = useState(pre || '');

  const [modal, setModal] = useState(false);

  const [boundary, setBoundary] = useState('');

  const [notes, setNotes] = useState('');

  const [busy, setBusy] = useState(false);

  const [revision, setRevision] = useState(null);


  // ========================================
  // SELECTED VENTURE
  // ========================================

  const selectedVenture = ventures.data.data.find(

    v => String(v.id) === String(venture)

  );


  // ========================================
  // FETCH LAYOUTS
  // ========================================

  const q = useFetch(

    venture

      ? `/manage/ventures/${venture}/layouts`

      : ''

  );


  const jobs = useFetch(

    venture

      ? `/manage/ventures/${venture}/cad-jobs`

      : ''

  );


  // ========================================
  // CREATE MANUAL LAYOUT DRAFT
  // ========================================

  async function create() {

    let geo = null;


    if (boundary.trim()) {

      try {

        geo = JSON.parse(boundary);

      } catch {

        toast.error('Invalid JSON boundary');

        return;

      }

    }


    setBusy(true);


    const ok = await act(

      api.post(

        `/manage/ventures/${venture}/layouts`,

        {
          boundary: geo,
          notes
        }

      )

    );


    setBusy(false);


    if (ok) {

      setModal(false);

      q.refresh();

    }

  }


  // ========================================
  // SUBMIT / PUBLISH LAYOUT
  // ========================================

  async function action(id, op) {

    const ok = await act(

      api.post(
        `/manage/layouts/${id}/${op}`
      )

    );


    if (ok) {

      q.refresh();

    }

  }


  // ========================================
  // EDIT DRAFT LAYOUT
  // ========================================

  async function editDraft(e) {

    e.preventDefault();


    let geo = null;


    try {

      geo = boundary.trim()

        ? JSON.parse(boundary)

        : null;

    } catch {

      toast.error('Invalid JSON boundary');

      return;

    }


    setBusy(true);


    const ok = await act(

      api.patch(

        `/manage/layouts/${revision.id}`,

        {
          boundary: geo,
          notes
        }

      )

    );


    setBusy(false);


    if (ok) {

      setRevision(null);

      q.refresh();

    }

  }


  return (

    <>


      {/* Page Header */}

      <Header

        title="Layouts & CAD"

        subtitle="Upload images or DXF layouts, review georeferenced layouts and publish ventures."

        action={

          venture && (

            <Button

              onClick={() => {

                setBoundary('');

                setNotes('');

                setModal(true);

              }}

            >

              <Plus size={15} />

              New draft layout

            </Button>

          )

        }

      />


      {/* Category and venture selection */}

      <div className="flex flex-wrap gap-3 mb-5">


        <div className="w-full sm:w-60">

          <Field label="Property category">

            <CategorySelect

              categories={categories}

              value={category}

              all

              onChange={v => {

                setCategory(v);

                setVenture('');

                setModal(false);

                setRevision(null);

              }}

            />

          </Field>

        </div>


        <div className="w-full sm:w-80">

          <Field label="Venture">

            <select

              value={venture}

              disabled={ventures.loading}

              onChange={
                e => setVenture(e.target.value)
              }

              className="input"

            >

              <option value="">

                Select venture

              </option>


              {(ventures.data?.data || []).map(v => (

                <option

                  value={v.id}

                  key={v.id}

                >

                  {v.name}

                  {' · '}

                  {v.category_name || v.category}

                </option>

              ))}

            </select>

          </Field>

        </div>


        {venture && (

          <Button

            variant="outline"

            onClick={() => {

              q.refresh();

              jobs.refresh();

            }}

          >

            <RefreshCcw size={15} />

            Refresh

          </Button>

        )}

      </div>


      {/* Error messages */}

      {categories.error && (

        <ErrorBox

          error={categories.error}

          retry={categories.refresh}

        />

      )}


      {ventures.error && (

        <ErrorBox

          error={ventures.error}

          retry={() => window.location.reload()}

        />

      )}


      {/* Layout workspace */}

      {!venture || !selectedVenture ? (

        <div className="panel">

          <Empty

            title="Select a venture"

            description="Choose a venture to manage its layout versions and CAD import jobs."

          />

        </div>

      ) : (

        <div className="space-y-6">


          {/* DIRECT IMAGE UPLOAD */}

          <ImageLayoutUpload

            key={venture}

            venture={venture}

            property={selectedVenture}

            onSaved={q.refresh}

          />


          {/* DXF IMPORT LINK */}

          <div>

            <NavLink

              className="text-emerald-700 underline text-sm"

              to={

                `/cad-import?venture=${venture}` +

                `&category=${encodeURIComponent(

                  selectedVenture?.category || category

                )}`

              }

            >

              Import DXF instead

            </NavLink>

          </div>


          {/* LAYOUT VERSIONS */}

          <div>

            <h2 className="section-title mb-4">

              Layout versions

            </h2>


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

                  'Version',

                  'Status',

                  'Notes',

                  'Created',

                  'Actions'

                ]}

                rows={(q.data?.data || []).map(l => (

                  <tr key={l.id}>


                    <td className="td font-bold">

                      Version {l.version_no}

                      <div className="text-xs text-slate-400">

                        ID {l.id}

                      </div>

                    </td>


                    <td className="td">

                      <Status value={l.status} />

                    </td>


                    <td className="td max-w-xs truncate">

                      {l.notes || '—'}

                    </td>


                    <td className="td">

                      {displayDate(l.created_at)}

                    </td>


                    <td className="td">

                      <div className="flex flex-wrap gap-2">


                        {l.status === 'draft' && (

                          <>


                            <Button

                              variant="outline"

                              onClick={() => {

                                setBoundary(

                                  l.boundary_geojson

                                    ? JSON.stringify(
                                        l.boundary_geojson,
                                        null,
                                        2
                                      )

                                    : ''

                                );


                                setNotes(l.notes || '');

                                setRevision(l);

                              }}

                            >

                              <Edit3 size={14} />

                              Edit

                            </Button>


                            <Button

                              onClick={() =>

                                action(
                                  l.id,
                                  'submit'
                                )

                              }

                            >

                              Submit review

                            </Button>

                          </>

                        )}


                        {l.status === 'review' && (

                          <Button

                            onClick={() => {

                              if (

                                window.confirm(

                                  'Publish this layout? Verify the image bounds or plot polygons before publishing.'

                                )

                              ) {

                                action(l.id, 'publish');

                              }

                            }}

                          >

                            Publish layout

                          </Button>

                        )}

                      </div>

                    </td>

                  </tr>

                ))}

                empty="No layout versions"

              />

            )}

          </div>


          {/* CAD IMPORT JOBS */}

          <div>

            <h2 className="section-title mb-4">

              CAD import jobs

            </h2>


            {jobs.loading ? (

              <Loading />

            ) : jobs.error ? (

              <ErrorBox

                error={jobs.error}

                retry={jobs.refresh}

              />

            ) : (

              <Table

                headers={[

                  'Job ID',

                  'Document ID',

                  'Status',

                  'Submitted',

                  'Result'

                ]}

                rows={(jobs.data?.data || []).map(j => (

                  <tr key={j.id}>


                    <td className="td">

                      #{j.id}

                    </td>


                    <td className="td">

                      #{j.document_id}

                    </td>


                    <td className="td">

                      <Status value={j.status} />

                    </td>


                    <td className="td">

                      {displayDate(j.created_at)}

                    </td>


                    <td className="td text-xs max-w-sm">

                      {

                        j.error_message ||

                        (

                          j.status === 'completed'

                            ? 'Reviewed plot blocks saved'

                            : j.status === 'needs_review'

                              ? 'Open CAD Import Studio and resume job'

                              : 'Upload using CAD Import Studio'

                        )

                      }

                    </td>

                  </tr>

                ))}

                empty="No CAD files uploaded"

              />

            )}

          </div>


          {/* Layout information */}

          <div className="
            bg-amber-50 border border-amber-100
            text-amber-900 text-sm leading-6
            p-4 rounded-xl
          ">

            <AlertTriangle
              size={17}
              className="inline mr-2"
            />

            Use CAD Import Studio for DXF extraction
            and demo placement.

            Geographic survey alignment and DWG
            conversion are not implemented.

            A file upload alone does not establish
            parcel boundaries.

          </div>

        </div>

      )}


      {/* CREATE / EDIT LAYOUT MODAL */}

      {(modal || revision) && (

        <Modal

          title={

            revision

              ? `Edit draft layout #${revision.id}`

              : 'Create layout draft'

          }

          wide

          onClose={() => {

            setModal(false);

            setRevision(null);

          }}

        >

          <form

            onSubmit={

              revision

                ? editDraft

                : e => {

                    e.preventDefault();

                    create();

                  }

            }

            className="space-y-4"

          >


            <Field label="Boundary GeoJSON Polygon (optional)">

              <textarea

                className="
                  input font-mono text-xs min-h-48
                "

                value={boundary}

                onChange={
                  e => setBoundary(e.target.value)
                }

                placeholder={
                  '{"type":"Polygon","coordinates":[[[...]]]}'
                }

              />

            </Field>


            <Field label="Notes">

              <textarea

                className="input min-h-24"

                value={notes}

                onChange={
                  e => setNotes(e.target.value)
                }

              />

            </Field>


            <div className="flex justify-end">

              <Button

                type="submit"

                loading={busy}

              >

                Save layout

              </Button>

            </div>

          </form>

        </Modal>

      )}

    </>

  );

}