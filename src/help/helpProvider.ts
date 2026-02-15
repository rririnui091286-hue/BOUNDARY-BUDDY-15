export type HelpResult = string | Promise<string>;

export interface HelpProvider {
  generateHelp(message: string): HelpResult;
}

export const DEFAULT_HELP_PLACEHOLDER =
  "[HELP RESPONSE PLACEHOLDER] I understand your request and will assist accordingly.";

export class DefaultHelpProvider implements HelpProvider {
  generateHelp(_message: string): string {
    return DEFAULT_HELP_PLACEHOLDER;
  }
}
