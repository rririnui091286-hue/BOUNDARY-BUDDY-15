export type HelpResult = string | Promise<string>;

export interface HelpProvider {
  generateHelp(message: string): HelpResult;
}

export const DEFAULT_HELP_PLACEHOLDER =
  "I can help with that. Tell me what you need.";

export class DefaultHelpProvider implements HelpProvider {
  generateHelp(_message: string): string {
    return DEFAULT_HELP_PLACEHOLDER;
  }
}
