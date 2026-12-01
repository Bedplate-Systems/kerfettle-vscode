const providers = require('./providers');
const diagnostics = require('./diagnostics');
exports.activate = context => {
  providers.register(context);
  diagnostics.register(context);
};
