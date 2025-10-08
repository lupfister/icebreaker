"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ICEBREAKERS, getRandomIcebreaker } from "@/utils/icebreakers";
import { generateIcebreakers } from "../services/geminiService";

export type UseIcebreakers = {
  current: string;
  next: () => void;
  resetToRandom: () => void;
  all: string[];
  isLoading: boolean;
  isGenerated: boolean;
  isRateLimited: boolean;
  isFromCache: boolean;
  rateLimitInfo?: {
    hoursUntilReset?: number;
    nextGenerationTime?: number;
  };
};

export const useIcebreakers = (): UseIcebreakers => {
  const [current, setCurrent] = useState<string>("");
  const [generatedIcebreakers, setGeneratedIcebreakers] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isGenerated, setIsGenerated] = useState<boolean>(false);
  const [isRateLimited, setIsRateLimited] = useState<boolean>(false);
  const [isFromCache, setIsFromCache] = useState<boolean>(false);
  const [rateLimitInfo, setRateLimitInfo] = useState<{
    hoursUntilReset?: number;
    nextGenerationTime?: number;
  }>({});
  const lastRef = useRef<string>("");

  // Get the current icebreaker list (generated or fallback)
  const currentIcebreakers = useMemo(() => {
    return isGenerated && generatedIcebreakers.length > 0 
      ? generatedIcebreakers 
      : ICEBREAKERS;
  }, [isGenerated, generatedIcebreakers]);

  const pick = useCallback(() => {
    const choice = getRandomIcebreaker(lastRef.current, currentIcebreakers);
    lastRef.current = choice;
    setCurrent(choice);
  }, [currentIcebreakers]);

  // Generate icebreakers on mount
  useEffect(() => {
    const generateNewIcebreakers = async () => {
      setIsLoading(true);
      try {
        // Request fewer icebreakers to stay within free tier limits
        const result = await generateIcebreakers(20);
        if (result.success && result.icebreakers.length > 0) {
          setGeneratedIcebreakers(result.icebreakers);
          setIsGenerated(true);
          setIsFromCache(result.fromCache || false);
          setIsRateLimited(false);
        } else {
          if (result.rateLimited) {
            console.warn('Rate limited: User has already generated icebreakers today');
            setIsRateLimited(true);
            setRateLimitInfo({
              hoursUntilReset: result.rateLimitInfo?.hoursUntilReset,
              nextGenerationTime: result.rateLimitInfo?.nextGenerationTime
            });
          } else if (result.quotaExceeded) {
            console.warn('API quota exceeded, using fallback icebreakers. Try again tomorrow.');
          } else {
            console.warn('Failed to generate icebreakers, using fallback:', result.error);
          }
          setIsGenerated(false);
        }
      } catch (error) {
        console.error('Error generating icebreakers:', error);
        setIsGenerated(false);
      } finally {
        setIsLoading(false);
      }
    };

    generateNewIcebreakers();
  }, []);

  // Initialize current icebreaker once we have icebreakers available
  useEffect(() => {
    if (currentIcebreakers.length > 0 && !current) {
      pick();
    }
  }, [currentIcebreakers, current, pick]);

  const next = useCallback(() => {
    pick();
  }, [pick]);

  const resetToRandom = useCallback(() => {
    lastRef.current = "";
    pick();
  }, [pick]);

  const all = useMemo(() => currentIcebreakers, [currentIcebreakers]);

  return { 
    current, 
    next, 
    resetToRandom, 
    all, 
    isLoading, 
    isGenerated, 
    isRateLimited, 
    isFromCache, 
    rateLimitInfo 
  };
};