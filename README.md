# playwright-enterprise-framework

![CI](https://github.com/jayashree29292/playwright-enterprise-framework/actions/workflows/playwright.yml/badge.svg)

I built this to get hands-on with Playwright. I have worked with Cypress for the past few years, so I wanted to build a framework from scratch in Playwright and TypeScript and understand it properly.

The app under test is the [Restful Booker Platform](https://automationintesting.online), a hotel booking app made for automation practice. It has a real UI and a REST API. Its data resets every 10 minutes, so tests cannot rely on leftover data.

---

## What is in it

- **Page objects** for the admin login and the rooms page. Most locators live there, not in the tests.
- **Fixtures** in `fixtures/index.ts` give every test a ready made `loginPage` and `roomsPage`.
- **Test data** in one file, `utils/testData.ts`, so a change is made once.
- **Logger** that prints structured steps to the console. It helps when a run fails in CI and you need to know which layer broke.
- **Tags** `@smoke` and `@regression`, with npm scripts to run each.
- **CI** on GitHub Actions for every push and pull request. The HTML report is uploaded on every run and traces are uploaded when a run fails.

Right now there are 9 UI tests: 3 for admin login and 6 for the rooms page.

---

## Structure

```
.github/workflows/   CI pipeline
agents/              small QA agents, each with its own rules.md
docs/examples/       sample output from the agents
fixtures/            custom fixtures
pages/               page objects
tests/ui/            UI tests
utils/               logger and test data
playwright.config.ts
```

---

## Running it locally

```bash
git clone https://github.com/jayashree29292/playwright-enterprise-framework.git
cd playwright-enterprise-framework
npm install
npx playwright install
```

Run all tests:
```bash
npm test
```

Run by tag:
```bash
npm run test:smoke
npm run test:regression
```

Open the report:
```bash
npm run test:report
```

---

## Agents (in progress)

I am building small QA agents that help with the slow parts of testing. Each one has a rules file that I write, and I review everything it produces.

**Flaky test analyser (built).** It reruns the UI tests a few times, counts passes per test and labels each one stable, flaky or always failing. There is also a step that asks a model to explain the likely causes. That step is wired in but stays off until a model is connected. A sample of the output is in `docs/examples`.

```bash
npm run test:repeat
npm run agent:flaky
```

Next up: requirement review, ticket to test and failure analysis.

---

## What is coming next

API tests against the Restful Booker API, then an integration test that creates a booking through the API and checks it in the UI.
