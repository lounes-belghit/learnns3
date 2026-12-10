// Usage: node tests/install/commands.js n|o. Prints the install commands shown on the site.
const { INSTALL } = require('../phrases.js');
console.log(INSTALL[process.argv[2]][1]);
