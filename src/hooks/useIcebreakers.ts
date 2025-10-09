"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ICEBREAKERS, getRandomIcebreaker } from "@/utils/icebreakers";
import { generateIcebreakers } from "../services/geminiService";

export type UseIcebreakers = {
  current: string[];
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
  const [current, setCurrent] = useState<string[]>([]);
  const [generatedIcebreakers, setGeneratedIcebreakers] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isGenerated, setIsGenerated] = useState<boolean>(false);
  const [isRateLimited, setIsRateLimited] = useState<boolean>(false);
  const [isFromCache, setIsFromCache] = useState<boolean>(false);
  const [rateLimitInfo, setRateLimitInfo] = useState<{
    hoursUntilReset?: number;
    nextGenerationTime?: number;
  }>({});
  const lastRef = useRef<string[]>([]);

  // Get the current icebreaker list (generated or fallback)
  const currentIcebreakers = useMemo(() => {
    if (isGenerated && generatedIcebreakers.length > 0) {
      // Add ✦ symbol to AI-generated icebreakers
      return generatedIcebreakers.map(icebreaker => `✦ ${icebreaker}`);
    }
    return ICEBREAKERS;
  }, [isGenerated, generatedIcebreakers]);

  const getThreeDifferentIcebreakers = useCallback((exclude: string[], icebreakers: string[]): string[] => {
    if (icebreakers.length === 0) return [];
    if (icebreakers.length <= 3) return [...icebreakers];
    
    const available = icebreakers.filter(ice => !exclude.includes(ice));
    const result: string[] = [];
    
    // If we have enough available icebreakers, pick 3 different ones
    if (available.length >= 3) {
      for (let i = 0; i < 3; i++) {
        const choice = available[Math.floor(Math.random() * available.length)];
        result.push(choice);
        // Remove the chosen one from available options
        const index = available.indexOf(choice);
        available.splice(index, 1);
      }
    } else {
      // If not enough available, use all available and fill with random ones
      result.push(...available);
      const remaining = icebreakers.filter(ice => !result.includes(ice));
      while (result.length < 3 && remaining.length > 0) {
        const choice = remaining[Math.floor(Math.random() * remaining.length)];
        result.push(choice);
        const index = remaining.indexOf(choice);
        remaining.splice(index, 1);
      }
    }
    
    return result;
  }, []);

  const pick = useCallback(() => {
    const choices = getThreeDifferentIcebreakers(lastRef.current, currentIcebreakers);
    lastRef.current = choices;
    setCurrent(choices);
  }, [currentIcebreakers, getThreeDifferentIcebreakers]);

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

  // Initialize current icebreakers once we have icebreakers available
  useEffect(() => {
    if (currentIcebreakers.length > 0 && current.length === 0) {
      pick();
    }
  }, [currentIcebreakers, current, pick]);

  const next = useCallback(() => {
    pick();
  }, [pick]);

  const resetToRandom = useCallback(() => {
    lastRef.current = [];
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