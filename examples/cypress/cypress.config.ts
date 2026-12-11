import { defineConfig } from 'cypress';
import { createMailinatorTasks } from './mailinator.ts';

export default defineConfig({
  taskTimeout: 60_000,
  retries: 0,
  video: false,
  e2e: {
    specPattern: 'cypress/e2e/**/*.cy.ts',
    supportFile: false,
    setupNodeEvents(on) {
      // Credentials stay in Node. Do not copy them into config.env or task results.
      on('task', createMailinatorTasks());
    },
  },
});
