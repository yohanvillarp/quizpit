import { Page, Locator } from '@playwright/test';

export class PlayerLobbyPage {
  readonly page: Page;
  readonly waitingMessage: Locator;

  constructor(page: Page) {
    this.page = page;
    this.waitingMessage = page.getByText(/Esperando al Host/i);
  }

  async isWaitingMessageVisible(): Promise<boolean> {
    try {
      await this.waitingMessage.waitFor({ state: 'visible', timeout: 10000 });
      return true;
    } catch {
      return false;
    }
  }
}
