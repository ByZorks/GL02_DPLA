import process from 'node:process';
import { principal } from '../src/cli/index.js';

process.exitCode = await principal(process.argv.slice(2)); // On enleve "node bin/adom.js"
