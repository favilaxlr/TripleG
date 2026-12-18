"use client";

import { useReducer } from "react";
import { emptyQuoteList, quoteListReducer } from "./quoteList";

export function useQuoteList() {
  return useReducer(quoteListReducer, emptyQuoteList);
}
