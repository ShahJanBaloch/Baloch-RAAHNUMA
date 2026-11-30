// Wraps every successful JSON response in a consistent envelope:
//   { success: true, message: "...", data: ... }
// Controllers still return their payloads directly; this middleware is the
// single place that defines the wire format. Error responses are produced by
// the error handler and are never re-wrapped.
const DEFAULT_MESSAGES = {
  200: 'Operation successful.',
  201: 'Resource created successfully.',
};

function responseEnvelope(req, res, next) {
  const sendJson = res.json.bind(res);

  res.json = body => {
    const alreadyEnveloped =
      body && typeof body === 'object' && !Array.isArray(body) && typeof body.success === 'boolean';

    if (res.statusCode >= 400 || alreadyEnveloped) return sendJson(body);

    return sendJson({
      success: true,
      message: res.locals.successMessage || DEFAULT_MESSAGES[res.statusCode] || 'Operation successful.',
      data: body === undefined ? null : body,
    });
  };

  next();
}

module.exports = responseEnvelope;
