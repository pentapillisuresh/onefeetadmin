import React, {
  useState,
  useEffect
} from 'react';

import {
  Button,
  Field,
  act,
  ErrorBox
} from './ui.jsx';

import api, {
  message
} from '../api.js';


// ==========================================
// REUSABLE CATEGORY DROPDOWN
// ==========================================

export function CategorySelect({
  categories,
  value,
  onChange,
  all = false,
  disabled = false
}) {

  return (

    <select
      aria-label="Property category"
      className="input"
      value={value}
      disabled={disabled || categories.loading}
      required={!all}
      onChange={e => onChange(e.target.value)}
    >

      <option value={all ? 'all' : ''}>
        {all ? 'All categories' : 'Select category'}
      </option>

      {(categories.data?.data || []).map(c => (

        <option
          key={c.code}
          value={c.code}
        >
          {c.name}
        </option>

      ))}

    </select>

  );

}


// ==========================================
// LOAD VENTURES BASED ON CATEGORY
// ==========================================

export function useCategoryVentures(category) {

  const [data, setData] = useState({
    data: []
  });

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState('');


  useEffect(() => {

    let active = true;

    setLoading(true);

    setError('');

    setData({
      data: []
    });


    (async () => {

      try {

        const list = [];

        let page = 1;

        let total;


        do {

          const r = await api.get(
            '/manage/ventures',
            {
              params: {

                page,

                limit: 100,

                ...(
                  category && category !== 'all'
                    ? { category }
                    : {}
                )

              }
            }
          );


          if (!active) return;


          list.push(...r.data.data);

          total = Number(r.data.total);

          page++;


        } while (

          list.length < total &&

          page <= Math.ceil(total / 100)

        );


        if (active) {

          setData({
            data: list
          });

        }


      } catch (e) {

        if (active) {

          setError(message(e));

        }

      } finally {

        if (active) {

          setLoading(false);

        }

      }

    })();


    return () => {

      active = false;

    };


  }, [category]);


  return {
    data,
    loading,
    error
  };

}


// ==========================================
// CATEGORY MANAGEMENT
// ==========================================

export function CategoryManager({
  categories,
  onSaved
}) {

  const [name, setName] = useState('');

  const [editing, setEditing] = useState(null);

  const [busy, setBusy] = useState(false);


  // Create or rename category.

  async function save(e) {

    e.preventDefault();

    setBusy(true);


    try {

      const ok = await act(

        editing

          ? api.patch(
              '/manage/categories/' +
              encodeURIComponent(editing.code),
              { name }
            )

          : api.post(
              '/manage/categories',
              { name }
            )

      );


      if (ok) {

        setName('');

        setEditing(null);

        categories.refresh();

        onSaved?.();

      }

    } finally {

      setBusy(false);

    }

  }


  return (

    <section className="panel p-5 mb-5 space-y-4">

      <div>

        <h2 className="font-bold text-lg">
          Property Categories
        </h2>

        <p className="text-sm text-slate-500">

          Manage the categories displayed in
          website filters and venture upload forms.

        </p>

      </div>


      {categories.error && (

        <ErrorBox
          error={categories.error}
          retry={categories.refresh}
        />

      )}


      {/* Existing categories */}

      <div className="flex flex-wrap gap-2">

        {(categories.data?.data || []).map(c => (

          <button

            key={c.code}

            type="button"

            disabled={busy}

            className="
              border rounded-xl px-3 py-2
              text-sm hover:bg-emerald-50
            "

            onClick={() => {

              setEditing(c);

              setName(c.name);

            }}

          >

            {c.name} · Edit

          </button>

        ))}

      </div>


      {/* Add category or rename category */}

      <form

        onSubmit={save}

        className="
          grid
          sm:grid-cols-[minmax(0,1fr)_auto]
          gap-3 items-end
        "

      >

        <Field label={
          editing
            ? 'Rename category'
            : 'New category name'
        }>

          <input

            className="input"

            required

            minLength={2}

            maxLength={100}

            value={name}

            onChange={
              e => setName(e.target.value)
            }

            placeholder="e.g. Villas"

          />

        </Field>


        <div className="flex gap-2">

          <Button

            type="submit"

            loading={busy}

            disabled={name.trim().length < 2}

          >

            {editing
              ? 'Save name'
              : 'Add category'}

          </Button>


          {editing && (

            <Button

              type="button"

              variant="outline"

              onClick={() => {

                setEditing(null);

                setName('');

              }}

            >

              Cancel

            </Button>

          )}

        </div>

      </form>

    </section>

  );

}