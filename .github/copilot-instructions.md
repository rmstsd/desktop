# GitHub Desktop - Copilot Instructions

This repository contains GitHub Desktop, an open-source Electron-based GitHub application written in TypeScript and React.

## Agent workflow

Also follow the root [AGENTS.md](../AGENTS.md).

Follow [DESIGN.md](../DESIGN.md) for UI work. Use Ant Design 6 and the
[official documentation](https://ant.design/docs/react/introduce-cn) (or the
project `antd` MCP server).

## Technology Stack

- **Language**: TypeScript
- **UI Framework**: React 19 with Ant Design 6
- **Runtime**: Electron > 38.x (see `app/.npmrc` for specific version)
- **Build Tool**: Rsbuild 2 with Rspack, SWC and five build environments
- **Package Manager**: npm (bundled with the Node.js version in `.nvmrc`)
- **Node Version**: >= 22.12.0 (see `.nvmrc` for the recommended version)
- **Testing**: Node.js built-in test runner (run using `npm test`, optionally providing one or more test files e.g `npm test -- app/test/unit/repository-list-test.ts`)

## Code Style & Conventions

GitHub Desktop has been developed for many years through many iterations of technologies and coding styles, there may be conflicting styles in different parts of the codebase. When contributing new code or refactoring existing code, please follow the conventions outlined below.

### TypeScript Style

- Avoid creating new classes unless necessary; prefer functions and interfaces/types, sticking to more idiomatic TypeScript/JavaScript patterns.
- Avoid using enums; prefer union types of string literals instead.
- **Use strict TypeScript** with all strict mode checks enabled
- **Naming conventions**:
  - PascalCase for classes
  - camelCase for methods and properties
  - Interfaces MUST start with `I` prefix (e.g., `IRepository`, `ICommit`)
  - Avoid reserved keywords as variable names (`any`, `Number`, `String`, `Boolean`, `Undefined`, etc.)
- **Type safety**:
  - Avoid using `as` for type assertions, prefer proper type narrowing and guards.
  - Use the `assertNever` helper (from `app/src/lib/fatal-error.ts`) for exhaustiveness checks in switch statements or conditional logic
  - Avoid non-null assertions (`!`) unless absolutely necessary
  - Write custom type definitions when none exist
  - Avoid `any` unless absolutely necessary
- **Member ordering in classes**:
  1. Static fields
  2. Static methods
  3. Instance fields
  4. Abstract methods
  5. Constructor
  6. Instance methods
- **Visibility modifiers**: Always use explicit member accessibility (`public`, `private`, `protected`)
- **Avoid default exports**: Use named exports only

### React Conventions

- **Props and State**: Always use `readonly` for props and state types to prevent accidental mutation
- **JSX**: Always use explicit boolean values (e.g., `<Component visible={true} />` instead of `<Component visible />`)
- **No binding in JSX**: Use arrow functions or pre-bind methods instead of binding in render
- **No string refs**: Use React refs API instead
- **Accessibility**: Autofocus is allowed when used appropriately in dialogs and focused contexts

### Immutability & Pure Functions

- **Prefer `const` over `let`**: Use `const` whenever possible to enforce immutability
- **Prefer ternary over reassignment**: Use `const a = condition ? value : otherValue` instead of `let` with conditional reassignment
- **Pure functions**: Write functions that operate only on their parameters when possible
- **Lift computation logic**: Separate data gathering from data processing into different functions
- **Use readonly arrays**: Mark arrays and objects as `readonly` in interfaces and function parameters

### Import Restrictions

- **Never import `ipcRenderer` directly** from `electron` or `electron/renderer` - use `import * as ipcRenderer from 'ipc-renderer'` (app/src/lib/ipc-renderer.ts) for strongly typed IPC methods
- **Never import `ipcMain` directly** from `electron` or `electron/main` - use `import * as ipcMain from 'ipc-main'` (app/src/lib/ipc-main.ts) for strongly typed IPC methods

### Code Quality

- **Curly braces**: Always use curly braces for control structures
- **Strict equality**: Use `===` and `!==` (smart equality checking allowed)
- **No `eval`**: Never use `eval()`
- **No `var`**: Use `const` or `let`
- **Async operations**: Use async/await, avoid synchronous Node.js APIs in application code (use `Sync` suffix when necessary)
- **Git arguments**: Put options before `--` and file paths after it.

### Documentation

- **Use JSDoc format** for documentation with `/**` opener (exactly two stars)
- **Document public APIs**: All public classes, methods, and properties should have JSDoc comments
- **Format**: Use a short title line followed by blank line before detailed description
- **AppStore methods**: Internal methods called by Dispatcher should be prefixed with `_` and include comment: `/** This shouldn't be called directly. See 'Dispatcher'. */`

## Building & Testing

### Development Workflow

```bash
# Install dependencies
npm ci

# Development build
npm run build:dev
```

### Testing

```bash
# Run all unit tests
npm test

# Run specific test file
npm test -- <file>

# Run tests in directory
npm test -- <directory>

# Run script tests
npm run test:script
```

**Test Conventions**:
- Use Node.js built-in test runner (not Jest or Mocha)
- Test files should be in `app/test/unit/` directory
- Use `.ts` or `.tsx` extensions
- Avoid synchronous tests; use async/await.

## Security & Quality

### Security

- **Never commit secrets, passwords, or sensitive data**
- **Validate and sanitize user input**
- **Follow secure coding practices**: Review code for XSS, injection, and other vulnerabilities
- **Report security issues**: Follow [SECURITY.md](../SECURITY.md), not public issues

### Git Practices

- **Follow commit message conventions**: Clear, descriptive commit messages
- **Reference issues**: Include issue numbers in commits when applicable

## Project Structure

- **`app/`**: Application source code and assets
  - `app/src/`: TypeScript source files
  - `app/test/`: Test files
  - `app/static/`: Static assets
  - `app/styles/`: SASS stylesheets
- **`script/`**: Build and utility scripts
- **`.github/`**: GitHub-specific files (workflows, issue templates, contributing guide)

## Development Tips

- **Use the Dispatcher**: Route state-changing interactions through the `Dispatcher` to the `AppStore`
- **Avoid direct AppStore manipulation**: Methods in AppStore should be called via Dispatcher
- **Leverage TypeScript**: Use type system for compile-time verification of exhaustiveness and correctness

## Contributing

- See [CONTRIBUTING.md](CONTRIBUTING.md) for detailed contribution guidelines

- Check [help wanted](https://github.com/desktop/desktop/issues?q=is%3Aissue+is%3Aopen+label%3A%22help%20wanted%22) label for good first issues

- Match the Node.js version in `.nvmrc` before installing dependencies

## Code of Conduct

This project adheres to the Contributor Covenant [Code of Conduct](../CODE_OF_CONDUCT.md). All interactions must be respectful and professional.

## Resources

- [Official website](https://desktop.github.com)
- [Getting started docs](https://docs.github.com/en/desktop/overview/getting-started-with-github-desktop)
- [Release notes](https://desktop.github.com/release-notes/)
- [Open issues](https://github.com/rmstsd/desktop/issues)

## When Making Changes

1. **Keep changes minimal**: Make the smallest possible changes to achieve the goal
2. **Run tests frequently**: Test after each meaningful change
3. **Update project guidance**: Update the README or GitHub guidance files when their instructions need to change
4. **Follow existing patterns**: Match the style and patterns already in the codebase
5. **Don't remove working code**: Only modify what's necessary for the task

### Usage Data Changes

When changing stats fields, dimensions, measures, serialization, or endpoint request envelopes:

1. Run `npm run generate-example-usage-data`.
2. Run `npm test -- app/test/unit/usage-data-test.ts`.
3. Commit the updated `app/test/fixtures/usage-data.json`.

Never edit `app/test/fixtures/usage-data.json` manually. It must match the request body generated by `StatsStore`.
