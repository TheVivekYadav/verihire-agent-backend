export interface AppConfig {
  pageTitle: string;
  pageDescription: string;
  companyName: string;

  supportsChatInput: boolean;
  supportsVideoInput: boolean;
  supportsScreenShare: boolean;
  isPreConnectBufferEnabled: boolean;

  logo: string;
  startButtonText: string;
  accent?: string;
  logoDark?: string;
  accentDark?: string;

  /** Widened to string so custom interview type IDs (UUIDs) are accepted */
  interviewMode?: string;

  /** ID of the VoiceAgentConfig to use for this session.
   *  Set from the URL `agentConfigId` param in interview/page.tsx so that
   *  ViewController can forward it to the token request instead of using the
   *  hardcoded default. */
  initialAgentConfigId?: string;

  /** ID of the MongoDB InterviewType whose knowledge base should be injected
   *  into the session context.  Threaded all the way to the Python agent. */
  interviewTypeId?: string;

  // for LiveKit Cloud Sandbox
  sandboxId?: string;
  agentName?: string;
}

export const APP_CONFIG_DEFAULTS: AppConfig = {
  companyName: 'VeriHire',
  pageTitle: 'VeriHire Voice AI',
  pageDescription: 'Voice AI agent for conducting interviews',

  supportsChatInput: true,
  supportsVideoInput: true,
  supportsScreenShare: true,
  isPreConnectBufferEnabled: true,

  logo: '/verihire-logo.svg',
  accent: '#4F46E5',
  logoDark: '/verihire-logo-dark.svg',
  accentDark: '#818CF8',
  startButtonText: 'Start Interview',

  // for LiveKit Cloud Sandbox
  sandboxId: undefined,
  agentName: 'verihire-voice-worker',
};
