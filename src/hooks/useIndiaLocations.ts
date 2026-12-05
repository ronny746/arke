"use client";

import { useEffect, useState } from 'react';

export interface IndiaState {
  name: string;
  cities: string[];
}

// Loaded once per page from our server (GET /api/v1/public/locations) and
// shared by every form that needs it.
let cache: IndiaState[] | null = null;
let pending: Promise<IndiaState[]> | null = null;

const load = (): Promise<IndiaState[]> => {
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    pending = fetch('/api/v1/public/locations')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((body) => {
        cache = Array.isArray(body?.data?.states) ? body.data.states : [];
        return cache as IndiaState[];
      })
      .catch((err) => {
        pending = null; // try again next time
        throw err;
      });
  }
  return pending;
};

/** Indian states and their cities, from the server. */
export function useIndiaLocations() {
  const [states, setStates] = useState<IndiaState[]>(cache || []);
  const [loading, setLoading] = useState(!cache);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    if (cache) return;
    load()
      .then((list) => alive && setStates(list))
      .catch(() => alive && setError(true))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const citiesFor = (stateName: string) => states.find((s) => s.name === stateName)?.cities || [];

  return { states, stateNames: states.map((s) => s.name), citiesFor, loading, error };
}
