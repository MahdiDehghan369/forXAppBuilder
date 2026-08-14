const DIContainer = require("./di-container");
const ModuleManager = require("./module-manager");
const RouterManager = require("./router-manager");
const createApp = require("./app-factory");

class AppBuilder {
  constructor() {
    this.container = DIContainer;
    this.moduleManager = new ModuleManager(this.container);
    this.routerManager = null;
    this.app = null;
    this.moduleConfigs = [];
    this.customErrorHandler = null;
    this.globalMiddlewares = [];
    this.routesToRegister = [];
  }

  registerModuleConfigs(configs) {
    if (!Array.isArray(configs)) {
      throw new Error("Module configurations must be an array.");
    }
    this.moduleConfigs = configs;
    this.moduleManager.registerItems(this.moduleConfigs);
    this.moduleManager.loadModules();
    return this;
  }

  withErrorHandler(name) {
    if (!this.container.has(name)) {
      throw new Error("Error handler not found.");
    }
    this.customErrorHandler = this.container.get(name)();
    return this;
  }

  use(middleware) {
    if (typeof middleware === "function") {
      this.globalMiddlewares.push(middleware);
    }
    if (typeof middleware === "string") {
      const midd = this.container.get(middleware)();
      this.globalMiddlewares.push(midd);
    }
    return this;
  }

  buildRoutes(routes, expressAppInstance = null) {
    let appInstance;
    if (expressAppInstance) {
      appInstance = expressAppInstance;
    } else {
      appInstance = createApp(this.container);
    }

    if (!Array.isArray(routes)) {
      throw new Error("Routes must be an array.");
    }
    this.routesToRegister = routes;

    this.routerManager = new RouterManager(appInstance, this.container);

    this.globalMiddlewares.forEach((middleware) => {
      appInstance.use(middleware);
    });

    this.routesToRegister.forEach((routeModule) => {
      this.routerManager.register(routeModule);
    });
    this.routerManager.setRoutes();

    this.app = appInstance;

    let errorHandlerAdded = false;
    if (this.customErrorHandler) {
      this.app.use(this.customErrorHandler);
      errorHandlerAdded = true;
    } else if (this.container.has("errorHandler")) {
      const errorHandlerFromContainer = this.container.get("errorHandler");
      if (
        !this.app._router.stack.some(
          (layer) => layer.handle === errorHandlerFromContainer,
        )
      ) {
        this.app.use(errorHandlerFromContainer);
        errorHandlerAdded = true;
      }
    }

    if (!errorHandlerAdded) {
      this.app.use((err, req, res, next) => {
        console.error("Unhandled error:", err.stack);
        if (res.headersSent) {
          return next(err);
        }
        res.status(err.status || 500).json({
          message: err.message || "Internal Server Error",
          ...(process.env.NODE_ENV === "production"
            ? {}
            : { stack: err.stack }),
        });
      });
    }

    return this;
  }

  listen(port, callback) {
    if (!this.app) {
      console.warn(
        "App was not fully built. Building routes with default settings.",
      );
      this.buildRoutes(this.routesToRegister);
    }

    this.app.listen(port, () => {
      console.log(`Server running on port ${port}`);
      if (callback && typeof callback === "function") {
        callback();
      }
    });
  }

  getApp() {
    if (!this.app) {
      console.warn(
        "Express app not yet built. Call buildRoutes() or listen() first.",
      );
      this.buildRoutes(this.routesToRegister);
    }
    return this.app;
  }

  getContainer() {
    return this.container;
  }
}

module.exports = AppBuilder;
