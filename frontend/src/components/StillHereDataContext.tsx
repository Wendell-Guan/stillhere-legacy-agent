"use client";

import React, { createContext, useContext } from "react";
import { useStillHereData } from "@/lib/stillhere-data";

const StillHereDataContext = createContext<ReturnType<typeof useStillHereData> | null>(null);

export const StillHereDataProvider = ({ children }: { children: React.ReactNode }) => {
  const value = useStillHereData();
  return (
    <StillHereDataContext.Provider value={value}>
      {children}
    </StillHereDataContext.Provider>
  );
};

export function useSharedStillHereData() {
  const ctx = useContext(StillHereDataContext);
  if (!ctx) throw new Error("useSharedStillHereData must be used inside StillHereDataProvider");
  return ctx;
}
