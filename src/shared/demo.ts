export const DEMO_PATH = "/demo";
export const DEMO_HEADER = "x-divider-demo";
export const isDemoPath = (pathname: string) => pathname === DEMO_PATH || pathname.startsWith(`${DEMO_PATH}/`);
type DemoGlobal = { location?: { pathname?: string } };
export const isDemoLocation = () => {
  const pathname = (globalThis as DemoGlobal).location?.pathname;
  return typeof pathname === "string" && isDemoPath(pathname);
};
