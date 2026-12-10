import { cleanup } from "@testing-library/vue";
import { afterEach } from "vitest";

// Sans les globales de Vitest, Testing Library ne démonte pas seul entre deux tests.
afterEach(() => {
  cleanup();
  localStorage.clear();
});
