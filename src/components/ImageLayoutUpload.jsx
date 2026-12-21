import React, {
  useState,
  useEffect,
  useRef
} from 'react';

import {
  Button,
  Field,
  act
} from './ui.jsx';

import api from '../api.js';

import { toast } from 'sonner';


// ==========================================
// DEFAULT IMAGE BOUNDS
// ==========================================

const emptyBounds = {

  north: '',

  south: '',

  east: '',

  west: ''

};


// ==========================================
// IMAGE LAYOUT UPLOAD COMPONENT
// ==========================================

export default function ImageLayoutUpload({
  venture,
  property,
  onSaved
}) {

  const [file, setFile] = useState(null);

  const [preview, setPreview] = useState('');

  const [bounds, setBounds] = useState(emptyBounds);

  const [busy, setBusy] = useState(false);

  const input = useRef(null);


  // ========================================
  // CREATE IMAGE PREVIEW
  // ========================================

  useEffect(() => {

    if (!file) {

      setPreview('');

      return;

    }


    const url = URL.createObjectURL(file);

    setPreview(url);


    return () => {

      URL.revokeObjectURL(url);

    };

  }, [file]);


  // ========================================
  // SAVE IMAGE LAYOUT
  // ========================================

  async function save(e) {

    e.preventDefault();


    if (!file || busy) return;


    const {

      north,

      south,

      east,

      west

    } = Object.fromEntries(

      Object.entries(bounds).map(
        ([k, v]) => [k, Number(v)]
      )

    );


    // Validate map coordinates.

    if (

      Object.values(bounds).some(
        v => v === ''
      )

      ||

      ![
        north,
        south,
        east,
        west
      ].every(Number.isFinite)

      ||

      north <= south

      ||

      east <= west

      ||

      north > 85

      ||

      south < -85

      ||

      east > 180

      ||

      west < -180

      ||

      north - south > 1

      ||

      east - west > 1

    ) {

      toast.error(
        'Enter valid geographic image bounds.'
      );

      return;

    }


    setBusy(true);


    try {

      const form = new FormData();


      form.append(
        'file',
        file
      );


      Object.entries(bounds).forEach(
        ([k, v]) => form.append(k, v)
      );


      const ok = await act(

        api.post(
          '/manage/ventures/' +
          venture +
          '/image-layout',
          form
        ),

        'Image layout draft created'

      );


      if (ok) {

        setFile(null);

        setBounds(emptyBounds);


        if (input.current) {

          input.current.value = '';

        }


        onSaved();

      }

    } finally {

      setBusy(false);

    }

  }


  // ========================================
  // UI
  // ========================================

  return (

    <form

      onSubmit={save}

      className="panel p-5 space-y-4"

    >


      {/* Header */}

      <div>

        <h2 className="section-title">

          Upload Image Directly (No CAD Needed)

        </h2>

        <p className="text-sm text-slate-500 mt-1">

          Place a PNG, JPEG or WebP layout on
          the satellite map using its four
          geographic edges.

        </p>

      </div>


      {/* Selected property details */}

      <div className="
        grid sm:grid-cols-2 gap-3
        rounded-xl bg-slate-50 p-3 text-sm
      ">


        <div>

          <div className="text-slate-500 text-xs">
            Category
          </div>

          <b>
            {
              property?.category_name ||
              property?.category ||
              '—'
            }
          </b>

        </div>


        <div>

          <div className="text-slate-500 text-xs">
            Venture
          </div>

          <b>
            {property?.name || venture}
          </b>

        </div>


        <div className="
          sm:col-span-2 text-xs text-slate-600
        ">

          Venture center:

          {' '}

          {property?.latitude ?? '—'},

          {' '}

          {property?.longitude ?? '—'}

        </div>

      </div>


      {/* Image selection */}

      <Field label="Layout image">

        <input

          ref={input}

          required

          disabled={busy}

          type="file"

          accept="image/png,image/jpeg,image/webp"

          className="input"

          onChange={
            e => setFile(
              e.target.files?.[0] || null
            )
          }

        />

      </Field>


      {/* Image preview */}

      {preview && (

        <img

          className="
            max-h-72 w-full object-contain
            bg-slate-100 rounded-xl
          "

          src={preview}

          alt="Preview layout"

        />

      )}


      {/* Map coordinates */}

      <div className="grid sm:grid-cols-4 gap-3">

        {Object.keys(bounds).map(k => (

          <Field

            key={k}

            label={

              k[0].toUpperCase() +

              k.slice(1) +

              (
                k === 'north' || k === 'south'
                  ? ' latitude'
                  : ' longitude'
              )

            }

          >

            <input

              required

              disabled={busy}

              type="number"

              step="any"

              className="input"

              value={bounds[k]}

              onChange={e =>

                setBounds(b => ({

                  ...b,

                  [k]: e.target.value

                }))

              }

            />

          </Field>

        ))}

      </div>


      <p className="text-xs text-slate-500">

        Crop the image, orient it north-up and
        enter verified edge coordinates.

        The venture center alone cannot determine
        the image dimensions.

        A raster image does not create clickable
        saleable units or change existing plot statuses.

      </p>


      <Button

        type="submit"

        loading={busy}

        disabled={!file || busy}

      >

        Save Image Layout Draft

      </Button>

    </form>

  );

}