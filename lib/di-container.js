class DIContainer {
  constructor() {
    this.factories = new Map();
    this.singletons = new Map();
  }

  registerClass(name, Class, options = {}) {
    const { singleton = true, type = null } = options;

    if (typeof Class !== "function") {
      throw new Error(
        `DIContainer.registerClass("${name}"): Class must be a constructor function.`,
      );
    }

    this.factories.set(name, {
      factory: Class,
      options: { singleton, type, kind: "class" },
    });
  }

  registerFunction(name, fn, options = {}) {
    const { singleton = true, type = null } = options;

    if (typeof fn !== "function") {
      throw new Error(
        `DIContainer.registerFunction("${name}"): fn must be a function.`,
      );
    }

    this.factories.set(name, {
      factory: fn,
      options: { singleton, type, kind: "function" },
    });
  }

  registerValue(name, value, options = {}) {
    const { singleton = true, type = null } = options;

    this.factories.set(name, {
      factory: value,
      options: { singleton, type, kind: "value" },
    });
  }

  has(name) {
    return this.factories.has(name);
  }

  get(name) {
    if (!this.factories.has(name)) {
      throw new Error(`DIContainer: "${name}" not found.`);
    }

    const entry = this.factories.get(name);
    const { factory, options } = entry;
    const { singleton, kind } = options;

    if (singleton && this.singletons.has(name)) {
      return this.singletons.get(name);
    }

    let instance;

    if (kind === "class") {
      throw new Error(
        `DIContainer.get("${name}"): "${name}" is a class. Use ModuleManager.instantiateClass().`,
      );
    }

    if (kind === "function") {
      instance = factory;
    } else {
      instance = factory;
    }

    if (singleton) this.singletons.set(name, instance);
    return instance;
  }

  instantiateClass(name, dependencies) {
    if (!this.factories.has(name)) {
      throw new Error(`DIContainer: Factory for "${name}" not found.`);
    }

    const entry = this.factories.get(name);
    const { factory: Class, options } = entry;
    const { singleton, kind } = options;

    if (kind !== "class") {
      throw new Error(
        `DIContainer.instantiateClass("${name}"): registered item is not a class.`,
      );
    }

    if (singleton && this.singletons.has(name)) {
      return this.singletons.get(name);
    }

    let instance;
    try {
      instance = new Class(dependencies);
    } catch (err) {
      throw new Error(
        `DIContainer: Failed to instantiate class "${name}". ${err.message}`,
      );
    }

    if (singleton) this.singletons.set(name, instance);
    return instance;
  }

  getAllByType(type) {
    const result = {};
    for (const [name, entry] of this.factories.entries()) {
      if (entry.options.type !== type) continue;

      if (entry.options.singleton && this.singletons.has(name)) {
        result[name] = this.singletons.get(name);
      } else if (entry.options.kind === "function") {
        result[name] = entry.factory;
      }
    }
    return result;
  }

  getSingletonInstances() {
    return this.singletons;
  }
}

module.exports = new DIContainer();
