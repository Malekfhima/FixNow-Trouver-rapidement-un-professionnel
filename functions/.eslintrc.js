module.exports = {
  env: {
    es6: true,
    node: true,
  },
  parserOptions: {
    "ecmaVersion": 2022,
  },
  extends: [
    "eslint:recommended",
    "google",
  ],
  rules: {
    "no-restricted-globals": ["error", "name", "length"],
    "prefer-arrow-callback": "error",
    "quotes": ["error", "double", {"allowTemplateLiterals": true}],
  },
  overrides: [
    {
      files: ["**/*.spec.*"],
      env: {
        mocha: true,
      },
      rules: {},
    },
    {
      // Fichiers de test : longueur de ligne et JSDoc rescassés.
      files: ["*test*"],
      rules: {
        "max-len": "off",
        "require-jsdoc": "off",
      },
    },
    {
      // Template HTML d'email : styles inline longs (layout <table>)
      // incompatibles avec la limite 80 colonnes sans casser le rendu.
      files: ["otp_email_template.js"],
      rules: {
        "max-len": "off",
      },
    },
  ],
  globals: {},
};
