class ModuleManager {
  constructor(container) {
    if (!container) {
      throw new Error("DI Container is required for ModuleManager");
    }

    this.container = container;
    this.itemsToRegister = [];
    this.singletonInstances = new Map();
  }

  registerItems(itemsArray) {
    if (!Array.isArray(itemsArray)) {
      throw new Error("registerItems expects an array.");
    }

    this.itemsToRegister.push(...itemsArray);
  }

  #registerDefinition(item) {
    const { key, Class, fn, type, options = {} } = item;

    if (!key || !type) {
      throw new Error("Each module item must include: key and type");
    }

    const singleton = options.singleton ?? true;

    if (type === "middleware") {
      if (typeof fn !== "function") {
        throw new Error(`Middleware "${key}" must provide a function.`);
      }

      this.container.registerFunction(key, fn, {
        type,
        singleton,
      });

      return;
    }

    if (type === "schema") {
      const schemaValue = item.schema;

      if (!schemaValue) {
        throw new Error(`Schema "${key}" is invalid`);
      }

      this.container.registerValue(key, schemaValue, {
        type,
        singleton: true,
      });

      this.singletonInstances.set(key, schemaValue);
      return;
    }

    if (!Class) {
      throw new Error(
        `Item "${key}" of type "${type}" must provide a Class definition`,
      );
    }

    this.container.registerClass(key, Class, {
      type,
      singleton,
    });
  }

  #resolveClass(name) {
    if (this.container.singletons.has(name)) {
      return this.container.singletons.get(name);
    }

    const item = this.itemsToRegister.find((module) => module.key === name);

    if (!item) {
      throw new Error(`Module "${name}" not found`);
    }

    const deps = (item.dependencies || []).map((dep) =>
      this.#resolveClass(dep),
    );

    const instance =
      item.type === "model" ? item.Class : new item.Class(...deps);

    this.container.registerValue(name, instance, {
      type: item.type,
      singleton: true,
    });

    this.singletonInstances.set(name, instance);

    return instance;
  }

  #instantiateSingleton(item) {
    const { key, Class, fn, dependencies = [], type, options = {} } = item;

    const singleton = options.singleton ?? true;

    if (!singleton) {
      return;
    }

    if (type === "schema") {
      return;
    }

    const resolveDeps = (depArray) => {
      return depArray.map((depKey) => {
        const entry = this.container.factories.get(depKey);

        if (!entry) {
          throw new Error(
            `Dependency "${depKey}" for "${key}" not found in DI Container`,
          );
        }

        if (entry.options.kind === "class") {
          return this.#resolveClass(depKey);
        }

        return this.container.get(depKey);
      });
    };

    if (type === "middleware") {
      const middlewareWrapper = (...runtimeArgs) => {
        const resolvedDeps = resolveDeps(dependencies);

        const baseMiddleware =
          resolvedDeps.length > 0 ? fn(...resolvedDeps) : fn;

        if (typeof baseMiddleware === "function") {
          return runtimeArgs.length > 0
            ? baseMiddleware(...runtimeArgs)
            : baseMiddleware;
        }

        throw new Error(`Invalid middleware returned from "${key}"`);
      };

      this.container.registerValue(key, middlewareWrapper, {
        type,
        singleton: true,
      });

      this.singletonInstances.set(key, middlewareWrapper);
      return;
    }

    const resolvedDeps = resolveDeps(dependencies);

    const instance = type === "model" ? Class : new Class(...resolvedDeps);

    this.container.registerValue(key, instance, {
      type,
      singleton: true,
    });

    this.singletonInstances.set(key, instance);
  }

  loadModules() {
    console.info("Starting module loading process...");

    if (!this.itemsToRegister.length) {
      console.warn("No module items registered.");
      return;
    }

    // Phase 1: register everything
    for (const item of this.itemsToRegister) {
      this.#registerDefinition(item);
    }

    // Phase 2: instantiate singletons
    for (const item of this.itemsToRegister) {
      this.#instantiateSingleton(item);
    }

    console.info(
      `Successfully processed ${this.itemsToRegister.length} module items.`,
    );
  }

  getAllModulesByType(type) {
    return this.container.getAllByType(type);
  }

  getAllLoadedSingletonInstances() {
    return this.singletonInstances;
  }

  getModuleInstance(key) {
    if (!this.container.has(key)) {
      throw new Error(`Module "${key}" not found in container`);
    }
    return this.container.get(key);
  }
}

module.exports = ModuleManager;
