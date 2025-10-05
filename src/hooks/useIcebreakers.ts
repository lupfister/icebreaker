"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ICEBREAKERS, getRandomIcebreaker } from "@/utils/icebreakers";

export type UseIcebreakers = {
  current: string;
  next: () => void;
  resetToRandom: () => void;
  all: string[];
};

export const useIcebreakers = (): UseIcebreakers => {
  const [current, setCurrent] = useState<string>("");
  const lastRef = useRef<string>("");

  const pick = useCallback(() => {
    const choice = getRandomIcebreaker(lastRef.current);
    lastRef.current = choice;
    setCurrent(choice);
  }, []);

  useEffect(() => {
    // initialize once on mount
    pick();
  }, [pick]);

  const next = useCallback(() => {
    pick();
  }, [pick]);

  const resetToRandom = useCallback(() => {
    lastRef.current = "";
    pick();
  }, [pick]);

  const all = useMemo(() => ICEBREAKERS, []);

  return { current, next, resetToRandom, all };
};


