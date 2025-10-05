export const ICEBREAKERS: string[] = [
  "I keep hearing about agentic AI. Where does it actually help without freezing the workflow?",
  "For AI features, how much should we show users so it doesn’t feel like a black box under the ice?",
  "How do you run crits so dev speed and design quality both swim in the same direction?",
  "In onboarding, when should an AI check in versus glide under the surface and just do the task?",
  "I’ve been trying vibe coding. What tools feel fast but don’t crack when things scale?",
  "Beyond efficiency, how do you measure trust so it holds like clear ice with no hidden fractures?",
  "I’m seeing teams use small “warm-start” hints. Have nudges like that helped people avoid cold starts?",
  "What handoff artifacts make AI behavior predictable for engineers, like a reliable fishing map?",
  "Liquid Glass looks cool. Where does it add real value without turning the UI into a skating rink?",
  "Any accessibility gotchas with translucent UI? How do you test so text doesn’t slip on a slick background?",
  "How are teams using subtle texture to show system state, like a light frost versus a deep freeze?",
  "Where should AI live in the UI right now inline or its own space so it doesn’t feel like a fish out of water?",
  "What classic UX practice have you tweaked for AI products so feedback feels crisp, not icy?",
  "Have you tried haptics for progress feedback? What patterns feel like steady footsteps on ice?",
  "When you hire, how do you spot taste and judgment in a portfolio, not just shiny scales?",
  "For AI first teams, how do you avoid features that look like ice sculptures but melt in real use?",
  "If a small team moves fast with AI, what’s one safeguard you’d add so research doesn’t fall through thin ice?",
  "What’s working for batching and pacing results so users don’t feel flooded like a burst ice dam?",
  "With the market shifting, what helps a junior designer stand out a clear story that doesn’t get lost in the school?",
  "If an agent reshapes a workflow over time, how do you keep users in control like steering a boat through shifting ice?",
];

export const getRandomIcebreaker = (exclude?: string): string => {
  if (ICEBREAKERS.length === 0) return "";
  if (ICEBREAKERS.length === 1) return ICEBREAKERS[0];
  let choice = ICEBREAKERS[Math.floor(Math.random() * ICEBREAKERS.length)];
  if (exclude && ICEBREAKERS.length > 1) {
    // Re-roll once if we accidentally pick the same one
    if (choice === exclude) {
      choice = ICEBREAKERS[Math.floor(Math.random() * ICEBREAKERS.length)];
    }
  }
  return choice;
};


