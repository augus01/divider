export const storedName = {
  get: () => { try { return localStorage.getItem("divider:name") ?? ""; } catch { return ""; } },
  set: (v: string) => { try { localStorage.setItem("divider:name", v); } catch { /* sin storage */ } },
};
