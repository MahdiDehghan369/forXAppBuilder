const express = require("express");

class RouterManager {
  constructor(app, container) {
    if (!app) throw new Error("Express app is required");
    if (!container) throw new Error("DI container is required");

    this.app = app;
    this.container = container;
    this.router = express.Router();
    this.routes = [];
  }

  register(routeModule) {
    if (!routeModule?.configs || !routeModule?.routes) {
      throw new Error("Invalid route module structure");
    }

    this.routes.push(routeModule);
  }

  setRoutes() {
    if (!this.routes.length) {
      console.warn("No routes registered.");
      return;
    }

    for (const routeModule of this.routes) {
      const { configs, routes } = routeModule;
      this.#createRoutes(routes, configs);
    }

    this.app.use(this.router);
    console.info("All routes registered successfully.");
  }

  #createRoutes(routes = [], configs = {}) {
    const { prefix = "", controller } = configs;

    if (!controller) {
      throw new Error("Route config must define controller");
    }

    for (const r of routes) {
      const { url, httpMethod = "get", methodName, middlewares = [] } = r;

      if (!url || !methodName) {
        throw new Error("Route must define url and methodName");
      }

      if (typeof this.router[httpMethod] !== "function") {
        throw new Error(`Invalid HTTP method: ${httpMethod}`);
      }

      const resolvedMiddlewares = this.#resolveMiddlewares(middlewares);

      const handler = this.#resolveHandler(controller, methodName);

      this.router[httpMethod](
        `${prefix}${url}`,
        ...resolvedMiddlewares,
        handler,
      );
    }
  }

  #resolveHandler(controllerKey, methodName) {
    if (!this.container.has(controllerKey)) {
      throw new Error(`Controller not found: ${controllerKey}`);
    }

    const controllerInstance = this.container.get(controllerKey);

    const handler = controllerInstance?.[methodName];

    if (typeof handler !== "function") {
      throw new Error(
        `Handler "${methodName}" not found in controller "${controllerKey}"`,
      );
    }

    return async (req, res, next) => {
      try {
        await handler.call(controllerInstance, req, res, next);
      } catch (err) {
        next(err);
      }
    };
  }

  #resolveMiddlewares(middlewareDefs = []) {
    const resolved = [];

    for (const mwDef of middlewareDefs) {
      if (!mwDef?.name) {
        throw new Error("Middleware definition must include name");
      }

      if (!this.container.has(mwDef.name)) {
        throw new Error(`Middleware "${mwDef.name}" not found in container`);
      }

      const middlewareFactory = this.container.get(mwDef.name);

      let middlewareInstance;

      if (Array.isArray(mwDef.args) && mwDef.args.length > 0) {
        if (mwDef.name === "validate") {
          const schema = this.container.get(mwDef.args[0]);
          middlewareInstance = middlewareFactory(schema, mwDef.args[1]);
        } else {
          middlewareInstance = middlewareFactory(...mwDef.args);
        }
      } else {
        middlewareInstance = middlewareFactory;
      }

      if (typeof middlewareInstance !== "function") {
        throw new Error(
          `Middleware "${mwDef.name}" did not return a valid function`,
        );
      }

      resolved.push(middlewareInstance);
    }

    return resolved;
  }
}

module.exports = RouterManager;
