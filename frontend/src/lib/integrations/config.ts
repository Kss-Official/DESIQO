export interface IntegrationProviderStatus {
  id: string;
  label: string;
  category: "ai" | "social" | "auth";
  configured: boolean;
  requiredEnvVars: string[];
  missingEnvVars: string[];
  setupMessage: string;
}

function checkEnvVars(required: string[]): {
  configured: boolean;
  missingEnvVars: string[];
} {
  const missingEnvVars = required.filter(
    (name) => !process.env[name] || !process.env[name]!.trim()
  );
  return {
    configured: missingEnvVars.length === 0,
    missingEnvVars,
  };
}

/**
 * Inspects environment variables for AI and OAuth providers without exposing
 * secret values or invoking paid APIs.
 */
export function getIntegrationsStatus(): IntegrationProviderStatus[] {
  const gemini = checkEnvVars(["GEMINI_API_KEY"]);
  const openai = checkEnvVars(["OPENAI_API_KEY"]);
  const neonGateway = checkEnvVars([
    "NEON_AI_GATEWAY_TOKEN",
    "NEON_AI_GATEWAY_BASE_URL",
  ]);
  const meta = checkEnvVars(["META_APP_ID", "META_APP_SECRET"]);
  const linkedin = checkEnvVars(["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"]);
  const twitter = checkEnvVars(["X_CLIENT_ID", "X_CLIENT_SECRET"]);
  const githubAuth = checkEnvVars(["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"]);

  return [
    {
      id: "gemini",
      label: "Google Gemini AI",
      category: "ai",
      ...gemini,
      requiredEnvVars: ["GEMINI_API_KEY"],
      setupMessage: gemini.configured
        ? "Gemini API configured."
        : "Setup required: Add GEMINI_API_KEY to enable Gemini image & copy generation.",
    },
    {
      id: "openai",
      label: "OpenAI Generation",
      category: "ai",
      ...openai,
      requiredEnvVars: ["OPENAI_API_KEY"],
      setupMessage: openai.configured
        ? "OpenAI API configured."
        : "Setup required: Add OPENAI_API_KEY to enable OpenAI image & copy generation.",
    },
    {
      id: "neon_ai_gateway",
      label: "Neon AI Gateway",
      category: "ai",
      ...neonGateway,
      requiredEnvVars: ["NEON_AI_GATEWAY_TOKEN", "NEON_AI_GATEWAY_BASE_URL"],
      setupMessage: neonGateway.configured
        ? "Neon AI Gateway configured."
        : "Setup required: Enable AI Gateway credentials in Neon when ready.",
    },
    {
      id: "instagram",
      label: "Instagram OAuth",
      category: "social",
      ...meta,
      requiredEnvVars: ["META_APP_ID", "META_APP_SECRET"],
      setupMessage: meta.configured
        ? "Meta App configured for Instagram OAuth."
        : "Setup required: Add META_APP_ID and META_APP_SECRET to connect Instagram.",
    },
    {
      id: "facebook",
      label: "Facebook OAuth",
      category: "social",
      ...meta,
      requiredEnvVars: ["META_APP_ID", "META_APP_SECRET"],
      setupMessage: meta.configured
        ? "Meta App configured for Facebook OAuth."
        : "Setup required: Add META_APP_ID and META_APP_SECRET to connect Facebook.",
    },
    {
      id: "linkedin",
      label: "LinkedIn OAuth",
      category: "social",
      ...linkedin,
      requiredEnvVars: ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"],
      setupMessage: linkedin.configured
        ? "LinkedIn OAuth configured."
        : "Setup required: Add LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET to connect LinkedIn.",
    },
    {
      id: "twitter",
      label: "X (Twitter) OAuth",
      category: "social",
      ...twitter,
      requiredEnvVars: ["X_CLIENT_ID", "X_CLIENT_SECRET"],
      setupMessage: twitter.configured
        ? "X OAuth configured."
        : "Setup required: Add X_CLIENT_ID and X_CLIENT_SECRET to connect X.",
    },
    {
      id: "github",
      label: "GitHub Auth",
      category: "auth",
      ...githubAuth,
      requiredEnvVars: ["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"],
      setupMessage: githubAuth.configured
        ? "GitHub OAuth configured."
        : "Setup required: Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in Neon Auth / env.",
    },
  ];
}
