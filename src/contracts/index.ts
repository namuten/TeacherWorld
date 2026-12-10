/**
 * Shared data contracts (Leader-owned). Data that crosses a file or serialization boundary only;
 * runtime engine types live in `@/engine`. Change via docs/agent-team-contract.md §3.
 */
export * from './ids';
export * from './assembly/geometry';
export * from './assembly/catalog';
export * from './assembly/saved-assembly';
export * from './assembly/commands';
export * from './assembly/goals';
export * from './content/text';
export * from './content/steps';
export * from './content/lesson';
