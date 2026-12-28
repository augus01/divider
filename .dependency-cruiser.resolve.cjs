const { resolve } = require("node:path");

module.exports = {
  resolve: { alias: { "@functions": resolve(__dirname, "supabase/functions"), "@": resolve(__dirname, "src") } },
};
