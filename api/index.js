// Vercel's entry point. Plain JavaScript on purpose: it loads dist, which
// nest build already compiled with tsc, so Vercel's bundler never has to
// compile the decorators itself. Its esbuild does not support
// emitDecoratorMetadata, and without that Nest's dependency injection breaks.
const { createHandler } = require('../dist/serverless');

module.exports = async (req, res) => {
  const handler = await createHandler();
  return handler(req, res);
};
