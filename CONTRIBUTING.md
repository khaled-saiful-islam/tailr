# Contributing to Tailr

Tailr finds jobs that match your CV and prepares an application for each one. You run it on your own computer or server, and only the AI service you connect reads your CV.

## Set up

You need Docker and `make`.

```bash
git clone https://github.com/khaled-saiful-islam/tailr.git && cd tailr
make setup     # creates .env, builds everything and starts it
make demo      # a full demo account. It needs no AI key and no internet
make dev       # hot reload on http://localhost:8403, while you code
```

Open http://localhost:8400 and sign in as `demo` with the password `Tailr-demo-2026`.

The tests use a fake AI, so they need no key and cost nothing.

## Find something to do

- Issues marked [good first issue](https://github.com/khaled-saiful-islam/tailr/labels/good%20first%20issue) are small and say where to look.
- Do you know a job site with an official API? Read [how to add a source](docs/job-sources.md#adding-a-source) first.
- For something bigger, open an issue first, so we can agree on it before you spend time.

## Rules that matter most

1. **Nothing invented in a CV.** Everything the AI writes has to come from facts in the person's profile.
2. **Be polite to job sites.** Read [docs/job-sources.md](docs/job-sources.md) before you touch how Tailr reads them. If a site refuses automatic searches, we respect that.
3. **Plain words on screen.** [docs/ux-language.md](docs/ux-language.md) says which ones we use.
4. **Every screen works on a phone.** Text wraps and is never cut off. Check 390, 768, 1024 and 1440 px, in light and dark.
5. **No real CVs** in tests, screenshots or issues. Use the demo account.

The [development guide](docs/development.md) has the rest: how tests work, how to change the database, and how to add a feature.

## Send a change

1. Make a branch from `main`.
2. Write a test, then the code.
3. Run `make fmt`, `make lint` and `make test`. When you change a screen, run `make e2e` too. They don't run on GitHub yet, so please run them yourself.
4. If the API changed, run `make gen-api`.
5. Update the page in `docs/features/` if the behaviour changed.
6. Open a pull request that says what changed and why. Add a screenshot if it's a screen.

Commit messages look like `fix: a job saved twice shows once`.

## Found a security problem?

Please don't open a public issue. Write to the owner privately through their [GitHub profile](https://github.com/khaled-saiful-islam).
