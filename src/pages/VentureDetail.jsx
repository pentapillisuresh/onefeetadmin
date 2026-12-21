import React, {
  useState
} from 'react';

import {
  useNavigate,
  useParams
} from 'react-router-dom';

import {
  ArrowLeft,
  Grid3X3,
  Layers3,
  Send,
  ShieldCheck,
  CheckCircle2,
  FileStack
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
  money,
  human
} from '../components/ui.jsx';


// ==========================================
// VENTURE DETAIL PAGE
// ==========================================

export default function VentureDetail() {

  const { id } = useParams();

  const nav = useNavigate();


  const q = useFetch(
    `/manage/ventures/${id}`
  );


  const [review, setReview] = useState(false);

  const [notes, setNotes] = useState('');

  const [busy, setBusy] = useState(false);


  // ========================================
  // WORKFLOW ACTIONS
  // ========================================

  async function perform(
    url,
    method = 'post',
    body = {}
  ) {

    setBusy(true);


    const ok = await act(
      api[method](url, body)
    );


    setBusy(false);


    if (ok) {

      q.refresh();

      setReview(false);

    }

  }


  if (q.loading) {

    return <Loading />;

  }


  if (q.error) {

    return (

      <ErrorBox

        error={q.error}

        retry={q.refresh}

      />

    );

  }


  const v = q.data?.data || {};


  // ========================================
  // VENTURE INFORMATION
  // ========================================

  const info = [

    [
      'Category',
      v.category_name ||
      human(v.category || 'plot')
    ],

    ['Name', v.name],

    ['Company ID', v.company_id],

    ['State', v.state],

    ['District', v.district],

    ['City', v.city],

    ['Locality', v.locality],

    ['Address', v.address],

    ['Latitude', v.latitude],

    ['Longitude', v.longitude],

    ['Area (acres)', v.area_acres],

    ['Starting price', money(v.starting_price)],

    ['Approval type', v.approval_type],

    ['Approval number', v.approval_number],

    ['RERA number', v.rera_number]

  ];


  return (

    <>


      <button

        className="
          text-sm flex gap-2 items-center
          text-slate-500 hover:text-ink mb-5
        "

        onClick={() => nav('/ventures')}

      >

        <ArrowLeft size={16} />

        All ventures

      </button>


      {/* Header */}

      <Header

        title={v.name}

        subtitle={

          [v.locality, v.city, v.state]
            .filter(Boolean)
            .join(', ')

          || 'Venture overview'

        }

        action={

          <div className="flex flex-wrap gap-2">

            <Button

              variant="outline"

              onClick={
                () => nav(`/plots?venture=${v.id}`)
              }

            >

              <Grid3X3 size={15} />

              Plots

            </Button>


            <Button

              variant="outline"

              onClick={
                () => nav(`/layouts?venture=${v.id}`)
              }

            >

              <Layers3 size={15} />

              Layouts

            </Button>

          </div>

        }

      />


      {/* Status cards */}

      <div className="grid md:grid-cols-3 gap-4 mb-6">

        <div className="panel p-5">

          <div className="text-xs text-slate-500">

            Submission

          </div>

          <div className="mt-3">

            <Status
              value={v.submission_status}
            />

          </div>

        </div>


        <div className="panel p-5">

          <div className="text-xs text-slate-500">

            Publication

          </div>

          <div className="mt-3">

            <Status
              value={v.publication_status}
            />

          </div>

        </div>


        <div className="panel p-5">

          <div className="text-xs text-slate-500">

            Layout status

          </div>

          <div className="mt-3">

            <Status
              value={v.layout_status}
            />

          </div>

        </div>

      </div>


      {/* Venture information and actions */}

      <div className="grid xl:grid-cols-[1fr_330px] gap-5">


        <div className="panel p-6">

          <h3 className="section-title mb-5">

            Venture information

          </h3>


          <div className="grid sm:grid-cols-2 gap-4">

            {info.map(([k, val]) => (

              <div

                key={k}

                className="
                  bg-slate-50 rounded-xl px-4 py-3
                "

              >

                <div className="text-xs text-slate-400">

                  {k}

                </div>


                <div className="
                  font-semibold text-sm mt-1 break-words
                ">

                  {val ?? '—'}

                </div>

              </div>

            ))}

          </div>


          {v.description && (

            <div className="
              mt-5 text-sm leading-7 text-slate-600
            ">

              {v.description}

            </div>

          )}

        </div>


        {/* Workflow */}

        <div className="panel p-6 h-fit">

          <h3 className="section-title mb-2">

            Workflow actions

          </h3>


          <p className="
            text-xs text-slate-400 leading-5 mb-5
          ">

            Actions follow the backend validation
            and approval rules.

          </p>


          <div className="flex flex-col gap-3">


            {/* Submit */}

            {[
              'draft',
              'needs_changes',
              'rejected'
            ].includes(v.submission_status) && (

              <Button

                disabled={busy}

                onClick={() =>

                  perform(
                    `/manage/ventures/${id}/submit`
                  )

                }

              >

                <Send size={15} />

                Submit for review

              </Button>

            )}


            {/* Review */}

            {[
              'submitted',
              'needs_changes'
            ].includes(v.submission_status) && (

              <Button

                disabled={busy}

                onClick={() => setReview(true)}

              >

                <ShieldCheck size={15} />

                Review submission

              </Button>

            )}


            {/* Publish */}

            {

              v.submission_status === 'approved' &&

              v.publication_status !== 'published' && (

                <Button

                  disabled={busy}

                  onClick={() => {

                    if (

                      window.confirm(
                        'Publish this approved venture on the public website?'
                      )

                    ) {

                      perform(

                        `/manage/ventures/${id}/publish`,

                        'post',

                        {
                          requireLayout: true
                        }

                      );

                    }

                  }}

                >

                  <CheckCircle2 size={15} />

                  Publish with layout

                </Button>

              )

            }


            {/* Archive */}

            {v.publication_status !== 'archived' && (

              <Button

                variant="outline"

                disabled={busy}

                onClick={() => {

                  if (window.confirm('Archive venture?')) {

                    perform(
                      `/manage/ventures/${id}/archive`
                    );

                  }

                }}

              >

                Archive venture

              </Button>

            )}


            <Button

              variant="outline"

              onClick={
                () => nav(`/documents?venture=${id}`)
              }

            >

              <FileStack size={15} />

              Manage documents

            </Button>

          </div>


          {v.review_notes && (

            <p className="text-xs mt-5 text-slate-500">

              Review notes: {v.review_notes}

            </p>

          )}

        </div>

      </div>


      {/* Review Modal */}

      {review && (

        <Modal

          title={`Review ${v.name}`}

          onClose={() => setReview(false)}

        >

          <Field label="Review notes">

            <textarea

              className="input min-h-24"

              value={notes}

              onChange={e => setNotes(e.target.value)}

            />

          </Field>


          <div className="flex flex-wrap gap-2 mt-5">

            {[
              'approved',
              'needs_changes',
              'rejected'
            ].map(s => (

              <Button

                key={s}

                variant={
                  s === 'approved'
                    ? 'primary'
                    : 'outline'
                }

                loading={busy}

                onClick={() =>

                  perform(

                    `/manage/ventures/${id}/review`,

                    'patch',

                    {
                      status: s,
                      notes
                    }

                  )

                }

              >

                {human(s)}

              </Button>

            ))}

          </div>

        </Modal>

      )}

    </>

  );

}