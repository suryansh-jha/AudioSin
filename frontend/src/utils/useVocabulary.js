import { useEffect, useState } from "react";
import api from "../api/api";

// The controlled vocabulary is loaded once per page load and shared
// by every component that needs it.
let cached = null;
let pending = null;

function loadVocabulary() {
  if (!pending) {
    pending = api
      .get("/meta/vocabulary")
      .then((response) => {
        cached = response.data;
        return cached;
      })
      .catch((error) => {
        pending = null;
        throw error;
      });
  }
  return pending;
}

export function useVocabulary() {
  const [vocabulary, setVocabulary] = useState(cached);
  const [error, setError] = useState("");

  useEffect(() => {
    if (cached) return;

    let active = true;

    loadVocabulary()
      .then((data) => {
        if (active) setVocabulary(data);
      })
      .catch(() => {
        if (active) setError("Tag vocabulary could not be loaded.");
      });

    return () => {
      active = false;
    };
  }, []);

  return { vocabulary, error };
}
