/** For the tests in test-st/: the backend as the build makes it. */
import { plugin } from "bun";
import { wire } from "./wire";

await plugin(wire);
