// Lets Node load a Lens script that imports another one by name.
//
//   import "../tools/ts-imports.mjs";
//   const { FlowRule } = await import("../../Assets/Scripts/Logic/FlowRule.ts");
//
// Lens Studio's compiler wants `import { Store } from "./Memory"`, with no
// extension, and Node wants the extension. Most of Assets/Scripts/Logic imports
// nothing at run time, so Node loads those files as they are. FlowRule.ts is
// the one that imports its neighbours, and this is what finds them: a relative
// import with no extension that Node cannot resolve is tried again as a .ts
// file. Nothing else is changed, and nothing is compiled: Node strips the types
// itself.
//
// The hook is in place once this file has run, so the Lens scripts are loaded
// with `await import(...)` after it, not with an `import` statement beside it.

import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      const relative = specifier.startsWith("./") || specifier.startsWith("../");
      if (relative && !/\.[a-z]+$/.test(specifier)) {
        return nextResolve(specifier + ".ts", context);
      }
      throw error;
    }
  },
});
