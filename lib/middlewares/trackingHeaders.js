function createTrackingHeaders(req, res, next) {
  const userIp = req.ip;
  const userAgent = req.headers["user-agent"];
  const requestId = crypto.randomUUID();
  const trackingHeaders = {
    userIp,
    userAgent,
    requestId,
  };
  req.trackingHeaders = trackingHeaders;
  next();
}

module.exports = createTrackingHeaders;
