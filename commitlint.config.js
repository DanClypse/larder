// Commit format: type(scope)!: subject. Rules from Conventional Commits, plus a shorter header.
// Bot PRs (Dependabot) name packages in the title, so CI allows them the default 100 characters.
const headerMax = process.env.COMMITLINT_BOT === 'true' ? 100 : 72;

export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'header-max-length': [2, 'always', headerMax],
  },
};
