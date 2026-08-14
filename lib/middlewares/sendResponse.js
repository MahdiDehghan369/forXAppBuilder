function sendResponse(req, res, next) {
  res.sendResponse = (statusCode, data) => {
    res
      .status(statusCode)
      .json({ ...data, trackingHeaders: req.trackingHeaders });
  };
  next();
}

module.exports = sendResponse;
