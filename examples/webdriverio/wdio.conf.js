export const config = {
  runner: 'local',
  specs: ['./tests/email.e2e.js'],
  maxInstances: 1,
  capabilities: [{
    browserName: 'chrome',
    'goog:chromeOptions': { args: ['--headless=new'] },
  }],
  logLevel: 'error',
  connectionRetryCount: 0,
  framework: 'mocha',
  reporters: ['spec'],
  specFileRetries: 0,
  mochaOpts: { ui: 'bdd', timeout: 60_000, retries: 0 },
};
