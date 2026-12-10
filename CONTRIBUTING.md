# Contributing

Thank you for helping. This is a small package and the rules are short.

## Reporting a bug

Open an issue and include:

1. The exact input: the array of numbers, points or bars, and the period or options you passed. A short series
   is best.
2. What the function returned.
3. What you expected, **with a source**: a published definition or worked example (a book, the indicator
   author's paper, an exchange or data vendor's documentation), or a calculation written out step by step.
4. The version of this package and of Node.

"It differs from my charting tool" is useful only together with the input and the tool's settings: many
indicators have more than one accepted definition (see "Conventions" in the README).

## Proposing a new indicator

A new indicator needs two things before it can be added:

1. **A published definition.** Link or cite where the formula comes from, and say which variant you mean when
   there are several.
2. **A known-answer test.** A short input with the expected output, worked by hand or taken from a published
   example, written as a test in `test/`. Show the working in a comment so that a reader can check it without
   running anything.

Open an issue first if you are unsure whether the indicator fits.

## Code style

- **No dependencies.** Nothing is imported in `src/index.js`, and no runtime or development dependency is
  added to `package.json`. Tests use only `node:test` and `node:assert`.
- **Pure functions.** A function takes arrays or plain objects and returns new ones. It does not change its
  input, keep state between calls, read the clock, or touch the network or the file system.
- **Same length out as in.** A function that returns a series returns one entry per input entry, with `null`
  where there is not enough data.
- **Do not change existing results.** If a change alters a number that an existing test checks, explain why
  in the pull request and cite the definition that supports it.
- A plain-English comment above each function says what it works out; a JSDoc block says what it takes and
  returns. Follow the formatting of the code around your change.

## Running the tests

```sh
npm test
```

Node 18 or later is needed; nothing has to be installed. To also run the optional comparison with the
`technicalindicators` package:

```sh
npm install --no-save technicalindicators
npm test
```

All tests must pass before a pull request is merged. The same tests run on Node 18, 20 and 22 for every push
and pull request.

## Licence

By contributing you agree that your contribution is released under the MIT licence of this project.
