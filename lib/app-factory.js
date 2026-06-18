const express = require("express");
const cookieParser = require("cookie-parser");
const {
  createTrackingHeaders,
  sendResponse,
} = require("./middlewares/index.js");
const path = require("path");

function createApp() {
  const app = express();
  // ==== Set global middlewares ====
  app.use("/public", express.static(path.join(__dirname, "public")));
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(createTrackingHeaders);
  app.use(sendResponse);

  return app;
}

module.exports = createApp;
