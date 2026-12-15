/**
 * Project ESLint plugin. Registered as `local` in `eslint.config.js`.
 * @module tools/eslint-plugin-local
 */
import { findProblems } from './text-style.js';

/** @type {import('eslint').Rule.RuleModule} */
const commentStyle = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Disallow dash separators and emoji in comments' },
    schema: [],
  },
  /**
   * Reports banned dashes and emoji in every comment of the file.
   * @param {import('eslint').Rule.RuleContext} context Rule context from ESLint.
   * @returns {import('eslint').Rule.RuleListener} Visitors.
   */
  create(context) {
    const { sourceCode } = context;
    return {
      Program() {
        for (const comment of sourceCode.getAllComments()) {
          // Comment text starts after `//` or `/*`.
          const start = comment.range[0] + 2;
          let offset = 0;
          for (const line of comment.value.split('\n')) {
            for (const problem of findProblems(line, { prose: true })) {
              context.report({
                loc: sourceCode.getLocFromIndex(start + offset + problem.index),
                message: problem.message,
              });
            }
            offset += line.length + 1;
          }
        }
      },
    };
  },
};

export default {
  meta: { name: 'eslint-plugin-local' },
  rules: { 'comment-style': commentStyle },
};
