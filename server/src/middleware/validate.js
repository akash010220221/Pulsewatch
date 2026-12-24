import { httpError } from '../utils/httpError.js';

// Usage: validate({ body: schema, query: schema }).
// Parsed values go on req.valid because req.query is read-only in Express 5.
export function validate(schemas) {
  return (req, res, next) => {
    const valid = {};
    const fields = {};

    for (const [part, schema] of Object.entries(schemas)) {
      const result = schema.safeParse(req[part] ?? {});
      if (result.success) {
        valid[part] = result.data;
        continue;
      }
      for (const issue of result.error.issues) {
        const name = issue.path.join('.') || part;
        fields[name] ??= issue.message;
      }
    }

    if (Object.keys(fields).length > 0) {
      return next(httpError(400, 'Validation failed', fields));
    }

    req.valid = valid;
    next();
  };
}
