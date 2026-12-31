// Says where the AI app has to connect: npm run where. The address is not the key.

import { OwnNames } from "./own-names.js";
import { openBox, PORT } from "./setup.js";

const { box } = openBox();
console.log(`http://127.0.0.1:${PORT}${new OwnNames(box).door}`);
box.close();
