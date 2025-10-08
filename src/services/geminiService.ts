import { GoogleGenerativeAI } from '@google/generative-ai';
import { 
  checkRateLimit, 
  recordGeneration, 
  getCachedIcebreakers, 
  setCachedIcebreakers,
  RateLimitInfo 
} from '../utils/rateLimiter';

const API_KEY = 'AIzaSyAENacCUtopcwHZyYGQbV1QwNcNw98hfuQ';

const genAI = new GoogleGenerativeAI(API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });

export interface IcebreakerGenerationResult {
  icebreakers: string[];
  success: boolean;
  error?: string;
  quotaExceeded?: boolean;
  rateLimited?: boolean;
  fromCache?: boolean;
  rateLimitInfo?: RateLimitInfo;
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const generateIcebreakers = async (count: number = 20): Promise<IcebreakerGenerationResult> => {
  // First check if we have cached icebreakers
  const cached = getCachedIcebreakers();
  if (cached && cached.icebreakers.length > 0) {
    console.log('Using cached icebreakers');
    return {
      icebreakers: cached.icebreakers,
      success: true,
      fromCache: true
    };
  }

  // Check rate limiting
  const rateLimitInfo = checkRateLimit();
  if (!rateLimitInfo.canGenerate) {
    console.log('Rate limited: User has already generated icebreakers today');
    return {
      icebreakers: [],
      success: false,
      error: `You can generate new icebreakers in ${rateLimitInfo.hoursUntilReset} hours`,
      rateLimited: true,
      rateLimitInfo
    };
  }

  // Reduce count to stay within free tier limits
  const safeCount = Math.min(count, 20);
  
  try {
    const prompt = `Generate ${safeCount} unique, engaging icebreaker questions for tech professionals and developers. Each question should be:
- Conversational and thought-provoking
- Relevant to modern tech work, AI, design, or development
- Between 10-30 words long
- Written in a natural, friendly tone
- Focused on practical experiences, challenges, or insights

Format the response as a JSON array of strings, with each icebreaker as a separate string element. Do not include any other text or formatting.

Example format:
["What's the most interesting AI tool you've tried recently that actually saved you time?", "How do you balance speed and quality when prototyping new features?"]`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    
    // Clean the response text by removing markdown formatting
    let cleanedText = text.trim();
    
    // Remove markdown code block formatting if present
    if (cleanedText.startsWith('```json')) {
      cleanedText = cleanedText.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    } else if (cleanedText.startsWith('```')) {
      cleanedText = cleanedText.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }
    
    // Parse the JSON response
    const icebreakers = JSON.parse(cleanedText);
    
    // Validate that we got an array of strings
    if (!Array.isArray(icebreakers) || icebreakers.some(item => typeof item !== 'string')) {
      throw new Error('Invalid response format from Gemini');
    }
    
    // Cache the generated icebreakers
    setCachedIcebreakers(icebreakers);
    
    // Record this generation for rate limiting
    recordGeneration();
    
    return {
      icebreakers,
      success: true
    };
  } catch (error: any) {
    console.error('Error generating icebreakers:', error);
    
    // Check if it's a quota exceeded error
    const isQuotaExceeded = error.message?.includes('quota') || 
                           error.message?.includes('429') ||
                           error.message?.includes('exceeded');
    
    return {
      icebreakers: [],
      success: false,
      error: error.message || 'Unknown error occurred',
      quotaExceeded: isQuotaExceeded
    };
  }
};
