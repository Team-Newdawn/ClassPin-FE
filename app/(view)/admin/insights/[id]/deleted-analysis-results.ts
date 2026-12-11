"use client";

import { createContext, useContext } from "react";

export const DeletedAnalysisIds = createContext<readonly string[]>([]);
export const useDeletedAnalysisIds = () => useContext(DeletedAnalysisIds);
