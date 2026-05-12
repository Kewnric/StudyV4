const fs = require('fs');
const vm = require('vm');

function run() {
  const code = fs.readFileSync('./js/state.js', 'utf8');
  console.log("Read code, length: " + code.length);

  let storage = {};

  function createNewContext() {
    return vm.createContext({
      console: {
        log: () => {},
        error: () => {},
        warn: () => {}
      },
      localStorage: {
        getItem: (key) => storage[key] || null,
        setItem: (key, val) => { storage[key] = String(val); },
        removeItem: (key) => { delete storage[key]; }
      },
      setTimeout: (fn) => fn(),
      clearTimeout: () => {},
      showMessage: () => {},
      btoa: (str) => Buffer.from(str).toString('base64'),
      atob: (str) => Buffer.from(str, 'base64').toString('ascii'),
      sessionStorage: {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {}
      }
    });
  }

  function assert(condition, msg) {
    if (!condition) {
      console.error("FAIL: " + msg);
      throw new Error(msg);
    }
  }

  // Use a wrapped code where `state` is accessible from outside.
  const modCode = code.replace('let state = {', 'var state = {');

  let context;

  // 1. Test No Data (seeds defaults)
  storage = {};
  context = createNewContext();
  vm.runInContext(modCode, context);
  vm.runInContext('loadData();', context);
  assert(context.state.nodes.length === 3, "No Data -> Should seed 3 nodes");
  assert(context.state.challenges.length === 1, "No Data -> Should seed 1 challenge");
  console.log("PASS: No Data");

  // 2. Test Valid Saved Data
  storage['codePlatformData'] = JSON.stringify({
    challenges: [{ id: 'test_1', title: 'Test', variants: [] }],
    nodes: [{ id: 'n1', type: 'folder', name: 'Folder 1', parentId: null, scope: 'challenge' }]
  });
  context = createNewContext();
  vm.runInContext(modCode, context);
  vm.runInContext('loadData();', context);
  assert(context.state.challenges.length === 1, "Valid Data -> Should load 1 challenge");
  assert(context.state.nodes.length === 1, "Valid Data -> Should load 1 node");
  console.log("PASS: Valid Data");

  // 3. Test Invalid JSON
  storage['codePlatformData'] = 'invalid json data';
  context = createNewContext();
  vm.runInContext(modCode, context);
  vm.runInContext('loadData();', context);
  assert(context.state.challenges.length === 0, "Invalid Data -> Should have no challenges");
  console.log("PASS: Invalid Data");

  // 4. Test Flat Categories Migration
  storage['codePlatformData'] = JSON.stringify({
    categories: ['Old Category'],
    challenges: [{ id: 'old_1', title: 'Test Old', category: 'Old Category', variants: [] }]
  });
  context = createNewContext();
  vm.runInContext(modCode, context);
  vm.runInContext('loadData();', context);
  assert(context.state.nodes.length > 0, "Flat Migration -> Migrated nodes");
  const hasOldCategoryNode = context.state.nodes.some(n => n.name === 'Old Category');
  assert(hasOldCategoryNode, "Flat Migration -> Found node for Old Category");
  console.log("PASS: Flat Migration");

  console.log("ALL TESTS PASSED.");
}

run();
